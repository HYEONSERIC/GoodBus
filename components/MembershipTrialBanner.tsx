import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

// 홈페이지 전용 상시 프로모션 배너 — 기사·업체 신규 가입 시 비즈니스 멤버십
// 3개월 무료 체험 혜택을 알린다. 종료일이 없는 상시 혜택이라 카운트다운 등
// 시간 제한 로직은 없다.
export function MembershipTrialBanner() {
    return (
        <Link
            href="/signup-business"
            className="flex w-full items-center justify-center gap-2 bg-[#2563eb] px-4 py-2.5 text-center text-sm font-medium text-white transition hover:bg-[#1d4ed8]"
        >
            <span>
                🚍 버스기사·업체 신규 가입 혜택 — 비즈니스 멤버십 3개월 무료
                체험
            </span>
            <ArrowRight className="size-4 shrink-0" />
        </Link>
    );
}
