import { SIGUNGUS } from "./sigungus";
import { compositesInCity } from "./region-composites";

// SGIS는 과거 연도도 전남광주통합특별시(12)의 시·군·구 27곳으로 제공한다.
// 이랑의 통계·지도·저장된 링크에는 통합 전 코드(광주 24, 전남 36)를 쓴다.
const districts = SIGUNGUS.filter((s) => s.sidoId === "gwangju" || s.sidoId === "jeonnam");

export function isGwangjuJeonnam(code: string): boolean {
  return code === "24" || code === "36";
}

/** 응답 순서나 코드 뒷자리로 연결하면 광양시(36060 → 12050) 등이 다른 지역으로 잡힌다. */
export function splitGwangjuJeonnamRows<
  T extends { adm_cd: string; adm_nm: string; tot_ppltn: string; tot_family: string },
>(rows: readonly T[], province: string): T[] | null {
  const byName = new Map(rows.map((r) => [r.adm_nm, r]));
  if (rows.length !== districts.length || new Set(rows.map((r) => r.adm_cd)).size !== rows.length) return null;
  const selected: T[] = [];
  for (const district of districts) {
    const row = byName.get(district.name);
    if (!row || !/^12\d{3}$/.test(row.adm_cd) ||
        ![row.tot_ppltn, row.tot_family].every((n) => Number.isSafeInteger(Number(n)) && Number(n) > 0)) {
      return null;
    }
    if (district.sgisCode.startsWith(province)) selected.push({ ...row, adm_cd: district.sgisCode });
  }
  return selected;
}

// 화성은 농가 등 다른 통계에서 아직 시 단위다. 인구에만 새 구 합산을 적용한다.
export const HWASEONG_GU_CODES = compositesInCity("hwaseong").map((gu) => gu.sgisCode);
