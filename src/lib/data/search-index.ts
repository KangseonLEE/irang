import { officialIncomeFigure } from "@/lib/crops/income";
/**
 * 통합 검색 인덱스
 * - 사이트 내 존재하는 모든 데이터를 단일 검색 인덱스로 통합
 * - 클라이언트 사이드 fuzzy-ish 검색 (debounce + prefix match)
 *
 * 번들 최적화:
 * - POPULAR_TAGS는 search-tags.ts(경량 파일)에서 가져와 내부에서만 쓴다
 * - SEARCH_INDEX 빌드를 lazy initialization으로 지연하여
 *   첫 검색 호출 시에만 데이터 참조 → 모듈 그래프는 유지하되 실행 비용 절감
 */

import { ASSESSMENT_INFO } from "@/lib/diagnosis/assessment-info";
import { getChosung, isChosungQuery, matchChosung } from "../chosung";
import { STATIONS } from "./stations";
import { SIGUNGUS, getSigunguById } from "./sigungus";
import { GUS } from "./gus";
import { REGION_REORGANIZATIONS, SIDO_REORGANIZATIONS } from "./region-reorganizations";
import { getProvinceById, PROVINCES } from "./regions";
import { CROPS, CROP_DETAILS } from "./crops";
import { CROP_SIGUNGU_AREAS } from "./crop-sigungu-areas";
import { GU_MAIN_CROPS, MAIN_CROP_RULE, MAIN_CROPS_SKEWED_PROVINCES } from "./sigungu-main-crops";
import { PROGRAMS } from "./programs";
import { deriveStatus, deriveEventStatus } from "@/lib/program-status";
import { EDUCATION_COURSES } from "./education";
import { EVENTS } from "./events";
import { CENTERS } from "./centers";
import { interviews, hasFullStory } from "./landing";
import { GLOSSARY_ENTRIES } from "./glossary";
import { GOV_PROGRAMS } from "./gov-roadmap";
import { THERAPY_TRACKS } from "./therapy";
import { TRACKS } from "./track-compare";
import { LAND_TYPES, ZONING_TYPES, EXTERNAL_LAND_SERVICES } from "./land";
import { PLAN_STEPS } from "./plan";
import { GUIDE_STEP_SUMMARIES } from "./guide-steps";
import { SEARCH_FAQS } from "./search-faq";
import type { EntityPanel } from "./entity-panel";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type SearchItemType =
  | "region"
  | "crop"
  | "program"
  | "education"
  | "event"
  | "guide"
  | "center"
  | "interview"
  | "glossary"
  | "land";

export interface SearchItem {
  type: SearchItemType;
  id: string;
  title: string;
  subtitle: string;
  href: string;
  keywords: string[];
  icon: string;
  badge?: string;
  /** true이면 외부 링크 — target="_blank" + 외부 링크 표시 */
  external?: boolean;
}

import { POPULAR_TAGS } from "./search-tags";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** 문자열을 maxLen 이하로 잘라서 말줄임표 붙이기 */
function truncate(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return text.slice(0, maxLen).trimEnd() + "...";
}

// ---------------------------------------------------------------------------
// Lazy index — 첫 검색 호출 시에만 빌드
// ---------------------------------------------------------------------------

let _searchIndex: SearchItem[] | null = null;

function getSearchIndex(): SearchItem[] {
  if (_searchIndex) return _searchIndex;

  // ── 지역 (기상 관측소) ──
  // 링크는 그 관측소를 고른 지역 비교(기후 탭) — 지역 상세의 "다른 지역과 비교"와 같은 딥링크 (10/6 2차 QA).
  // `/regions?stations=` 는 normalize 308 로 잘렸고(1차), 시·도 상세로 보내면 "제주" 바로 찾은 결과 3장이 모두
  // /regions/jeju 로 가 관측소 카드의 쓸모가 없었다. `/regions/compare` 는 stations(숫자 CSV)를 받는다.
  // 관측소 판정은 href 가 아니라 id(지점번호)로 한다 (components/search/region-lookup `lookupRegionItem`).
  const regionItems: SearchItem[] = STATIONS.map((s) => ({
    type: "region" as const,
    id: s.stnId,
    title: s.name,
    subtitle: truncate(`${s.province} · ${s.description}`, 40),
    href: `/regions/compare?stations=${s.stnId}`,
    keywords: [s.province],
    icon: "\u{1F4CD}", // 📍
  }));

  // ── 지역 (시군구) ──
  // 작물명으로 지역이 걸리는 건 그 작물 재배면적 전국 상위(2025 농림어업총조사, crop-sigungu-areas.ts)인 곳만.
  // 10/10 전엔 손 입력 mainCrops 전부가 키워드라 '쌀' 검색에 지역 135곳이 섞였고, 총조사 기준 mainCrops 를 그대로 넣으면
  // 쌀이 190여 곳 1위라 더 늘어난다 — 작물 검색에서 지역은 '주산지'만 보인다.
  const cropNameById = new Map(CROPS.map((c) => [c.id, c.name]));
  const topProducerCrops = new Map<string, string[]>();
  /** 작물 id → 주산지로 볼 최소 면적(ha) — 1위 면적의 5%, 최소 10ha (감귤: 서귀포 8,911ha 다음이 27ha) */
  const producerFloor = new Map<string, number>();
  for (const [cropId, stat] of Object.entries(CROP_SIGUNGU_AREAS)) {
    const name = cropNameById.get(cropId);
    if (!name) continue;
    const floor = Math.max(MAIN_CROP_RULE.minAreaHa, (stat.top[0]?.area ?? 0) * 0.05);
    producerFloor.set(cropId, floor);
    for (const t of stat.top) {
      // 기준 면적 미만·농가 주소지 쏠림 시·도(서울)는 주산지로 보지 않는다 — 주요 작물과 같은 규칙
      if (t.area < floor) continue;
      const sg = getSigunguById(t.sigunguId);
      if (!sg || MAIN_CROPS_SKEWED_PROVINCES.includes(sg.sidoId)) continue;
      topProducerCrops.set(t.sigunguId, [...(topProducerCrops.get(t.sigunguId) ?? []), name]);
    }
  }
  const sigunguItems: SearchItem[] = SIGUNGUS.map((sg) => {
    const province = getProvinceById(sg.sidoId);
    const provinceName = province?.name ?? "";
    return {
      type: "region" as const,
      id: `${sg.sidoId}-${sg.id}`,
      title: sg.name,
      subtitle: truncate(`${provinceName} · ${sg.description}`, 45),
      href: `/regions/${sg.sidoId}/${sg.id}`,
      keywords: [sg.shortName, provinceName, ...(topProducerCrops.get(sg.id) ?? []), ...sg.highlights],
      icon: "\u{1F3E1}", // 🏡
    };
  });

  // ── 지역 (구) ──
  const guItems: SearchItem[] = GUS.map((g) => {
    const province = getProvinceById(g.sidoId);
    const provinceName = province?.name ?? "";
    const sigungu = getSigunguById(g.parentSigunguId);
    const sigunguName = sigungu?.name ?? "";
    return {
      type: "region" as const,
      id: `${g.sidoId}-${g.parentSigunguId}-${g.id}`,
      title: `${sigunguName} ${g.name}`,
      subtitle: truncate(`${provinceName} · ${g.description}`, 45),
      href: `/regions/${g.sidoId}/${g.parentSigunguId}/${g.id}`,
      // 약칭 + 구가 정식 이름과 다르면 별칭으로 — "합포구"·"회원구"(마산합포구·마산회원구). 행정구역 이름은 낱말
      // 첫머리에서만 맞추므로(nameLike) 별칭이 없으면 0건이다(10/8 2차 QA)
      keywords: [
        g.shortName,
        ...(!g.shortName.endsWith("구") && `${g.shortName}구` !== g.name ? [`${g.shortName}구`] : []),
        sigunguName,
        provinceName,
        // 구는 그 구의 주요 작물 중 위 주산지 최소 면적을 넘는 것만(작물 주산지 순위 표는 시·군·구 단위)
        ...(GU_MAIN_CROPS[g.id] ?? [])
          .filter((e) => e.areaHa >= (producerFloor.get(e.cropId) ?? Infinity))
          .map((e) => e.crop),
        ...g.highlights,
      ],
      icon: "\u{1F3E1}", // 🏡
    };
  });

  // ── 작물 ──
  const cropItems: SearchItem[] = CROPS.map((c) => ({
    type: "crop" as const,
    id: c.id,
    title: c.name,
    subtitle: truncate(c.description, 50),
    href: `/crops/${c.id}`,
    keywords: [c.category, c.difficulty],
    icon: c.emoji,
    badge: c.category,
  }));

  // ── 지원사업 (모집중 + 모집예정만 — 마감 항목 제외) ──
  const programItems: SearchItem[] = PROGRAMS
    .map((p) => ({ ...p, status: deriveStatus(p.applicationStart, p.applicationEnd) }))
    .filter((p) => p.status !== "마감")
    .map((p) => ({
      type: "program" as const,
      id: p.id,
      title: p.title,
      subtitle: truncate(p.summary, 50),
      href: `/programs/${p.id}`,
      keywords: [p.region, p.supportType, ...p.relatedCrops],
      icon: "\u{1F4CB}", // 📋
      badge: p.status,
    }));

  // ── 교육 ──
  // 배지는 접수 기간에서 파생한다 (10/6 QA Q1-F1) — 정적 status 는 손으로 적은 값이라 접수가 끝나도 "모집중"으로 남는다
  const educationItems: SearchItem[] = EDUCATION_COURSES.map((e) => ({
    type: "education" as const,
    id: e.id,
    title: e.title,
    subtitle: truncate(e.description, 50),
    href: `/education/${e.id}`,
    keywords: [e.region, e.type, e.level, e.organization],
    icon: "\u{1F393}", // 🎓
    badge: deriveStatus(e.applicationStart, e.applicationEnd),
  }));

  // ── 체험·행사 ──
  const eventItems: SearchItem[] = EVENTS.map((e) => ({
    type: "event" as const,
    id: e.id,
    title: e.title,
    subtitle: truncate(e.description, 50),
    href: `/events/${e.id}`,
    keywords: [e.region, e.type, e.organization, e.target],
    icon: "\u{1F389}", // 🎉
    badge: deriveEventStatus(e),
  }));

  // ── 지자체 센터 ──
  const centerItems: SearchItem[] = CENTERS.map((c) => ({
    type: "center" as const,
    id: c.id,
    title: c.name,
    subtitle: truncate(
      [c.sido, c.sigungu, c.phone].filter(Boolean).join(" · "),
      50,
    ),
    href: `/regions/centers?q=${encodeURIComponent(c.sigungu ?? c.sido)}`,
    keywords: [
      c.sido,
      c.sigungu ?? "",
      c.sidoSlug,
      c.sigunguSlug ?? "",
      "센터",
      "귀농귀촌",
      "상담",
      c.phone ?? "",
    ].filter(Boolean),
    icon: "\u{1F3DB}\u{FE0F}", // 🏛️
    badge: c.category === "sido" ? "광역" : "시·군",
  }));

  // ── 인터뷰 ──
  // 본문 동의자는 내부 상세 페이지, 미동의자는 원문 기사 외부 링크
  const interviewItems: SearchItem[] = interviews.map((iv) => {
    const isInternal = hasFullStory(iv);
    return {
      type: "interview" as const,
      id: iv.id,
      title: `${iv.name} — ${iv.crop}`,
      subtitle: isInternal
        ? truncate(iv.quote, 50)
        : `${iv.sourceName} 원문 기사`,
      href: isInternal ? `/interviews/${iv.id}` : iv.sourceUrl,
      external: !isInternal,
      keywords: [
        iv.name,
        iv.region,
        iv.crop,
        iv.prevJob,
        iv.currentJob,
        iv.sourceName,
        "인터뷰",
        "정착자",
        "이야기",
      ],
      icon: "\u{1F464}", // 👤
    };
  });

  // ── 용어집 ──
  const glossaryCategoryKo: Record<string, string> = {
    cultivation: "재배",
    soil: "토양·비료",
    pest: "병해충",
    certification: "제도·인증",
    economy: "경영",
    unit: "단위",
    settlement: "귀농귀촌",
  };
  const glossaryItems: SearchItem[] = GLOSSARY_ENTRIES.map((g) => ({
    type: "glossary" as const,
    id: g.slug,
    title: g.term,
    subtitle: truncate(g.shortDesc, 50),
    href: `/glossary#${g.slug}`,
    keywords: [
      ...(g.aliases ?? []),
      g.category,
      ...(g.related ?? []),
      "용어",
      "뜻",
    ],
    icon: "\u{1F4D6}", // 📖
    badge: glossaryCategoryKo[g.category] ?? g.category,
  }));

  // ── 정부사업 로드맵 (5대 사업) ──
  const govProgramItems: SearchItem[] = GOV_PROGRAMS.map((gp) => ({
    type: "guide" as const,
    id: `gov-${gp.id}`,
    title: gp.name,
    subtitle: truncate(gp.summary, 50),
    href: `/programs/roadmap?tab=${gp.id}`,
    keywords: [
      gp.shortName,
      gp.agency,
      gp.supportType,
      gp.targetAudience,
      "정부사업",
      "보조금",
      "융자",
      "신청",
      "절차",
    ],
    icon: "\u{1F3DB}\u{FE0F}", // 🏛️
  }));

  // ── 치유·사회적 농업 ──
  const therapyItems: SearchItem[] = THERAPY_TRACKS.map((t) => ({
    type: "guide" as const,
    id: `therapy-${t.id}`,
    title: t.title,
    subtitle: truncate(t.subtitle, 50),
    href: `/education/therapy#${t.id}`,
    keywords: ["치유", "사회적농업", "치유농업", "치유농장", "자격증"],
    icon: "\u{2764}\u{FE0F}", // ❤️
  }));

  // ── 귀농·귀산촌 비교 트랙 ──
  const trackItems: SearchItem[] = TRACKS.map((t) => ({
    type: "guide" as const,
    id: `track-${t.id}`,
    title: t.name,
    subtitle: truncate(`${t.shortName} · ${t.agency}`, 50),
    href: "/guide/track-compare",
    keywords: [
      "귀농",
      "귀산촌",
      "비교",
      "영농",
      "임업",
      t.agency,
      t.shortName,
    ],
    icon: "\u{1F500}", // 🔀
  }));

  // ── 농지 유형 ──
  const landItems: SearchItem[] = LAND_TYPES.map((l) => ({
    type: "land" as const,
    id: `land-${l.id}`,
    title: l.name,
    subtitle: truncate(l.description, 50),
    href: `/guide#step-4`,
    keywords: [
      l.shortName,
      l.farmingRelevance,
      "농지",
      "토지",
      "지목",
      "땅",
    ],
    icon: l.icon,
  }));

  // ── 용도지역 ──
  const zoningItems: SearchItem[] = ZONING_TYPES.map((z) => ({
    type: "land" as const,
    id: `zoning-${z.id}`,
    title: z.name,
    subtitle: truncate(z.farmingDescription, 50),
    href: `/guide#step-4`,
    keywords: ["용도지역", "건축", "토지이용", "농지", z.buildingEase],
    icon: "\u{1F3D7}\u{FE0F}", // 🏗️
  }));

  // ── 농지 관련 외부 서비스 ──
  const landServiceItems: SearchItem[] = EXTERNAL_LAND_SERVICES.map((ls, i) => ({
    type: "land" as const,
    id: `land-svc-${i}`,
    title: ls.name,
    subtitle: truncate(ls.description, 50),
    href: ls.url,
    keywords: ["농지", "토지", "부동산", "매물", ...(ls.keywords ?? [])],
    icon: ls.icon,
    external: true,
  }));

  // ── 귀농 5단계 로드맵 (각 단계) ──
  const guideStepItems: SearchItem[] = GUIDE_STEP_SUMMARIES.map((gs) => ({
    type: "guide" as const,
    id: `step-${gs.step}`,
    title: `${gs.step}단계: ${gs.title}`,
    subtitle: truncate(gs.cost.amount ? `${gs.period} · ${gs.cost.amount}` : gs.period, 50),
    href: `/guide#step-${gs.step}`,
    keywords: [
      gs.title,
      "로드맵",
      "단계",
      "가이드",
      "준비",
    ],
    icon: "\u{1F4CB}", // 📋
  }));

  // ── 실행 계획 (plan steps) ──
  const planItems: SearchItem[] = PLAN_STEPS.map((ps) => ({
    type: "guide" as const,
    id: `plan-${ps.id}`,
    title: `${ps.step}단계: ${ps.title}`,
    subtitle: truncate(ps.description, 50),
    href: `/guide#step-${Math.min(ps.step, 5)}`,
    keywords: [
      "실행계획",
      "체크리스트",
      ps.shortTitle,
      ...ps.checklist.map((c) => c.label),
    ].slice(0, 10),
    icon: "\u{2705}", // ✅
  }));

  // ── 정적 가이드 페이지 ──
  const staticGuideItems: SearchItem[] = [
    {
      type: "guide",
      id: "costs",
      title: "정착 비용 가이드",
      subtitle: "연령·작물별 초기 투자금 분석 & 지원금",
      href: "/costs",
      keywords: ["비용", "투자금", "자금", "돈", "얼마", "예산", "생활비", "주거비", "영농비", "절감", "시뮬레이션"],
      icon: "\u{1F4B0}", // 💰
    },
    {
      type: "guide",
      id: "gov-roadmap-page",
      title: "정부사업 진입 가이드",
      subtitle: "5대 핵심 정부사업 신청 절차 안내",
      href: "/programs/roadmap",
      keywords: ["정부사업", "신청", "절차", "자격", "서류", "보조금", "융자", "청년창업농", "농지은행", "귀산촌", "로드맵"],
      icon: "\u{1F3DB}\u{FE0F}", // 🏛️
    },
    {
      type: "guide",
      id: "guide-5step",
      title: "귀농 5단계 로드맵",
      subtitle: "준비부터 정착까지 체크리스트 가이드",
      href: "/guide",
      keywords: ["가이드", "로드맵", "5단계", "준비", "프로세스", "체크리스트", "순서", "과정", "절차", "정보탐색", "교육이수", "지역선정", "영농시작", "정착"],
      icon: "\u{1F4CB}", // 📋
    },
    {
      type: "guide",
      id: "stats-population",
      title: "귀농·귀촌 인구 통계",
      subtitle: "10년 추이 데이터 & 원인 분석",
      href: "/stats?tab=farming",
      keywords: ["통계", "인구", "추이", "트렌드", "데이터", "현황", "몇명", "증가", "감소"],
      icon: "\u{1F4CA}", // 📊
    },
    {
      type: "guide",
      id: "stats-satisfaction",
      title: "정착 만족도 통계",
      subtitle: "정착자 생활 만족도 조사 결과",
      href: "/stats?tab=farming",
      keywords: ["만족도", "만족", "통계", "조사", "생활", "후회"],
      icon: "\u{1F4CA}", // 📊
    },
    {
      type: "guide",
      id: "stats-youth",
      title: "청년 농촌 정착 통계",
      subtitle: "청년층 귀농 현황 & 지원 정책",
      href: "/stats?tab=youth",
      keywords: ["청년", "청년귀농", "통계", "MZ", "20대", "30대"],
      icon: "\u{1F4CA}", // 📊
    },
    {
      type: "guide",
      id: "glossary-page",
      title: "농업 용어집",
      subtitle: "처음 만나는 농업 용어 해설",
      href: "/glossary",
      keywords: ["용어", "사전", "뜻", "의미", "설명", "농업용어", "재배", "토양", "비료", "병해충"],
      icon: "\u{1F4D6}", // 📖
    },
    {
      type: "guide",
      id: "match",
      title: "농촌 정착 적합도 진단",
      subtitle: "나에게 맞는 농촌 정착 지역 · 작물 추천",
      href: "/match",
      keywords: ["진단", "유형", "테스트", "추천", "맞춤", "적합", "나에게맞는", "어디", "뭐가좋을까"],
      icon: "\u{1F50D}", // 🔍
    },
    {
      type: "guide",
      id: "assess",
      title: "농촌 정착 적합도 진단",
      subtitle: `${ASSESSMENT_INFO} · 나의 정착 준비도 확인`,
      // `/assess` 는 이리로 넘기기만 하는 페이지라 한 홉을 줄인다 (10/6 QA Q2-X5)
      href: "/match?mode=assess",
      keywords: ["적합도", "진단", "테스트", "준비도", "체크", "평가", "점수"],
      icon: "\u{1F4DD}", // 📝
    },
    {
      type: "guide",
      id: "shelter",
      title: "농촌체류형 쉼터",
      subtitle: "33㎡ 임시 주거 설치 가이드",
      href: "/guide/shelter",
      keywords: ["쉼터", "체류형", "주거", "임시주거", "농막", "숙소", "집", "주택", "33"],
      icon: "\u{1F3E0}", // 🏠
    },
    {
      type: "guide",
      id: "track-compare-page",
      title: "귀농·귀산촌 비교",
      subtitle: "영농 vs 임업 추진체계 비교",
      href: "/guide/track-compare",
      keywords: ["귀농", "귀산촌", "비교", "영농", "임업", "차이", "산림"],
      icon: "\u{1F500}", // 🔀
    },
    {
      type: "guide",
      id: "centers-page",
      title: "지자체 귀농지원센터",
      subtitle: "전국 광역·시·군 센터 연락처 안내",
      href: "/regions/centers",
      keywords: ["센터", "지자체", "상담", "연락처", "전화", "귀농귀촌지원센터"],
      icon: "\u{1F3DB}\u{FE0F}", // 🏛️
    },
    {
      type: "guide",
      id: "regions-compare",
      title: "지역 비교",
      subtitle: "최대 3개 지역 비교 분석",
      href: "/regions/compare",
      keywords: ["비교", "지역비교", "기후", "인구", "의료", "학교"],
      icon: "\u{1F4CA}", // 📊
    },
    {
      type: "guide",
      id: "regions-ranking",
      title: "차원별 점수 랭킹",
      subtitle: "전국 시군구를 5가지 차원으로 비교",
      href: "/regions/ranking",
      keywords: ["랭킹", "차원별", "비교", "농가", "의료", "학교", "귀농", "인구"],
      icon: "\u{1F3C6}", // 🏆
    },
    {
      type: "guide",
      id: "crops-compare",
      title: "작물 비교",
      subtitle: "최대 3종 작물 비교",
      href: "/crops/compare",
      keywords: ["비교", "작물비교", "수익", "난이도"],
      icon: "\u{1F33F}", // 🌿
    },
    // ── 기획 기사형 가이드 (guides/*) ──
    {
      type: "guide",
      id: "guides-preparation",
      title: "정착 준비 순서",
      subtitle: "5단계 체크리스트로 정리하는 준비 순서",
      href: "/guides/preparation",
      keywords: ["준비", "순서", "체크리스트", "시작", "처음", "입문"],
      icon: "\u{1F4CB}", // 📋
    },
    {
      type: "guide",
      id: "guides-beginner-crops",
      title: "초보 추천 작물 TOP 5",
      subtitle: "난이도 낮은 작물로 시작하기",
      href: "/guides/beginner-crops",
      keywords: ["초보", "추천", "작물", "쉬운", "입문", "난이도", "TOP5"],
      icon: "\u{1F331}", // 🌱
    },
    {
      type: "guide",
      id: "guides-budget-50s",
      title: "50대 정착 자본 가이드",
      subtitle: "현실적인 비용 설계와 절감 전략",
      href: "/guides/budget-50s",
      keywords: ["50대", "자본", "비용", "예산", "시니어", "은퇴", "노후"],
      icon: "\u{1F4B0}", // 💰
    },
    {
      type: "guide",
      id: "guides-failure-cases",
      title: "정착 실패 사례",
      subtitle: "실패에서 배우는 준비의 핵심",
      href: "/guides/failure-cases",
      keywords: ["실패", "사례", "주의", "실수", "함정", "위험", "후회"],
      icon: "\u{26A0}\u{FE0F}", // ⚠️
    },
    {
      type: "guide",
      id: "guides-solo-farming",
      title: "1인 농촌 정착 가이드",
      subtitle: "혼자서도 가능한 귀농 전략",
      href: "/guides/solo-farming",
      keywords: ["1인", "혼자", "솔로", "독립", "단독", "싱글"],
      icon: "\u{1F464}", // 👤
    },
    {
      type: "guide",
      id: "education-therapy-page",
      title: "치유·사회적 농업",
      subtitle: "다른 귀농 모델 탐색",
      href: "/education/therapy",
      keywords: ["치유", "치유농업", "사회적농업", "치유농장", "자격증", "힐링"],
      icon: "\u{2764}\u{FE0F}", // ❤️
    },
    {
      type: "guide",
      id: "interviews-page",
      title: "정착 이야기",
      subtitle: "실제 정착 인터뷰 모음",
      href: "/interviews",
      keywords: ["인터뷰", "이야기", "사례", "경험", "후기", "선배"],
      icon: "\u{1F4AC}", // 💬
    },
  ];

  _searchIndex = [
    ...regionItems,
    ...sigunguItems,
    ...guItems,
    ...cropItems,
    ...programItems,
    ...educationItems,
    ...eventItems,
    ...centerItems,
    ...interviewItems,
    ...glossaryItems,
    ...govProgramItems,
    ...therapyItems,
    ...trackItems,
    ...landItems,
    ...zoningItems,
    ...landServiceItems,
    ...guideStepItems,
    ...planItems,
    ...staticGuideItems,
  ];

  return _searchIndex;
}

