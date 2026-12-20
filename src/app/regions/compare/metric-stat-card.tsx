import type { LucideIcon } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import s from "./climate-view.module.css";
import shared from "./page.module.css";

export interface MetricRow {
  id: string;
  title: string;
  unit: string;
  icon: LucideIcon;
  /** "highest"는 가장 큰 값을 강조, "lowest"는 가장 작은 값을 강조. */
  emphasis: "highest" | "lowest";
  emphasisLabelHighest: string; // e.g. "가장 따뜻해요"
  emphasisLabelLowest: string; // e.g. "가장 서늘해요"
  rows: { regionId: string; regionLabel: string; value: number | null }[];
}

/** 같은 범위에서 빠짐없이 관측한 항목만 비교한다. 공동 최고·최저는 모두 표시한다. */
export function metricDifference({ rows, emphasis }: Pick<MetricRow, "rows" | "emphasis">) {
  const values = rows.map((row) => row.value).filter((v): v is number => v !== null && Number.isFinite(v));
  if (values.length < 2 || values.length !== rows.length) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (max === min) return null;
  const value = emphasis === "highest" ? max : min;
  return {
    value,
    spread: Number((max - min).toFixed(2)),
    labels: rows.filter((row) => row.value === value).map((row) => row.regionLabel).join(" · "),
  };
}

export function CompareHighlights({ metrics }: { metrics: MetricRow[] }) {
  const highlights = metrics.flatMap((metric) => {
    const diff = metricDifference(metric);
    return diff ? [{ metric, diff }] : [];
  }).slice(0, 3);
  if (!highlights.length) return null;
  return (
    <section className={shared.oneSummaryCard} data-compare-actions="" aria-label="주요 차이">
      <h2 className={shared.oneSummaryTitle}>주요 차이</h2>
      <dl className={s.highlights}>
        {highlights.map(({ metric, diff }) => {
          const unit = metric.id === "aging" ? "%p" : metric.unit;
          return (
            <div key={metric.id}>
              <dt>{metric.title} {metric.emphasis === "highest" ? "최대" : "최소"}</dt>
              <dd>
                <strong>{diff.labels} {diff.value.toLocaleString("ko-KR")}{metric.unit}</strong>
                <span>최대·최소 차이 {diff.spread.toLocaleString("ko-KR")}{unit}</span>
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}

export function MetricStatCard({ metric, comparable = true }: { metric: MetricRow; comparable?: boolean }) {
  const validValues = metric.rows
    .filter((r): r is { regionId: string; regionLabel: string; value: number } =>
      r.value !== null && Number.isFinite(r.value),
    );

  if (validValues.length === 0) {
    return (
      <article className={s.metricCard}>
        <header className={s.metricCardHeader}>
          <span className={s.metricCardIcon}>
            <Icon icon={metric.icon} size="sm" />
          </span>
          <h3 className={s.metricCardTitle}>{metric.title}</h3>
          <span className={s.metricCardUnit}>{metric.unit}</span>
        </header>
        <p className={s.metricCardEmpty}>자료를 불러오지 못했어요</p>
      </article>
    );
  }

  const maxVal = Math.max(...validValues.map((r) => r.value));
  const minVal = Math.min(...validValues.map((r) => r.value));
  const diff = comparable ? metricDifference(metric) : null;
  // 0을 기준으로 비율을 표시한다. 음수(평균기온)가 섞인 경우는 최솟값부터 그린다.
  const baseline = Math.min(minVal, 0);
  const barPercent = (v: number) =>
    maxVal === baseline ? 0 : ((v - baseline) / (maxVal - baseline)) * 100;

  return (
    <article className={s.metricCard}>
      <header className={s.metricCardHeader}>
        <span className={s.metricCardIcon}>
          <Icon icon={metric.icon} size="sm" />
        </span>
        <h3 className={s.metricCardTitle}>{metric.title}</h3>
        <span className={s.metricCardUnit}>{metric.unit}</span>
      </header>
      <ul className={s.metricRowList} data-compare-actions="">
        {metric.rows.map((r) => {
          const value = Number.isFinite(r.value) ? r.value : null;
          const isTarget = value !== null && value === diff?.value;
          return (
            <li key={r.regionId} className={s.metricRow}>
              <span className={s.metricRowLabel}>{r.regionLabel}</span>
              <div
                className={`${s.metricRowBarTrack} ${isTarget ? s.metricRowBarTrackTarget : ""}`}
              >
                {comparable && value !== null && (
                  <div
                    className={`${s.metricRowBar} ${isTarget ? s.metricRowBarTarget : ""}`}
                    style={{ width: `${barPercent(value)}%` }}
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`${s.metricRowValue} ${isTarget ? s.metricRowValueTarget : ""}`}
                >
                  {value === null ? "—" : value.toLocaleString("ko-KR")}
                  {value !== null && (
                    <span className={s.metricRowUnit}>{metric.unit}</span>
                  )}
                </span>
              </div>
            </li>
          );
        })}
      </ul>
      {validValues.length < metric.rows.length && (
        <p className={s.metricCardFooter}>— 표시된 지역은 자료가 없어 순위를 생략했어요.</p>
      )}
      {diff && (
        <footer className={s.metricCardFooter}>
          <span className={s.metricCardFooterLabel}>
            {metric.emphasis === "highest"
              ? metric.emphasisLabelHighest
              : metric.emphasisLabelLowest}
          </span>
          <span className={s.metricCardFooterRegion}>{diff.labels}</span>
        </footer>
      )}
    </article>
  );
}
