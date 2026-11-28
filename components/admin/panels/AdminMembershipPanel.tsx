'use client';

import { useAdminDashboard } from '@/hooks/useAdminDashboard';
import { Button } from '@/components/ui/button';
import { AdminPanelCard } from '@/components/admin/AdminPanelCard';
import {
    AdminFilterBar,
    AdminFilterField,
    ADMIN_SELECT_CLASS,
} from '@/components/admin/AdminFilterBar';
import { AdminAsyncContent } from '@/components/admin/AdminAsyncContent';
import { AdminStatusBadge, type AdminStatusTone } from '@/components/admin/AdminStatusBadge';
import { adminPersonLabel } from '@/lib/adminPersonLabel';
import { getMembershipDisplayLabel } from '@/lib/membershipPlans';
import type { AdminMembershipSubscriber } from '@/types/admin';

const ENDING_SOON_DAYS = 7;

function formatDate(value: string) {
    return new Date(value).toLocaleDateString('ko-KR');
}

function isSameMonth(value: string, now: Date) {
    const d = new Date(value);
    return (
        d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()
    );
}

function daysUntil(value: string, now: Date) {
    return Math.ceil(
        (new Date(value).getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
    );
}

function isEndingSoon(sub: AdminMembershipSubscriber, now: Date) {
    return (
        sub.isTrial &&
        sub.status === 'active' &&
        daysUntil(sub.nextBillingAt, now) <= ENDING_SOON_DAYS
    );
}

function statusTone(status: AdminMembershipSubscriber['status']): AdminStatusTone {
    if (status === 'active') return 'success';
    if (status === 'past_due') return 'warning';
    return 'neutral';
}

function statusLabel(status: AdminMembershipSubscriber['status']) {
    if (status === 'active') return '이용중';
    if (status === 'past_due') return '결제 실패';
    return '해지';
}

export function AdminMembershipPanel() {
    const {
        membershipSubscribers,
        membershipLoading,
        membershipError,
        membershipPlanFilter,
        setMembershipPlanFilter,
        membershipStatusFilter,
        setMembershipStatusFilter,
        membershipTrialOnly,
        setMembershipTrialOnly,
        membershipEndingSoonOnly,
        setMembershipEndingSoonOnly,
        loadMembershipSubscribers,
    } = useAdminDashboard();

    const now = new Date();
    const total = membershipSubscribers.length;
    const inTrial = membershipSubscribers.filter(
        (s) => s.isTrial && s.status === 'active',
    ).length;
    const paidConverted = membershipSubscribers.filter(
        (s) => !s.isTrial && s.status === 'active',
    ).length;
    const churnedThisMonth = membershipSubscribers.filter(
        (s) =>
            (s.status === 'cancelled' &&
                s.cancelledAt &&
                isSameMonth(s.cancelledAt, now)) ||
            (s.status === 'past_due' && isSameMonth(s.updatedAt, now)),
    ).length;

    const visibleSubscribers = membershipEndingSoonOnly
        ? membershipSubscribers.filter((s) => isEndingSoon(s, now))
        : membershipSubscribers;

    return (
        <AdminPanelCard>
            <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs text-slate-500">총 구독자</p>
                    <p className="text-xl font-semibold text-slate-900">
                        {total}
                    </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs text-slate-500">체험중</p>
                    <p className="text-xl font-semibold text-slate-900">
                        {inTrial}
                    </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs text-slate-500">유료전환</p>
                    <p className="text-xl font-semibold text-slate-900">
                        {paidConverted}
                    </p>
                </div>
                <div className="rounded-lg border border-slate-200 p-3">
                    <p className="text-xs text-slate-500">이번달 이탈</p>
                    <p className="text-xl font-semibold text-slate-900">
                        {churnedThisMonth}
                    </p>
                </div>
            </div>

            <AdminFilterBar>
                <AdminFilterField label="등급">
                    <select
                        className={ADMIN_SELECT_CLASS}
                        value={membershipPlanFilter}
                        onChange={(e) => setMembershipPlanFilter(e.target.value)}
                    >
                        <option value="">전체</option>
                        <option value="Basic">베이직</option>
                        <option value="Plus">플러스</option>
                        <option value="Premium">프리미엄</option>
                        <option value="Business">비즈니스</option>
                    </select>
                </AdminFilterField>
                <AdminFilterField label="상태">
                    <select
                        className={ADMIN_SELECT_CLASS}
                        value={membershipStatusFilter}
                        onChange={(e) =>
                            setMembershipStatusFilter(e.target.value)
                        }
                    >
                        <option value="">전체</option>
                        <option value="active">이용중</option>
                        <option value="past_due">결제 실패</option>
                        <option value="cancelled">해지</option>
                    </select>
                </AdminFilterField>
                <AdminFilterField label="체험 여부">
                    <label className="flex h-9 items-center gap-2 text-sm text-slate-700">
                        <input
                            type="checkbox"
                            checked={membershipTrialOnly}
                            onChange={(e) =>
                                setMembershipTrialOnly(e.target.checked)
                            }
                        />
                        체험중만 보기
                    </label>
                </AdminFilterField>
                <AdminFilterField label="체험 종료">
                    <label className="flex h-9 items-center gap-2 text-sm text-slate-700">
                        <input
                            type="checkbox"
                            checked={membershipEndingSoonOnly}
                            onChange={(e) =>
                                setMembershipEndingSoonOnly(e.target.checked)
                            }
                        />
                        {ENDING_SOON_DAYS}일 이내 임박만
                    </label>
                </AdminFilterField>
                <Button variant="outline" onClick={loadMembershipSubscribers}>
                    새로고침
                </Button>
            </AdminFilterBar>

            <AdminAsyncContent
                loading={membershipLoading}
                error={membershipError}
                onRetry={loadMembershipSubscribers}
                hasData={visibleSubscribers.length > 0}
                empty={!membershipLoading && visibleSubscribers.length === 0}
                emptyMessage="조건에 맞는 구독자가 없습니다."
            >
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="border-b border-slate-200 bg-slate-50 text-left">
                                <th className="py-2.5 pr-4 pl-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    이름
                                </th>
                                <th className="py-2.5 pr-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    역할
                                </th>
                                <th className="py-2.5 pr-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    등급
                                </th>
                                <th className="py-2.5 pr-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    상태
                                </th>
                                <th className="py-2.5 pr-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    체험종료일
                                </th>
                                <th className="py-2.5 pr-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    다음결제일
                                </th>
                                <th className="py-2.5 pr-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
                                    카드등록
                                </th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibleSubscribers.map((sub) => (
                                <tr
                                    key={sub.id}
                                    className={`border-b border-slate-100 last:border-0 ${
                                        isEndingSoon(sub, now)
                                            ? 'bg-amber-50'
                                            : ''
                                    }`}
                                >
                                    <td className="py-3 pr-4 pl-4 text-slate-900">
                                        {adminPersonLabel(sub.user)}
                                    </td>
                                    <td className="py-3 pr-4 text-slate-600">
                                        {sub.user.role}
                                    </td>
                                    <td className="py-3 pr-4 text-slate-600">
                                        {getMembershipDisplayLabel(sub.plan)}
                                    </td>
                                    <td className="py-3 pr-4">
                                        <AdminStatusBadge
                                            tone={statusTone(sub.status)}
                                        >
                                            {sub.isTrial && sub.status === 'active'
                                                ? '체험 중'
                                                : statusLabel(sub.status)}
                                        </AdminStatusBadge>
                                    </td>
                                    <td className="py-3 pr-4 text-slate-500">
                                        {sub.isTrial
                                            ? formatDate(sub.nextBillingAt)
                                            : '-'}
                                    </td>
                                    <td className="py-3 pr-4 text-slate-500">
                                        {formatDate(sub.nextBillingAt)}
                                    </td>
                                    <td className="py-3 pr-4 text-slate-500">
                                        {sub.billingKeyRegistered ? '✓' : '✗'}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </AdminAsyncContent>
        </AdminPanelCard>
    );
}
