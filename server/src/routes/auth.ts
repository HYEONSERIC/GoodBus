import express from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import prisma from '../utils/db';
import { generateToken } from '../utils/jwt';
import { requireAuth } from '../middleware/auth';
import { normalizePhoneNumber, issueOtp, consumeOtp } from '../utils/otp';
import { sendOtpSms } from '../utils/aligo';
import { sendAlimtalk } from '../utils/alimtalk';
import { createIpRateLimiter, getClientIp } from '../utils/ipRateLimit';

const router = express.Router();

// otp.ts already caps requests per *phone number* (cooldown + daily limit), but an
// attacker rotating through numbers faces no limit at all — each triggers a real,
// billable SMS/알림톡 send once Aligo is on a live key. This caps requests per IP.
const otpRequestRateLimiter = createIpRateLimiter({
    windowMs: 10 * 60 * 1000,
    limit: 10,
    message: '잠시 후 다시 시도해주세요',
});

// Generous per-IP ceiling (shared office/NAT IPs are common) that still stops
// scripted credential-stuffing/brute-force — the real per-account defense is
// bcrypt's cost factor plus the [SECURITY] log below feeding a fail2ban jail.
const loginRateLimiter = createIpRateLimiter({
    windowMs: 10 * 60 * 1000,
    limit: 20,
    message: '너무 많은 로그인 시도가 있었습니다. 잠시 후 다시 시도해주세요',
});

// Admin sessions see all-user PII, revenue data, and can block accounts /
// create other admins — a much wider blast radius than a passenger/driver
// session, so they get a short-lived token instead of the usual 7 days.
const ADMIN_SESSION_MAX_AGE_MS = 4 * 60 * 60 * 1000; // 4 hours

const signupRateLimiter = createIpRateLimiter({
    windowMs: 60 * 60 * 1000,
    limit: 10,
    message: '너무 많은 요청이 있었습니다. 잠시 후 다시 시도해주세요',
});

// All three public-signup roles authenticate by phone+OTP only — no email/password.
// Required fields vary by role: Passenger needs just a phone; Driver additionally
// needs a name; BusCompany needs a company name and a contact-person name
// (stored in `displayName`, same column Driver's name uses).
const signupSchema = z.object({
    role: z.enum(['Passenger', 'Driver', 'BusCompany']),
    displayName: z.string().trim().min(1).max(50).optional(),
    companyName: z.string().trim().min(1).max(100).optional(),
    phoneNumber: z.string().trim().min(1),
    phoneOtpCode: z.string().trim().min(1),
});

const loginSchema = z.object({
    email: z.string().email(),
    password: z.string(),
});

// 승객과 기사·회사는 같은 번호로 각각 계정을 만들 수 있어야 해서(둘 다 개인 휴대폰을
// 씀), phoneNumber 하나만으로는 계정을 특정할 수 없다. 로그인/OTP 요청 시 어느
// "계정군"을 찾는지 프론트가 명시해야 함 — 승객 로그인/가입 화면은 'passenger',
// 기사·회사 로그인/가입 화면은 'business'를 보낸다. 기사와 회사는 같은 번호로
// 동시에 둘 다는 못 만들게 이 그룹 안에서 막는다(운영 편의상 한 번호=한 사업자).
const AccountType = z.enum(['passenger', 'business']);
type AccountType = z.infer<typeof AccountType>;

function accountTypeRoleFilter(accountType: AccountType) {
    return accountType === 'passenger'
        ? ('Passenger' as const)
        : { in: ['Driver', 'BusCompany'] as ('Driver' | 'BusCompany')[] };
}

function roleToAccountType(role: 'Passenger' | 'Driver' | 'BusCompany'): AccountType {
    return role === 'Passenger' ? 'passenger' : 'business';
}

const requestOtpSchema = z.object({
    phoneNumber: z.string().trim().min(1),
    purpose: z.enum(['signup', 'login']),
    accountType: AccountType,
});

