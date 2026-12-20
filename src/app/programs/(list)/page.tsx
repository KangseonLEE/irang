import type { Metadata } from "next";
import { Suspense } from "react";
import { ArrowRight, Map, ChevronDown } from "lucide-react";
import { IrangSearch } from "@/components/ui/irang-search";
import { PersonaCta } from "@/components/persona/persona-cta";
import { BreadcrumbJsonLd } from "@/components/seo/breadcrumb-jsonld";
import { JsonLd } from "@/components/seo/json-ld";
import type { FAQPage } from "schema-dts";
import { ViewToggle, type ViewMode } from "@/components/ui/view-toggle";
import { ListToolbar } from "@/components/ui/list-toolbar";
import { SectionNav } from "@/components/layout/section-nav";
import {
  filterProgramsAsync,
  getCurrentPeriod,
  PAGE_SIZE,
  REGIONS,
  SUPPORT_TYPES,
  AGE_RANGES,
  PROGRAM_CATEGORIES,
  PROGRAM_CATEGORY_LABELS,
  DEFAULT_PROGRAM_SORT,
  type ProgramFilters,
  type ProgramSortKey,
} from "@/lib/data/programs";
import { PERSONA_INDEX, type PersonaId } from "@/lib/data/personas";
import { kstToday } from "@/lib/program-status";
import { orderProgramsForList, scoringProgramPersona } from "@/lib/programs/list-order";
import { loadSyncMeta, buildPeriodLabel } from "@/lib/data/loader";
import { shareMetadata } from "@/lib/seo/share-metadata";
import { POLICY_TEXT, YOUTH_SETTLEMENT } from "@/lib/data/policy-facts";
import Link from "@/components/ui/app-link";
import { AutoGlossary } from "@/components/ui/auto-glossary";
import { ProgramList } from "../program-list";
import { ProgramRequestCta } from "../program-request-cta";
import { ProgramSortControl } from "../program-sort-control";
import { RoadmapBanner } from "@/components/roadmap/roadmap-banner";
import { FilterShell } from "@/components/filter/filter-shell";
import s from "../page.module.css";

/** 5/22 Sprint — status 필터 기본 선택 (마감 제외 = 기존 includeClosed=false 동작 보존). */
// 9/28 회장 결재: "정기 접수"(연례 창구형, 9999 페어 + applicationCycle) 를 필터 옵션으로. 기본값에도 포함.
const DEFAULT_STATUS_VALUES = ["모집중", "정기 접수", "모집예정"] as const;
const STATUS_OPTIONS = ["모집중", "정기 접수", "모집예정", "마감"] as const;

const sectionNavItems = [
  { href: "/programs", label: "지원사업" },
  { href: "/education", label: "교육" },
  { href: "/events", label: "체험·행사" },
];

// 10/10: '정착금 최대 3억'은 융자(귀농 농업창업자금)를 지원금처럼 적은 문구였다 — policy-facts 로
const DESCRIPTION = `전국 귀농·귀촌 지원사업을 지역별로 검색하세요. 청년 영농정착지원금(${POLICY_TEXT.youthMonthlyMax}), 창업자금 융자(최대 ${POLICY_TEXT.returnFarmStartupMax}), 주택 지원 등 자격 조건과 신청 방법을 비교해요.`;

export const metadata: Metadata = {
  title: "귀농·귀촌 지원사업 — 정착금·주택·영농자금 검색",
  description: DESCRIPTION,
  alternates: { canonical: "/programs" },
  // 공유 카드 — 없으면 레이아웃의 사이트 기본 제목·설명이 나갔다 (10/6 QA Q2-W3)
  ...shareMetadata({
    title: "귀농·귀촌 지원사업 — 정착금·주택·영농자금 검색 | 이랑",
    description: DESCRIPTION,
    path: "/programs",
  }),
};

