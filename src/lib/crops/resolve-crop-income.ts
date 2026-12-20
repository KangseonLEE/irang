import { IS_BUILD_PHASE } from "@/lib/api/_build-phase";
import { CROP_INCOME_TABLE, fetchCropIncome, fetchRiceIncome } from "@/lib/api/kosis";
import type { CropDetailInfo } from "@/lib/data/crops";
import { kstToday } from "@/lib/program-status";
import { isPlausibleKosisIncome } from "./kosis-income-guard";

type Income = CropDetailInfo["income"];

/**
 * 원표와 대조한 전년산 소득이 있으면 정적 빌드에서 동일한 표를 다시 기다리지 않는다.
 * 연도가 바뀌면 빌드에서도 새 자료를 조회한다. 운영 중 페이지 재생성은 같은 해 정정분도 반영한다.
 */
export async function resolveCropIncome(id: string, stored: Income): Promise<Income> {
  if (id !== "rice" && !Object.hasOwn(CROP_INCOME_TABLE, id)) return stored;

  const currentYear = Number(kstToday().slice(0, 4));
  const targetYear = currentYear - 1;
  const storedYear = Number(stored.source?.match(/^통계청 농축산물생산비조사 (\d{4})년산/)?.[1]);
  if (storedYear > targetYear || (IS_BUILD_PHASE && storedYear === targetYear)) return stored;

  const data = id === "rice"
    ? await fetchRiceIncome(targetYear)
    : await fetchCropIncome(CROP_INCOME_TABLE[id], targetYear);
  if (!isPlausibleKosisIncome(data, stored.revenueRange, currentYear)) return stored;

  const per10a = Math.round(data.income / 10_000);
  const perHa = Math.round(data.income / 1_000);
  return {
    ...stored,
    revenueRange: `10a당 약 ${per10a}만 원 (3,000평 재배 시 연 약 ${perHa.toLocaleString("ko-KR")}만 원)`,
    source: `통계청 농축산물생산비조사 ${data.year}년산 (소득 = 총수입 − 경영비)`,
  };
}
