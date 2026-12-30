'use client';

import { useEffect, useState } from 'react';
import { publicAPI, type PublicHomepageStats } from '@/lib/api';

function StatItem({
    label,
    value,
    unit,
}: {
    label: string;
    value?: number | null;
    unit: string;
}) {
    return (
        <div className="flex flex-row flex-wrap items-center justify-between gap-x-3 gap-y-0.5 border-t border-[#93afe9] py-3 sm:flex-col sm:items-start sm:border-t-0 sm:py-0 sm:pt-4 sm:pr-5">
            <dt className="text-[17px] text-[#3b4560]">{label}</dt>
            <dd className="font-bold whitespace-nowrap">
                <span className="text-[32px] font-extrabold tabular-nums text-[#1a49b8]">
                    {value ?? '–'}
                </span>{' '}
                <span className="text-lg">{unit}</span>
            </dd>
        </div>
    );
}

export function HomepageStats() {
    const [stats, setStats] = useState<PublicHomepageStats | null>(null);

    useEffect(() => {
        let cancelled = false;
        publicAPI
            .getHomepageStats()
            .then((res) => {
                if (!cancelled) setStats(res);
            })
            .catch((error) => {
                console.error('Failed to load homepage stats:', error);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const asOfLabel = stats
        ? new Date(stats.asOf)
              .toLocaleDateString('ko-KR', {
                  year: 'numeric',
                  month: '2-digit',
                  day: '2-digit',
              })
              .replace(/\s/g, '')
        : null;

    return (
        <section className="bg-[#d3e1ff] px-6 py-16 sm:py-20">
            <div className="mx-auto w-full max-w-6xl">
                <h2 className="text-2xl leading-snug font-extrabold tracking-tight text-balance text-stone-900 sm:text-3xl">
                    지금까지{' '}
                    <span className="text-[1.5em] font-extrabold tabular-nums whitespace-nowrap text-[#1a49b8]">
                        {(stats?.totalTrips ?? 0).toLocaleString('ko-KR')}
                    </span>
                    번의 여정이
                    <br className="hidden sm:block" /> 버스대절에서
                    출발했습니다
                </h2>
                <dl className="mt-10 grid grid-cols-1 gap-0 sm:grid-cols-[1.25fr_1fr_1fr] sm:border-t-2 sm:border-[#93afe9]">
                    <StatItem
                        label="심사 통과한 기사님·회사"
                        value={stats?.verifiedPartners}
                        unit="곳"
                    />
                    <StatItem
                        label="여정 하나에 도착하는 제안"
                        value={stats?.avgBidsPerTrip}
                        unit="건"
                    />
                    <StatItem
                        label="첫 제안이 오기까지"
                        value={stats?.avgFirstBidMinutes}
                        unit="분"
                    />
                </dl>
                <p className="mt-5 text-[15px] text-[#3b4560]">
                    {asOfLabel ?? ' '} 기준. 제안 수와 시간은 평균입니다.
                </p>
            </div>
        </section>
    );
}
