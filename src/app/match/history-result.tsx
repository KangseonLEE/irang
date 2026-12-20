import { FARM_TYPES, migrateFarmTypeId } from "@/lib/data/match-questions";
import { PROVINCES } from "@/lib/data/regions";
import { CROPS } from "@/lib/data/crops";
import type { MatchHistoryItem } from "@/lib/diagnosis/history";
import { getRecommendedPrograms } from "@/lib/match-scoring";
import { MatchResult } from "./match-result";

/** 저장한 순서와 근거는 유지하고, 접수 상태가 바뀌는 지원사업은 현재 기준으로 다시 고른다. */
export function HistoryResult({ item, onBack }: { item: MatchHistoryItem; onBack: () => void }) {
  const farmType = FARM_TYPES.find((t) => t.id === migrateFarmTypeId(item.farmTypeId));
  if (!farmType) return null;

  // 예전 기록에는 시도 이름만 있을 수 있다.
  const regions = item.topRegionIds?.length ? item.topRegionIds : item.topRegions;
  const topProvinces = [...new Set(regions)].flatMap((value) => {
    const province = PROVINCES.find((p) => p.id === value || p.shortName === value);
    return province ? [{ province, matchReasons: item.regionReasons?.[province.id] ?? [] }] : [];
  }).slice(0, 3);
  const recommendedCrops = [...new Set(item.topCropIds)].flatMap((id) => {
    const crop = CROPS.find((c) => c.id === id);
    return crop ? [{ crop, reasons: item.cropReasons?.[id] ?? [] }] : [];
  }).slice(0, 4);

  return (
    <MatchResult
      farmType={farmType}
      topProvinces={topProvinces}
      recommendedCrops={recommendedCrops}
      recommendedPrograms={getRecommendedPrograms(farmType, item.ageGroup)}
      ageGroup={item.ageGroup}
      resultId={null}
      saveStatus="idle"
      onBack={onBack}
    />
  );
}
