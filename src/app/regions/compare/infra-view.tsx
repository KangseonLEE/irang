import { Suspense } from "react";
import { Users, Home, HeartPulse, GraduationCap, Wallet, TrendingDown } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { CompareHighlights, MetricStatCard, type MetricRow } from "./metric-stat-card";
import {
  fetchPopulationData,
  fetchSigunguPopulationData,
} from "@/lib/api/sgis";
import {
  fetchMedicalFacilities,
  fetchSigunguMedicalFacilities,
} from "@/lib/api/hira";
import {
  fetchSchoolCounts,
  fetchSigunguSchoolCounts,
} from "@/lib/api/education";
import { loadPrograms } from "@/lib/data/programs";
import { countOpenPrograms } from "./open-programs";
import { LazyPopulationBars } from "./charts-lazy";
import { DataSource } from "@/components/ui/data-source";
import { ReferenceNotice } from "@/components/ui/reference-notice";
import { getRegionReorganization } from "@/lib/data/region-reorganizations";
import { withJosa } from "@/lib/format";
import type { RegionItem } from "./region-item";
import s from "./climate-view.module.css";
import shared from "./page.module.css";

interface Props {
  regions: RegionItem[];
}

interface RegionInfraData {
  region: RegionItem;
  population: number | null;
  householdCount: number | null;
  agingRate: number | null;
  schoolCount: number | null;
}

/**
 * 생활 인프라 탭 — 토스 스타일 metric stat card.
 * - 6 metric: 인구·가구·고령화·의료·학교·지원사업
 * - 차트는 보조로 (기존 LazyPopulationBars)
 * sgis + hira + education 호출이라 가장 무거움 — tab=infra 일 때만.
 */
export async function InfraView({ regions }: Props) {
  // 심평원은 응답 지연 시 재시도한다. 인구·학교·지원사업은 그동안 먼저 보여준다.
  const medical = fetchMedicalMetric(regions);
  const [infraData, listings] = await Promise.all([
    fetchInfraForRegions(regions),
    loadPrograms().catch(() => null),
  ]);

  const selectionKey = regions.map((r) => r.id).join(",");
  const comparable = regions.every((r) => !!r.sigungu === !!regions[0].sigungu);
  const metrics = buildInfraMetricRows(infraData, listings?.programs ?? null);
  // 원천만 새 구로 바뀌어 셀 수 없는 지역(countsUnavailable) — 의료기관·학교는 '—' (10/7, 지금은 해당 없음)
  const reorgLabels = regions
    .filter((r) => r.sigungu && getRegionReorganization(r.sigungu.id)?.countsUnavailable)
    .map((r) => r.label);

  return (
    <>
      {comparable ? (
        <CompareHighlights metrics={metrics.filter((m) => ["school", "aging", "population"].includes(m.id))} />
      ) : (
        <p className={shared.oneSummaryCard}>
          시·도 전체와 시·군·구가 섞여 있어 순위 없이 수치만 보여드려요. 같은 행정 단위끼리 골라 비교해 보세요.
        </p>
      )}
      <div className={s.metricGrid}>
        {metrics.map((m) => (
          <MetricStatCard key={m.id} metric={m} comparable={comparable} />
        ))}
        <Suspense
          key={selectionKey}
          fallback={<div className={s.metricCard} role="status">의료기관 수를 확인하고 있어요…</div>}
        >
          <MedicalCard metric={medical} comparable={comparable} />
        </Suspense>
      </div>
      {comparable && regions.length >= 2 && (
        <Suspense key={selectionKey} fallback={null}>
          <InfraChart data={infraData} metric={medical} />
        </Suspense>
      )}

      <ReferenceNotice text={`인구·의료·학교는 선택한 행정 단위의 통계예요. 모집 중인 지원사업은 전국·시도 공통 사업을 포함하고, 시·군·구 선택 시 다른 시·군·구 전용 사업은 제외해요.${listings?.source === "fallback" ? " 현재 자체 수록한 공고만 집계했어요." : ""}`} />
      {reorgLabels.length > 0 && (
        <ReferenceNotice
          text={`${withJosa(reorgLabels.join("·"), "은")} 2026년 7월 1일 행정구역 개편으로 의료기관·학교 수를 확인할 수 없어 —로 표시해요.`}
        />
      )}
      <DataSource source="통계지리정보서비스(SGIS) · 건강보험심사평가원 · 교육부 NEIS · 공공누리 제1유형" />
    </>
  );
}

