import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/share-metadata";
import { Suspense } from "react";
import Link from "@/components/ui/app-link";
import { MapPin } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { BreadcrumbJsonLd } from "@/components/seo/breadcrumb-jsonld";
import { RegionCardsSelector } from "./region-cards-selector";
import { CompareTabs } from "./compare-tabs";
import { TAB_IDS, type TabId } from "./compare-tab-ids";
import { RoadmapBanner } from "@/components/roadmap/roadmap-banner";
import { CompareDataSkeleton } from "./compare-data-skeleton";
import { CompareLoadingOverlay } from "./compare-loading-overlay";
import { ClimateView } from "./climate-view";
import { InfraView } from "./infra-view";
import { SuitabilityView } from "./suitability-view";
import { parseRegions } from "./region-item";
import { listRegionHref } from "../[id]/list-region-href";
import s from "./page.module.css";

export const metadata: Metadata = {
  // 문서 제목·설명·canonical·공유 카드를 같은 값에서 — 종전엔 공유 카드가 사이트 기본 제목·설명을
  // 물려받고 og:url 도 없었다 (10/6 QA1 Q2-W3)
  ...pageMetadata({
    title: "농촌 정착 지역 비교 — 기후·인프라·지원사업 데이터 비교",
    description:
      "귀농 후보 지역 최대 3곳의 기후, 인구, 의료·교육 인프라, 지원사업을 나란히 비교하세요. 시·도 단위 또는 시·군·구 단위까지 골라 데이터로 확인할 수 있어요.",
    path: "/regions/compare",
  }),
  keywords: ["농촌 정착 지역 비교", "농촌 정착 지역 추천", "귀농 어디", "귀농 후보지", "시군구 비교"],
};

interface PageProps {
  searchParams: Promise<{
    regions?: string;
    stations?: string;
    crop?: string;
    tab?: string;
  }>;
}

function isTabId(value: string | undefined): value is TabId {
  return !!value && (TAB_IDS as readonly string[]).includes(value);
}

/**
 * 2026-05-12 v3: URL `?tab=climate|infra|suitability` 기반 view switcher.
 * - climate 탭(기본): weather API 3 호출만
 * - infra 탭: sgis + hira + education 9~27 호출 (탭 클릭 시에만)
 * - suitability 탭: weather + client selector
 * 첫 페인트 시 미선택 탭 데이터는 fetch 안 함 → 속도 핵심 개선.
 */
export default async function RegionsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const regions = parseRegions(params);
  const selectedCropId = params.crop ?? null;
  const hasSelection = regions.length > 0;
  const tab: TabId = isTabId(params.tab) ? params.tab : "climate";

  const selectedRegionIds = regions.map((r) => r.id);

  // 탭 전환 시 보존할 query string (regions + crop)
  const baseParams = new URLSearchParams();
  if (!params.regions && params.stations) {
    baseParams.set("stations", regions.map((r) => r.station.stnId).join(","));
  } else if (selectedRegionIds.length > 0) {
    baseParams.set("regions", selectedRegionIds.join(","));
  }
  if (params.crop) baseParams.set("crop", params.crop);
  const baseQuery = baseParams.toString();

  return (
    <div className={s.page}>
      <BreadcrumbJsonLd
        items={[
          { name: "지역 탐색", href: "/regions" },
          { name: "지역 비교", href: "/regions/compare" },
        ]}
      />

      <Suspense>
        <RoadmapBanner />
      </Suspense>

      <Link href="/regions" className={s.backLink}>
        ← 지역 목록으로
      </Link>

      <PageHeader
        icon={<Icon icon={MapPin} size="md" />}
        label="Region Compare"
        title="지역 비교"
        description="같은 도 안에서도 최대 3곳까지 골라 기후와 생활 인프라, 작물 적합성을 비교해 보세요."
      />

      <Suspense
        fallback={
          <div
            className={s.selectorSkeleton}
            aria-busy="true"
            aria-label="지역 선택 로딩 중"
          />
        }
      >
        <RegionCardsSelector selectedRegionIds={selectedRegionIds} />
      </Suspense>

      {hasSelection && (
        <>
          <div className={s.compareNav} data-compare-actions="" id="compare-navigation">
            <ol className={s.selectedLabels} aria-label="비교 중인 지역">
              {regions.map((region, i) => (
                <li key={region.id}><span aria-hidden="true">{i + 1}</span>{region.label}</li>
              ))}
            </ol>
            <CompareTabs activeTab={tab} baseQuery={baseQuery} regionCount={regions.length} />
          </div>
          {/* 모바일 탭 클릭 시 스크롤 목적지 (compare-tabs.tsx) — 작물 적합성은 여기 바로 아래가 작물 검색창 */}
          <div id="compare-content" className={s.contentWrap}>
            <CompareLoadingOverlay />
            <Suspense key={tab} fallback={<CompareDataSkeleton />}>
              {tab === "climate" && (
                <ClimateView regions={regions} />
              )}
              {tab === "infra" && <InfraView regions={regions} />}
              {tab === "suitability" && (
                <SuitabilityView
                  regions={regions}
                  selectedCropId={selectedCropId}
                />
              )}
            </Suspense>
          </div>
          <section aria-labelledby="next-regions" data-compare-actions="" className={s.nextSteps}>
            <h2 id="next-regions">지역별로 더 알아보기</h2>
            {regions.map((region) => {
              const href = `/regions/${region.id.replace(":", "/")}`;
              const programList = listRegionHref("/programs", region.province.name);
              const programsHref = region.sigungu
                ? `${href}#sigungu-programs`
                : programList === "/programs" ? `${href}#region-programs` : programList;
              return (
                <div className={s.nextRow} key={region.id}>
                  <strong>{region.label}</strong>
                  <Link href={href} aria-label={`${region.label} 지역 상세`}>지역 상세</Link>
                  <Link href={programsHref} aria-label={`${region.label} 지원사업`}>지원사업</Link>
                </div>
              );
            })}
            <Link className={s.simulatorLink} href="/costs#simulator">정착 비용 계산하기 →</Link>
          </section>
        </>
      )}
    </div>
  );
}
