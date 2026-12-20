import { Thermometer, CloudRain, Sun, Droplets } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { CompareHighlights, MetricStatCard, type MetricRow } from "./metric-stat-card";
import { fetchMultipleClimateData, type ClimateData } from "@/lib/api/weather";
import { AutoGlossary } from "@/components/ui/auto-glossary";
import { LazyClimateRadar } from "./charts-lazy";
import { DataSource } from "@/components/ui/data-source";
import { ReferenceNotice } from "@/components/ui/reference-notice";
import { SwipeHint } from "@/components/ui/swipe-hint";
import type { RegionItem } from "./region-item";
import { StationNotice } from "./station-notice";
import s from "./climate-view.module.css";
import shared from "./page.module.css";

interface Props {
  regions: RegionItem[];
}

/**
 * 기후 탭 — 토스 스타일 통합 비교.
 * - 상단: Region headline strip + 4 metric stat card
 * - 가운데: 관측소별 Radar
 * - 하단: Region description + 정확한 수치 detail table
 */
export async function ClimateView({ regions }: Props) {
  const stationIds = [...new Set(regions.map((r) => r.station.stnId))];
  const climateData = await fetchMultipleClimateData(stationIds);

  if (climateData.length === 0) {
    return (
      <div className={shared.viewEmptyState}>
        <p className={shared.viewEmptyText}>
          기상청 데이터 연결을 정비하고 있어요. 지금은 기후 비교를 보여드리지 못해요.
        </p>
      </div>
    );
  }

  const climateByStation = new Map(climateData.map((c) => [c.stnId, c]));

  const samePeriod = climateData.every((item) => item.period === climateData[0].period);
  const unavailable = regions.filter((r) => !climateByStation.has(r.station.stnId));

  // 같은 관측소를 공유하는 지역은 하나의 관측값으로 비교한다.
  const byStation = stationIds.map((id) => {
    const group = regions.filter((r) => r.station.stnId === id);
    return group.length === 1 ? group[0] : { ...group[0], label: `${group[0].station.name} 관측소` };
  });
  const metrics = buildMetricRows(byStation, climateByStation);

  return (
    <>
      <StationNotice regions={regions} />
      {unavailable.length > 0 && (
        <p className={shared.viewEmptyText}>
          {unavailable.map((r) => r.label).join(", ")} 기후 자료가 없어 해당 값은 제외했어요.
        </p>
      )}
      {!samePeriod && (
        <p className={shared.viewEmptyText}>
          관측 기간이 달라 순위와 차트 대신 관측소별 수치만 표시해요.
        </p>
      )}
      {samePeriod && <CompareHighlights metrics={metrics} />}
      {samePeriod && (
        <div className={s.metricGrid}>
          {metrics.map((m) => (
            <MetricStatCard key={m.id} metric={m} />
          ))}
        </div>
      )}

      {samePeriod && !unavailable.length && byStation.length >= 2 && (
        <section
          className={shared.chartSection}
          aria-labelledby="climate-chart-heading"
        >
          <h2 id="climate-chart-heading" className={shared.chartSectionTitle}>
            기후 종합 비교
          </h2>
          <LazyClimateRadar
            data={byStation
              .map((region) => {
                const climate = climateByStation.get(region.station.stnId);
                if (!climate) return null;
                return {
                  stationName: climate.stnName,
                  provinceName: region.province.shortName,
                  avgTemp: climate.avgTemp,
                  maxTemp: climate.maxTemp,
                  minTemp: climate.minTemp,
                  totalPrecipitation: climate.totalPrecipitation,
                  totalSunshine: climate.totalSunshine,
                  avgHumidity: climate.avgHumidity,
                };
              })
              .filter((d): d is NonNullable<typeof d> => d !== null)}
          />
        </section>
      )}

      {/* Region 컨텍스트 — description (있는 경우만) */}
      <RegionContextStrip regions={regions} />

      {/* 상세 비교 — 더 정확한 수치 (최고/최저 기온 포함) */}
      <section aria-labelledby="climate-detail-heading">
        <div className={shared.tableCard}>
          <div className={shared.tableCardHeader}>
            <h2 id="climate-detail-heading" className={shared.tableCardTitle}>
              정확한 수치 비교
            </h2>
            <p className={shared.tableCardDesc}>
              {samePeriod
                ? `${climateData[0].period} 기준 관측 데이터`
                : climateData.map((item) => `${item.stnName} ${item.period}`).join(" · ")}
            </p>
          </div>
          <SwipeHint />
          <div className={shared.tableWrap} data-compare-actions="" tabIndex={0} role="region" aria-label="기후 상세 표 가로 스크롤">
            <table className={shared.table}>
              <caption className={shared.srOnly}>지역별 기후 상세 비교</caption>
              <thead>
                <tr>
                  <th className={shared.th} scope="col">
                    항목
                  </th>
                  {regions.map((r) => (
                    <th key={r.id} className={shared.th} scope="col">
                      {r.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <ComparisonRow
                  label="평균기온"
                  unit="℃"
                  values={regions.map(
                    (r) => climateByStation.get(r.station.stnId)?.avgTemp ?? null,
                  )}
                  highlight="none"
                />
                <ComparisonRow
                  label="최고기온"
                  unit="℃"
                  values={regions.map(
                    (r) => climateByStation.get(r.station.stnId)?.maxTemp ?? null,
                  )}
                  highlight={samePeriod ? "max" : "none"}
                />
                <ComparisonRow
                  label="최저기온"
                  unit="℃"
                  values={regions.map(
                    (r) => climateByStation.get(r.station.stnId)?.minTemp ?? null,
                  )}
                  highlight={samePeriod ? "min" : "none"}
                />
                <ComparisonRow
                  label="누적 강수량"
                  unit="mm"
                  values={regions.map(
                    (r) =>
                      climateByStation.get(r.station.stnId)?.totalPrecipitation ??
                      null,
                  )}
                  highlight="none"
                />
                <ComparisonRow
                  label="누적 일조시간"
                  unit="시간"
                  values={regions.map(
                    (r) =>
                      climateByStation.get(r.station.stnId)?.totalSunshine ?? null,
                  )}
                  highlight={samePeriod ? "max" : "none"}
                />
                <ComparisonRow
                  label="평균 습도"
                  unit="%"
                  values={regions.map(
                    (r) =>
                      climateByStation.get(r.station.stnId)?.avgHumidity ?? null,
                  )}
                  highlight="none"
                />
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <ReferenceNotice text="비교 데이터는 기상청 ASOS 관측소 일자료를 가공한 참고 자료예요. 시·군·구 선택 시 기상은 시·도 대표 관측소 데이터예요." />
      <DataSource source="기상청 종관기상관측(ASOS) · 공공데이터포털 (data.go.kr) · 공공누리 제1유형" />
    </>
  );
}

function buildMetricRows(
  regions: RegionItem[],
  climateByStation: Map<string, ClimateData>,
): MetricRow[] {
  const make = (
    id: string,
    title: string,
    unit: string,
    icon: LucideIcon,
    emphasis: "highest" | "lowest",
    high: string,
    low: string,
    pick: (c: ClimateData) => number,
  ): MetricRow => ({
    id,
    title,
    unit,
    icon,
    emphasis,
    emphasisLabelHighest: high,
    emphasisLabelLowest: low,
    rows: regions.map((r) => {
      const climate = climateByStation.get(r.station.stnId);
      return {
        regionId: r.id,
        regionLabel: r.label,
        value: climate ? pick(climate) : null,
      };
    }),
  });

  return [
    make(
      "avgTemp",
      "평균기온",
      "℃",
      Thermometer,
      "highest",
      "가장 따뜻해요",
      "가장 서늘해요",
      (c) => c.avgTemp,
    ),
    make(
      "precip",
      "누적 강수량",
      "mm",
      CloudRain,
      "highest",
      "비가 가장 많아요",
      "비가 가장 적어요",
      (c) => c.totalPrecipitation,
    ),
    make(
      "sunshine",
      "누적 일조시간",
      "시간",
      Sun,
      "highest",
      "햇볕이 가장 풍부해요",
      "햇볕이 가장 적어요",
      (c) => c.totalSunshine,
    ),
    make(
      "humidity",
      "평균 습도",
      "%",
      Droplets,
      "highest",
      "가장 습해요",
      "가장 건조해요",
      (c) => c.avgHumidity,
    ),
  ];
}

// ============================================================================
// Region Description Strip — 카드 나열 대신 한 줄로 컨텍스트만
// ============================================================================

function RegionContextStrip({ regions }: { regions: RegionItem[] }) {
  const items = regions
    .map((r) => ({
      region: r,
      text: (r.sigungu ? r.sigungu.description : r.station.description) ?? null,
    }))
    .filter((e): e is { region: RegionItem; text: string } => e.text !== null);

  if (items.length === 0) return null;

  return (
    <section className={s.contextStrip} aria-label="지역 컨텍스트">
      {items.map(({ region, text }) => (
        <div key={region.id} className={s.contextItem}>
          <span className={s.contextLabel}>
            {region.label}
          </span>
          <p className={s.contextText}>
            <AutoGlossary text={text} />
          </p>
        </div>
      ))}
    </section>
  );
}

// ============================================================================
// 정확한 수치 비교 테이블 (기존 패턴 유지)
// ============================================================================

function ComparisonRow({
  label,
  unit,
  values,
  highlight,
}: {
  label: string;
  unit: string;
  values: (number | null)[];
  highlight: "max" | "min" | "none";
}) {
  const numericValues = values.filter((v): v is number => v !== null);
  const maxVal = numericValues.length > 0 ? Math.max(...numericValues) : 0;
  const minVal = numericValues.length > 0 ? Math.min(...numericValues) : 0;
  return (
    <tr>
      <td className={shared.tdLabel}>{label}</td>
      {values.map((val, i) => {
        if (val === null) {
          return (
            <td key={i} className={shared.tdValue}>
              <span className={shared.tdNoData}>—</span>
            </td>
          );
        }
        const isHighlighted =
          numericValues.length === values.length && minVal !== maxVal &&
          ((highlight === "max" && val === maxVal) || (highlight === "min" && val === minVal));
        return (
          <td key={i} className={shared.tdValue}>
            <span className={isHighlighted ? shared.tdHighlight : undefined}>
              {val.toLocaleString()}
            </span>
            <span className={shared.tdUnit}>{unit}</span>
          </td>
        );
      })}
    </tr>
  );
}
