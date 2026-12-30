import express from 'express';
import prisma from '../utils/db';
import { createIpRateLimiter } from '../utils/ipRateLimit';

const router = express.Router();

// 비로그인 홈페이지에서 호출하는 읽기 전용 공개 API — 누구나 호출 가능하므로
// 개인정보가 섞이지 않게 선택 필드를 최소화하고, 스크래핑/부하 방지용으로
// 가볍게 IP 레이트리밋을 둔다.
const publicReadRateLimiter = createIpRateLimiter({
    windowMs: 60 * 1000,
    limit: 60,
    message: '잠시 후 다시 시도해주세요.',
});
router.use(publicReadRateLimiter);

/** 차종(대형/우등/미니)별 최저가 — 낙찰된 입찰가 중 최솟값. 아직 낙찰 사례가 없으면 null. */
router.get('/vehicle-pricing', async (req, res) => {
    try {
        // 왕복 여정의 오는 편은 요금이 가는 편 낙찰가에 이미 포함돼 있어
        // price:0으로 자동 낙찰 처리된다(trips.ts의 왕복 자동 낙찰 참고) —
        // 실제 가격이 아니므로 최저가 집계에서 제외해야 한다.
        const awardedBids = await prisma.bid.findMany({
            where: { status: 'awarded', price: { gt: 0 } },
            select: { price: true, trip: { select: { busSize: true } } },
        });

        const minBySize: Record<'small' | 'medium' | 'large', number | null> = {
            small: null,
            medium: null,
            large: null,
        };

        for (const bid of awardedBids) {
            const size = bid.trip.busSize;
            const price = Number(bid.price);
            if (minBySize[size] === null || price < minBySize[size]!) {
                minBySize[size] = price;
            }
        }

        res.json({ vehiclePricing: minBySize });
    } catch (error) {
        console.error('Public vehicle pricing error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

/** 홈페이지 상단 통계 밴드용 지표 — 이미 출발한 여정 수, 심사 통과 파트너 수, 평균 제안 건수/소요 시간. */
router.get('/stats', async (req, res) => {
    try {
        const now = new Date();

        const [departedTripCount, verifiedDriverCount, verifiedCompanyCount, tripsWithBids] =
            await Promise.all([
                prisma.trip.count({
                    where: { status: 'awarded', dateTime: { lte: now } },
                }),
                prisma.user.count({
                    where: { role: 'Driver', driverLicenseStatus: 'approved' },
                }),
                prisma.user.count({
                    where: { role: 'BusCompany', companyRegistrationStatus: 'approved' },
                }),
                prisma.trip.findMany({
                    where: { bids: { some: {} } },
                    select: {
                        createdAt: true,
                        bids: { select: { createdAt: true } },
                    },
                }),
            ]);

        let avgBidsPerTrip: number | null = null;
        let avgFirstBidMinutes: number | null = null;

        if (tripsWithBids.length > 0) {
            const totalBids = tripsWithBids.reduce(
                (sum, trip) => sum + trip.bids.length,
                0,
            );
            avgBidsPerTrip = totalBids / tripsWithBids.length;

            const totalFirstBidMinutes = tripsWithBids.reduce((sum, trip) => {
                const firstBidAt = trip.bids.reduce(
                    (earliest, bid) =>
                        bid.createdAt < earliest ? bid.createdAt : earliest,
                    trip.bids[0].createdAt,
                );
                const minutes =
                    (firstBidAt.getTime() - trip.createdAt.getTime()) / 60000;
                return sum + Math.max(minutes, 0);
            }, 0);
            avgFirstBidMinutes = totalFirstBidMinutes / tripsWithBids.length;
        }

        res.json({
            totalTrips: departedTripCount,
            verifiedPartners: verifiedDriverCount + verifiedCompanyCount,
            avgBidsPerTrip:
                avgBidsPerTrip === null ? null : Math.round(avgBidsPerTrip),
            avgFirstBidMinutes:
                avgFirstBidMinutes === null
                    ? null
                    : Math.round(avgFirstBidMinutes),
            asOf: now.toISOString(),
        });
    } catch (error) {
        console.error('Public stats error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

const BUS_SIZE_LABEL: Record<string, string> = {
    small: '미니버스',
    medium: '우등버스',
    large: '대형버스',
};

/** 승객 이름을 공개용으로 마스킹 — 성만 남기고 나머지는 ○로 대체. */
function maskDisplayName(name: string | null): string {
    if (!name || name.trim().length === 0) return '이용자님';
    const trimmed = name.trim();
    return `${trimmed[0]}${'○'.repeat(Math.max(trimmed.length - 1, 1))}님`;
}

/**
 * 출발지/목적지는 승객이 입력한 상세 주소(건물·지번까지)라 그대로 공개하면
 * 특정 결혼식장·자택 픽업지 등이 리뷰 작성자와 묶여 노출될 수 있다. 시안처럼
 * "동대구역 → 경주" 수준의 지역명만 보이도록 앞 2개 토큰(시/도 + 시/군/구 등)만 남긴다.
 */
function coarsenLocation(address: string): string {
    const tokens = address.trim().split(/\s+/).filter(Boolean);
    return tokens.slice(0, 2).join(' ') || address;
}

/** 홈페이지 "먼저 다녀온 분들의 후기" — 코멘트가 있는 최신 리뷰만, 승객 이름은 마스킹. */
router.get('/reviews', async (req, res) => {
    try {
        const limit = Math.min(
            Math.max(Number.parseInt(String(req.query.limit ?? '10'), 10) || 10, 1),
            20,
        );

        const reviews = await prisma.tripReview.findMany({
            where: { comment: { not: null } },
            orderBy: { createdAt: 'desc' },
            take: limit,
            select: {
                id: true,
                rating: true,
                comment: true,
                createdAt: true,
                passenger: { select: { displayName: true } },
                trip: {
                    select: {
                        origin: true,
                        destination: true,
                        busSize: true,
                        servicePurpose: true,
                    },
                },
            },
        });

        res.json({
            reviews: reviews
                .filter((r) => r.comment && r.comment.trim().length > 0)
                .map((r) => ({
                    id: r.id,
                    rating: r.rating,
                    comment: r.comment,
                    createdAt: r.createdAt,
                    authorLabel: maskDisplayName(r.passenger.displayName),
                    origin: coarsenLocation(r.trip.origin),
                    destination: coarsenLocation(r.trip.destination),
                    vehicleLabel: BUS_SIZE_LABEL[r.trip.busSize] ?? r.trip.busSize,
                    servicePurpose: r.trip.servicePurpose,
                })),
        });
    } catch (error) {
        console.error('Public reviews error:', error);
        res.status(500).json({ error: 'Internal server error' });
    }
});

export default router;
