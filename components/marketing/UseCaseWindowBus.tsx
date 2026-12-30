import Link from 'next/link';
import styles from './HomeMockup.module.css';
import {
    UseBusDriver,
    UseBusFront,
    UseBusWheel,
    UseCompany,
    UseSchool,
    UseTrip,
    UseWedding,
} from './Illustrations';

const USE_CASES = [
    {
        key: 'wedding',
        title: '결혼식',
        detail: ['하객버스, 웨딩카'],
        Illustration: UseWedding,
    },
    {
        key: 'company',
        title: '회사',
        detail: ['워크샵, 기업행사,', '통근버스 정기운행'],
        Illustration: UseCompany,
    },
    {
        key: 'trip',
        title: '여행과 모임',
        detail: ['단체여행, 산악회,', '골프모임, 동호회'],
        Illustration: UseTrip,
    },
    {
        key: 'school',
        title: '학교',
        detail: ['현장학습, MT,', '학교 행사'],
        Illustration: UseSchool,
    },
];

export function UseCaseWindowBus() {
    return (
        <section
            aria-labelledby="use-title"
            className="overflow-hidden bg-[#eaf1ff] px-6 pt-19 sm:pt-24 lg:pt-27"
        >
            <div className="mx-auto w-full max-w-6xl">
                <h2
                    id="use-title"
                    className="text-2xl leading-tight font-extrabold tracking-tight text-stone-900 sm:text-3xl"
                >
                    이런 날에 부르세요
                </h2>
                <p className="mt-2 text-lg text-[#3b4560]">
                    창문에서 가고 싶은 곳을 고르면 그 용도로 견적을 시작해요.
                </p>

                <div className={styles.busWrap}>
                    <div aria-hidden className={styles.busRoof} />
                    <UseBusFront
                        aria-hidden
                        className={styles.busFrontPanel}
                    />

                    <div className="grid grid-cols-2 gap-x-3.5 gap-y-6 p-4 pt-[22px] md:grid-cols-[repeat(4,minmax(0,1fr))_78px] md:gap-3.5 md:py-[22px] md:pr-0 md:pl-[22px]">
                        {USE_CASES.map((useCase) => (
                            <Link
                                key={useCase.key}
                                href="/quote"
                                className="group block text-stone-900"
                            >
                                <useCase.Illustration
                                    aria-hidden
                                    className="block h-auto w-full rounded-[14px] border-[5px] border-[#16264f]"
                                />
                                <strong className="mt-3.5 block text-xl leading-snug font-extrabold tracking-tight group-hover:text-[#1a49b8] group-hover:underline group-hover:underline-offset-[5px]">
                                    {useCase.title}
                                </strong>
                                <span className="mt-0.5 block text-base leading-relaxed text-[#3b4560]">
                                    {useCase.detail.map((line, i) => (
                                        <span key={line}>
                                            {i > 0 && <br />}
                                            {line}
                                        </span>
                                    ))}
                                </span>
                            </Link>
                        ))}
                        <div
                            aria-hidden
                            className="hidden self-start md:block"
                        >
                            <UseBusDriver className="block h-auto w-full" />
                        </div>
                    </div>

                    <div className="h-2.5 bg-[#2563eb]" />
                    <div className="h-[34px] rounded-bl-xl bg-[#d5dff5]" />

                    <UseBusWheel
                        aria-hidden
                        className={`${styles.busWheel} ${styles.busWheelLeft}`}
                    />
                    <UseBusWheel
                        aria-hidden
                        className={`${styles.busWheel} ${styles.busWheelRight}`}
                    />
                </div>

                <div className={styles.groundStrip} />

                <Link
                    href="/quote"
                    className="mt-5 inline-flex min-h-11 items-center text-[17px] font-bold text-[#1a49b8] underline underline-offset-[5px]"
                >
                    공항, 콘서트, 종교행사 등 다른 용도로 요청하기
                </Link>
            </div>
        </section>
    );
}
