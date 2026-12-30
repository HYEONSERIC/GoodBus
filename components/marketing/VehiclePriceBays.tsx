'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { publicAPI, type PublicVehiclePricing } from '@/lib/api';
import { BusLarge, BusMini, BusPremium } from './Illustrations';

const VEHICLES = [
    {
        key: 'large' as const,
        name: '대형버스',
        detail: '29–45명 단체',
        capacity: 45,
        Illustration: BusLarge,
        widthPct: '100%',
    },
    {
        key: 'medium' as const,
        name: '우등버스',
        detail: '19–28명, 넓은 좌석',
        capacity: 28,
        Illustration: BusPremium,
        widthPct: '100%',
    },
    {
        key: 'small' as const,
        name: '미니버스·밴',
        detail: '18명 이하',
        capacity: 18,
        Illustration: BusMini,
        widthPct: '66%',
    },
];

export function VehiclePriceBays() {
    const [pricing, setPricing] = useState<PublicVehiclePricing | null>(null);

    useEffect(() => {
        let cancelled = false;
        publicAPI
            .getVehiclePricing()
            .then((res) => {
                if (!cancelled) setPricing(res.vehiclePricing);
            })
            .catch((error) => {
                console.error('Failed to load vehicle pricing:', error);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    return (
        <div className="mt-11 grid grid-cols-1 border-t-4 border-white sm:grid-cols-3">
            {VEHICLES.map((vehicle) => {
                const price = pricing?.[vehicle.key] ?? null;
                return (
                    <Link
                        key={vehicle.key}
                        href="/quote"
                        className="group flex flex-col border-b-4 border-white px-[18px] pt-[18px] pb-1 text-white transition-colors hover:bg-[#1f56d0] sm:border-b-0 sm:border-l-4 sm:border-white sm:last:border-r-4"
                    >
                        <div className="flex flex-wrap items-end justify-between gap-x-3 gap-y-1.5">
                            <div>
                                <strong className="block text-2xl leading-[1.3] font-extrabold">
                                    {vehicle.name}
                                </strong>
                                <span className="text-[17px]">
                                    {vehicle.detail}
                                </span>
                            </div>
                            <span className="text-lg font-bold whitespace-nowrap">
                                <span className="mr-[3px] text-[56px] leading-[0.9] font-extrabold tracking-tight tabular-nums">
                                    {vehicle.capacity}
                                </span>
                                인승
                            </span>
                        </div>
                        <div className="flex flex-1 items-end justify-center py-5">
                            <vehicle.Illustration
                                className="block h-auto overflow-visible transition-transform duration-300 ease-out group-hover:translate-x-[9px] group-hover:translate-y-1"
                                style={{ width: vehicle.widthPct }}
                            />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                            <span className="text-[17px] font-bold">
                                {pricing === null
                                    ? ' '
                                    : price !== null
                                      ? `${price.toLocaleString('ko-KR')}원부터`
                                      : '지금 첫 요청을 올려보세요'}
                            </span>
                            <span className="flex h-12 items-center rounded-lg bg-white px-5 text-[17px] font-extrabold text-[#1a49b8]">
                                가격비교
                            </span>
                        </div>
                    </Link>
                );
            })}
        </div>
    );
}
