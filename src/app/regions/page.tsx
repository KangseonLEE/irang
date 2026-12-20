import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/share-metadata";
import { Suspense } from "react";
import Link from "@/components/ui/app-link";
import {
  MapPin,
  Thermometer,
  Users,
  HeartHandshake,
  Trophy,
  ArrowRight,
  ArrowUpRight,
} from "lucide-react";
import { IrangSprout as Sprout } from "@/lib/icons/irang-sprout";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { PersonaCta } from "@/components/persona/persona-cta";
import { PROVINCES } from "@/lib/data/regions";
import { SIGUNGUS } from "@/lib/data/sigungus";
import { CROPS } from "@/lib/data/crops";
import { PROGRAMS } from "@/lib/data/programs";
import { POPULATION_FALLBACK, POPULATION_FALLBACK_YEAR } from "@/lib/data/population";
import { AutoGlossary } from "@/components/ui/auto-glossary";
import dynamic from "next/dynamic";
import { RoadmapBanner } from "@/components/roadmap/roadmap-banner";

const KoreaMap = dynamic(
  () =>
    import("@/components/map/korea-map").then((mod) => ({
      default: mod.KoreaMap,
    })),
  {
    loading: () => (
      <div
        style={{
          width: "100%",
          maxWidth: 640,
          margin: "0 auto",
          aspectRatio: "450 / 760",
          background: "var(--muted, #f4f4f5)",
          borderRadius: "var(--radius-lg, 8px)",
          animation: "irang-pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        }}
        aria-label="지도 불러오는 중"
        role="img"
      />
    ),
  },
);
import { BreadcrumbJsonLd } from "@/components/seo/breadcrumb-jsonld";
import { ActiveRegionsSection } from "@/components/region/active-regions-section";
import { RegionSearch } from "@/components/region/region-search";
import s from "./page.module.css";

export const metadata: Metadata = {
  // 문서 제목·설명·canonical·공유 카드를 같은 값에서 — 종전엔 공유 카드가 사이트 기본 제목·설명을
  // 물려받고 og:url 도 없었다 (10/6 QA1 Q2-W3)
  ...pageMetadata({
    title: "귀농 지역 탐색 — 전국 17개 시·도와 시·군·구별 정착 정보",
    description:
      "귀농·귀촌할 지역을 찾고 있다면 인구밀도 지도에서 후보지를 골라 보세요. 최대 세 곳의 기후와 의료·교육 시설을 비교하고 지역별 지원사업을 확인할 수 있어요.",
    path: "/regions",
  }),
};

/** 봇 트래픽 절감은 next.config.ts headers의 s-maxage로 처리.
 *  searchParams 의존 페이지에 export const revalidate 추가 시 dynamic SSR과 충돌 (2026-05-11 lessons). */

interface RegionsPageProps {
  searchParams: Promise<{ active?: string }>;
}

export default async function RegionsPage({ searchParams }: RegionsPageProps) {
  const sp = await searchParams;
  // 시/도별 인구밀도 계산 — SGIS 인구통계 생성본(population-trend.ts) 최신 연도 ÷ 지적통계 면적, API 호출 불필요
  const provinceDensityMap: Record<string, number> = {};
  for (const prov of PROVINCES) {
    const popData = POPULATION_FALLBACK.find((p) => p.sgisCode === prov.sgisCode);
    if (popData && prov.area > 0) {
      provinceDensityMap[prov.id] = popData.population / prov.area;
    }
  }

  return (
    <div className={s.page}>
      <BreadcrumbJsonLd items={[{ name: "지역 탐색", href: "/regions" }]} />
      {/* 로드맵 단계 컨텍스트 */}
      <Suspense>
        <RoadmapBanner />
        <PersonaCta from="regions_list" copy="내 조건에 맞는 시·군·구를 찾아볼까요?" />
      </Suspense>

      {/* Page Header */}
      <PageHeader
        icon={<MapPin size={20} strokeWidth={1.75} />}
        label="Regions"
        title="지역 탐색"
        description="농촌 정착을 고려 중인 지역을 선택해 기후, 인구, 추천 작물, 지원사업 정보를 확인하세요."
      />

      {/* ── 찾기 2단 레이아웃 (2026-09-02 회장 지시)
           데스크탑: 좌 찾기(검색+지도) / 우 통계·정보·랭킹 배너 — "지도 옆 빈 공간 밀도 확보" 원칙.
           모바일: 기존 순서(찾기 → 활성 지역 → 통계 → 정보 → 배너) 그대로 격리 ── */}
      <div className={s.findLayout}>
      {/* ── 관심 지역 찾기: 검색 + 지도 통합 ── */}
      <section className={s.mapSection}>
        <div className={s.mapHeader}>
          <h2 className={s.mapTitle}>
            <span className={s.mapTitleAccent}>관심 지역</span>을 찾아보세요
          </h2>
        </div>
        <div className={s.searchRow}>
          <RegionSearch />
        </div>
        <div className={s.mapWrap}>
          <div className={s.densityLegend}>
            <span className={s.densityLegendTitle}>인구밀도 ({POPULATION_FALLBACK_YEAR})</span>
            <div className={s.densityLegendRow}>
              <span className={s.densityLegendLabel}>낮음</span>
              <div className={s.densityLegendBar} />
              <span className={s.densityLegendLabel}>높음</span>
            </div>
          </div>
          <KoreaMap densityMap={provinceDensityMap} showLegend={false} />
        </div>
      </section>

      {/* ── 활성 지역 큐레이션 (지도 직후 · 데스크탑은 2단 아래 전폭) ── */}
      <div className={s.findActive}>
        <ActiveRegionsSection activeId={sp.active} />
      </div>

      {/* ── 우측 컬럼: 확인 가능 정보(통계 흡수) + 랭킹 배너 ── */}
      <aside className={s.findAside} aria-label="지역 데이터 요약">
      {/* ── 지역별 확인 가능 정보 (2026-09-02 통계 칩 통합 — 55종·48건 배지 흡수,
           링크 카드는 ↗ 아이콘으로 이동 가능 표시) ── */}
      <section className={s.infoSection}>
        <div className={s.infoSectionHeader}>
          <h2 className={s.infoSectionTitle}>지역별 확인 가능 정보</h2>
          <span className={s.infoSectionCaption}>
            시·도 {PROVINCES.length}곳 · 시·군·구 {SIGUNGUS.length}곳
          </span>
        </div>
        <div className={s.infoGrid}>
          <div className={s.infoCard}>
            <Icon icon={Thermometer} size="lg" className={s.infoIcon} />
            <span className={s.infoCardTitle}>기후 데이터</span>
            <span className={s.infoCardDesc}><AutoGlossary text="월별 기온·강수량·일조시간" /></span>
          </div>
          <div className={s.infoCard}>
            <Icon icon={Users} size="lg" className={s.infoIcon} />
            <span className={s.infoCardTitle}>인구·인프라</span>
            <span className={s.infoCardDesc}><AutoGlossary text="인구 추이, 의료·교육 시설" /></span>
          </div>
          <Link href="/crops" className={`${s.infoCard} ${s.infoCardLink}`}>
            <ArrowUpRight size={16} className={s.infoCardArrow} aria-hidden="true" />
            <Icon icon={Sprout} size="lg" className={s.infoIcon} />
            <span className={s.infoCardTitle}>추천 작물</span>
            <span className={s.infoCardCount}>{CROPS.length}종</span>
            <span className={s.infoCardDesc}><AutoGlossary text="적합 작물, 예상 수익, 난이도" /></span>
          </Link>
          <Link href="/programs" className={`${s.infoCard} ${s.infoCardLink}`}>
            <ArrowUpRight size={16} className={s.infoCardArrow} aria-hidden="true" />
            <Icon icon={HeartHandshake} size="lg" className={s.infoIcon} />
            <span className={s.infoCardTitle}>지원사업</span>
            <span className={s.infoCardCount}>{PROGRAMS.length}건</span>
            <span className={s.infoCardDesc}><AutoGlossary text="정착금, 농지 임대, 교육 프로그램" /></span>
          </Link>
        </div>
      </section>

      </aside>
      </div>

      {/* ── 맞춤 시군구 찾기 cross-link 배너 ── */}
      <Link href="/regions/ranking" className={s.rankingBanner}>
        <div className={s.rankingBannerIcon}>
          <Icon icon={Trophy} size="lg" />
        </div>
        <div className={s.rankingBannerText}>
          <span className={s.rankingBannerTitle}>전국 시군구 줄세우기 →</span>
          <span className={s.rankingBannerDesc}>
            인구·농가·의료·학교·정착 5차원으로 비교하거나, 내 정착 스타일에 맞춰 종합 점수로 줄 세워 보세요.
          </span>
        </div>
        <span className={s.rankingBannerCta}>
          <Icon icon={ArrowRight} size="md" />
        </span>
      </Link>
    </div>
  );
}
