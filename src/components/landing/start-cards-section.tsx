/**
 * StartCardsSection — "이랑에서 할 수 있는 것" 3카드 (2026-09-07 회장 결재, 픽케어 카드 골격 참고)
 *
 * - 카드 전체가 <Link>(버튼 없음, 회장 지시). SSR HTML 에 내부 링크 3개가 항상 남는다.
 * - 데스크탑(768+) 3열 그리드, 모바일은 스와이프 캐러셀(scroll-snap + 위치 점) — 점만 client 상태.
 * - 일러스트: public/landing/personas/*.webp (수채화·흰 배경, 9/6 codex 생성분 재사용).
 * - 지원사업 카드의 숫자는 page.tsx 가 서버에서 집계해 넘긴다(핵심 숫자 + 컨텍스트).
 * - 계측: data-track="start_card:{id}" → LandingClickTracker. 섹션 노출은 ScrollReveal trackId="start_cards".
 */

import { ASSESSMENT_INFO } from "@/lib/diagnosis/assessment-info";
import { DIMENSION_SCORES } from "@/lib/data/dimension-scores";
import { PROGRAMS_DUE_HREF } from "./hero-search-hub";
import { StartCards, type StartCard } from "./start-cards";
import s from "./start-cards-section.module.css";

interface Props {
  /** 지금 신청할 수 있는 지원사업 수(모집중, 공고 미발표 제외) */
  openProgramCount: number;
  /** 7일 내 마감 지원사업 수 */
  dueSoonProgramCount: number;
}

export function StartCardsSection({ openProgramCount, dueSoonProgramCount }: Props) {
  const programDesc =
    openProgramCount > 0
      ? dueSoonProgramCount > 0
        ? `지금 신청할 수 있는 ${openProgramCount}건, 이번 주 마감 ${dueSoonProgramCount}건이에요`
        : `지금 신청할 수 있는 지원사업 ${openProgramCount}건을 마감일과 함께 봐요`
      : "지원사업 공고와 마감일을 한눈에 봐요";

  const cards: StartCard[] = [
    {
      id: "assess",
      // 10/3 회장: 진단 직행 복원 — 모드 선택 화면을 거치지 않고 적합도 진단으로
      href: "/match?mode=assess",
      tag: "적합도 진단",
      title: "나의 정착 준비도는?",
      desc: `${ASSESSMENT_INFO} · 준비 상태와 맞춤 지원을 확인해요`,
      image: "/landing/personas/farm-youth.webp",
      alt: "온실 앞에서 모종 트레이를 든 청년 농부",
    },
    {
      id: "ranking",
      href: "/regions/ranking",
      tag: "맞춤 시군구 찾기",
      title: "어디에 정착할까?",
      // 10/10: "229곳" 하드코딩 → 순위 화면과 같은 배열 길이(인천 개편 뒤 230)
      desc: `자녀·통근·의료 같은 내 조건으로 ${DIMENSION_SCORES.length}곳 순위를 봐요`,
      image: "/landing/personas/commuter.webp",
      alt: "시골 간이역에서 출근 준비 중인 직장인",
    },
    {
      id: "programs",
      // 숫자를 누르면 그 숫자가 나오는 목록으로(10/6 히어로 수치와 같은 원칙) — "지금 신청할 수 있는 N건·이번 주 마감 N건"은
      // 모집중을 마감 가까운 순으로 본 목록이다. 기본 /programs 는 정기 접수·모집예정까지 섞여 건수가 달랐다(10/8: 15건 → 47건).
      // 신청할 수 있는 사업이 없을 땐 빈 목록 대신 전체로
      href: openProgramCount > 0 ? PROGRAMS_DUE_HREF : "/programs",
      tag: "지원사업",
      title: "지금 받을 수 있는 지원은?",
      desc: programDesc,
      image: "/landing/personas/family.webp",
      alt: "텃밭에서 아이와 함께 방울토마토를 따는 젊은 부부",
    },
  ];

  return (
    <section className={s.section} aria-labelledby="start-cards-title">
      <div className={s.head} data-reveal-x="left">
        <h2 id="start-cards-title" className={s.title}>
          어디서부터 시작할까요?
        </h2>
        <p className={s.desc}>세 가지만 해 봐도 내 귀농의 윤곽이 잡혀요</p>
      </div>
      <StartCards cards={cards} />
    </section>
  );
}
