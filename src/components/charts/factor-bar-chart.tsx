"use client";

import { useMemo } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from "recharts";
import type { Factor } from "@/lib/data/stats";

/** Recharts가 content element에 주입하는 Tooltip props */
interface ChartTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: Factor & { rank: number; pctLabel: string }; color?: string }>;
}
import s from "./chart-styles.module.css";

interface Props {
  data: Factor[];
  /** "positive" = 만족 (그린), "negative" = 불만족 (레드) */
  variant?: "positive" | "negative";
  /** 상위 N개까지만 강조 (기본: 2) */
  highlightTop?: number;
  /** 값 라벨 소수 자릿수 — 지정하면 23 도 "23.0" 으로 맞춘다(같은 차트에 39.3 과 23 이 섞이지 않게, 10/4 QA) */
  decimals?: number;
}

const COLOR_POSITIVE = "#1B6B5A";
const COLOR_POSITIVE_MUTED = "rgba(27, 107, 90, 0.18)";
const COLOR_NEGATIVE = "#DC2626";
const COLOR_NEGATIVE_MUTED = "rgba(220, 38, 38, 0.18)";

/* ── 커스텀 툴팁 ── */
function CustomTooltip({ active, payload }: ChartTooltipProps) {
  if (!active || !payload?.length) return null;
  const { label, pctLabel, rank } = payload[0].payload;
  return (
    <div className={s.tooltip}>
      <p className={s.tooltipLabel}>{rank}위</p>
      <div className={s.tooltipRow}>
        <span
          className={s.tooltipDot}
          style={{ background: payload[0].color }}
        />
        <span>{label}</span>
        <span className={s.tooltipValue}>{pctLabel}%</span>
      </div>
    </div>
  );
}

export default function FactorBarChart({
  data,
  variant = "positive",
  highlightTop = 2,
  decimals,
}: Props) {
  const formatPct = (v: number) => (decimals == null ? String(v) : v.toFixed(decimals));
  const enrichedData = useMemo(
    () =>
      data.map((d, i) => ({
        ...d,
        rank: i + 1,
        isSignificant: i < highlightTop,
        pctLabel: decimals == null ? String(d.pct) : d.pct.toFixed(decimals),
      })),
    [data, highlightTop, decimals],
  );

  const mainColor = variant === "positive" ? COLOR_POSITIVE : COLOR_NEGATIVE;
  const mutedColor =
    variant === "positive" ? COLOR_POSITIVE_MUTED : COLOR_NEGATIVE_MUTED;

  return (
    <div className={`${s.chartWrapper} ${s.chartWrapperShort}`}>
      <ResponsiveContainer width="100%" height={data.length * 48 + 20}>
        <BarChart
          data={enrichedData}
          layout="vertical"
          margin={{ top: 0, right: 40, left: 0, bottom: 0 }}
        >
          <XAxis
            type="number"
            tick={{ fontSize: 11, fill: "var(--muted-foreground-strong)" }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => `${v}%`}
            domain={[0, "auto"]}
          />
          <YAxis
            type="category"
            dataKey="label"
            tick={{ fontSize: 13, fill: "#374151", fontWeight: 600 }}
            tickLine={false}
            axisLine={false}
            width={100}
          />

          <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(0,0,0,0.03)" }} />

          <Bar
            dataKey="pct"
            radius={[0, 6, 6, 0]}
            animationDuration={800}
            animationEasing="ease-out"
            barSize={28}
            label={{
              position: "right",
              fontSize: 13,
              fontWeight: 700,
              fill: "#374151",
              formatter: (v: unknown) => (typeof v === "number" ? `${formatPct(v)}%` : `${v}%`),
            }}
          >
            {enrichedData.map((entry) => (
              <Cell
                key={entry.label}
                fill={entry.isSignificant ? mainColor : mutedColor}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