// ---------------------------------------------------------------------------
// 동의어 사전 (Synonym Dictionary)
// ---------------------------------------------------------------------------

/**
 * 사용자가 입력할 수 있는 다양한 표현을 정규화된 검색어로 매핑합니다.
 * key: 사용자 입력 (축약어, 구어체, 유의어)
 * value: 실제 검색에 사용할 정규화된 검색어 배열
 */
const SYNONYMS: Record<string, string[]> = {
  // ── 지역 약칭 / 별칭 ──
  "경기": ["경기도"],
  "강원": ["강원특별자치도", "강원도"],
  "충북": ["충청북도"],
  "충남": ["충청남도"],
  "전북": ["전라북도", "전북특별자치도"],
  "전남": ["전라남도"],
  "경북": ["경상북도"],
  "경남": ["경상남도"],
  "제주": ["제주특별자치도"],

  // ── 작물 관련 ── (작물명 → 카테고리(식량·과수·특용) 확장은 9/23 제거: "포도"에 사과·배·감귤 등
  //    같은 카테고리 작물 20종이, "스마트팜"→"기술"은 농업기술원·센터 44건이 무관 결과로 섞였다)
  "사과": ["사과"],
  "딸기": ["딸기"],
  "고추": ["고추"],
  "벼": ["쌀", "벼"],
  "쌀": ["쌀", "벼"],
  "감자": ["감자"],
  "포도": ["포도"],
  "감귤": ["감귤", "귤"],
  "귤": ["감귤", "귤"],
  "인삼": ["인삼"],
  // 한 글자 "삼"은 단어 경계로만 맞추므로(10/6) 인삼 뜻을 동의어로 잇는다 — 삼척·삼계탕 같은 부분 일치 없이
  "삼": ["인삼", "산양삼", "장뇌삼"],
  "녹차": ["녹차"],
  "약초": ["약용작물", "특용"],

  // ── 구어체 / 의도 기반 ──
  "보조금": ["지원", "보조금", "융자", "지원금"],
  "지원금": ["지원", "보조금", "지원금"],
  "돈": ["비용", "자금", "투자금", "예산"],
  "얼마": ["비용", "자금", "투자금"],
  "시작": ["준비", "로드맵", "가이드"],
  "처음": ["초보", "경험 없음", "가이드", "준비"],
  "초보": ["초보", "쉬움", "경험 없음"],
  "입문": ["초보", "가이드", "교육"],
  "배우고": ["교육", "학습", "과정"],
  "배우기": ["교육", "학습", "과정"],
  "교육": ["교육", "학습", "과정"],
  "신청": ["신청", "접수", "모집"],
  "접수": ["신청", "접수", "모집"],

  // ── 카테고리 매핑 ──
  "채소류": ["채소"],
  // 딸기·수박·참외는 통계 분류상 채소(과채류, 10/11)지만 사람들은 '과일'로 찾는다
  "과일": ["과수", "딸기", "수박", "참외"],
  "과일류": ["과수", "딸기", "수박", "참외"],
  "과채류": ["딸기", "수박", "참외", "토마토", "오이", "호박", "가지", "파프리카"],
  "특작": ["특용"],
  "특용작물": ["특용"],
  "식량작물": ["식량"],

  // ── 스마트팜 관련 ──
  "스마트팜": ["스마트팜", "ICT"],
  "ict": ["스마트팜", "ICT"],
  "기술농업": ["스마트팜", "ICT"],

  // ── 정책/제도 ──
  "청년농": ["청년", "청년농업인"],
  "청년농업": ["청년", "청년농업인", "청년창업농"],
  "창업": ["청년창업농", "창업"],
  "농지": ["농지", "농지은행", "토지", "땅"],
  "귀촌": ["귀촌", "귀농"],
  "전원": ["귀촌", "전원생활"],
  "은퇴": ["귀촌", "전원생활", "시니어"],
  "땅": ["농지", "토지", "땅", "지목"],
  // 색인에 '주말농장'이 없어 "주말농장"·"상록 주말농장"이 0건이었다(10/8 2차 QA) — 같은 뜻의 텃밭으로 잇는다
  "주말농장": ["주말농장", "텃밭"],
  // 붙여 쓴 시설 자금 검색어가 0건이었다(9/29 "시설투자") — 띄어 쓰면 시설현대화·시설원예 사업이 나온다(10/13)
  "시설투자": ["시설", "시설현대화", "시설원예"],
  "시설자금": ["시설", "시설현대화", "시설원예"],
  "시설지원": ["시설", "시설현대화", "시설원예"],
  "시설비": ["시설", "시설현대화", "시설원예"],
  "집": ["주택", "주거", "쉼터", "농막"],
  "주택": ["주택", "주거", "쉼터"],
  "농막": ["농막", "쉼터", "체류형", "임시주거"],

  // ── 센터/상담 ──
  "상담": ["상담", "센터", "지원센터"],
  "센터": ["센터", "귀농귀촌", "지원센터"],
  "전화": ["전화", "연락처", "상담"],

  // ── 인터뷰/후기 ──
  "후기": ["인터뷰", "이야기", "후기", "경험"],
  "경험": ["인터뷰", "이야기", "경험", "사례"],
  "선배": ["인터뷰", "정착자"],

  // ── 용어 ──
  "용어": ["용어", "뜻", "사전"],
  "뜻": ["용어", "뜻", "의미"],

  // ── 실패/위험 ──
  "실패": ["실패", "주의", "위험", "사례"],
  "후회": ["후회", "실패", "만족도"],
  "주의": ["주의", "실패", "위험"],
};

/**
 * 검색어를 동의어 사전을 사용해 확장합니다.
 * 원래 검색어 + 동의어 배열을 합쳐 반환합니다.
 */
function expandWithSynonyms(term: string): string[] {
  const synonyms = SYNONYMS[term];
  if (synonyms) {
    return [term, ...synonyms];
  }
  return [term];
}

// ---------------------------------------------------------------------------
// 기본 형태소 처리 (Basic Morpheme Processing)
// ---------------------------------------------------------------------------

/** 한국어 조사/어미 패턴 (가장 흔한 것들) */
const KOREAN_SUFFIXES = /(?:은|는|이|가|을|를|에|의|로|으로|에서|도|만|부터|까지|랑|하고|와|과|이랑)$/;

/**
 * 조사 제거를 건너뛰는 실재 이름 — 작물·시·도·시·군·구.
 * "오이"의 "이", "완도"의 "도", "경기"의 "기"는 조사가 아니라 이름의 일부다.
 */
const ENTITY_NAME_SET: Set<string> = new Set([
  ...CROPS.map((c) => c.name.toLowerCase()),
  ...PROVINCES.flatMap((p) => [p.shortName.toLowerCase(), p.name.toLowerCase()]),
  ...SIGUNGUS.flatMap((s) => [s.shortName.toLowerCase(), s.name.toLowerCase()]),
]);

