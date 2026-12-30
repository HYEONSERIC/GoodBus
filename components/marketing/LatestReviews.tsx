'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import styles from './HomeMockup.module.css';
import { publicAPI, type PublicReview } from '@/lib/api';

function formatDate(iso: string) {
    const d = new Date(iso);
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

export function LatestReviews() {
    const [reviews, setReviews] = useState<PublicReview[] | null>(null);
    const rowRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let cancelled = false;
        publicAPI
            .getLatestReviews(10)
            .then((res) => {
                if (!cancelled) setReviews(res.reviews);
            })
            .catch((error) => {
                console.error('Failed to load latest reviews:', error);
                if (!cancelled) setReviews([]);
            });
        return () => {
            cancelled = true;
        };
    }, []);

    if (!reviews || reviews.length === 0) return null;

    const scrollByCards = (direction: number) => {
        rowRef.current?.scrollBy({ left: direction * 320, behavior: 'smooth' });
    };

    return (
        <section
            aria-labelledby="rv-title"
            className="bg-[#eaf1ff] py-19 sm:py-24"
        >
            <div className="mx-auto flex w-full max-w-6xl flex-wrap items-end justify-between gap-5 px-6">
                <h2
                    id="rv-title"
                    className="text-2xl leading-snug font-extrabold tracking-tight text-stone-900 sm:text-[2rem]"
                >
                    먼저 다녀온 분들의 후기
                </h2>
                <div className="flex gap-2">
                    <button
                        type="button"
                        onClick={() => scrollByCards(-1)}
                        aria-label="이전 후기"
                        className="flex size-12 items-center justify-center rounded-lg border-2 border-[#1a49b8] text-[#1a49b8] transition-colors hover:bg-[#1a49b8]/10"
                    >
                        <ChevronLeft className="size-5.5" strokeWidth={2.4} />
                    </button>
                    <button
                        type="button"
                        onClick={() => scrollByCards(1)}
                        aria-label="다음 후기"
                        className="flex size-12 items-center justify-center rounded-lg border-2 border-[#1a49b8] text-[#1a49b8] transition-colors hover:bg-[#1a49b8]/10"
                    >
                        <ChevronRight className="size-5.5" strokeWidth={2.4} />
                    </button>
                </div>
            </div>

            <div
                ref={rowRef}
                role="region"
                aria-label="최신 후기"
                className={`mt-9 overflow-x-auto px-6 pb-1 ${styles.ticketRow}`}
            >
                {/* 카드가 적을 땐 가운데부터 채우고, 많아져서 넘치면 자연스럽게
                    왼쪽부터 스크롤되도록 폭을 콘텐츠 기준(w-fit)으로 두되
                    최소 100%는 보장해 그 안에서 justify-center가 가운데 정렬한다. */}
                <div className="flex w-fit min-w-full justify-center gap-4">
                    {reviews.map((review) => (
                    <article
                        key={review.id}
                        className="flex w-[min(309px,82vw)] shrink-0 flex-col overflow-hidden rounded-lg bg-white"
                    >
                        <div className="px-[22px] pt-5 pb-[18px]">
                            <h3 className="flex items-center gap-1.5 text-[19px] leading-snug font-extrabold">
                                {review.origin}
                                <ArrowRight
                                    aria-hidden
                                    className="size-4 shrink-0 text-[#1a49b8]"
                                />
                                {review.destination}
                            </h3>
                            <div className="text-base text-[#46506a]">
                                {review.vehicleLabel}
                                {review.servicePurpose
                                    ? `, ${review.servicePurpose}`
                                    : ''}
                            </div>
                        </div>
                        <div
                            aria-hidden
                            className={styles.ticketPerforation}
                        >
                            <i />
                            <b />
                            <i />
                        </div>
                        <p className="flex-1 px-[22px] pt-[18px] pb-5 text-[17px] leading-relaxed">
                            {review.comment}
                        </p>
                        <div className="flex justify-between gap-3 px-[22px] pb-5 text-[15px] text-[#46506a]">
                            <span>{review.authorLabel}</span>
                            <span className="tabular-nums">
                                {formatDate(review.createdAt)}
                            </span>
                        </div>
                    </article>
                    ))}
                </div>
            </div>
        </section>
    );
}
