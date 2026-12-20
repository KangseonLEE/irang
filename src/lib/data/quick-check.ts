/**
 * 빠른 점검 (Quick Check) — 4문항 자기 점검 모듈
 *
 * Phase 2c (2026-05-15): /match?mode=quick 신규 진입점.
 *
 * 설계 원칙
 *   - 4문항, 단일 선택, 자동 진행 (약 1분)
 *   - 답변 → 페르소나 5종 중 1개 매핑 (PERSONAS 시스템 재사용)
 *   - 결과 화면: 페르소나 카드 1개 + 추천 3장(지역 ranking · 작물 · programs)
 *   - "더 자세히" CTA → /match?mode=assess (정밀 진단 전환)
 *
 */

import {
  Tractor,
  Wallet,
  User,
  Heart,
  Baby,
  Briefcase,
  Sprout,
  Leaf,
  Coins,
  PiggyBank,
} from "lucide-react";

import type { PersonaId } from "@/lib/data/personas";

/* ── 질문 인터페이스 (match-questions 호환) ── */

interface QuickOption {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number }>;
  description?: string;
}

export interface QuickQuestion {
  id: keyof QuickAnswers;
  stepLabel: string;
  title: string;
  subtitle: string;
  options: QuickOption[];
}

/* ── 답변 형식 ── */

export interface QuickAnswers {
  ageGroup?: "youth" | "30s" | "40s" | "50s" | "60plus";
  family?: "alone" | "couple" | "children";
  farming?: "main" | "side" | "none";
  capital?: "low" | "mid" | "high";
}

/* ── 질문 데이터 ── */

export const QUICK_QUESTIONS: QuickQuestion[] = [
  {
    id: "ageGroup",
    stepLabel: "연령",
    title: "연령대를 알려주세요",
    subtitle: "지원사업과 지역을 추천할 때 참고해요.",
    options: [
      { id: "youth", label: "만 34세 이하", icon: Sprout },
      { id: "30s", label: "만 35~39세", icon: Leaf },
      { id: "40s", label: "40대", icon: User },
      { id: "50s", label: "50대", icon: User },
      { id: "60plus", label: "60대 이상", icon: User },
    ],
  },
  {
    id: "family",
    stepLabel: "가족",
    title: "함께 가는 사람이 있나요?",
    subtitle: "정착 지역 선택의 우선순위가 달라져요",
    options: [
      { id: "alone", label: "혼자", icon: User, description: "1인 가구" },
      { id: "couple", label: "부부", icon: Heart, description: "자녀 없음 또는 독립" },
      { id: "children", label: "자녀 동반", icon: Baby, description: "어린 자녀와 함께" },
    ],
  },
  {
    id: "farming",
    stepLabel: "농업",
    title: "농업 비중은 어느 정도일까요?",
    subtitle: "본격 영농이냐 시골 거주냐의 갈림길이에요",
    options: [
      { id: "main", label: "본업으로", icon: Tractor, description: "전업 농업·소득의 주요 원천" },
      { id: "side", label: "부업·취미", icon: Sprout, description: "주말농장·자급자족" },
      { id: "none", label: "안 함", icon: Briefcase, description: "도시 통근 또는 비농업" },
    ],
  },
  {
    id: "capital",
    stepLabel: "자금",
    title: "준비된 자본 규모는?",
    subtitle: "정착·창업 비용 계획에 참고해요",
    options: [
      { id: "low", label: "1억 미만", icon: Wallet, description: "임차·소규모 시작" },
      { id: "mid", label: "1억 이상 3억 미만", icon: Coins, description: "농지와 시설 비용 비교" },
      { id: "high", label: "3억 이상", icon: PiggyBank, description: "시설 농업·창업" },
    ],
  },
];

/* ── 페르소나 매핑 ── */

/**
 * 4문항 답변 → 페르소나 5종 중 1개 매핑
 *
 * 우선순위 (위에서 아래로):
 *   1. farming="main" → 만 39세 이하만 farmYouth, 그 외는 균등 순위와 영농 안내
 *   2. farming="none" → commuter (농업 안 함이 명확한 분리)
 *   3. family="children" → family (자녀 양육 우선)
 *   4. ageGroup="60plus" → elderRural (은퇴 귀촌)
 *   5. 기본값 → balanced
 *
 * 매핑 우선순위 근거:
 *   - 농업 의향이 가장 강한 라이프스타일 분기점
 *   - 자녀 동반은 지역 선택 시 학교·의료 가중치 결정적
 *   - 연령은 농업·자녀가 명확하지 않을 때만 분류 기준
 */