async function fetchMedicalMetric(regions: RegionItem[]): Promise<MetricRow> {
  const rows = await Promise.all(regions.map(async ({ id, label, province, sigungu }) => {
    const { hiraSidoCd } = province;
    const result = sigungu
      ? sigungu.hiraSgguCd && !getRegionReorganization(sigungu.id)?.countsUnavailable
        ? await fetchSigunguMedicalFacilities(hiraSidoCd, sigungu.hiraSgguCd).catch(() => null)
        : null
      : (await fetchMedicalFacilities([hiraSidoCd]).catch(() => []))[0];
    return { regionId: id, regionLabel: label, value: result?.totalCount ?? null };
  }));
  return {
    id: "medical", title: "의료기관 수", unit: "개소", icon: HeartPulse,
    emphasis: "highest", emphasisLabelHighest: "의료기관이 가장 많아요", emphasisLabelLowest: "의료기관이 가장 적어요",
    rows,
  };
}

async function MedicalCard({ metric, comparable }: { metric: Promise<MetricRow>; comparable: boolean }) {
  const data = await metric;
  return <MetricStatCard metric={data} comparable={comparable} />;
}

async function InfraChart({ data, metric }: { data: RegionInfraData[]; metric: Promise<MetricRow> }) {
  const { rows } = await metric;
  // 비교 대상이 빠진 차트가 전체 순위처럼 보이지 않게 한다.
  const showPopulation = data.every((row) => row.population !== null);
  const showSchools = data.every((row) => row.schoolCount !== null);
  const showMedical = rows.every((row) => row.value !== null);
  if (!showPopulation && !showSchools && !showMedical) return null;
  return (
    <section className={shared.chartSection} aria-labelledby="infra-chart-heading">
      <h2 id="infra-chart-heading" className={shared.chartSectionTitle}>생활 인프라 한눈에</h2>
      <LazyPopulationBars data={data.map((item, i) => ({
        provinceName: item.region.label,
        population: showPopulation ? item.population : null,
        medicalCount: showMedical ? rows[i].value : null,
        schoolCount: showSchools ? item.schoolCount : null,
      }))} />
    </section>
  );
}

function buildInfraMetricRows(
  data: RegionInfraData[],
  programs: Awaited<ReturnType<typeof loadPrograms>>["programs"] | null,
): MetricRow[] {
  const make = (
    id: string,
    title: string,
    unit: string,
    icon: LucideIcon,
    emphasis: "highest" | "lowest",
    high: string,
    low: string,
    pick: (i: RegionInfraData) => number | null,
  ): MetricRow => ({
    id,
    title,
    unit,
    icon,
    emphasis,
    emphasisLabelHighest: high,
    emphasisLabelLowest: low,
    rows: data.map((item) => ({
      regionId: item.region.id,
      regionLabel: item.region.label,
      value: pick(item),
    })),
  });

  return [
    make(
      "population",
      "인구수",
      "명",
      Users,
      "highest",
      "인구가 가장 많아요",
      "가장 작은 지역",
      (i) => i.population,
    ),
    make(
      "household",
      "가구수",
      "가구",
      Home,
      "highest",
      "가구가 가장 많아요",
      "가구가 가장 적어요",
      (i) => i.householdCount,
    ),
    make(
      "aging",
      "고령화율",
      "%",
      TrendingDown,
      "lowest",
      "고령화 비율 높음",
      "고령화율이 가장 낮아요",
      (i) => i.agingRate,
    ),
    make(
      "school",
      "학교 수",
      "개교",
      GraduationCap,
      "highest",
      "학교가 가장 많아요",
      "학교가 가장 적어요",
      (i) => i.schoolCount,
    ),
    {
      id: "programs",
      title: "모집 중 지원사업",
      unit: "건",
      icon: Wallet,
      emphasis: "highest",
      emphasisLabelHighest: "지원사업이 가장 많아요",
      emphasisLabelLowest: "지원사업이 적어요",
      rows: data.map(({ region: r }) => ({
        regionId: r.id,
        regionLabel: r.label,
        value: programs ? countOpenPrograms(programs, r) : null,
      })),
    },
  ];
}

async function fetchInfraForRegions(regions: RegionItem[]): Promise<RegionInfraData[]> {
  return Promise.all(regions.map(async (region) => {
    const { eduCode, sgisCode } = region.province;
    const local = region.sigungu;
    // 선택한 시·군·구 자료가 누락돼도 시·도 전체 값으로 대체하지 않는다.
    const [pop, school] = await Promise.all([
      (local
        ? fetchSigunguPopulationData(local.sgisCode)
        : fetchPopulationData([sgisCode]).then((items) => items[0])
      ).catch(() => null),
      (local
        ? getRegionReorganization(local.id)?.countsUnavailable
          ? Promise.resolve(null)
          : fetchSigunguSchoolCounts(eduCode, local.name)
        : fetchSchoolCounts([eduCode]).then((items) => items[0])
      ).catch(() => null),
    ]);
    return {
      region,
      population: pop?.population ?? null,
      householdCount: pop?.householdCount ?? null,
      agingRate: pop?.agingRate ?? null,
      schoolCount: school?.totalCount ?? null,
    };
  }));
}