/**
 * 검색어에서 한국어 조사를 제거하여 어간을 추출.
 * 9/23 사고: "오이" → "오" 로 깎여 오산시·오미자·오프라인·오대쌀·오금옥이 전부 "오이" 결과에 섞였다
 * (회장 "지역·지자체·용어·교육이 왜 나오는지 모르겠다"). 어간은 2자 이상일 때만 인정하고,
 * 실재 이름(작물·지역)은 아예 건드리지 않는다.
 */
function removeKoreanSuffix(term: string): string {
  if (term.length <= 2) return term;
  if (ENTITY_NAME_SET.has(term)) return term;
  const stripped = term.replace(KOREAN_SUFFIXES, "");
  // 어간이 1자로 줄면 한 글자 부분 매칭이 전 인덱스를 긁는다 — 원래 term 유지
  return stripped.length >= 2 ? stripped : term;
}

// ---------------------------------------------------------------------------
// 작물명 prefix 자동 공백 삽입 (Crop-name prefix splitter)
// ---------------------------------------------------------------------------
// 한국어 사용자는 "사과 재배지" / "사과재배지" 둘 다 자연스럽게 입력하지만
// tokenization은 공백 기반이라 후자는 "사과재배지" 단일 토큰으로 매칭이 좁아짐.
//   "사과 재배지" → 130건 (사과 OR 재배지)
//   "사과재배지"  → 3건   (substring 매칭만)
// CROPS 49종 prefix를 길이 내림차순 greedy로 검사하여 자동 분리.
// 조사(는/을/를/의 등)만 남는 경우는 removeKoreanSuffix가 처리하도록 skip.

const PARTICLE_ONLY = /^(?:은|는|이|가|을|를|에|의|로|으로|에서|도|만|부터|까지|랑|하고|와|과|이랑)$/;

const CROP_NAMES_BY_LENGTH_DESC: string[] = (() => {
  const names = CROPS.map((c) => c.name.toLowerCase());
  return Array.from(new Set(names)).sort((a, b) => b.length - a.length);
})();

/** 작물명 정확 매치 판별용 Set — prefix 자동 분리에서 정확 작물명은 제외 */
const CROP_NAME_SET = new Set(CROP_NAMES_BY_LENGTH_DESC);

/**
 * 작물명 뒤에 붙어도 농사 맥락으로 읽히는 한 글자 — "사과밭"·"고추묘"·"배추값"·"딸기철"·"고구마순"·"호박씨".
 * 이때만 "사과 밭"으로 나눈다. 나뉜 한 글자는 단어 경계로만 맞으므로(scoreItemRawSingleChar) 와일드카드가 되지 않는다.
 */
const CROP_CONTEXT_ONE_CHAR = new Set(["밭", "묘", "순", "값", "철", "씨"]);

/**
 * 테마 접두어 — "귀농교육"처럼 붙여 쓴 복합어를 "귀농 교육"으로 분리해
 * 복합 쿼리 OR 매칭을 타게 한다. (단일 토큰이면 교육 강좌 제목에 "귀농교육"
 * 연속 문자열이 없어 0점 매칭되던 사고. 6/19 회장 발견)
 * 길이 내림차순 — 긴 접두어 우선("스마트팜" before "귀농").
 */
const THEME_PREFIXES: string[] = ["스마트팜", "귀농", "귀촌", "농촌"].sort(
  (a, b) => b.length - a.length,
);

/**
 * 단일 term이 entity 정확명 매치 시 해당 카드를 hoist.
 *
 * 범위 (5/22 회장 결재 A안):
 *   - 작물 (CROPS.name)
 *   - 시도 (PROVINCES.shortName / PROVINCES.name) — 인덱스에 SearchItem 없어 동적 생성
 *   - 시군구·구 (인덱스 region.title)
 *   - 지원사업 (인덱스 program.title)
 *
 * 동음이의어("중구" 등)는 모두 hoist. seen Set으로 중복 제거.
 */
function findExactMatchHoists(
  term: string,
  index: SearchItem[],
): SearchItem[] {
  const out: SearchItem[] = [];
  const seen = new Set<string>();
  const push = (item: SearchItem) => {
    if (!seen.has(item.id)) {
      seen.add(item.id);
      out.push(item);
    }
  };

  // 시도 — shortName 또는 name 정확 매치. 동적 SearchItem 생성 (인덱스에 미포함).
  for (const prov of PROVINCES) {
    if (
      prov.shortName.toLowerCase() === term ||
      prov.name.toLowerCase() === term
    ) {
      push({
        type: "region",
        id: `province-${prov.id}`,
        title: prov.shortName,
        subtitle: `${prov.name} 종합 정보 — 시군구·기후·작물·정착 데이터`,
        href: `/regions/${prov.id}`,
        keywords: [prov.shortName, prov.name],
        icon: "\u{1F4CD}", // 📍
      });
    }
  }

  // 작물 — CROPS.name 정확 매치
  for (const item of index) {
    if (item.type === "crop" && item.title.toLowerCase() === term) {
      push(item);
    }
  }

  // 시군구·구 — 인덱스 region.title 정확 매치 (동음이의 다수 가능)
  for (const item of index) {
    if (item.type === "region" && item.title.toLowerCase() === term) {
      push(item);
    }
  }

  // 지원사업 — 인덱스 program.title 정확 매치
  for (const item of index) {
    if (item.type === "program" && item.title.toLowerCase() === term) {
      push(item);
    }
  }

  return out;
}

/** 작물 이름 → 인덱스의 작물 카드 (이름 순서 유지, 없는 이름은 건너뜀) */
function cropCardsByName(names: string[], index: SearchItem[]): SearchItem[] {
  const out: SearchItem[] = [];
  for (const name of names) {
    const crop = CROPS.find((c) => c.name === name);
    const card = crop ? index.find((it) => it.type === "crop" && it.id === crop.id) : undefined;
    if (card) out.push(card);
  }
  return out;
}

function injectCropPrefixSpace(q: string): string {
  if (q.length < 2 || /\s/.test(q)) return q;
  // q 자체가 정확한 작물명이면 분리 금지.
  //   "감귤"은 작물 "감"(감)으로 시작하므로 분리 규칙에 걸리면 "감 귤"이 되어
  //   단일어 정확 hoist 분기를 못 타고 복합 쿼리로 빠진다. (감귤 카드가 밀림)
  if (CROP_NAME_SET.has(q)) return q;
  // 실재 지역·작물 이름은 분리 금지 — "무주"·"무안"이 "무 주"·"무 안"으로 갈려 184건이 나오던 9/23 사고
  if (ENTITY_NAME_SET.has(q)) return q;
  // 알려진 품종 복합어도 분리 금지 — "오이고추"(고추 품종)가 "오이 고추"로 갈려 오이가 서던 10/6 2차 실측.
  // 한 낱말로 두면 단일어 경로에서 그 작물(고추)로 안내된다. "대추토마토"(토마토)도 같은 결.
  if (varietyCropOf(q)) return q;
  for (const cropName of CROP_NAMES_BY_LENGTH_DESC) {
    // 1자 작물(무·감·배·밤·쌀·콩)은 접두 분리하지 않는다 — "배송"→"배 송"(217건)·"감나무"→"감 나무"(91건)처럼
    // 한 글자가 와일드카드가 된다. 1자 작물의 복합어는 결과 0건 → 끝글자 규칙(getNoResultSuggestions)이 받는다.
    if (cropName.length < 2) continue;
    if (q.length > cropName.length && q.startsWith(cropName)) {
      const rest = q.slice(cropName.length);
      // 나머지가 1자면 분리하지 않는다 (10/6 QA Q4-W6) — "사과문"·"고추장"이 "사과 문"·"고추 장"으로 갈려
      // 한 글자가 독립 검색어가 되고(87건·195건), 앞의 작물명이 직답(작물 hoist·재배 FAQ)으로 올라갔다.
      // 테마 접두어 분리와 같은 기준. 예외는 농사 맥락의 알려진 한 글자("사과밭"·"고추묘")뿐.
      // 조사 단독("사과는")도 여기서 걸러져 removeKoreanSuffix 가 처리한다.
      if (rest.length < 2 && !CROP_CONTEXT_ONE_CHAR.has(rest)) return q;
      if (PARTICLE_ONLY.test(rest)) return q;
      return `${cropName} ${rest}`;
    }
  }
  // 테마 접두어 분리 — "귀농교육" → "귀농 교육". rest 2자 이상일 때만 분리해
  // "귀농인"(rest "인")·"귀촌살이"처럼 한 단어인 케이스 오분리를 막는다.
  for (const prefix of THEME_PREFIXES) {
    if (q.length > prefix.length && q.startsWith(prefix)) {
      const rest = q.slice(prefix.length);
      if (rest.length < 2 || PARTICLE_ONLY.test(rest)) return q;
      return `${prefix} ${rest}`;
    }
  }
  return q;
}

// ---------------------------------------------------------------------------
// Relevance scoring
// ---------------------------------------------------------------------------

/** 타입별 가중치 — 가이드/지역은 일반 검색에서 우선 노출 */
const TYPE_WEIGHT: Record<SearchItemType, number> = {
  guide: 1.2,
  region: 1.1,
  crop: 1.0,
  program: 1.0,
  center: 1.0,
  interview: 0.95,
  education: 0.95,
  event: 0.9,
  glossary: 0.85,
  land: 0.9,
};

/**
 * 단일 검색어에 대한 개별 항목의 관련도 점수 산출.
 *
 * | 우선순위 | 매칭 유형            | 점수 |
 * |---------|---------------------|------|
 * | 1       | 제목 완전 일치        | 100  |
 * | 2       | 제목이 검색어로 시작   | 80   |
 * | 3       | 제목에 검색어 포함     | 60   |
 * | 4       | 배지(카테고리) 일치    | 40   |
 * | 5       | 키워드 완전 일치       | 35   |
 * | 6       | 키워드 부분 일치       | 25   |
 * | 7       | 부제목에 검색어 포함   | 15   |
 *
 * 동의어 확장: 원본 term 외에 동의어로도 매칭 시도, 최고 점수 사용
 * 타입 가중치: guide/region 타입에 약간의 부스트
 */
function scoreItem(item: SearchItem, term: string): number {
  // ── 초성 검색 분기 ──
  if (isChosungQuery(term)) {
    const score = scoreItemChosung(item, term);
    return Math.round(score * (TYPE_WEIGHT[item.type] ?? 1.0));
  }

  // 타입 가중치 적용
  return Math.round(bestRawScore(item, term) * (TYPE_WEIGHT[item.type] ?? 1.0));
}

/** 동의어·형태소 확장 뒤 가중치 없는 최고 점수 (초성 검색 제외) */
function bestRawScore(item: SearchItem, term: string): number {
  // 동의어 확장 + 형태소 처리
  const stemmed = removeKoreanSuffix(term);
  const typedIsPlace = isPlaceName(term) || isPlaceName(stemmed);
  const expandedTerms = new Set(
    [
      ...expandWithSynonyms(term),
      ...(stemmed !== term ? expandWithSynonyms(stemmed) : []),
    ].filter(
      // 장소가 아닌 말의 동의어가 지명과 같으면 버린다 (10/6 QA Q4 동음) — "돈"→"예산"(budget)이 예산군·예산군청을 끌어왔다.
      // "충북"→"충청북도"처럼 친 말 자체가 지명이면 그대로 쓴다.
      (t) => t === term || t === stemmed || typedIsPlace || !isPlaceName(t),
    ),
  );

  let bestScore = 0;

  for (const t of expandedTerms) {
    const score = scoreItemRaw(item, t);
    if (score > bestScore) bestScore = score;
  }

  return bestScore;
}

/**
 * 초성 검색 전용 스코어링.
 * 제목 초성 완전 일치 → 100, 시작 일치 → 80, 포함 → 60,
 * 키워드 초성 매칭 → 35, 부제목 초성 매칭 → 15.
 */
function scoreItemChosung(item: SearchItem, chosungQuery: string): number {
  const titleChosung = getChosung(item.title);

  if (titleChosung === chosungQuery) return 100;
  if (titleChosung.startsWith(chosungQuery)) return 80;
  if (titleChosung.includes(chosungQuery)) return 60;
  // 초성 검색의 keyword/subtitle 매칭은 광범위 false positive 위험. 보수적으로 유지.
  if (item.keywords.some((kw) => matchChosung(kw, chosungQuery))) return 35;
  if (matchChosung(item.subtitle, chosungQuery)) return 15;

  return 0;
}

/**
 * 일반 단어(stopword) — keywords/subtitle 부분 매칭 시 노이즈 유발하는 흔한 용어.
 * 이 단어들이 검색어로 들어오면:
 *  - title 매칭(=, startsWith, includes)은 그대로 살림 (페이지 자체가 의미 있는 결과)
 *  - badge·keywords 완전 일치도 살림 (정확 매칭은 의미 있음)
 *  - keywords 부분 매칭(25) / subtitle 부분 매칭(15) 은 차단 (광범위 노이즈 제거)
 *
 * 검증: SIGUNGUS/CROPS 데이터 분석 결과 — 41~146건 등장
 *   "지역" 41건, "농업" 146건, "도시" 114건, "재배" 48건, "귀농" 29건, "체험" 24건
 */
const GENERIC_TERMS = new Set([
  "지역", "농업", "도시", "재배", "귀농", "체험",
  "정보", "찾기", "맞춤", "농촌", "교육", "지원",
]);

/**
 * 단어 경계 — 공백과 목록·괄호 구두점. "고랭지 무·배추"는 [고랭지, 무, 배추], "배동주 — 친환경"은 [배동주, 친환경].
 * 한 글자 검색어는 이 경계로 자른 **낱말 전체**와만 맞춘다(아래 scoreItemRawSingleChar).
 */
