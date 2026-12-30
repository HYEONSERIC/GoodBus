import Link from 'next/link';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { MembershipTrialBanner } from '@/components/MembershipTrialBanner';
import { HeroClouds, Step1Register, Step2Bids, Step3Depart } from '@/components/marketing/Illustrations';
import { VehiclePriceBays } from '@/components/marketing/VehiclePriceBays';
import { HomepageStats } from '@/components/marketing/HomepageStats';
import { UseCaseWindowBus } from '@/components/marketing/UseCaseWindowBus';
import { LatestReviews } from '@/components/marketing/LatestReviews';
import { BUSINESS_INFO, SITE_NAME, SITE_URL } from '@/lib/siteConfig';

const structuredData = [
    {
        '@context': 'https://schema.org',
        '@type': 'Organization',
        name: BUSINESS_INFO.legalName,
        alternateName: SITE_NAME,
        url: SITE_URL,
        logo: `${SITE_URL}/pic/로고.png`,
        telephone: BUSINESS_INFO.phone,
        email: BUSINESS_INFO.email,
        address: {
            '@type': 'PostalAddress',
            streetAddress: BUSINESS_INFO.address,
            addressCountry: 'KR',
        },
    },
    {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: `${SITE_NAME} | 전세버스 비교 플랫폼`,
        url: SITE_URL,
    },
];

const STEPS = [
    {
        key: 'register',
        Illustration: Step1Register,
        alt: '깃발을 든 사람이 휴대폰 지도에 출발지와 도착지를 올리는 그림',
        title: '어디로 가는지 올려요',
        lines: ['출발지, 목적지, 날짜, 인원만 적으면 돼요.', '등록은 무료예요.'],
    },
    {
        key: 'bids',
        Illustration: Step2Bids,
        alt: '기사 세 명이 48만원, 51만원, 55만원이 적힌 가격표를 들고 있는 그림',
        title: '기사님들이 가격을 들어요',
        lines: ['면허증과 사업자등록증 심사를 거친 기사님과 버스회사만 참여해요.'],
    },
    {
        key: 'depart',
        Illustration: Step3Depart,
        alt: '승객을 태운 버스가 산을 배경으로 출발하는 그림',
        title: '마음에 드는 버스로 출발해요',
        lines: ['가격과 차량을 비교해 하나를 고르면', '예약이 확정돼요.'],
    },
];

export default function Home() {
    return (
        <div className="min-h-screen bg-stone-50 text-stone-900">
            <script
                type="application/ld+json"
                dangerouslySetInnerHTML={{
                    __html: JSON.stringify(structuredData),
                }}
            />
            <MembershipTrialBanner />
            <SiteHeader />

            <main>
                <section
                    className="relative overflow-hidden text-white"
                    style={{
                        background:
                            'linear-gradient(to bottom, #2563eb calc(100% - 190px), #4a7eef calc(100% - 135px), #8fb0f6 calc(100% - 75px), #cfdefd calc(100% - 25px), #eaf1ff 100%)',
                    }}
                >
                    <HeroClouds
                        aria-hidden
                        className="pointer-events-none absolute inset-x-0 bottom-0 h-[170px] w-full"
                    />
                    <div className="relative mx-auto w-full max-w-6xl px-6 pt-8 pb-[190px] sm:pt-11 md:pt-14">
                        <h1 className="text-[30px] leading-[1.25] font-extrabold tracking-tight text-balance sm:text-[36px] md:text-[44px]">
                            차종만 고르세요.
                            <br />
                            가격은 기사님이 먼저 제안합니다.
                        </h1>
                        <p className="mt-3 text-lg">
                            요청은 무료, 마음에 드는 제안이 있을 때만 확정하면
                            됩니다.
                        </p>

                        <VehiclePriceBays />

                        <Link
                            href="/quote"
                            className="mt-5 inline-flex min-h-11 items-center text-[17px] font-bold underline underline-offset-[5px]"
                        >
                            45명이 넘으면 여러 대를 한 번에 요청하세요
                        </Link>
                    </div>
                </section>

                <section className="overflow-hidden bg-[#eaf1ff] px-6 py-10 md:pb-27">
                    <div className="mx-auto w-full max-w-6xl">
                        <h2 className="text-[28px] leading-tight font-extrabold tracking-tight text-stone-900 sm:text-3xl md:text-[36px]">
                            여정을 올리면
                            <br />
                            기사님들이 손을 들어요
                        </h2>
                        <ol className="mt-5 grid grid-cols-1 gap-13 sm:mt-11 md:grid-cols-3 md:gap-0">
                            {STEPS.map((step) => (
                                <li
                                    key={step.key}
                                    className="max-w-[460px] sm:max-w-none"
                                >
                                    <step.Illustration
                                        role="img"
                                        aria-label={step.alt}
                                        className="block h-auto w-full overflow-visible"
                                    />
                                    <div className="pt-[22px] pr-5">
                                        <h3 className="text-xl leading-snug font-extrabold tracking-tight">
                                            {step.title}
                                        </h3>
                                        <p className="mt-1 text-base leading-relaxed text-[#3b4560]">
                                            {step.lines.map((line, i) => (
                                                <span key={line}>
                                                    {i > 0 && <br />}
                                                    {line}
                                                </span>
                                            ))}
                                        </p>
                                    </div>
                                </li>
                            ))}
                        </ol>
                        <p className="mt-8 text-[15px] text-[#3b4560]">
                            그림 속 금액은 예시입니다.
                        </p>
                    </div>
                </section>

                <HomepageStats />

                <UseCaseWindowBus />

                <LatestReviews />

                <section className="bg-[#eaf1ff]">
                    <div className="mx-auto w-full max-w-6xl px-6">
                        <div className="flex flex-wrap items-center justify-between gap-6 border-t border-[#b9c9ec] py-10">
                            <p className="text-[17px] text-stone-900">
                                <strong className="block">
                                    버스기사·버스회사 신규 가입
                                </strong>
                                비즈니스 멤버십 3개월 무료 체험
                            </p>
                            <Link
                                href="/signup-business"
                                className="flex min-h-12 items-center text-[17px] font-bold text-[#1a49b8] underline underline-offset-[5px]"
                            >
                                파트너로 가입하기
                            </Link>
                        </div>
                    </div>
                </section>
            </main>

            <SiteFooter />
        </div>
    );
}