/* ── /programs는 searchParams 의존 → 자동 dynamic SSR ──
   2026-05-11 dcdf3d2: revalidate 300 추가 시도했다가 prerender NOT FOUND + 308 무한 redirect 발생.
   ISR과 dynamic SSR 충돌로 빌드 산출물이 깨짐. revalidate 제거 + next.config.ts s-maxage 600만 유지.
   신규 데이터 push 후 cf 캐시 stale 대응: Cloudflare 수동 purge 또는 자연 만료(10분). */

interface PageProps {
  searchParams: Promise<{
    region?: string;
    age?: string;
    supportType?: string;
    category?: string;
    status?: string;
    q?: string;
    /** @deprecated 5/22 status 필터로 일원화. URL 들어와도 무시. */
    includeClosed?: string;
    period?: string;
    view?: string;
    persona?: string;
    /** 정렬 키 — 'deadline' | 'recent'. default 'deadline' (URL 미표시) */
    sort?: string;
  }>;
}


export default async function ProgramsPage({ searchParams }: PageProps) {
  const params = await searchParams;

  // 5/22 Sprint — status 필터로 일원화. includeClosed param은 deprecated (URL 들어와도 무시).
  // status에 "마감" 포함 → 마감 사업 자동 표시 (filterPrograms 내부 includeClosed 분기 대체).
  const rawStatuses = params.status
    ? params.status.split(",").map((s) => s.trim()).filter(Boolean)
    : [];
  const validStatuses = rawStatuses.filter((v): v is (typeof STATUS_OPTIONS)[number] =>
    (STATUS_OPTIONS as readonly string[]).includes(v),
  );
  const statusValues =
    validStatuses.length > 0 ? validStatuses : [...DEFAULT_STATUS_VALUES];
  const includesClosed = statusValues.includes("마감");
  const statusCsv = statusValues.join(",");

  const viewMode: ViewMode = params.view === "table" ? "table" : "card";
  // 기본값: 현재 연월
  const period = params.period || getCurrentPeriod();
  const currentPersona =
    params.persona && PERSONA_INDEX.has(params.persona as PersonaId)
      ? (params.persona as PersonaId)
      : undefined;
  // 점수로 줄 세우는 페르소나만 '맞춤 정렬' — '기본 균등'(balanced)은 사업 사이에 차이를 매기지 않아 일반 정렬과 같다.
  // 그런데 배너는 "맞춤 정렬 중 · 기본 균등 기준"을 띄우고 정렬 선택을 숨겼다 (10/6 QA R2-Q4 ⚪4) → 일반 목록처럼 보인다.
  // URL 의 persona=balanced 는 그대로 둔다(currentFilters) — 필터를 바꿔도 진단 결과가 링크에 남는다.
  const scoringPersona = scoringProgramPersona(currentPersona);

  // 정렬 키 — default 'deadline'. 5/22 회장 결재 옵션 A.
  const currentSort: ProgramSortKey =
    params.sort === "recent" ? "recent" : DEFAULT_PROGRAM_SORT;

  // category 값 검증 — CSV 입력 허용 (5/20 Sprint P 복수 선택). 유효한 값만 dedup CSV로 재조립.
  // middleware normalize가 1차 차단하지만, dev mode·CF cache hit 우회 케이스 대비 page 단 가드 유지.
  const validCategory = (() => {
    if (!params.category) return undefined;
    const set = new Set<string>();
    const valid: string[] = [];
    for (const p of params.category.split(",")) {
      const t = p.trim();
      if (!t || set.has(t)) continue;
      if ((PROGRAM_CATEGORIES as readonly string[]).includes(t)) {
        valid.push(t);
        set.add(t);
      }
    }
    return valid.length > 0 ? valid.join(",") : undefined;
  })();

  const filters: ProgramFilters = {
    region: params.region,
    age: params.age,
    supportType: params.supportType,
    category: validCategory,
    status: statusCsv,
    query: params.q,
    // status에 "마감" 포함 시 자동 활성화 — 마감 사업이 filter 단계에서 걸러지지 않도록.
    includeClosed: includesClosed,
    period,
  };

  // SSR: API → 폴백 자동 전환, 첫 페이지 데이터만 렌더
  const [{ programs: rawFiltered }, lastSyncAt] = await Promise.all([
    filterProgramsAsync(filters),
    loadSyncMeta("support_programs"),
  ]);

  // 페르소나 필터링: 점수 4+ 사업만 + 점수 내림차순 정렬 (페르소나 모드 시 sort param 무시)
  // 일반 모드: 마감순·최신순 (deadline | recent)
  // 첫 화면과 "더 불러오기"(actions.ts)가 같은 순서 함수를 써야 offset 이 맞는다(10/3)
  const allFiltered = orderProgramsForList(rawFiltered, { persona: scoringPersona, sort: currentSort });

  const total = allFiltered.length;
  const programs = allFiltered.slice(0, PAGE_SIZE);
  const hasMore = PAGE_SIZE < total;

  // 기준일 표시 텍스트 (sync 시각 기반 자동 생성, 폴백: 현재 연월)
  const periodLabel = buildPeriodLabel(lastSyncAt, period);

  // 현재 활성 필터 (URL 빌딩용)
  // 5/22 — includeClosed 제거. status param으로 일원화. UI 표시용 URL value는 default 적용분 포함.
  const statusUrlValue =
    validStatuses.length > 0 ? validStatuses.join(",") : undefined;
  const currentFilters: Record<string, string | undefined> = {
    region: params.region,
    supportType: params.supportType,
    category: validCategory,
    status: statusUrlValue,
    q: params.q,
    age: params.age,
    period: params.period,
    view: params.view,
    persona: params.persona,
    sort: currentSort === DEFAULT_PROGRAM_SORT ? undefined : currentSort,
  };

  // 일반 목록은 먼저 공고를 보여 준다. 맞춤 정렬 중일 때는 적용 기준을 상단에 유지한다.
  const guidance = (
    <aside className={s.guidance} aria-label="지원사업 찾기 도움말">
      {!scoringPersona && <PersonaCta from="programs_list" />}
      <Link href="/programs/roadmap" className={s.guideBanner}>
        <div className={s.guideBannerIcon} aria-hidden="true">
          <Map size={18} />
        </div>
        <div className={s.guideBannerBody}>
          <span className={s.guideBannerTitle}>정부사업 신청법</span>
          <span className={s.guideBannerDesc}><AutoGlossary text="5대 핵심 사업의 자격 요건·신청 절차 안내" /></span>
        </div>
        <ArrowRight size={16} className={s.guideBannerArrow} />
      </Link>
      <details className={s.seasonNotice}>
        <summary>모집 시기와 지난 공고 찾는 법 <ChevronDown size={16} aria-hidden="true" /></summary>
        <p>
          농촌 정착 지원사업은 보통 1~3월과 7~9월에 모집이 많아요.
          지난 공고는 필터의 모집 상태에서 ‘마감’을 선택하면 볼 수 있어요.
        </p>
      </details>
    </aside>
  );

  return (
    <>
      <JsonLd<FAQPage>
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: [
            {
              "@type": "Question",
              name: "농촌 정착 지원금 자격 조건은 무엇인가요?",
              acceptedAnswer: {
                "@type": "Answer",
                text: `사업마다 달라요. 귀농 창업·주택자금 융자는 농촌 전입 후 6년이 지나지 않은 세대주가 ${POLICY_TEXT.educationRequirement}을 이수해야 하고, 청년 영농정착지원은 ${POLICY_TEXT.youthAgeMaxLabel}·영농경력 ${YOUTH_SETTLEMENT.maxFarmingYears.value}년 이하가 조건이에요. 지자체 사업은 공고마다 확인하세요.`,
              },
            },
            {
              "@type": "Question",
              name: "농촌 정착금은 얼마나 받을 수 있나요?",
              acceptedAnswer: {
                "@type": "Answer",
                // 10/10: '지자체별 월 50만~100만 원 최대 3년'은 근거 없는 문구였다 — 국비 사업 원문 값으로
                text: `청년 영농정착지원사업(국비 보조금)은 ${POLICY_TEXT.youthMonthly}을 최대 3년간 받아요. 귀농 창업·주택자금은 지원금이 아니라 융자예요 — ${POLICY_TEXT.returnFarmLoan}. 시·군 자체 정착지원금은 금액과 기간이 지역마다 달라요.`,
              },
            },
          ],
        }}
      />
      <BreadcrumbJsonLd items={[{ name: "지원사업 검색", href: "/programs" }]} />
      {/* 섹션 내비게이션 — .page 바깥에서 full-width sticky */}
      <Suspense>
        <SectionNav items={sectionNavItems} />
      </Suspense>

    <div className={s.page}>
      {/* 로드맵 단계 컨텍스트 */}
      <Suspense>
        <RoadmapBanner />
      </Suspense>
      <div className={s.heading}>
        <h1>지원사업 검색</h1>
        <span>{periodLabel} 기준</span>
      </div>
      {scoringPersona && <PersonaCta persona={scoringPersona} from="programs_list" />}
      <form className={s.search} action="/programs" method="get" role="search" aria-label="지원사업 검색">
        {Object.entries(currentFilters).map(([name, value]) =>
          value && name !== "q" ? <input key={name} type="hidden" name={name} value={value} /> : null,
        )}
        <input
          key={params.q ?? ""}
          type="search"
          name="q"
          defaultValue={params.q ?? ""}
          placeholder="사업명, 지역, 기관명으로 검색"
          aria-label="사업명, 지역, 기관명으로 검색"
        />
        <button className={s.searchButton} type="submit" aria-label="지원사업 검색"><IrangSearch size={20} aria-hidden="true" /></button>
        {Object.values(currentFilters).some(Boolean) && <Link href="/programs">초기화</Link>}
      </form>

      <FilterShell
        basePath="/programs"
        currentFilters={currentFilters}
        params={[
          {
            paramKey: "region",
            label: "지역",
            options: REGIONS,
            currentValue: params.region,
          },
          {
            paramKey: "supportType",
            label: "지원 유형",
            options: SUPPORT_TYPES,
            currentValue: params.supportType,
          },
          {
            paramKey: "category",
            label: "카테고리",
            options: PROGRAM_CATEGORIES,
            optionLabels: PROGRAM_CATEGORY_LABELS,
            currentValue: validCategory,
          },
          {
            paramKey: "age",
            label: "연령대",
            options: AGE_RANGES,
            currentValue: params.age,
          },
          {
            paramKey: "status",
            label: "모집 상태",
            options: STATUS_OPTIONS,
            currentValue: statusUrlValue,
          },
        ]}
        mobileShortcuts={["status", "region", "age"]}
      />

      <ListToolbar count={total}>
        {/* 페르소나 모드에선 점수순이 본질이라 sort selector 숨김. 일반 모드(균등 포함)에서만 노출. */}
        {!scoringPersona && (
          <ProgramSortControl
            currentSort={currentSort}
            currentFilters={currentFilters}
            basePath="/programs"
          />
        )}
        <Suspense>
          <ViewToggle current={viewMode} />
        </Suspense>
      </ListToolbar>

      <ProgramList
        guidance={guidance}
        initialPrograms={programs}
        initialHasMore={hasMore}
        total={total}
        filters={filters}
        viewMode={viewMode}
        allPrograms={viewMode === "table" ? allFiltered : undefined}
        currentPersona={scoringPersona}
        asOf={kstToday()}
      />

      {/* ═══ 피드백 CTA ═══ */}
      <ProgramRequestCta />
    </div>
    </>
  );
}

// 2026-05-11: Vercel ISR cache invalidate trigger commit