export function mapToPersona(answers: QuickAnswers): PersonaId {
  if (answers.farming === "main") {
    return answers.ageGroup === "youth" || answers.ageGroup === "30s" ? "farmYouth" : "balanced";
  }
  if (answers.farming === "none") return "commuter";
  if (answers.family === "children") return "family";
  if (answers.ageGroup === "60plus") return "elderRural";
  return "balanced";
}

/* ── 추천 deep link 생성 ── */

export interface QuickRecommendation {
  persona: PersonaId;
  rankingUrl: string; // /regions/ranking?persona=...
  cropsUrl: string;   // /crops?persona=...
  programsUrl: string; // /programs?persona=...
}

/**
 * 페르소나 → 3개 추천 deep link 생성
 *
 * 5/13 Phase 6 A안 완료된 persona deep link 시스템 재사용:
 *   - /regions/ranking?persona=family
 *   - /crops?persona=family
 *   - /programs?persona=family
 */
export function buildRecommendations(persona: PersonaId): QuickRecommendation {
  return {
    persona,
    rankingUrl: `/regions/ranking?persona=${persona}`,
    cropsUrl: `/crops?persona=${persona}`,
    programsUrl: `/programs?persona=${persona}`,
  };
}

/* ── 결과 메시지 ── */

export interface QuickResultMessage {
  /** 결과 카드 상단 라벨 */
  eyebrow: string;
  /** 한 줄 요약 */
  title: string;
  /** 한 문단 안내 */
  description: string;
}

const PERSONA_RESULT_MESSAGES: Record<PersonaId, QuickResultMessage> = {
  farmYouth: {
    eyebrow: "추천 방향",
    title: "농업을 본업으로 시작하는 길이 잘 맞아요",
    description:
      "농가 활동과 청년 농촌 정착 지원이 풍부한 지역, 본업으로 도전할 만한 작물, 청년 창업 지원 사업을 우선 보여드릴게요.",
  },
  family: {
    eyebrow: "추천 방향",
    title: "자녀와 함께 정착하는 가족 농촌살이가 잘 어울려요",
    description:
      "학교·의료 인프라가 좋은 지역, 가족 농장으로 키우기 좋은 작물, 가족 단위 지원 사업을 우선 보여드릴게요.",
  },
  elderRural: {
    eyebrow: "추천 방향",
    title: "은퇴 후 한적한 귀촌이 잘 어울려요",
    description:
      "의료 인프라가 안정적이고 인구가 받쳐주는 지역, 텃밭·소규모 농원으로 즐길 작물, 시니어 지원 사업을 우선 보여드릴게요.",
  },
  commuter: {
    eyebrow: "추천 방향",
    title: "농사 외의 일을 이어가는 귀촌을 살펴보세요",
    description:
      "지역의 인구 변화와 의료 여건을 중심으로 살펴보고, 일터와의 거리도 함께 비교해 보세요.",
  },
  balanced: {
    eyebrow: "추천 방향",
    title: "생활 여건과 영농 환경을 함께 비교해 보세요",
    description:
      "인구 추세, 농가 활동, 의료, 학교, 농촌 정착 다섯 항목에 같은 비중을 두고 지역을 비교해요.",
  },
};

export function getResultMessage(persona: PersonaId): QuickResultMessage {
  return PERSONA_RESULT_MESSAGES[persona];
}

/** 전업 영농과 청년 지원 대상 여부를 구분한다. 지역 비교는 기존 다섯 가중치를 그대로 쓴다. */
export function quickResult(answers: QuickAnswers) {
  const persona = mapToPersona(answers);
  const farming = answers.farming === "main" && persona === "balanced";
  const message: QuickResultMessage = farming ? {
    eyebrow: "추천 방향",
    title: "농업을 본업으로 하는 귀농을 살펴보세요",
    description: "정착할 지역의 생활 여건과 농가 활동을 함께 비교하고, 농지 확보와 영농 교육부터 계획해 보세요.",
  } : getResultMessage(persona);
  const capitalHints = {
    low: "임차 비용과 초기 생활비부터 따로 계산해 보세요.",
    mid: "임차와 매입에 드는 초기 비용을 비교해 보세요.",
    high: "매입 후 남길 생활비와 예비비도 함께 계산해 보세요.",
  };
  const capital = QUICK_QUESTIONS.find((q) => q.id === "capital")?.options.find((o) => o.id === answers.capital);
  const capitalHint = capital && answers.capital
    ? `준비 자금 ${capital.label} · ${capitalHints[answers.capital]}`
    : undefined;
  return { persona, farming, message, capitalHint };
}