const phoneLoginSchema = z.object({
    phoneNumber: z.string().trim().min(1),
    code: z.string().trim().min(1),
    accountType: AccountType,
});

function otpErrorMessage(
    error: 'not_found' | 'expired' | 'too_many_attempts' | 'invalid_code'
): string {
    switch (error) {
        case 'invalid_code':
            return '인증번호가 올바르지 않습니다';
        case 'expired':
            return '인증번호가 만료되었습니다. 다시 요청해주세요';
        case 'too_many_attempts':
            return '인증 시도 횟수를 초과했습니다. 다시 요청해주세요';
        default:
            return '인증번호를 먼저 요청해주세요';
    }
}

router.post('/signup', signupRateLimiter, async (req, res) => {
    try {
        const {
            role,
            displayName,
            companyName,
            phoneNumber: rawPhoneNumber,
            phoneOtpCode,
        } = signupSchema.parse(req.body);

        if (role === 'Driver' && !displayName) {
            return res.status(400).json({ error: '이름을 입력해주세요' });
        }
        if (role === 'BusCompany' && (!companyName || !displayName)) {
            return res
                .status(400)
                .json({ error: '회사명과 담당자 이름을 입력해주세요' });
        }

        const phoneNumber = normalizePhoneNumber(rawPhoneNumber);
        if (!phoneNumber) {
            return res
                .status(400)
                .json({ error: '올바른 휴대전화번호를 입력해주세요' });
        }

        const otpResult = await consumeOtp(
            phoneNumber,
            'signup',
            phoneOtpCode,
            roleToAccountType(role)
        );
        if (!otpResult.ok) {
            return res
                .status(400)
                .json({ error: otpErrorMessage(otpResult.error) });
        }

        // 같은 번호라도 승객/기사·회사 계정군이 다르면 허용 — 기사·회사끼리는
        // (Driver/BusCompany) 같은 그룹으로 취급해 한 번호에 하나만 허용.
        // 이미 같은 그룹에 계정이 있으면 새로 만들지 않고 그 계정으로 바로
        // 로그인 처리한다(사용자 결정) — 인증번호로 본인 확인은 이미 끝났으므로
        // 새 계정 생성을 막고 에러를 보여주는 것보다 그냥 로그인시키는 쪽이 더
        // 자연스러움.
        const existingPhone = await prisma.user.findFirst({
            where: {
                phoneNumber,
                role: accountTypeRoleFilter(roleToAccountType(role)),
            },
            select: {
                id: true,
                role: true,
                displayName: true,
                companyName: true,
                phoneNumber: true,
                createdAt: true,
                status: true,
                quoteAlertConsent: true,
            },
        });
        if (existingPhone) {
            if (existingPhone.status === 'Blocked') {
                return res.status(403).json({ error: '차단된 계정입니다' });
            }
            const { status: _status, ...existingUser } = existingPhone;
            const token = generateToken({
                userId: existingUser.id,
                role: existingUser.role,
            });
            res.cookie('token', token, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'lax',
                maxAge: 7 * 24 * 60 * 60 * 1000,
            });
            return res.json({ user: existingUser, token });
        }

        const user = await prisma.user.create({
            data: {
                role,
                displayName: role === 'Passenger' ? undefined : displayName,
                companyName: role === 'BusCompany' ? companyName : undefined,
                phoneNumber,
                phoneVerifiedAt: new Date(),
            },
            select: {
                id: true,
                role: true,
                displayName: true,
                companyName: true,
                phoneNumber: true,
                createdAt: true,
                quoteAlertConsent: true,
            },
        });

        void sendAlimtalk({
            templateKey: 'WELCOME',
            receiverUserId: user.id,
            receiverPhone: user.phoneNumber,
            dedupeKey: `WELCOME:${user.id}`,
            variables: { 고객명: user.displayName || '고객' },
        });

        const token = generateToken({
            userId: user.id,
            role: user.role,
        });

        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        });

        res.json({ user, token });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res
                .status(400)
                .json({ error: 'Invalid input', details: error.errors });
        }
        if ((error as { code?: string })?.code === 'P2002') {
            return res
                .status(400)
                .json({ error: '이미 가입에 사용된 휴대전화번호입니다' });
        }
        console.error('Signup error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.post('/phone/request-otp', otpRequestRateLimiter, async (req, res) => {
    try {
        const { phoneNumber: rawPhoneNumber, purpose, accountType } =
            requestOtpSchema.parse(req.body);

        const phoneNumber = normalizePhoneNumber(rawPhoneNumber);
        if (!phoneNumber) {
            return res
                .status(400)
                .json({ error: '올바른 휴대전화번호를 입력해주세요' });
        }

        // 가입(signup)은 이미 가입된 번호여도 인증번호를 그대로 보낸다 —
        // /auth/signup 쪽에서 기존 계정이 있으면 새로 만들지 않고 바로
        // 로그인시키므로 여기서 막을 이유가 없다(사용자 결정, 2026-08-20).
        // 로그인(login)은 가입 여부를 바로 알려준다 — "등록된 회원 정보가
        // 없습니다" 같은 명확한 안내가 우선이라는 판단(사용자 결정). 다만 이
        // 라우트가 계정 존재/차단 여부를 그대로 노출하므로, 무작위 번호
        // 스캔으로 가입자 명단을 추출하는 것까지 막지는 못한다 — 완화책은
        // 아래 IP 레이트리밋(otpRequestRateLimiter)과 번호당 쿨다운/일일
        // 한도(issueOtp)뿐임을 참고.
        if (purpose === 'login') {
            const user = await prisma.user.findFirst({
                where: { phoneNumber, role: accountTypeRoleFilter(accountType) },
            });
            if (!user) {
                return res
                    .status(404)
                    .json({ error: '등록된 회원 정보가 없습니다' });
            }
            if (user.status === 'Blocked') {
                return res.status(403).json({ error: '차단된 계정입니다' });
            }
        }

        const issued = await issueOtp(phoneNumber, purpose, accountType);
        if (!issued.ok) {
            if (issued.error === 'rate_limited') {
                const minutes = Math.ceil(issued.retryAfterSeconds / 60);
                return res.status(429).json({
                    error: `요청이 너무 많습니다. ${minutes}분 후 다시 시도해주세요`,
                    retryAfterSeconds: issued.retryAfterSeconds,
                });
            }
            const message =
                issued.error === 'cooldown'
                    ? '잠시 후 다시 시도해주세요'
                    : '오늘 요청 가능한 인증 횟수를 초과했습니다';
            return res.status(429).json({ error: message });
        }

        const sms = await sendOtpSms(phoneNumber, issued.code);
        if (!sms.ok) {
            // Cloudflare가 origin 502/504를 자체 에러 페이지로 덮어써서 실제
            // 에러 메시지가 사용자에게 전달되지 않는다 — 다른 외부 제공사(나이스페이)
            // 거부와 동일하게 400으로 응답해 JSON 바디가 그대로 통과되게 한다.
            return res
                .status(400)
                .json({ error: '인증번호 발송에 실패했습니다' });
        }

        res.json({
            message: '인증번호가 발송되었습니다',
            devMode: sms.devMode,
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res
                .status(400)
                .json({ error: 'Invalid input', details: error.errors });
        }
        console.error('request-otp error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.post('/phone/login', loginRateLimiter, async (req, res) => {
    try {
        const { phoneNumber: rawPhoneNumber, code, accountType } =
            phoneLoginSchema.parse(req.body);

        const phoneNumber = normalizePhoneNumber(rawPhoneNumber);
        if (!phoneNumber) {
            return res
                .status(400)
                .json({ error: '올바른 휴대전화번호를 입력해주세요' });
        }

        const otpResult = await consumeOtp(phoneNumber, 'login', code, accountType);
        if (!otpResult.ok) {
            return res
                .status(400)
                .json({ error: otpErrorMessage(otpResult.error) });
        }

        const user = await prisma.user.findFirst({
            where: { phoneNumber, role: accountTypeRoleFilter(accountType) },
        });
        if (!user) {
            return res
                .status(404)
                .json({ error: '가입되지 않은 휴대전화번호입니다' });
        }
        if (user.status === 'Blocked') {
            return res.status(403).json({ error: '차단된 계정입니다' });
        }

        if (!user.phoneVerifiedAt) {
            await prisma.user.update({
                where: { id: user.id },
                data: { phoneVerifiedAt: new Date() },
            });
        }

        const token = generateToken({ userId: user.id, role: user.role });

        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: 7 * 24 * 60 * 60 * 1000,
        });

        res.json({
            user: {
                id: user.id,
                email: user.email,
                role: user.role,
                displayName: user.displayName,
                companyName: user.companyName,
                phoneNumber: user.phoneNumber,
                createdAt: user.createdAt,
                quoteAlertConsent: user.quoteAlertConsent,
            },
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res
                .status(400)
                .json({ error: 'Invalid input', details: error.errors });
        }
        console.error('phone login error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.post('/login', loginRateLimiter, async (req, res) => {
    try {
        const { email, password } = loginSchema.parse(req.body);

        const user = await prisma.user.findUnique({
            where: { email },
        });

        if (!user) {
            console.warn(
                `[SECURITY] failed login ip=${getClientIp(req)} email=${email}`
            );
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        if (user.status === 'Blocked') {
            return res.status(403).json({ error: 'Account is blocked' });
        }

        if (!user.passwordHash) {
            console.warn(
                `[SECURITY] failed login ip=${getClientIp(req)} email=${email}`
            );
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const isValidPassword = await bcrypt.compare(
            password,
            user.passwordHash
        );

        if (!isValidPassword) {
            console.warn(
                `[SECURITY] failed login ip=${getClientIp(req)} email=${email}`
            );
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        const isAdmin = user.role === 'Admin';
        const sessionMaxAgeMs = isAdmin
            ? ADMIN_SESSION_MAX_AGE_MS
            : 7 * 24 * 60 * 60 * 1000;
        const token = generateToken(
            { userId: user.id, role: user.role },
            isAdmin ? Math.floor(ADMIN_SESSION_MAX_AGE_MS / 1000) : '7d',
        );

        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            maxAge: sessionMaxAgeMs,
        });

        res.json({
            user: {
                id: user.id,
                email: user.email,
                role: user.role,
                createdAt: user.createdAt,
            },
        });
    } catch (error) {
        if (error instanceof z.ZodError) {
            return res
                .status(400)
                .json({ error: 'Invalid input', details: error.errors });
        }
        console.error('Login error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

router.post('/logout', (req, res) => {
    res.clearCookie('token');
    res.json({ message: 'Logged out' });
});

router.get('/me', requireAuth, async (req, res) => {
    const user = await prisma.user.findUnique({
        where: { id: req.user!.userId },
        select: {
            id: true,
            email: true,
            role: true,
            adminRole: true,
            createdAt: true,
            displayName: true,
            companyName: true,
            phoneNumber: true,
            garageAddress: true,
            busNumber: true,
            busType: true,
            busYear: true,
            capacity: true,
            driverComment: true,
            profileImageUrl: true,
            vehicleImageUrls: true,
            membershipPlan: true,
            minBidAddonPurchased: true,
            quoteAlertConsent: true,
        },
    });

    if (!user) {
        return res.status(404).json({ error: 'User not found' });
    }

    res.json({
        user: {
            ...user,
            membershipPlan: { name: user.membershipPlan },
        },
    });
});

export default router;
