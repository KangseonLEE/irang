import { Suspense } from "react";
import Image from "next/image";
import Link from "@/components/ui/app-link";
import {
  MapPin,
  Sprout,
  CloudSun,
  ClipboardCheck,
  Lightbulb,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import {
  fetchMultipleClimateData,
  type ClimateData,
} from "@/lib/api/weather";
import { CROPS, CROP_DETAILS } from "@/lib/data/crops";
import { getCropImageSrc } from "@/lib/crop-image";
import { PROVINCES } from "@/lib/data/regions";
import { MAX_COMPARE_REGIONS } from "@/lib/region-comparison";
import { StationNotice } from "./station-notice";
import {
  parseClimateTemp,
  evaluateTemperatureFit,
  type TempFit,
} from "@/lib/parse-climate-temp";
import { CropSuitabilitySelector } from "./crop-suitability-selector";
import { DataSource } from "@/components/ui/data-source";
import { ReferenceNotice } from "@/components/ui/reference-notice";
import type { RegionItem } from "./region-item";
import { withJosa } from "@/lib/format";
import { CROP_SIGUNGU_AREAS } from "@/lib/data/crop-sigungu-areas";
import s from "./suitability-view.module.css";
import metric from "./climate-view.module.css";

interface Props {
  regions: RegionItem[];
  selectedCropId: string | null;
}

const FIT_TONE: Record<TempFit, { label: string; tone: string }> = {
  good: { label: "적합", tone: "fitGood" },
  marginal: { label: "보통", tone: "fitMarginal" },
  poor: { label: "부적합", tone: "fitPoor" },
};

/**
 * 작물 적합성 탭 — climate-view·infra-view 와 동일한 metric stat card 패턴.
 * - 작물 selector (chip)
 * - 작물 선택 후: 주산지 / 기온 적합도 / 종합 의견 3개 metric card
 * - 추천 적합 지역 칩 + 작물 총평
 */
export async function SuitabilityView({ regions, selectedCropId }: Props) {
  const stationIds = [...new Set(regions.map((r) => r.station.stnId))];
  const climateData = selectedCropId ? await fetchMultipleClimateData(stationIds) : [];
  const climateByStation = new Map(climateData.map((c) => [c.stnId, c]));

  const crop = selectedCropId
    ? CROPS.find((c) => c.id === selectedCropId)
    : null;
  const detail = selectedCropId
    ? CROP_DETAILS.find((d) => d.id === selectedCropId)
    : null;

  return (
    <>
      {/* 1. 작물 선택 */}
      <Suspense fallback={<div className={s.selectorSkeleton} aria-busy="true" />}>
        <CropSuitabilitySelector crops={CROPS} selectedId={selectedCropId} />
      </Suspense>

      {/* 2. 작물 미선택 안내 */}
      {!crop && (
        <div className={s.guideCard}>
          <Icon icon={Sprout} size="md" className={s.guideIcon} />
          <div>
            <p className={s.guideTitle}>작물을 골라 보세요</p>
            <p className={s.guideText}>
              선택한 작물이 비교 중인 지역에서 잘 자랄 수 있는지 한눈에 확인할 수 있어요.
            </p>
          </div>
        </div>
      )}

      {/* 3. 작물 선택 시: 요약 + metric cards + 추천 */}
      {crop && detail && (
        <>
          <CropSummary crop={crop} detail={detail} />
          <StationNotice regions={regions} />

          <SuitabilityMetrics
            regions={regions}
            climateByStation={climateByStation}
            detail={detail}
            cropName={crop.name}
          />

          <SuggestionStrip
            regions={regions}
            detail={detail}
            cropName={crop.name}
            cropId={crop.id}
          />

          {detail.prosCons?.verdict && (
            <div className={s.verdictBanner}>
              <span className={s.verdictBannerLabel}>
                <Icon icon={Lightbulb} size="sm" />
                작물 총평
              </span>
              <p className={s.verdictBannerText}>{detail.prosCons.verdict}</p>
            </div>
          )}
        </>
      )}

      <ReferenceNotice text="기온 적합도는 시·도 대표 관측소 평균기온을 이용한 추정치예요. 생육적온은 평균기온에 11℃를 더해 비교해요. 실제 재배 전에는 토양·일조·시설 조건도 확인하세요." />
      <DataSource source="기상청 ASOS · 농촌진흥청 작물별 재배 권장 환경" />
    </>
  );
}

// ============================================================================
// 작물 요약 (선택된 작물의 메타)
// ============================================================================

function CropSummary({
  crop,
  detail,
}: {
  crop: (typeof CROPS)[number];
  detail: (typeof CROP_DETAILS)[number];
}) {
  return (
    <div className={s.cropSummary}>
      <Image
        src={getCropImageSrc(crop.id)}
        alt=""
        width={56}
        height={56}
        className={s.cropImage}
      />
      <div className={s.cropMeta}>
        <span className={s.cropName}>{crop.name}</span>
        <span className={s.cropTags}>
          {crop.category} · {crop.difficulty} · {crop.growingSeason}
        </span>
        <span className={s.cropClimate}>권장 기후 · {detail.cultivation.climate}</span>
      </div>
    </div>
  );
}

// ============================================================================
// Suitability Metric Cards — 3개 metric × region 행
// ============================================================================

interface VerdictResult {
  region: RegionItem;
  climate: ClimateData | undefined;
  isMajorRegion: boolean | null;
  tempFit: TempFit | null;
  verdict: string;
}

function SuitabilityMetrics({
  regions,
  climateByStation,
  detail,
  cropName,
}: {
  regions: RegionItem[];
  climateByStation: Map<string, ClimateData>;
  detail: (typeof CROP_DETAILS)[number];
  cropName: string;
}) {
  const parsed = parseClimateTemp(detail.cultivation.climate);
  const sigunguTop = CROP_SIGUNGU_AREAS[detail.id]?.top;
  const isFacility = parsed?.type === "facilityControlled";
  const periods = new Set([...climateByStation.values()].map((c) => c.period));
  const results: VerdictResult[] = regions.map((region) => {
    const climate = climateByStation.get(region.station.stnId);
    const local = region.sigungu;
    const isMajorRegion = local
      ? sigunguTop?.some((t) => t.sigunguId === local.id) ?? null
      : detail.majorRegions.includes(region.province.name);
    const tempFit = parsed && !isFacility && parsed.min !== null && climate && Number.isFinite(climate.avgTemp)
      ? evaluateTemperatureFit(parsed, climate.avgTemp)
      : null;
    return {
      region,
      climate,
      isMajorRegion,
      tempFit,
      verdict: generateVerdict(
        region.label,
        isMajorRegion,
        tempFit,
        cropName,
        isFacility,
      ),
    };
  });

  return (
    <div className={metric.metricGrid}>
      <BadgeMetricCard
        title="주산지 여부"
        icon={MapPin}
        rows={results.map((r) => ({
          regionId: r.region.id,
          regionLabel: r.region.label,
          badge: r.isMajorRegion === null ? "자료 없음" : r.isMajorRegion ? "주산지" : "목록 외",
          tone: r.isMajorRegion ? "fitGood" : "fitUnknown",
          subText: null,
        }))}
        footerLabel={regions.some((r) => r.sigungu)
          ? "시·군·구는 재배면적 상위 목록을 기준으로 표시해요."
          : "시·도별 주요 산지 목록을 기준으로 표시해요."}
      />

      <BadgeMetricCard
        title="기온 적합도"
        icon={CloudSun}
        rows={results.map((r) => ({
          regionId: r.region.id,
          regionLabel: r.region.label,
          badge: r.tempFit ? FIT_TONE[r.tempFit].label : isFacility ? "시설재배" : "판단 보류",
          tone: r.tempFit ? FIT_TONE[r.tempFit].tone : "fitUnknown",
          subText: r.climate ? `${r.climate.avgTemp}℃` : "자료 없음",
        }))}
        footerLabel={(() => {
          if (isFacility) return "시설 내 온도 조절이 필요한 작물이에요.";
          if (periods.size > 1) return "관측 기간이 달라 전체 적합 지역 수를 집계하지 않았어요.";
          const known = results.filter((r) => r.tempFit !== null);
          if (!known.length) return "기온 또는 재배 기준이 부족해 판단을 보류했어요.";
          const good = known.filter((r) => r.tempFit === "good").length;
          if (known.length < results.length) return `판정 가능한 ${known.length}곳 중 ${good}곳 적합`;
          if (good === results.length) return "모든 지역 기온 적합";
          if (good === 0) return "기온 적합 지역 없음";
          return `${good}곳이 기온 적합`;
        })()}
      />

      <TextMetricCard
        title="종합 의견"
        icon={ClipboardCheck}
        rows={results.map((r) => ({
          regionId: r.region.id,
          regionLabel: r.region.label,
          text: r.verdict,
        }))}
      />
    </div>
  );
}

// ============================================================================
// BadgeMetricCard — 막대 대신 배지 표시 (binary/enum metric용)
// ============================================================================

interface BadgeRow {
  regionId: string;
  regionLabel: string;
  badge: string;
  tone: string;
  subText: string | null;
}

function BadgeMetricCard({
  title,
  icon,
  rows,
  footerLabel,
}: {
  title: string;
  icon: LucideIcon;
  rows: BadgeRow[];
  footerLabel: string;
}) {
  return (
    <article className={metric.metricCard}>
      <header className={metric.metricCardHeader}>
        <span className={metric.metricCardIcon}>
          <Icon icon={icon} size="sm" />
        </span>
        <h3 className={metric.metricCardTitle}>{title}</h3>
      </header>
      <ul className={s.badgeRowList} data-compare-actions="">
        {rows.map((r) => (
          <li key={r.regionId} className={s.badgeRow}>
            <span className={s.badgeRowLabel}>{r.regionLabel}</span>
            <span className={`${s.badge} ${s[r.tone] ?? ""}`}>{r.badge}</span>
            {r.subText && <span className={s.badgeRowSub}>{r.subText}</span>}
          </li>
        ))}
      </ul>
      <footer className={metric.metricCardFooter}>
        <span className={metric.metricCardFooterLabel}>{footerLabel}</span>
      </footer>
    </article>
  );
}

// ============================================================================
// TextMetricCard — verdict 같은 서술형 metric
// ============================================================================

function TextMetricCard({
  title,
  icon,
  rows,
}: {
  title: string;
  icon: LucideIcon;
  rows: { regionId: string; regionLabel: string; text: string }[];
}) {
  return (
    <article className={`${metric.metricCard} ${s.textMetricCard}`}>
      <header className={metric.metricCardHeader}>
        <span className={metric.metricCardIcon}>
          <Icon icon={icon} size="sm" />
        </span>
        <h3 className={metric.metricCardTitle}>{title}</h3>
      </header>
      <ul className={s.textRowList}>
        {rows.map((r) => (
          <li key={r.regionId} className={s.textRow}>
            <span className={s.textRowLabel}>{r.regionLabel}</span>
            <p className={s.textRowBody}>{r.text}</p>
          </li>
        ))}
      </ul>
    </article>
  );
}

// ============================================================================
// 추천 적합 지역 칩 (주산지 외 region이 있을 때만)
// ============================================================================

function SuggestionStrip({
  regions,
  detail,
  cropName,
  cropId,
}: {
  regions: RegionItem[];
  detail: (typeof CROP_DETAILS)[number];
  cropName: string;
  cropId: string;
}) {
  if (regions.length >= MAX_COMPARE_REGIONS) return null;
  const selectedProvinces = new Set(regions.map((r) => r.province.name));
  if (regions.every((r) => detail.majorRegions.includes(r.province.name))) return null;
  const suggestions = PROVINCES.filter((p) =>
    detail.majorRegions.includes(p.name) && !selectedProvinces.has(p.name),
  );
  if (!suggestions.length) return null;
  const currentIds = regions.map((r) => r.id);

  return (
    <section className={s.suggestion} aria-label="추천 적합 지역">
      <div className={s.suggestionHeader}>
        <Icon icon={MapPin} size="sm" className={s.suggestionIcon} />
        <span className={s.suggestionLabel}>
          {cropName} 재배에 적합한 다른 지역
        </span>
      </div>
      <div className={s.suggestionChips}>
        {suggestions.map((sg) => {
          const compareUrl = `/regions/compare?regions=${[...currentIds, sg.id].join(",")}&crop=${cropId}&tab=suitability`;
          return (
            <Link key={sg.id} href={compareUrl} className={s.suggestionChip} scroll={false}>
              {sg.shortName}
              <span className={s.suggestionChipArrow}>+비교</span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}

// ============================================================================
// Verdict 생성 (기존 로직 보존)
// ============================================================================

function generateVerdict(
  stationName: string,
  isMajorRegion: boolean | null,
  tempFit: TempFit | null,
  cropName: string,
  isFacility: boolean,
): string {
  if (isFacility) return "시설 내 온도 조절이 필요해요. 난방·냉방 비용을 함께 확인하세요.";
  if (!tempFit) return "관측값이나 권장 기온 정보가 부족해 기온 적합도를 판단하기 어려워요.";
  if (isMajorRegion === null) return `대표 관측소 기준 기온 적합도는 ‘${FIT_TONE[tempFit].label}’이에요. 시·군·구 주산지 자료는 없어요.`;
  if (isMajorRegion && tempFit === "good") {
    return `${withJosa(stationName, "은")} ${cropName} 주산지로, 대표 관측소 기온도 권장 범위에 들어요.`;
  }
  if (isMajorRegion && tempFit === "marginal") {
    return `${withJosa(stationName, "은")} 주산지지만 기온이 다소 경계예요. 품종 선택에 주의가 필요해요.`;
  }
  if (isMajorRegion && tempFit === "poor") {
    return `${withJosa(stationName, "은")} 주산지지만 기온 적합도가 낮아요. 시설재배를 고려해 보세요.`;
  }
  if (!isMajorRegion && tempFit === "good") {
    return `${withJosa(stationName, "은")} 주산지 목록에 없지만 대표 관측소 기온이 권장 범위에 들어요.`;
  }
  if (!isMajorRegion && tempFit === "marginal") {
    return `${withJosa(stationName, "은")} 주산지 목록에 없고 기온도 경계 수준이에요. 신중한 검토가 필요해요.`;
  }
  return `${withJosa(stationName, "은")} ${cropName} 권장 기온 범위에서 벗어나요. 재배 시기와 시설 조건을 확인하세요.`;
}