const WORD_SPLIT = /[\s·•,、/()[\]{}「」『』<>〈〉《》"'‘’“”:;!?.~+&|=—–-]+/;

function wordsOf(text: string): string[] {
  return text.toLowerCase().split(WORD_SPLIT).filter(Boolean);
}

/**
 * 한 글자 검색어 전용 점수 (10/6 QA Q4-W7) — 정확 일치와 단어 경계만.
 * "배"가 배추·배동주·재배(용어 배지)·배송을, "감"이 감자·감귤·체험(배지)을, "무"가 무주·무안·무농약을
 * 부분 문자열로 긁어 배 169건 중 142건·감 85건 중 69건·무 31건 중 18건이 그 단어가 아니었다.
 * 9/23 원칙 "한 글자는 와일드카드가 아니다"를 점수 단계에서 마무리한다(앞서 어간·접두 분리·FAQ 역포함에 적용).
 */
function scoreItemRawSingleChar(item: SearchItem, term: string): number {
  if (item.title.toLowerCase() === term) return 100;
  if (wordsOf(item.title).includes(term)) return 60;
  if (item.badge?.toLowerCase() === term) return 40;
  if (item.keywords.some((kw) => kw.toLowerCase() === term)) return 35;
  if (item.keywords.some((kw) => wordsOf(kw).includes(term))) return 25;
  if (wordsOf(item.subtitle).includes(term)) return 15;
  return 0;
}

/** 검색어 상한 — 문장형 질문도 100자·20낱말이면 충분하다 */
const SEARCH_MAX_CHARS = 100;
const SEARCH_MAX_TERMS = 20;

/** 행정구역 종류를 뜻하는 말 — 이름 끝에 붙어 쓰이므로 낱말 첫머리 규칙(nameLike)을 걸지 않는다 */
const ADMIN_KIND_TERMS: ReadonlySet<string> = new Set(["광역시", "특별시", "특례시", "특별자치시"]);

/** 순수 매칭 점수 (가중치 없이) */
function scoreItemRaw(item: SearchItem, term: string): number {
  if (term.length === 1) return scoreItemRawSingleChar(item, term);

  const t = item.title.toLowerCase();
  const isGeneric = GENERIC_TERMS.has(term);

  if (t === term) return 100;
  // 행정구역 이름(○○구·○○군·○○시)은 지역·센터 항목의 낱말 첫머리에서만 — "북구"가 "천안시 서북구"에, "대구"가
  // "해운대구"·"해운대구청"에, "양구"가 "계양구"에, "양주시"가 "남양주시"에, "인구"가 "용인시 처인구"에 낱말 중간으로
  // 붙었다(10/7, 학교 수 '동구 → 남동구'와 같은 결함). 제목·키워드·부제 모두. "양구"→양구군·"남구"→포항시 남구처럼
  // 낱말 첫머리 일치는 그대로. 행정구역 종류를 뜻하는 말(광역시·특례시 등)은 이름 뒤에 붙는 게 정상이라 빼고 종전대로
  // ("광역시"가 62 → 0건, "특례시"가 수원·용인·창원특례시청을 잃었다 — 10/8 2차 QA)
  const nameLike =
    (item.type === "region" || item.type === "center") &&
    /[구군시]$/.test(term) &&
    term.length >= 2 &&
    !ADMIN_KIND_TERMS.has(term);
  const atWordStart = (s: string) => wordsOf(s).some((w) => w.startsWith(term));
  if (nameLike) {
    if (t.startsWith(term)) return 80;
    if (atWordStart(t)) return 60;
    // 앞에 두 글자 이상이 붙은 3자 이상 이름 — "합포구"·"회원구"(마산합포구·마산회원구). 두 글자 이름("대구"→해운대구)·
    // 한 글자 조각 뒤("북구"→서북구·"양주시"→남양주시)는 여기 안 걸린다
    if (term.length >= 3 && wordsOf(t).some((w) => w.length - term.length >= 2 && w.endsWith(term))) return 60;
  } else {
    if (t.startsWith(term)) return 80;
    if (t.includes(term)) return 60;
  }
  if (item.badge?.toLowerCase().includes(term)) return 40;
  if (item.keywords.some((kw) => kw.toLowerCase() === term)) return 35;
  // GENERIC_TERMS는 keywords/subtitle 부분 매칭 차단 — 광범위 노이즈 제거
  if (isGeneric) return 0;
  // 작물명을 검색할 때 용어의 별칭은 정확 일치로만 (10/6 QA Q4 동음) — "가지"(작물)에 전정(별칭 "가지치기")·
  // 도장지("웃자란 가지")가, "체리"에 방울토마토("체리토마토")가, "쌀"에 메밀("메밀쌀")이 붙었다.
  // 별칭 안에 작물명이 들어 있는 건 다른 뜻의 낱말이다. 설명문 일치(15)는 그대로 둔다 — "완도 딸기"의 런너·고설재배처럼
  // 작물 뜻으로 쓰인 경우가 대부분이고, 단일어 정확 검색에서는 관련도 하한선이 이미 거른다.
  const aliasPartialOk = !(item.type === "glossary" && CROP_NAME_SET.has(term));
  // 동음 작물명은 설명문에서 거의 다른 뜻이다 — "가지"는 나뭇가지(전정·도장지·결과지)·"여러 가지"(간작·혼작·이모작·
  // "다섯 가지 맛" 오미자)로 쓰여, 연관 검색어 "가지 난이도·소득·재배지"에 그 용어들이 줄줄이 섰다(10/6 QA Q4 동음).
  // 설명문 일치는 끄고, 키워드는 낱말 단위로만. 가지(작물) 항목은 제목·작물 키워드 정확 일치로 이미 잡힌다.
  const homonym = HOMONYM_CROP_NAMES.has(term);
  if (
    aliasPartialOk &&
    item.keywords.some((kw) =>
      homonym ? wordsOf(kw).includes(term) : nameLike ? atWordStart(kw) : kw.toLowerCase().includes(term),
    )
  ) {
    return 25;
  }
  if (!homonym && (nameLike ? atWordStart(item.subtitle) : item.subtitle.toLowerCase().includes(term))) return 15;

  return 0;
}

/** 작물명이면서 농업 글에서 다른 뜻으로 흔히 쓰이는 말 — 설명문 부분 일치를 하지 않는다 */
const HOMONYM_CROP_NAMES = new Set(["가지"]);

/** 복합 쿼리 (여러 단어)용 — 각 단어별 최고 점수 합산 + 매칭 단어 수 보너스 */
/** 부제 부분 매칭만으로 얻을 수 있는 최대 점수 (15 × 최대 타입 가중치 1.2 = 18) */
const SUBTITLE_ONLY_MAX = 18;

/** 단어의 구체성 등급 — 시·군·구(3) > 작물·기타 특정어(2) > 시·도(1) > 일반어(0) */
function termSpecificity(term: string): 0 | 1 | 2 | 3 {
  const t = removeKoreanSuffix(term);
  if (GENERIC_TERMS.has(t)) return 0;
  if (SIGUNGU_NAME_SET.has(t)) return 3;
  if (PROVINCE_NAME_SET.has(t) || PROVINCE_NAME_SET.has(term)) return 1;
  return 2;
}
const PROVINCE_NAME_SET = new Set(PROVINCES.flatMap((p) => [p.shortName.toLowerCase(), p.name.toLowerCase()]));
const SIGUNGU_NAME_SET = new Set(SIGUNGUS.flatMap((s) => [s.shortName.toLowerCase(), s.name.toLowerCase()]));

/** 시·도·시·군·구 이름(정식·약칭)인가 */
function isPlaceName(word: string): boolean {
  return PROVINCE_NAME_SET.has(word) || SIGUNGU_NAME_SET.has(word);
}

/** 시 아래 구 항목인가 (/regions/시도/시/구) */
function isGuItem(item: SearchItem): boolean {
  return item.type === "region" && item.href.split("/").length === 5;
}

/**
 * 일상어와 같은 구 이름 줄기(gus.ts shortName) — 여러 낱말 검색에서 구가 이 줄기 하나로만 맞았고, 못 맞춘 다른 낱말이
 * 색인 어디에도 없는 말이면 그 구를 뺀다. "대한독립 만세"에 만세구, "회원 가입"에 마산회원구, "청원 게시판"에 청원구,
 * "동안 미인"에 동안구, "단원 김홍도"에 단원구가 1위로 섰다(10/7 독립 QA) — 대한독립·가입·게시판·미인·김홍도는 색인에
 * 없는 말이다. 다른 낱말이 색인에 있는 말이면 지명으로 쓴 검색이라 남긴다: "수지 텃밭"·"청원 농지"·"수지 귀촌"·
 * "상록 주말농장"(10/8 2차 QA — 처음엔 '다른 낱말도 그 구가 맞춰야'로 걸어 이런 검색 832개에서 구 카드가 빠졌다).
 * 지명으로만 쓰이는 줄기(분당·동탄·처인·기흥…)는 넣지 않는다 — 시·군·구 "가평 펜션"처럼 구 카드가 선다.
 * 정식 이름("만세구 농지")·시 이름과 함께("화성 만세")·작물로 맞은 구("쌀 수익")·단독("만세")은 그대로.
 */
const GU_STEMS_COMMON_WORDS: ReadonlySet<string> = new Set([
  "만세", "회원", "청원", "동안", "단원", "수지", "수정", "상당", "상록", "서원", "동남", "서북", "장안", "중원", "성산", "효행",
]);

/** 구가 그 이름의 일상어 줄기로만 맞았나 — "회원"이 "창원시 마산회원구"에 */
function isCommonWordGuStemHit(item: SearchItem, term: string): boolean {
  const stem = GU_STEMS_COMMON_WORDS.has(term) ? term : removeKoreanSuffix(term);
  if (!GU_STEMS_COMMON_WORDS.has(stem)) return false;
  return (item.title.split(" ").pop() ?? "").includes(stem);
}

/**
 * 지명과 함께 쓰면 그 지역을 찾는 말 — 영농·주거·땅·생활 인프라. 일상어 구 이름 줄기(GU_STEMS_COMMON_WORDS)로만 맞은
 * 구는 못 맞춘 다른 낱말이 이 말이거나(이 말로 시작해 뒤에 두 글자 이상, 또는 이 말로 끝나는 붙여 쓴 말), 실재
 * 지명·작물 이름일 때만 남긴다. FAQ·동의어 사전의 메타어(신청·결과·후기·비교·마감…)와 색인 제목 부분 일치는 치지
 * 않는다 — 10/8 3차 QA: 그 판정이 "회원 모집"·"청원 마감"·"상당 기간"을 지명 검색으로 받아 구 카드를 1위로 다시
 * 세웠고, '감'·'밤'·'가지'로 끝나는 말(자신감·오늘밤·여러가지)과 '이사회'까지 받았다.
 */
const PLACE_CONTEXT_WORDS: ReadonlySet<string> = new Set([
  // 영농
  "귀농", "귀촌", "귀산촌", "농사", "농업", "농지", "농가", "농장", "영농", "텃밭", "주말농장", "과수원", "비닐하우스",
  "스마트팜", "재배", "작물", "농작물", "축사", "체험", "귀농교육",
  // 주거·땅
  "주택", "전원주택", "전원생활", "농막", "빈집", "아파트", "빌라", "땅값", "집값", "시세", "실거래가", "공시지가", "매물",
  "임대", "분양", "토지", "부동산",
  // 생활 인프라
  "날씨", "기후", "병원", "의료", "학교", "교통", "일자리", "직장", "마트", "맛집", "인구", "생활비", "정착", "이사", "이주",
  // 행정·지원·사람 ('시청'은 보기, '도청'은 엿듣기 뜻이 있어 넣지 않는다)
  "구청", "주민센터", "행정복지센터", "농업기술센터", "지원사업", "지원금", "보조금", "융자", "청년", "청년농", "귀농인", "귀촌인",
  "도시농업",
]);

/** 붙여 쓴 말의 끝으로 인정하는 작물 — 두 글자 이상(동음 '가지' 제외)과 '쌀'(생명쌀·이천쌀). 감·밤·무·배·콩은 자신감·오늘밤처럼 다른 말 */
const PLACE_CONTEXT_CROP_SUFFIXES: string[] = CROP_NAMES_BY_LENGTH_DESC.filter(
  (c) => (c.length >= 2 && !HOMONYM_CROP_NAMES.has(c)) || c === "쌀",
);

function isPlaceContextWord(term: string): boolean {
  const w = removeKoreanSuffix(term);
  if (PLACE_CONTEXT_WORDS.has(term) || PLACE_CONTEXT_WORDS.has(w) || ENTITY_NAME_SET.has(term) || ENTITY_NAME_SET.has(w)) return true;
  for (const v of PLACE_CONTEXT_WORDS) {
    if (w.length - v.length >= 2 && w.startsWith(v)) return true; // 텃밭분양·이사비용 (이사회는 아님)
    if (v !== "이사" && w.length > v.length && w.endsWith(v)) return true; // 도시텃밭·시골집값·동물병원 (대표이사는 아님)
  }
  return PLACE_CONTEXT_CROP_SUFFIXES.some((c) => w.length - c.length >= (c === "쌀" ? 2 : 1) && w.endsWith(c)); // 생명쌀·꿀사과
}

function scoreItemMulti(item: SearchItem, terms: string[]): number {
  let total = 0;
  let matched = 0;
  let bestMatchedSpecificity: 0 | 1 | 2 | 3 = 0;
  const spec = terms.map(termSpecificity);
  const hasSpecific = spec.some((s) => s > 0);
  const hasSigungu = spec.some((s) => s === 3);
  const missedSpecific: string[] = [];
  let onlyCommonWordGuStem = isGuItem(item);
  for (let i = 0; i < terms.length; i++) {
    const s = scoreItem(item, terms[i]);
    if (s > 0) {
      total += s;
      matched++;
      if (spec[i] > bestMatchedSpecificity) bestMatchedSpecificity = spec[i];
      if (onlyCommonWordGuStem && !isCommonWordGuStemHit(item, terms[i])) onlyCommonWordGuStem = false;
    } else if (spec[i] > 0) {
      missedSpecific.push(terms[i]);
    }
  }
  // 일상어 줄기로만 맞은 구는, 못 맞춘 낱말이 지역을 찾는 말이 아니면 뺀다 (GU_STEMS_COMMON_WORDS·isPlaceContextWord)
  if (onlyCommonWordGuStem && matched > 0 && missedSpecific.some((t) => !isPlaceContextWord(t))) return 0;
  // 특정어(전남·오이)가 있는 검색에서 일반어(귀농·재배)만 맞은 항목은 제외 — "전남 귀농"에 귀농 가이드 110건,
  // "오이 재배"에 남의 작물 재배 가이드가 OR 로 섞이던 9/23 감사 결함. 전부 일반어인 검색("귀농 교육")은 종전대로.
  if (hasSpecific && bestMatchedSpecificity === 0) return 0;
  // 시·군·구가 있는 검색에서 시·도만 맞은 항목은 제외 — "충북 서산"에 충주·제천 등 충북 15건,
  // "경기도 가평"에 수원·성남 등 경기 50건이 OR 로 따라오던 결함. 작물 등 다른 특정어가 맞은 항목은 유지("완도 딸기"의 딸기 카드).
  if (hasSigungu && bestMatchedSpecificity === 1) return 0;
  // 여러 단어가 동시 매칭되면 보너스 (예: "전남 딸기" 둘 다 매칭 > 하나만)
  return matched > 0 ? total + matched * 10 : 0;
}

// ---------------------------------------------------------------------------
// Search function
// ---------------------------------------------------------------------------

/**
 * 검색 결과 중 제목이 쿼리와 정확히 일치하는 항목이 있는지 확인.
 * (대소문자 무시, 양쪽 공백 제거)
 */
export function hasExactMatch(query: string, results: SearchItem[]): boolean {
  const q = query.trim().toLowerCase();
  if (q.length === 0) return false;
  return results.some((r) => r.title.toLowerCase() === q);
}

/**
 * 통합 검색 (드롭다운용) — 최대 10개 반환, 타입별 최대 3개.
 * 관련도 순으로 섹션 순서가 동적 결정됨.
 *   예: "사과" → 작물 섹션 먼저, "전남" → 지역 섹션 먼저
 */
export function searchItems(query: string): SearchItem[] {
  const all = searchAll(query);

  // 결과 순서에서 섹션 순서 도출 (가장 관련도 높은 타입이 먼저)
  const sectionOrder: SearchItemType[] = [];
  const seen = new Set<SearchItemType>();
  for (const item of all) {
    if (!seen.has(item.type)) {
      seen.add(item.type);
      sectionOrder.push(item.type);
    }
  }

  // 타입별 최대 3개 수집
  const byType: Partial<Record<SearchItemType, SearchItem[]>> = {};
  for (const item of all) {
    const arr = byType[item.type] ??= [];
    if (arr.length < 3) {
      arr.push(item);
    }
  }

  // 관련도 기반 섹션 순서로 결과 조합
  const results: SearchItem[] = [];
  for (const type of sectionOrder) {
    results.push(...(byType[type] ?? []));
  }

  return results.slice(0, 12);
}

/** searchAllGrouped 반환형 — 고정 블록(pinned)과 관련도 정렬 목록(rest) */
export interface GroupedSearchResults {
  /**
   * 관련도 정렬 앞에 고정으로 붙는 블록. 읍·면·동 안내 → 정확 일치 hoist →
   * 작물 context 딥링크 → FAQ → region×crop 합성 카드 순서.
   * 타입별 섹션으로 나누면 안 되는 "이 검색에 대한 직답" 묶음이다.
   */
  pinned: SearchItem[];
  /** 점수 내림차순 일반 결과 */
  rest: SearchItem[];
}

/**
 * 통합 검색 (결과 페이지용) — 고정 블록과 일반 결과를 나눠서 반환.
 *
 * `searchAll` 은 이 함수의 `[...pinned, ...rest]` 를 돌려주는 얇은 래퍼다.
 * 매칭·점수·하한선 계산은 전부 여기 그대로 있고, 달라진 건 **반환 모양뿐**.
 * 결과 화면이 "직답 블록"과 "타입별 섹션"을 다르게 그리려면 이 경계가 필요하다.
 *
 * 복합 쿼리 지원:
 *   "전남 딸기" → "전남" OR "딸기" 로 분리, 관련도 합산 정렬
 */
export function searchAllGrouped(query: string): GroupedSearchResults {
  // 길이·낱말 수 상한 — 주소창의 q 는 길이 제한이 없어 낱말 2,000개 입력이 탭을 3초 멈췄다(10/8 3차 QA)
  const q0 = query.trim().toLowerCase().slice(0, SEARCH_MAX_CHARS);
  if (q0.length === 0) return { pinned: [], rest: [] };
  // 작물명 prefix 자동 공백 — "사과재배지" → "사과 재배지"
  const q = injectCropPrefixSpace(q0);

  const terms = q.split(/\s+/).filter(Boolean).slice(0, SEARCH_MAX_TERMS);
  if (terms.length === 0) return { pinned: [], rest: [] };

  // 읍·면·동 안내 — 시드 매칭 시 최상단에 노출 (동음이의어는 다수 항목)
  // 복합 쿼리("울산 서생")는 첫 단어로만 매칭 — 단일 단어 검색이 일반적
  // 옛 이름('인천 중구', '경북 군위군')은 검색어 전체로 — 새 지역 안내를 읍·면·동 안내보다 먼저
  const hintPrefix = [...matchFormerNameHints(q), ...matchSubRegionHints(terms[0] ?? q)];

  // FAQ 매칭 — 질문형 쿼리를 FAQ 패턴과 비교하여 상위에 삽입
  const faqResults = matchFaqs(q, q0);

  const index = getSearchIndex();

  if (terms.length === 1) {
    const term = terms[0];

    // 단일 term이 entity 정확명 매치 시 해당 카드를 최상단으로 hoist.
    // (5/22 회장 요청 — FAQ guide 카드가 무관하게 1위로 박히던 동작 변경.
    // 범위: 작물 + 시도 + 시군구 + 구 + 지원사업.)
    const hoisted = findExactMatchHoists(term, index);
    const hoistedIds = new Set(hoisted.map((i) => i.id));

    const scored = index
      .filter((item) => !hoistedIds.has(item.id))
      .map((item) => ({ item, score: scoreItem(item, term) }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score);
    // 관련도 하한선 (2026-09-23): 정확 일치(hoist 또는 제목 완전 일치 100점)가 있는 검색에서는
    // 부제(subtitle) 부분 매칭만으로 들어온 항목(15점 × 타입 가중치 ≤ 18)을 뺀다.
    // "사과"에 망고(설명문 "사과의 6배")·"오이"에 과채류(예시 나열)가 같은 목록에 서던 결함.
    const hasExact = hoisted.length > 0 || (scored[0]?.score ?? 0) >= 100;
    const results = (hasExact ? scored.filter(({ score }) => score > SUBTITLE_ONLY_MAX) : scored)
      .map(({ item }) => item);
    const rest = dropGuidesShownByFaq(results, faqResults);

    // 품종·산지 복합어("청양고추"·"청송사과")는 그 작물을 뜻한다 (10/6 2차 QA). 다른 결과(청양군 카드)가 있으면
    // 결과 화면의 자동 대체(0건일 때만)가 돌지 않아 작물 정보가 통째로 빠졌다 → 작물 카드를 직답으로 함께 놓는다.
    // 다른 결과가 없으면 비워 둔다 — 자동 대체가 작물 결과 전체 + 안내 한 줄로 받는다("꽈리고추" → 고추).
    // 그 작물 카드 자신(설명문에 "대추토마토"가 든 토마토 카드)은 "다른 결과"로 세지 않는다.
    const varietyCrop = varietyCropOf(term);
    const varietyCards = varietyCrop ? cropCardsByName([varietyCrop], index) : [];
    const varietyKeys = new Set(varietyCards.map((i) => `${i.type}-${i.id}`));
    const restOut = varietyKeys.size ? rest.filter((it) => !varietyKeys.has(`${it.type}-${it.id}`)) : rest;
    const othersFound = hintPrefix.length + hoisted.length + faqResults.length + restOut.length > 0;

    return {
      pinned: [...hintPrefix, ...hoisted, ...(othersFound ? varietyCards : []), ...faqResults],
      rest: restOut,
    };
  }

  // 복합 쿼리: OR 매칭 + 관련도 합산 정렬
  // 인텐트 감지 — region-crop 조합이면 합성 결과를 상위에 삽입
  const intent = detectIntent(q);

  const scored = index
    .map((item) => {
      let score = scoreItemMulti(item, terms);
      // region-crop 인텐트 보너스: 해당 작물 아이템의 키워드에 지역이 포함되면 +50
      if (intent.type === "region-crop" && score > 0) {
        if (
          item.type === "crop" &&
          item.title === intent.crop
        ) {
          score += 50;
        }
        if (
          item.type === "region" &&
          (item.title.includes(intent.region) ||
            item.keywords.some((kw) => kw.includes(intent.region)))
        ) {
          score += 30;
        }
      }
      return { item, score };
    })
    .filter(({ score }) => score > 0)
    .sort((a, b) => b.score - a.score)
    .map(({ item }) => item);

  // region-crop 인텐트일 때 합성 결과 아이템을 최상위에 삽입.
  // (기존에는 scored.unshift 였다 — pinned 로 옮겨도 최종 연결 순서는 동일하다)
  const syntheticPrefix: SearchItem[] = [];
  if (intent.type === "region-crop") {
    const province = PROVINCES.find(
      (p) => p.shortName === intent.region || p.name === intent.region,
    );
    const crop = CROPS.find((c) => c.name === intent.crop);
    if (province && crop) {
      const syntheticItem: SearchItem = {
        type: "guide",
        id: `cross-${province.id}-${crop.id}`,
        title: `${intent.region}에서 ${intent.crop} 재배하기`,
        subtitle: `${province.name} × ${crop.name} — 지역·작물 교차 탐색`,
        href: `/regions/${province.id}`,
        keywords: [intent.region, intent.crop],
        icon: "\u{1F50D}", // 🔍
      };
      syntheticPrefix.push(syntheticItem);
    }
  }

  // crop-{context} 인텐트일 때 /crops/[id]#anchor deep link 합성 아이템 최상위 삽입.
  // hintPrefix 직후·faqResults 앞으로 prepend — 사용자가 찾는 정확한 섹션으로 바로 유도.
  const cropContextPrefix: SearchItem[] = [];
  if (
    intent.type === "crop-region" ||
    intent.type === "crop-cultivation" ||
    intent.type === "crop-method" ||
    intent.type === "crop-income" ||
    intent.type === "crop-difficulty"
  ) {
    const crop = CROPS.find((c) => c.name === intent.crop);
    if (crop) {
      const anchor = CROP_CONTEXT_ANCHOR[intent.type];
      const detail = CROP_DETAILS.find((d) => d.id === crop.id);

      let title = "";
      let subtitle = "";
      const extraKeywords: string[] = [];

      switch (intent.type) {
        case "crop-region": {
          title = `${crop.name} 주요 산지`;
          const majorRegions = detail?.majorRegions?.slice(0, 3) ?? [];
          subtitle = majorRegions.length
            ? `${majorRegions.join("·")} — 주요 재배지로 알려져 있어요.`
            : `${crop.name} 주요 재배지를 확인해 보세요.`;
          extraKeywords.push("산지", "재배지", ...majorRegions);
          break;
        }
        case "crop-cultivation": {
          title = `${crop.name} 재배 조건`;
          subtitle = `${crop.name} 기후·토양·재배 환경을 살펴보세요.`;
          extraKeywords.push("재배환경", "기후", "토양");
          break;
        }
        case "crop-method": {
          title = `${crop.name} 재배 방법`;
          subtitle = `${crop.name} 재배 단계·구조를 단계별로 확인해 보세요.`;
          extraKeywords.push("재배법", "재배 단계", "구조");
          break;
        }
        case "crop-income": {
          title = `${crop.name} 수익·소득`;
          subtitle = `${crop.name} 소득 범위와 수익성 정보예요.`;
          extraKeywords.push("수익", "소득", "수익성");
          break;
        }
        case "crop-difficulty": {
          title = `${crop.name} 난이도·장단점`;
          subtitle = `${crop.name} 재배 난이도와 장단점을 확인해 보세요.`;
          extraKeywords.push("난이도", "장단점", "쉬운", "어려운");
          break;
        }
      }

      cropContextPrefix.push({
        type: "guide",
        id: `${intent.type}-${crop.id}`,
        title,
        subtitle,
        href: `/crops/${crop.id}#${anchor}`,
        keywords: [crop.name, ...extraKeywords],
        icon: crop.emoji,
      });
    }
  }

  // 첫 단어가 정확한 작물명이고 별도 context 인텐트(crop-region 등)가 없으면
  // 해당 작물 카드를 최상단으로 hoist.
  //   "감귤 작물", "사과 정보", "딸기 추천" 등 — 사용자가 작물을 먼저 입력한 건
  //   그 작물 자체의 재배 정보를 원한다는 신호. FAQ 가이드 카드보다 우선.
  //   (5/22 회장 결재한 단일어 findExactMatchHoists의 복합 쿼리 확장)
  //   context 인텐트가 있으면 cropContextPrefix 딥링크가 더 정확하므로 중복 hoist 생략.
  const leadingCropHoist: SearchItem[] = [];
  if (cropContextPrefix.length === 0) {
    // 첫 단어가 품종·산지 복합어("꽈리고추 재배")면 그 작물 — 여러 단어 검색엔 자동 대체가 없어 여기서만 작물이 선다 (10/6 2차)
    const firstCropName =
      CROPS.find((c) => c.name.toLowerCase() === terms[0])?.name ?? varietyCropOf(terms[0]);
    if (firstCropName) leadingCropHoist.push(...cropCardsByName([firstCropName], index));
  }
  const leadingHoistIds = new Set(leadingCropHoist.map((i) => i.id));
  const scoredOut = dropGuidesShownByFaq(
    leadingHoistIds.size ? scored.filter((it) => !leadingHoistIds.has(it.id)) : scored,
    faqResults,
  );

  return {
    pinned: [
      ...hintPrefix,
      ...leadingCropHoist,
      ...cropContextPrefix,
      ...faqResults,
      ...syntheticPrefix,
    ],
    rest: scoredOut,
  };
}

/**
 * 통합 검색 (결과 페이지용) — 전체 매칭 결과, 관련도 내림차순 정렬.
 * `searchAllGrouped` 의 고정 블록 + 일반 결과를 한 배열로 이어 붙인 것.
 */
export function searchAll(query: string): SearchItem[] {
  const { pinned, rest } = searchAllGrouped(query);
  return pinned.length === 0 ? rest : [...pinned, ...rest];
}

/**
 * "이 검색어에 결과가 있나"만 필요한 판정용 건수 (2026-09-26 Phase D).
 *
 * 연관 검색어의 dead 칩 차단·인기 태그 필터가 같은 검색어를 렌더마다 다시 스캔하고 있었다
 * (`searchAll(cand).length > 0` × 후보 9개). 인덱스와 매칭·점수 식은 그대로고 **건수만** 캐시한다 —
 * 배열을 캐시하면 호출처가 같은 인스턴스를 공유해 의도치 않은 결합이 생긴다.
 * 후보는 정적 데이터에서 파생되므로 키 집합이 사실상 유한하지만, 사용자 검색어도 섞일 수 있어 상한을 둔다.
 */
const RESULT_COUNT_CACHE_MAX = 300;
const _resultCountCache = new Map<string, number>();

function countSearchResults(query: string): number {
  const key = query.trim().toLowerCase();
  const cached = _resultCountCache.get(key);
  if (cached !== undefined) return cached;
  const { pinned, rest } = searchAllGrouped(query);
  const count = pinned.length + rest.length;
  if (_resultCountCache.size >= RESULT_COUNT_CACHE_MAX) _resultCountCache.clear();
  _resultCountCache.set(key, count);
  return count;
}

// ---------------------------------------------------------------------------
// Query Suggestions (인기 쿼리 자동완성)
// ---------------------------------------------------------------------------

/**
 * 결과 없음 힌트 (2026-09-14) — 아직 정식 작물이 아니라 검색이 0건인 키워드를,
 * 가장 가까운 **실재 작물**로 안내한다. 정식 작물 추가(일러스트·상세·교차검증) 대신 힌트만.
 * 근거: 검색 로그상 고사리·산마늘·명이나물이 월 1회씩 0건. value 는 반드시 결과가 나오는 작물명.
 * (산마늘 = 명이나물 동의어. 셋 다 임산물 계열이라 더덕·도라지로 안내)
 */
const NO_RESULT_HINTS: { keys: string[]; suggest: string[] }[] = [
  { keys: ["고사리"], suggest: ["더덕", "도라지"] },
  { keys: ["산마늘", "명이나물", "명이"], suggest: ["더덕", "도라지"] },
  // 하스카프(허니베리·댕댕이나무 열매) — 10/8 한 사람이 철자를 바꿔 5회(하스카프베리·하스카프벨·카스하프베리).
  // 공식 소득·재배면적 통계가 없어 정식 작물 대신, 같은 소과류 관목 베리인 블루베리로 안내(10/13)
  { keys: ["하스카프", "카스하프", "허니베리", "댕댕이나무"], suggest: ["블루베리"] },
];

/**
 * 검색어가 실재 작물명으로 **끝나는** 경우 그 작물 — "가시오이" → 오이, "방울양배추" → 배추, "대봉감" → 감.
 * 한국어 복합 명사는 머리말(head)이 끝에 오므로 품종·변형 검색어는 작물명으로 끝난다. 처음엔 "어디든 포함"으로
 * 잡았다가 9/23 독립 QA 에서 "영양제"→영양군·"강남스타일"→강남구·"화성동탄신도시"→성동구·임의 문장 끝 "감"→감
 * 같은 오탐이 무작위 68건 중 63건(93%)으로 드러났다(확신 어조로 자동 대체돼 "결과 없음"보다 해롭다).
 * 규칙: ① 공백 없는 검색어 ② 작물명으로 끝남 ③ 앞부분(품종·수식어)은 1~4자 — 긴 문장은 제외
 *       ④ 1자 작물(감·무·배·밤·쌀·콩)은 앞부분 1~3자("대봉감"·"알타리무"·"단감")만. 지역명 자동 대체는 폐기.
 */
const MAX_VARIETY_PREFIX = 4;
/**
 * 1자 작물은 끝글자 규칙만으로는 "밤나무"→무, "공감"→감, "선배"→배 같은 일반어를 삼킨다 —
 * 알려진 품종·수식어 앞말일 때만 인정한다(허용목록). 새 품종 검색이 로그에 쌓이면 여기에 추가.
 */
const ONE_CHAR_CROP_VARIETY_PREFIXES: Record<string, string[]> = {
  감: ["대봉", "단", "홍시", "곶", "땡", "반시", "떫은", "청도"],
  무: ["알타리", "총각", "열", "조선", "왜", "순", "단", "흑", "백", "봄", "가을", "월동"],
  배: ["나주", "신고", "원황", "황금", "추황", "화산", "돌"],
  밤: ["옥광", "대보", "공주", "정안", "석추", "단", "약", "알"],
  쌀: ["찹", "흑", "백", "햅", "멥", "현미", "오대", "유기농", "무농약"],
  콩: ["검은", "검정", "서리", "강낭", "완두", "메주", "노란", "흰", "쥐눈이", "풋", "작두"],
};
/**
 * 2자 이상 작물의 앞말 허용 사전 — 품종·재배·상태 수식어. 2차 독립 QA(9/23)가 "여러가지"→가지·"진심어린사과"→사과·
 * "차량대파"→대파·"미국화"→국화·"우리호두"→호두를 라이브 재현: 작물명이 흔한 어미·한자어와 겹치면 "앞말 1~4자"만으로는
 * 못 가른다. 앞말이 이 사전의 항목이거나(정확 일치 또는 2자 이상 항목으로 시작: 방울양배추=방울+양) 지역명일 때만 인정.
 */
const CROP_VARIETY_MODIFIERS: string[] = [
  "가시", "방울", "흑", "백", "적", "청", "홍", "황", "자색", "자주", "미니", "왕", "돌", "산", "들",
  "노지", "하우스", "시설", "유기농", "무농약", "친환경", "토종", "재래", "개량", "국산", "생", "건", "말린", "냉동",
  "씨", "알", "애", "풋", "햇", "조생", "중생", "만생", "극조생", "여름", "겨울", "봄", "가을", "월동", "고랭지",
  "단", "꿀", "늦", "쪽", "통", "설향", "샤인", "캠벨", "거봉", "부사", "홍로", "감홍", "골드", "베이비", "점보",
  "다다기", "취청", "백다다기", "대추", "주먹", "꽃", "쌈", "얼갈이", "봄동", "적상추", "청상추", "로메인",
];
const CROP_MODIFIER_SET = new Set(CROP_VARIETY_MODIFIERS);
const CROP_MODIFIER_HEADS = CROP_VARIETY_MODIFIERS.filter((m) => m.length >= 2);
/**
 * 그 작물에만 붙는 품종 앞말 (10/6 2차 QA — 90일 인기 검색어 "꽈리고추"가 0건 화면이었다).
 * 일반 사전(CROP_VARIETY_MODIFIERS)에 넣으면 "오이X"·"꽈리X"가 다른 작물에도 붙으므로 작물별로 둔다.
 * 고추 근거: 가락시장 경매 품목(풋고추(일반)·꽈리고추·청양고추·녹광고추·오이맛고추·홍고추), 고추 재배 단계
 * (crops.ts — 풋고추·홍고추·건고추), 오이고추 = 오이맛고추 = 아삭이고추(녹광×피망 교잡 계열 통칭).
 * 청양은 지명 앞말로도 이미 통과한다 — 고추 품종명이라 여기에도 적어 둔다.
 */
const CROP_SPECIFIC_VARIETY_PREFIXES: Record<string, string[]> = {
  고추: ["꽈리", "청양", "녹광", "오이맛", "오이", "아삭이", "홍", "풋", "건"],
};
const REGION_PREFIX_SET = new Set([
  ...PROVINCES.map((p) => p.shortName.toLowerCase()),
  ...SIGUNGUS.map((s) => s.shortName.toLowerCase()).filter((n) => n.length >= 2),
]);
function isVarietyPrefix(prefix: string, cropName: string): boolean {
  if (CROP_MODIFIER_SET.has(prefix) || REGION_PREFIX_SET.has(prefix)) return true;
  if ((CROP_SPECIFIC_VARIETY_PREFIXES[cropName] ?? []).includes(prefix)) return true;
  return CROP_MODIFIER_HEADS.some((m) => prefix.startsWith(m));
}
function findContainedCropNames(q: string): string[] {
  if (/\s/.test(q)) return [];
  const found: string[] = [];
  for (const c of CROPS) {
    const name = c.name.toLowerCase();
    if (name === q || !q.endsWith(name)) continue;
    const prefix = q.slice(0, q.length - name.length);
    if (prefix.length < 1) continue;
    const ok = name.length >= 2
      ? prefix.length <= MAX_VARIETY_PREFIX && isVarietyPrefix(prefix, name)
      : (ONE_CHAR_CROP_VARIETY_PREFIXES[name] ?? []).includes(prefix);
    if (ok) found.push(c.name);
  }
  return found.sort((a, b) => b.length - a.length);
}

/** 품종·산지 복합어("청양고추"·"꽈리고추"·"청송사과")가 가리키는 작물 — 작물명 그 자체·해당 없음이면 null */
function varietyCropOf(word: string): string | null {
  if (CROP_NAME_SET.has(word)) return null;
  return findContainedCropNames(word)[0] ?? null;
}

/** 결과 0건 검색어에 대해 안내할 실재 작물명을 돌려준다(없으면 빈 배열). 시드 우선, 없으면 끝말 작물. */
function getNoResultHints(query: string): string[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  for (const { keys, suggest } of NO_RESULT_HINTS) {
    if (keys.some((k) => q === k || q.includes(k))) return suggest;
  }
  return findContainedCropNames(q).slice(0, 3);
}

/**
 * 자동 대체·"이것을 찾으시나요?" 후보 — 검색어가 실재 작물명으로 끝날 때 그 작물(긴 것 우선, 최대 3).
 * 자모·errata 후보보다 앞에 놓는다: 검색어 끝에 그대로 있는 작물명이 가장 확실한 의도다.
 */
export function getNoResultSuggestions(query: string): string[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  // 시드 힌트가 있는 검색어는 자동 대체하지 않는다 — "산마늘"(명이나물)은 끝말 규칙으로 마늘이 되지만 다른 식물이라,
  // 9/14 에 정한 안내(더덕·도라지 카드)를 9/23 자동 대체가 덮어쓰고 있었다(10/8 화면 QA)
  if (NO_RESULT_HINTS.some(({ keys }) => keys.some((k) => q === k || q.includes(k)))) return [];
  return findContainedCropNames(q).slice(0, 3);
}

/** 힌트 작물명을 검색 결과 카드용 SearchItem(type crop)으로 해석한다(존재하는 작물만). */
export function getNoResultHintItems(query: string): SearchItem[] {
  const names = getNoResultHints(query);
  const items: SearchItem[] = [];
  for (const name of names) {
    const c = CROPS.find((crop) => crop.name === name);
    if (!c) continue;
    items.push({
      type: "crop",
      id: c.id,
      title: c.name,
      subtitle: truncate(c.description, 50),
      href: `/crops/${c.id}`,
      keywords: [c.category, c.difficulty],
      icon: c.emoji,
      badge: c.category,
    });
  }
  return items;
}

const QUERY_SUGGESTIONS = [
  // 지역
  "전남 귀농", "경북 귀농", "충남 귀농", "제주 귀농", "강원 귀농",
  // 작물
  "사과 재배", "딸기 재배", "포도 재배", "고추 재배", "블루베리 재배",
  // 지원금
  "농촌 정착 지원금", "청년 농업", "창업 자금", "주택 지원", "영농 정착금",
  // 교육
  "정착 교육", "스마트팜 교육", "온라인 교육", "체험 행사",
  // 비용/절차
  "정착 비용", "농촌 정착 절차", "농지 구입", "정착 준비",
  // 비교
  "지역 비교", "작물 비교", "작물 소득",
  // 생활
  "의료기관", "학교", "귀촌", "귀산촌",
  // 기타
  "인터뷰", "성공 사례", "실패 사례",
] as const;

/**
 * 입력 문자열에 매칭되는 인기 쿼리를 제안합니다.
 * - 2글자 이상일 때만 동작
 * - 시작 부분 매칭이 포함 매칭보다 우선
 * - 최대 maxResults개 반환 (기본 5)
 */
function suggestQueries(
  partial: string,
  maxResults = 5,
): string[] {
  const p = partial.trim().toLowerCase();
  if (p.length < 2) return [];

  const startsWith: string[] = [];
  const includes: string[] = [];

  for (const suggestion of QUERY_SUGGESTIONS) {
    const lower = suggestion.toLowerCase();
    if (lower.startsWith(p)) {
      startsWith.push(suggestion);
    } else if (lower.includes(p)) {
      includes.push(suggestion);
    }
  }

  return [...startsWith, ...includes].slice(0, maxResults);
}

/**
 * 네이버 스타일 자동완성 — 텍스트만 반환하는 통합 함수.
 *
 * 동작:
 *  - 입력값 자체를 첫 후보로 포함 (네이버 패턴 — Enter 시 입력값 그대로 검색)
 *  - searchAll 결과의 title 추출 + suggestQueries(QUERY_SUGGESTIONS) 합쳐 dedup
 *  - type별 균형 cap(기본 2건)으로 region 8개·crop 1개 같은 편향 차단
 *  - 시드 안내 카드(sub-region-hint-*)는 풀네임("울산 울주 서생면") 그대로 포함
 *
 * @param query 사용자 입력
 * @param maxResults 최대 결과 수 (기본 8)
 * @param perTypeCap type당 최대 노출 (기본 2)
 */
export function getQuerySuggestions(
  query: string,
  maxResults = 8,
  perTypeCap = 2,
): string[] {
  const q = query.trim();
  if (q.length === 0) return [];

  const out: string[] = [];
  const seen = new Set<string>();
  const push = (text: string) => {
    const t = text.trim();
    if (t.length === 0) return;
    const key = t.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(t);
  };

  // 1) 입력값 그대로 (네이버 패턴 — 최상단 첫 후보)
  push(q);

  // 2) searchAll 결과의 title — type별 cap 적용
  if (q.length >= 1) {
    const items = searchAll(q);
    const typeCount = new Map<SearchItemType, number>();
    for (const item of items) {
      const cur = typeCount.get(item.type) ?? 0;
      if (cur >= perTypeCap) continue;
      // 시드 안내(sub-region-hint-*)는 풀네임이 title이므로 그대로 사용
      push(item.title);
      typeCount.set(item.type, cur + 1);
      if (out.length >= maxResults) break;
    }
  }

  // 3) QUERY_SUGGESTIONS 자동완성 (정적 인기 쿼리) — 남은 슬롯 채움
  if (out.length < maxResults && q.length >= 2) {
    const sugg = suggestQueries(q, maxResults);
    for (const s of sugg) {
      push(s);
      if (out.length >= maxResults) break;
    }
  }

  return out.slice(0, maxResults);
}

// ---------------------------------------------------------------------------
// Cross-Entity Intent Detection (교차 인텐트 감지)
// ---------------------------------------------------------------------------

type CropContextType =
  | "crop-region"
  | "crop-cultivation"
  | "crop-method"
  | "crop-income"
  | "crop-difficulty";

export type SearchIntent =
  | { type: "region-crop"; region: string; crop: string }
  | { type: CropContextType; crop: string }
  | { type: "general" };

/**
 * 작물 + 컨텍스트 키워드 매핑.
 * 사용자 검색어에 작물명 + 컨텍스트 키워드가 함께 등장하면 해당 의도로 분기.
 * 예: "사과 재배지" → crop-region intent → /crops/apple#region deep link
 */
const CROP_CONTEXT_KEYWORDS: Record<CropContextType, string[]> = {
  "crop-region": ["재배지", "산지", "주산지", "생산지", "주요 지역"],
  "crop-cultivation": ["재배환경", "재배 조건", "기후", "토양", "환경"],
  "crop-method": ["재배 방법", "재배법", "재배 단계", "구조", "키우는", "기르는"],
  "crop-income": ["수익", "소득", "가격", "수익성"],
  "crop-difficulty": ["난이도", "쉬운", "어려운", "초보"],
};

/** crop-context 분기에서 사용할 anchor id 매핑 (/crops/[id]#anchor) */
const CROP_CONTEXT_ANCHOR: Record<CropContextType, string> = {
  "crop-region": "region",
  "crop-cultivation": "cultivation",
  "crop-method": "grow-steps",
  "crop-income": "income",
  "crop-difficulty": "pros-cons",
};

/**
 * 쿼리에서 지역+작물 조합 또는 작물+컨텍스트 인텐트를 감지합니다.
 * 우선순위:
 *   1. region + crop 동시 매칭 → region-crop
 *   2. crop + context keyword 매칭 → crop-{context}
 *   3. 그 외 → general
 *
 * 예시:
 *   "전남 사과"  → { type: "region-crop", region: "전남", crop: "사과" }
 *   "사과 재배지" → { type: "crop-region", crop: "사과" }
 *   "딸기 수익"  → { type: "crop-income", crop: "딸기" }
 */
export function detectIntent(query: string): SearchIntent {
  // 작물명 prefix 자동 공백 — "사과재배지" → "사과 재배지" 로 정규화 후 분기
  const lowerQuery = injectCropPrefixSpace(query.trim().toLowerCase());
  const words = lowerQuery.split(/\s+/).filter(Boolean);
  if (words.length < 2) return { type: "general" };

  let detectedRegion: string | null = null;
  let detectedCrop: string | null = null;

  for (const word of words) {
    // 지역 매칭: shortName 또는 name
    if (!detectedRegion) {
      const province = PROVINCES.find(
        (p) =>
          p.shortName.toLowerCase() === word ||
          p.name.toLowerCase() === word,
      );
      if (province) {
        detectedRegion = province.shortName;
        continue;
      }
    }
    // 작물 매칭
    if (!detectedCrop) {
      const crop = CROPS.find((c) => c.name.toLowerCase() === word);
      if (crop) {
        detectedCrop = crop.name;
        continue;
      }
    }
  }

  if (detectedRegion && detectedCrop) {
    return { type: "region-crop", region: detectedRegion, crop: detectedCrop };
  }

  // ── 작물 + 컨텍스트 키워드 분기 ──
  // 단어 분리 매칭 실패한 작물도 한번 더 시도 (조사 결합 케이스 대응) — e.g. "사과를 키우는 법"의 "사과를".
  // 예전엔 검색어 어디든 작물명이 들어 있으면 잡아서(`includes`) "사과문 난이도"·"여러가지 난이도"·"대국민사과 재배지"에
  // 사과·가지 답변 카드가 직답으로 섰다 (10/6 QA Q4-W6). 낱말 첫머리 + 조사·문맥어, 또는 품종·산지 복합어("청양고추")만.
  if (!detectedCrop) {
    for (const word of words) {
      const head = CROPS.find((c) => {
        const name = c.name.toLowerCase();
        if (!word.startsWith(name) || word === name) return false;
        const tail = word.slice(name.length);
        return PARTICLE_ONLY.test(tail) || FAQ_ENTITY_TAILS.has(tail);
      });
      const crop = head?.name ?? (CROP_NAME_SET.has(word) ? undefined : findContainedCropNames(word)[0]);
      if (crop) {
        detectedCrop = crop;
        break;
      }
    }
  }

  if (detectedCrop) {
    for (const [contextType, keywords] of Object.entries(
      CROP_CONTEXT_KEYWORDS,
    ) as [CropContextType, string[]][]) {
      if (keywords.some((kw) => lowerQuery.includes(kw.toLowerCase()))) {
        return { type: contextType, crop: detectedCrop };
      }
    }
  }

  return { type: "general" };
}

// ---------------------------------------------------------------------------
// 읍·면·동 검색 안내 — 시·군·구 단위까지만 데이터 제공 명시
// ---------------------------------------------------------------------------
// 검색 인덱스는 시·도/시·군·구/구 단위까지만 색인하지만, 사용자는 자연스럽게
// 인지도 높은 읍·면·동(서생면·우도면 등)도 검색한다. 매칭 시 안내 카드를
// 최상단에 노출하고 상위 시·군·구 페이지로 유도.
//
// 데이터 소스: 통계청 SGIS Open API stage.json
//   - scripts/generate-sub-regions.ts 가 사전 수집한 정적 데이터 사용
//   - 전국 3,559건 읍·면·동 자동 매핑
//   - 6,161개 검색 키 (풀네임 + 접미사 제거 별칭) + 585개 동음이의어 처리
//
// 행정구역 통폐합 시 generate-sub-regions.ts 재실행으로 갱신.

import { SUB_REGIONS } from "./sub-regions.generated";

/**
 * 수동 별칭 시드 — SGIS는 면(面) 이름으로 등록하지만 사용자는 섬(島) 이름으로 검색.
 * 별칭 → SGIS 등록 키로 리다이렉트. 추가 항목은 자유롭게 등록 가능.
 */
const SUB_REGION_ALIASES: Record<string, string> = {
  "청산도": "청산면",
  "보길도": "보길면",
  "흑산도": "흑산면",
  "홍도": "흑산면", // 홍도는 흑산면 소속
  "소록도": "도양읍", // 전남 고흥
  "거제도": "거제시", // 거제도 자체는 시 단위
  "남해도": "남해읍",
  "진도": "진도읍",
  "완도": "완도읍",
  "강화도": "강화읍",
};

/**
 * 검색어가 읍·면·동에 매칭되면 안내 SearchItem 배열을 반환.
 * 동음이의어(예: "중앙동"이 여러 시·군·구에 존재)는 다수 항목 노출.
 * 검색 결과 최상단에 노출하여 사용자에게 데이터 제공 범위를 명확히 안내.
 */
/** 시·도·시·군·구 이름(정식·약칭) — 이 이름을 정확히 친 검색은 읍·면·동 안내를 띄우지 않는다 (9/28 A안) */
const REGION_NAME_SET: Set<string> = new Set([
  ...PROVINCES.flatMap((p) => [p.shortName.toLowerCase(), p.name.toLowerCase()]),
  ...SIGUNGUS.flatMap((s) => [s.shortName.toLowerCase(), s.name.toLowerCase()]),
]);

/**
 * 옛 이름 안내 — 행정구역 개편으로 사라진 이름을 치면 새 지역으로 안내한다 (10/7).
 * '인천 중구'는 제목이 정확히 같은 다른 도시의 중구가 먼저 서서 새 구(제물포·영종)가 묻혔다.
 * region-reorganizations.ts formerNames('시·도 약칭 + 이름')가 SSOT — 시·도 정식 이름·붙여 쓰기·'군' 생략도 받는다.
 */
const FORMER_NAME_HINTS: ReadonlyMap<string, readonly SearchItem[]> = (() => {
  const map = new Map<string, SearchItem[]>();
  for (const [sigunguId, reorg] of Object.entries(REGION_REORGANIZATIONS)) {
    const sg = getSigunguById(sigunguId);
    const prov = sg ? getProvinceById(sg.sidoId) : undefined;
    if (!sg || !prov) continue;
    for (const former of reorg.formerNames ?? []) {
      const [sidoShort, name] = former.split(/\s+/);
      const formerProv = PROVINCES.find((p) => p.shortName === sidoShort);
      const sidoForms = formerProv ? [formerProv.shortName, formerProv.name] : [sidoShort];
      const nameForms = [...new Set([name, name.replace(/(시|군)$/, "")])].filter((n) => n.length >= 2);
      const item: SearchItem = {
        type: "region",
        id: `former-name-${sigunguId}-${former}`,
        title: `${former} → ${prov.shortName} ${sg.name}`,
        subtitle: reorg.summary,
        href: `/regions/${sg.sidoId}/${sg.id}`,
        keywords: [former, sg.name],
        icon: "\u{1F4CD}", // 📍
        badge: "안내",
      };
      for (const sido of sidoForms) {
        for (const n of nameForms) {
          for (const key of [`${sido} ${n}`, `${sido}${n}`]) {
            const k = key.toLowerCase();
            map.set(k, [...(map.get(k) ?? []), item]);
          }
        }
      }
    }
  }
  // 새 시·도 이름 안내 — '전남광주통합특별시'(2026-07-01)는 우리 지역 단위에 없는 이름이라 검색이 0건이었다.
  // 통계가 통합 전 기준이라 광주·전남을 나눠 두므로 두 시·도 화면으로 안내한다(SIDO_REORGANIZATIONS.newNames)
  for (const [sidoId, reorg] of Object.entries(SIDO_REORGANIZATIONS)) {
    const prov = getProvinceById(sidoId);
    if (!prov) continue;
    for (const newName of reorg.newNames) {
      const item: SearchItem = {
        type: "region",
        id: `new-name-${sidoId}-${newName}`,
        title: `${reorg.newNames[0]} → ${prov.shortName}`,
        subtitle: reorg.summary,
        href: `/regions/${sidoId}`,
        keywords: [newName, prov.name],
        icon: "\u{1F4CD}", // 📍
        badge: "안내",
      };
      const k = newName.toLowerCase();
      map.set(k, [...(map.get(k) ?? []), item]);
    }
  }
  return map;
})();

function matchFormerNameHints(query: string): SearchItem[] {
  return [...(FORMER_NAME_HINTS.get(query.trim().toLowerCase().replace(/\s+/g, " ")) ?? [])];
}

function matchSubRegionHints(query: string): SearchItem[] {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  // 9/28 회장 결재 A안: "가평"(가평군)·"중구"처럼 시·군·구 이름과 정확히 같은 검색어는 그 지역을 찾은 것이다.
  // 이름이 같은 읍·면·동(가평읍·안동 중구동) 안내가 정확 일치 카드보다 먼저 서던 잡음을 없앤다.
  // "가평읍"처럼 읍·면·동을 직접 치면 종전대로 안내한다.
  if (REGION_NAME_SET.has(q)) return [];

  // 별칭(섬 이름 등) → SGIS 등록 키로 정규화
  const normalizedKey = SUB_REGION_ALIASES[q] ?? q;
  const tuples = SUB_REGIONS[normalizedKey];
  if (!tuples || tuples.length === 0) return [];

  // 동음이의어 cap — 최대 5건만 노출 (혼란 방지)
  // "중앙동" 처럼 31건+ 매칭되는 케이스 대응. 사용자가 시·도까지 함께 입력하면
  // 검색 결과 페이지에서 좁혀짐.
  const capped = tuples.slice(0, 5);

  return capped.map((tuple, idx) => {
    const [fullName, sigunguId, sidoId] = tuple;
    const sigungu = getSigunguById(sigunguId);
    const province = getProvinceById(sidoId);
    const sigunguShortName = sigungu?.shortName ?? "";
    const sidoShortName = province?.shortName ?? "";

    return {
      type: "region" as const,
      id: `sub-region-hint-${q}-${idx}`,
      title: `${sidoShortName} ${sigunguShortName} ${fullName}`,
      subtitle: `읍·면·동 단위는 따로 제공하지 않아요. ${sidoShortName} ${sigunguShortName} 페이지에서 살펴보세요.`,
      href: `/regions/${sidoId}/${sigunguId}`,
      keywords: [fullName, sigunguShortName, sidoShortName],
      icon: "\u{1F4CD}", // 📍
      badge: "안내",
    };
  });
}


// ---------------------------------------------------------------------------
// FAQ 매칭 — 자연어 질문형 쿼리 → 페이지 매핑
// ---------------------------------------------------------------------------

/** FAQ 키워드 중 단독으로는 의도를 못 가르는 일반어 — 특정어(작물·지역·제도명)가 함께 있어야 매칭 */
const FAQ_GENERIC_KEYWORDS = new Set([
  ...GENERIC_TERMS,
  "수익", "비교", "절차", "추천", "처음", "차이", "진단", "준비", "적합", "작물", "자금", "사례", "과정", "과수", "정보",
  // "난이도"는 모든 작물에 붙는 문맥어다 — 딸기 FAQ 의 특정어로 남아 있어 연관 검색어로 제안되는 "사과 난이도"·
  // "고추 난이도" 등 990조합 중 108개에 "딸기 재배 정보"가 직답으로 섰다 (10/6 QA Q4-W6)
  "난이도",
]);

/**
 * 실재 이름 키워드(작물·시·도·시·군·구) 뒤에 붙어도 같은 뜻으로 읽히는 말 — "전남귀농"·"제주정착".
 * 이 밖의 말이 붙으면 다른 낱말이다: "제주공항"·"제주흑돼지"·"사과문"·"고추장" (10/6 QA Q4-W6).
 */
const FAQ_ENTITY_TAILS = new Set([
  ...THEME_PREFIXES,
  "정착", "농업", "농사", "지역", "정보", "지원", "지원금", "지원사업", "교육", "체험", "생활", "날씨", "기후",
  "재배", "수익", "소득", "난이도", "재배지", "산지",
]);

/**
 * 시·도 이름 키워드 뒤의 행정 접미 — "제주시"·"제주특별자치도"·"전남도에서"는 같은 지역을 가리킨다.
 * 시·군 이름 키워드에는 쓰지 않는다: "예산"(비용 FAQ 의 예산=budget)이 "예산군"에 붙으면 동음 오답이다.
 */
const PROVINCE_ADMIN_TAIL = /^(?:특별자치도|특별자치시|특별시|광역시|도|시)(?:은|는|이|가|을|를|에|의|로|으로|에서|도|만)?$/;

/**
 * 품종·산지 복합어 토큰("신고배"·"청송사과"·"제주감귤")인가 — 그 작물을 뜻하는 한 낱말이라, 안에 든 다른 키워드
 * ("신고"→정보 수정 요청, "제주"→제주 지역 정보)로 직답하지 않는다. 작물명 그 자체("방울토마토")는 제외.
 */
function isVarietyCompoundToken(token: string): boolean {
  return !CROP_NAME_SET.has(token) && findContainedCropNames(token).length > 0;
}

/**
 * FAQ 직답 매칭 — 적대 입력 가드 (10/6 QA Q4-W6).
 * 예전엔 2자 이상 키워드를 검색어 어디에든 들어 있으면 맞췄다(`q.includes`). 그래서 "대국민사과"·"진심어린사과"·
 * "사과문"에 "사과 재배 정보"가, "제주공항"에 "제주 지역 정보"·"감귤 재배 정보"가, "신고배"에 "정보 수정 요청"이
 * 직답으로 섰고, 직답 1건이 결과 0건을 막아 "미니사과"·"영주사과"의 자동 대체(→ 사과)도 막혔다.
 *  - 실재 이름 키워드는 **낱말 첫머리**에서만 — 낱말 전체이거나 뒤에 조사·문맥어(FAQ_ENTITY_TAILS)만 붙을 때.
 *  - 품종·산지 복합어 토큰 안에서는 어떤 키워드도 맞추지 않는다(그 토큰은 작물이다 → 자동 대체가 받는다).
 *  - 그 밖의 키워드(비용·얼마·농지은행…)는 자연어 질문("얼마나 들어")·붙여 쓴 질문("농사비용")을 위해 포함 매칭하되,
 *    지명 낱말 안("수정구")과 한 글자 이름 조각 뒤("처|인구")는 뺀다(10/7~8, matchFaqs 의 plainHit).
 */
/**
 * 2자 키워드가 낱말 둘째 글자부터 시작할 때 앞 한 글자로 허용하는 말 — FAQ 의 한 글자 키워드(땅·집·돈…)와 흔한 앞말.
 * 그 밖의 한 글자 앞말은 이름 조각이다: "처|인구"(처인구)에 인구 통계, "귀|농지원센터"에 농지 구입 가이드가 붙었다(10/7).
 */
const FAQ_ONE_CHAR_PREFIXES: ReadonlySet<string> = new Set([
  ...SEARCH_FAQS.flatMap((f) => f.keywords).filter((k) => k.length === 1),
  "논", "밭", "산", "첫", "새", "내", "월", "연", "총",
]);

/**
 * 낱말 전체(또는 조사·문맥어가 붙은 꼴)로만 맞추는 FAQ 키워드 — '독립'은 홀로서기 뜻이지만 독립운동·독립영화·
 * 대한독립·독립유공자 안에도 들어 있다(10/7~8 QA). "독립"·"귀농 독립"·"독립 농가"는 그대로 1인 정착 가이드
 */
const FAQ_WHOLE_WORD_KEYWORDS: ReadonlySet<string> = new Set(["독립"]);

/** 시·도·시·군·구·구의 정식 이름 — 낱말 전체가 지명이면 그 안의 FAQ 키워드를 맞추지 않는다("수정구"에 정보 수정 요청, "예산군"에 비용) */
const FULL_PLACE_NAME_SET: ReadonlySet<string> = new Set(
  [
    ...PROVINCES.map((p) => p.name),
    ...SIGUNGUS.map((s) => s.name),
    ...GUS.map((g) => g.name),
    // 시와 구를 붙여 쓴 꼴 — "용인시처인구"에 인구 통계, "성남시수정구"에 정보 수정 요청이 붙었다(10/8 3차 QA)
    ...GUS.flatMap((g) => {
      const city = SIGUNGUS.find((s) => s.id === g.parentSigunguId);
      return city ? [`${city.name}${g.name}`, `${city.shortName}${g.name}`] : [];
    }),
  ].map((n) => n.toLowerCase()),
);

/** 2자 키워드가 낱말 경계에 걸쳤는지 볼 때 쓰는 낱말 — 일반어·FAQ 키워드(2자 이상) */
const FAQ_STRADDLE_WORDS: string[] = [...new Set([...GENERIC_TERMS, ...SEARCH_FAQS.flatMap((f) => f.keywords)])]
  .map((w) => w.toLowerCase())
  .filter((w) => w.length >= 2);

function matchFaqs(query: string, rawQuery: string = query): SearchItem[] {
  const q = query.toLowerCase();
  const raw = rawQuery.toLowerCase();
  // 띄우기 전 낱말도 함께 본다 — 테마 접두어 띄우기(injectCropPrefixSpace)가 "귀농인통계"를 "귀농 인통계",
  // "농촌에병원있어?"를 "농촌 에병원있어"로 갈라 키워드가 낱말 둘째 글자에 걸렸다(10/8)
  const toPlainWords = (s: string) => wordsOf(s).filter((w) => !isVarietyCompoundToken(w));
  // 여러 낱말 검색엔 테마 접두어 띄우기가 안 돼 "귀농독립 알려줘"의 '독립'이 낱말 첫머리에 오지 않는다 — 낱말마다 같은 규칙으로
  const themeRest = (w: string) => {
    const p = THEME_PREFIXES.find((t) => w.length - t.length >= 2 && w.startsWith(t));
    return p ? [w.slice(p.length)] : [];
  };
  const base = [...toPlainWords(q), ...toPlainWords(raw)];
  const plainWords = [...new Set([...base, ...base.flatMap(themeRest)])];
  const entityHit = (k: string) =>
    plainWords.some((w) => {
      if (!w.startsWith(k)) return false;
      const tail = w.slice(k.length);
      if (tail === "" || PARTICLE_ONLY.test(tail) || FAQ_ENTITY_TAILS.has(tail)) return true;
      return PROVINCE_NAME_SET.has(k) && PROVINCE_ADMIN_TAIL.test(tail);
    });
  // 1자 키워드(삼·돈·땅·집·꽃·귤·뜻)는 정확히 그 한 글자를 검색했을 때만 — "삼"이 삼척·인삼·삼계탕을
  // 전부 잡던 9/23 감사 결함.
  // 일반 키워드는 낱말 안 포함 일치(붙여 쓴 질문 "농사비용"·"시골생활비"·"나에게맞는지역"을 위해). 다만
  //  - 낱말 전체가 지명이면 맞추지 않는다 — "수정구"의 '수정'(정보 수정 요청), "예산군"의 '예산'(비용)
  //  - 2자 키워드가 낱말 둘째 글자에서 시작하면 앞 한 글자가 허용된 말일 때만 — "처|인구"·"귀|농지원센터"(10/7)
  // 10/7 1차는 '앞부분이 아는 낱말일 때만'으로 걸어 붙여 쓴 질문 38종이 직답을 잃었고(대부분 0건), 아는 낱말
  // 분해가 지수 시간이라 긴 반복 입력에 탭이 멈췄다(10/8 2차 QA) — 위 두 조건만 남겼다
  const plainHit = (k: string) =>
    plainWords.some((w) => {
      if (FULL_PLACE_NAME_SET.has(w)) return false;
      if (k.length >= 3) return w.includes(k);
      for (let at = w.indexOf(k); at >= 0; at = w.indexOf(k, at + 1)) {
        if (at === 1 && !FAQ_ONE_CHAR_PREFIXES.has(w[0]) && !/\d/.test(w[0])) continue; // "1단계"·"5단계"는 허용
        // 낱말 중간의 2자 키워드가 둘째 글자부터 다른 낱말에 걸치면 뺀다 — "청년창업농|지원금"·"후계농|지원"의 '농지'
        if (at >= 2 && FAQ_STRADDLE_WORDS.some((v) => w.startsWith(v, at + 1))) continue;
        return true;
      }
      return false;
    });
  const keywordMatch = (k: string) => {
    if (k.length < 2) return q === k;
    if (ENTITY_NAME_SET.has(k) || FAQ_WHOLE_WORD_KEYWORDS.has(k)) return entityHit(k);
    return plainHit(k);
  };
  // 질문 패턴은 문장 전체가 들어 있을 때만이라 종전대로
  const patternMatch = (p: string) => (p.length >= 2 ? q.includes(p) || raw.includes(p) : q === p);

  const results: SearchItem[] = [];
  const seenHref = new Set<string>();
  for (const faq of SEARCH_FAQS) {
    // 같은 페이지로 가는 FAQ 는 한 장만 — id(`faq-${href}`)가 겹쳐 React key 도 충돌한다
    if (seenHref.has(faq.href)) continue;
    // 키워드 매칭: FAQ 에 특정어(작물·지역 등 일반어가 아닌 키워드)가 있으면 그 특정어가 맞아야 한다.
    // "재배"·"수익" 같은 일반어만으로 "딸기 재배 정보"가 "오이 재배"·"수박 재배지"에 붙던 9/23 감사 결함.
    // 키워드가 전부 일반어인 FAQ(귀농 절차 등)는 종전대로 일반어 매칭.
    const kws = faq.keywords.map((k) => k.toLowerCase());
    const specific = kws.filter((k) => !FAQ_GENERIC_KEYWORDS.has(k));
    const keywordHit = specific.length > 0 ? specific.some(keywordMatch) : kws.some(keywordMatch);
    const matched = faq.patterns.some((p) => patternMatch(p.toLowerCase())) || keywordHit;
    if (matched) {
      seenHref.add(faq.href);
      results.push({
        type: "guide",
        id: `faq-${faq.href}`,
        title: faq.title,
        subtitle: faq.description,
        href: faq.href,
        keywords: faq.keywords,
        icon: "\u{1F4A1}", // 💡
      });
    }
  }

  return results.slice(0, 3); // FAQ 결과는 최대 3개
}

/**
 * FAQ 직답이 이미 안내한 페이지의 가이드 카드는 목록에서 뺀다 (10/6 QA Q4) — "귀농 비용"에 같은 /costs 카드
 * ("정착 비용 가이드")가 직답과 가이드 섹션에 두 장 섰다. 가이드(type guide)만 대상 — 농지 유형(land)처럼
 * 한 페이지(/guide#step-4)를 여러 실체가 나눠 쓰는 항목은 건드리지 않는다.
 */
function dropGuidesShownByFaq(items: SearchItem[], faqResults: SearchItem[]): SearchItem[] {
  if (faqResults.length === 0) return items;
  const faqHrefs = new Set(faqResults.map((f) => f.href));
  return items.filter((it) => !(it.type === "guide" && faqHrefs.has(it.href)));
}



// ---------------------------------------------------------------------------
// 답변 카드 (Featured Snippet) — intent 감지 시 결과 최상단에 구조화된 답을 직접 제공.
// P0(6/19 회장 결재). 기존 synthetic link 카드를 "실제 데이터 값"으로 승격.
// 신규 데이터 0 — CROP_DETAILS(income·majorRegions·cultivation·prosCons) 재활용.
// ---------------------------------------------------------------------------

interface SearchAnswerFact {
  label: string;
  value: string;
}

export interface SearchAnswer {
  kind: CropContextType | "region-crop";
  cropId: string;
  cropName: string;
  emoji: string;
  category: string;
  difficulty: string;
  /** 헤드라인 — "감귤 — 예상 소득" */
  headline: string;
  /** 큰 강조값 — revenueRange / 기후 / 난이도 등 (없을 수 있음) */
  lead?: string;
  /** 칩으로 노출할 보조 사실 */
  facts: SearchAnswerFact[];
  /** 주요 산지 (시도명) */
  regions?: string[];
  /** 출처 표기 (소득 등) */
  source?: string;
  primaryHref: string;
  primaryLabel: string;
  secondaryHref?: string;
  secondaryLabel?: string;
}

/**
 * intent 감지 → 답변 카드 데이터. general·작물 미해석 시 null.
 * 페이지는 이 결과를 결과 섹션 위에 렌더하고, 동일 intent의 synthetic guide 카드는
 * 그룹에서 제외한다 (`${kind}-${cropId}` / `cross-*` id로 식별).
 */
export function buildSearchAnswer(query: string): SearchAnswer | null {
  const intent = detectIntent(query);
  if (intent.type === "general") return null;

  const crop = CROPS.find((c) => c.name === intent.crop);
  if (!crop) return null;
  const detail = CROP_DETAILS.find((d) => d.id === crop.id);

  const base = {
    cropId: crop.id,
    cropName: crop.name,
    emoji: crop.emoji,
    category: crop.category,
    difficulty: crop.difficulty,
  };
  const detailHref = (anchor: string) => `/crops/${crop.id}#${anchor}`;

  switch (intent.type) {
    case "crop-income": {
      const inc = detail?.income;
      const facts: SearchAnswerFact[] = [{ label: "난이도", value: crop.difficulty }];
      if (inc?.laborIntensity) facts.push({ label: "노동강도", value: inc.laborIntensity });
      if (inc?.minScale) facts.push({ label: "권장 규모(참고)", value: inc.minScale });
      return {
        ...base,
        kind: intent.type,
        headline: `${crop.name} — 예상 소득`,
        lead: inc?.revenueRange,
        facts,
        regions: detail?.majorRegions?.slice(0, 3),
        source: inc?.source,
        primaryHref: detailHref("income"),
        primaryLabel: `${crop.name} 소득 상세`,
        secondaryHref: "/crops?sort=income",
        secondaryLabel: "소득 높은 작물 비교",
      };
    }
    case "crop-region": {
      const regions = detail?.majorRegions ?? [];
      return {
        ...base,
        kind: intent.type,
        headline: `${crop.name} — 주요 산지`,
        lead: regions.length ? regions.slice(0, 4).join(" · ") : undefined,
        facts: [
          { label: "분류", value: crop.category },
          { label: "난이도", value: crop.difficulty },
        ],
        regions: regions.slice(0, 4),
        primaryHref: detailHref("region"),
        primaryLabel: `${crop.name} 재배지 상세`,
        secondaryHref: "/regions",
        secondaryLabel: "지역별 비교",
      };
    }
    case "crop-difficulty": {
      const inc = detail?.income;
      const facts: SearchAnswerFact[] = [];
      if (inc?.laborIntensity) facts.push({ label: "노동강도", value: inc.laborIntensity });
      if (inc?.annualWorkdays) facts.push({ label: "연 작업일", value: inc.annualWorkdays });
      const firstCon = detail?.prosCons?.cons?.[0]?.text;
      return {
        ...base,
        kind: intent.type,
        headline: `${crop.name} — 재배 난이도`,
        lead: `난이도 ${crop.difficulty}`,
        facts,
        source: firstCon ? `유의점: ${firstCon}` : undefined,
        primaryHref: detailHref("pros-cons"),
        primaryLabel: `${crop.name} 장단점 보기`,
        secondaryHref: "/crops?difficulty=쉬움",
        secondaryLabel: "쉬운 작물부터 보기",
      };
    }
    case "crop-cultivation": {
      const cul = detail?.cultivation;
      const facts: SearchAnswerFact[] = [];
      if (cul?.soil) facts.push({ label: "토양", value: cul.soil });
      if (cul?.water) facts.push({ label: "물관리", value: cul.water });
      return {
        ...base,
        kind: intent.type,
        headline: `${crop.name} — 재배 조건`,
        lead: cul?.climate,
        facts,
        primaryHref: detailHref("cultivation"),
        primaryLabel: `${crop.name} 재배 환경 상세`,
      };
    }
    case "crop-method": {
      const steps = detail?.cultivationSteps ?? [];
      const facts: SearchAnswerFact[] = steps.slice(0, 3).map((st) => ({
        label: `${st.step}단계`,
        value: st.title,
      }));
      return {
        ...base,
        kind: intent.type,
        headline: `${crop.name} — 재배 단계`,
        lead: steps.length ? `총 ${steps.length}단계로 재배해요.` : undefined,
        facts,
        primaryHref: detailHref("grow-steps"),
        primaryLabel: `${crop.name} 재배법 상세`,
      };
    }
    case "region-crop": {
      const regions = detail?.majorRegions ?? [];
      const inRegion = regions.some((r) => r.includes(intent.region) || intent.region.includes(r.slice(0, 2)));
      return {
        ...base,
        kind: intent.type,
        headline: `${intent.region} × ${crop.name}`,
        lead: inRegion
          ? `${intent.region}은(는) ${crop.name} 주요 산지예요.`
          : `${crop.name} 재배 정보와 ${intent.region} 지역을 함께 살펴보세요.`,
        facts: [
          { label: "분류", value: crop.category },
          { label: "난이도", value: crop.difficulty },
        ],
        regions: regions.slice(0, 3),
        primaryHref: detailHref("region"),
        primaryLabel: `${crop.name} 재배지`,
        secondaryHref: "/regions",
        secondaryLabel: `${intent.region} 지역 정보`,
      };
    }
  }
}


// ---------------------------------------------------------------------------
// 지식 패널 (Knowledge Panel) — 단일 작물 정확 검색 시 엔티티 요약을 결과 최상단에.
// P1(6/19 회장 결재). 답변 카드(intent)와 상호배타 — bare 엔티티 검색 전용.
// ---------------------------------------------------------------------------

interface CropPanelSitelink {
  label: string;
  href: string;
}

interface CropPanelRelated {
  id: string;
  name: string;
  emoji: string;
}

export interface CropPanel {
  cropId: string;
  cropName: string;
  emoji: string;
  category: string;
  difficulty: string;
  summary: string;
  facts: SearchAnswerFact[];
  regions: string[];
  sitelinks: CropPanelSitelink[];
  relatedCrops: CropPanelRelated[];
}

/** 긴 값에서 괄호 앞 핵심부만 추출 ("10a당 약 287만 원 (3,000평…)" → "10a당 약 287만 원") */
function leadSegment(text: string | undefined): string | undefined {
  if (!text) return undefined;
  const cut = text.split(/\s*\(/)[0]?.trim();
  return cut || text;
}

/**
 * 단일 작물명 정확 검색 → 지식 패널 데이터. 복합어·작물 외 검색·intent 검색 시 null.
 * 페이지는 답변 카드가 없을 때만(=bare 엔티티) 이 패널을 노출하고,
 * 중복되는 작물 카드(cropId)를 그룹에서 제외한다.
 */
export function buildCropPanel(query: string): CropPanel | null {
  const q = query.trim().toLowerCase();
  if (!q || /\s/.test(q)) return null;

  const crop = CROPS.find((c) => c.name.toLowerCase() === q);
  if (!crop) return null;
  const detail = CROP_DETAILS.find((d) => d.id === crop.id);

  const facts: SearchAnswerFact[] = [];
  // 10/10: 소득은 공식 통계(농진청 소득조사·KOSIS)가 있는 작물만 숫자로, 손익분기는 출처가 없어 뺐다.
  const official = detail?.income ? officialIncomeFigure(detail.income) : null;
  if (official) facts.push({ label: "10a당 소득", value: `${official}만 원` });
  if (detail?.income?.minScale) {
    facts.push({ label: "권장 규모(참고)", value: detail.income.minScale });
  }
  const climate = leadSegment(detail?.cultivation?.climate);
  if (climate) facts.push({ label: "재배환경", value: climate });

  const sitelinks: CropPanelSitelink[] = [];
  const base = `/crops/${crop.id}`;
  if (detail?.income) sitelinks.push({ label: "소득", href: `${base}#income` });
  if (detail?.majorRegions?.length) sitelinks.push({ label: "주산지", href: `${base}#region` });
  if (detail?.cultivationSteps?.length) sitelinks.push({ label: "재배법", href: `${base}#grow-steps` });
  if (detail?.prosCons) sitelinks.push({ label: "장단점", href: `${base}#pros-cons` });

  const relatedCrops: CropPanelRelated[] = (detail?.relatedCropIds ?? [])
    .map((rid) => CROPS.find((c) => c.id === rid))
    .filter((c): c is (typeof CROPS)[number] => Boolean(c))
    .slice(0, 4)
    .map((c) => ({ id: c.id, name: c.name, emoji: c.emoji }));

  return {
    cropId: crop.id,
    cropName: crop.name,
    emoji: crop.emoji,
    category: crop.category,
    difficulty: crop.difficulty,
    summary: crop.description,
    facts,
    regions: detail?.majorRegions?.slice(0, 4) ?? [],
    sitelinks,
    relatedCrops,
  };
}


// ---------------------------------------------------------------------------
// 연관 검색어 (Related Searches) — 결과 하단 "함께 찾는 검색어".
// P2(6/19 회장 결재). 작물 엔티티/intent 시 context 확장 + 관련작물 + 지역,
// 일반 검색 시 인기 키워드. 각 후보는 실제 결과를 반환하는지 검증해 dead 칩 차단.
// ---------------------------------------------------------------------------

/**
 * 답변 카드가 대신 보여주는 합성 항목인지 (`cross-*-{crop}` / `{kind}-{crop}`).
 * 목록에서 같은 내용이 두 번 보이지 않도록 제외할 때 쓴다.
 */
function isAnswerSynthetic(id: string, answer: SearchAnswer): boolean {
  if (answer.kind === "region-crop") {
    return id.startsWith("cross-") && id.endsWith(`-${answer.cropId}`);
  }
  return id === `${answer.kind}-${answer.cropId}`;
}

/**
 * 검색 결과 표시 해석 — 답변 카드·지식 패널이 이미 보여주는 항목은 목록에서 빼되,
 * **히트 수에는 그 카드들을 포함**한다.
 *
 * 8/29 사고: "참깨"·"들깨"처럼 교차 참조(인터뷰·지역·용어)가 없는 작물은 `searchAll`이
 * 작물 카드 1건만 돌려주고, 지식 패널이 그 카드를 흡수하면 목록이 0건이 된다.
 * 그 0을 히트 수로 쓰면 패널 바로 아래 "총 0건 · 검색 결과가 없어요"가 뜨고
 * search_logs에도 0건 검색으로 적재된다(admin 결과 없는 검색어 KPI 오염).
 */
export function resolveSearchDisplay(
  results: SearchItem[],
  answer: SearchAnswer | null,
  panel: CropPanel | null,
  /**
   * 엔티티 지식 패널 (9/30) — 지역·지원사업·교육·행사가 특정됐을 때. 패널이 이미 그린 카드
   * (`absorbKeys`)를 목록에서 빼고, 뺀 수만큼 히어로로 되돌려 총 건수는 불변으로 둔다.
   */
  entityPanel: EntityPanel | null = null,
): { displayResults: SearchItem[]; hitCount: number } {
  let displayResults = results;
  let absorbed = 0;
  if (answer) {
    displayResults = results.filter((r) => !isAnswerSynthetic(r.id, answer));
  } else if (panel) {
    displayResults = results.filter((r) => !(r.type === "crop" && r.id === panel.cropId));
  } else if (entityPanel) {
    const keys = new Set(entityPanel.absorbKeys);
    displayResults = results.filter((r) => !keys.has(`${r.type}-${r.id}`));
    absorbed = results.length - displayResults.length;
  }
  const heroCount = (answer ? 1 : 0) + (panel ? 1 : 0) + absorbed;
  return { displayResults, hitCount: displayResults.length + heroCount };
}

export function buildRelatedSearches(query: string): string[] {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const candidates: string[] = [];
  const intent = detectIntent(trimmed);

  let cropName: string | null = null;
  if (intent.type !== "general") {
    cropName = intent.crop;
  } else {
    const exact = CROPS.find((c) => c.name.toLowerCase() === trimmed.toLowerCase());
    // 품종·산지 복합어("청양고추")는 그 작물의 연관어(고추 소득·재배지·난이도)로 잇는다 (10/6 2차)
    cropName = exact?.name ?? varietyCropOf(trimmed.toLowerCase());
  }

  if (cropName) {
    const crop = CROPS.find((c) => c.name === cropName);
    const detail = crop ? CROP_DETAILS.find((d) => d.id === crop.id) : undefined;
    // context 확장 — 다시 답변 카드로 이어지는 탐색 루프
    candidates.push(`${cropName} 소득`, `${cropName} 재배지`, `${cropName} 난이도`);
    // 관련작물 — 단독 검색 시 지식 패널로 연결
    for (const rid of detail?.relatedCropIds ?? []) {
      const rc = CROPS.find((c) => c.id === rid);
      if (rc) candidates.push(rc.name);
    }
    // 주산지 + 귀농
    const region = detail?.majorRegions?.[0];
    if (region) {
      const prov = PROVINCES.find((p) => p.name === region);
      candidates.push(`${prov?.shortName ?? region} 귀농`);
    }
  } else {
    for (const tag of POPULAR_TAGS) candidates.push(tag.query);
  }

  const out: string[] = [];
  const seen = new Set<string>([trimmed.toLowerCase()]);
  for (const cand of candidates) {
    const key = cand.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (countSearchResults(cand) > 0) out.push(cand); // dead 칩 차단 (건수 캐시)
    if (out.length >= 6) break;
  }
  return out;
}
