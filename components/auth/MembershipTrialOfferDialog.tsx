'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { PaymentCardsPanel } from '@/components/PaymentCardsPanel';
import { paymentsAPI } from '@/lib/api';
import { MEMBERSHIP_PRICES_WON } from '@/lib/paymentPricing';

function formatDate(value: string) {
    return new Date(value).toLocaleDateString('ko-KR');
}

// 가입 직후 1회 노출되는 안내 모달. 면허증/사업자등록증 미등록 시 뜨는
// VerificationUploadDialog와 자리는 비슷하지만, 그쪽처럼 다른 기능을 막는
// 게이트가 아니라 "나중에 하기"로 언제든 닫을 수 있는 혜택 안내용 모달이다.
export function MembershipTrialOfferDialog({
    open,
    onClose,
    userId,
    role,
}: {
    open: boolean;
    onClose: () => void;
    userId: string;
    role: 'Driver' | 'BusCompany';
}) {
    const [cardReady, setCardReady] = useState(false);
    const [checkingCard, setCheckingCard] = useState(true);
    const [starting, setStarting] = useState(false);
    const [error, setError] = useState('');
    const [startedUntil, setStartedUntil] = useState<string | null>(null);

    useEffect(() => {
        if (!open) return;
        setCheckingCard(true);
        paymentsAPI
            .getBillingKeyStatus()
            .then((res: { registered: boolean }) => setCardReady(res.registered))
            .catch(() => setCardReady(false))
            .finally(() => setCheckingCard(false));
    }, [open]);

    async function handleStartTrial() {
        setError('');
        setStarting(true);
        try {
            const res = await paymentsAPI.subscribeTrial();
            setStartedUntil(res.subscription.nextBillingAt);
        } catch (e) {
            setError(
                e instanceof Error ? e.message : '체험 시작에 실패했습니다.',
            );
        } finally {
            setStarting(false);
        }
    }

    return (
        <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>신규 가입 혜택 — 비즈니스 멤버십 3개월 무료 체험</DialogTitle>
                    <DialogDescription>
                        {startedUntil
                            ? `체험이 시작되었습니다. ${formatDate(startedUntil)}까지 비즈니스 멤버십 혜택을 무료로 이용하실 수 있어요. 이후 월 ${MEMBERSHIP_PRICES_WON.Business.toLocaleString()}원이 자동 결제됩니다.`
                            : `지금 결제 카드를 등록하면 비즈니스 멤버십(월 ${MEMBERSHIP_PRICES_WON.Business.toLocaleString()}원 상당)을 3개월간 무료로 체험하실 수 있어요. 체험 종료 후에는 등록하신 카드로 자동 결제가 시작됩니다.`}
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4">
                    {startedUntil ? (
                        <Button onClick={onClose} className="w-full">
                            확인
                        </Button>
                    ) : (
                        <>
                            {!checkingCard && !cardReady && (
                                <PaymentCardsPanel
                                    userId={userId}
                                    role={role}
                                    onRegistered={() => setCardReady(true)}
                                />
                            )}

                            {error && (
                                <p className="text-sm text-red-600">{error}</p>
                            )}

                            <div className="flex gap-2">
                                <Button
                                    onClick={handleStartTrial}
                                    disabled={!cardReady || starting || checkingCard}
                                    className="flex-1"
                                >
                                    {starting
                                        ? '체험 시작 중...'
                                        : '3개월 무료 체험 시작하기'}
                                </Button>
                                <Button variant="outline" onClick={onClose}>
                                    나중에 하기
                                </Button>
                            </div>
                        </>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
