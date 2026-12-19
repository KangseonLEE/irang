/**
 * 인구 연도 SSOT 계약 (2026-10-12, 정합성 대조 #173).
 * 화면이 SGIS 에 묻는 해와 정적 인구 추이의 마지막 해가 따로 움직이면, 조회가 실패한 순간 다른 해 값이 연도 표기 없이 나온다.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { getPopulationTrend, POPULATION_TREND_SIGUNGU, POPULATION_TREND_YEARS } from "@/lib/data/population-trend";
import { SGIS_POPULATION_YEAR } from "@/lib/data/population-year";

const ROOT = resolve(__dirname, "../..");

describe("인구 연도 SSOT", () => {
  it("화면 조회 연도 = 정적 추이 마지막 해", () => {
    expect(SGIS_POPULATION_YEAR).toBe(POPULATION_TREND_YEARS[POPULATION_TREND_YEARS.length - 1]);
  });

  it("정적 추이는 연속 5년이고 모든 지역이 그 5년을 한 번씩 갖는다", () => {
    expect(POPULATION_TREND_YEARS).toHaveLength(5);
    POPULATION_TREND_YEARS.forEach((y, i) => i && expect(y - POPULATION_TREND_YEARS[i - 1]).toBe(1));
    const byCode = new Map<string, number[]>();
    for (const p of POPULATION_TREND_SIGUNGU) byCode.set(p.sgisCode, [...(byCode.get(p.sgisCode) ?? []), p.year]);
    const bad = [...byCode].filter(([, ys]) => [...ys].sort().join() !== POPULATION_TREND_YEARS.join());
    expect(bad).toEqual([]);
  });

  // SGIS 구별 단건 조회(2026-12-19). 두 구의 증감이 상쇄되므로 시 합계로는 오류를 검출할 수 없다.
  // 5년 수록 범위가 이동하면 그 안에 남은 연도만 대조한다.
  const corrected: [string, number, number, number][] = [
    ["23120", 2020, 383786, 145057],
    ["23120", 2021, 380311, 147768],
    ["23120", 2022, 384981, 152966],
    ["23120", 2023, 393732, 158543],
    ["23120", 2024, 393164, 160138],
    ["23130", 2020, 157748, 55797],
    ["23130", 2021, 170715, 62477],
    ["23130", 2022, 196088, 72783],
    ["23130", 2023, 228116, 86512],
    ["23130", 2024, 240902, 91444],
    ["31012", 2021, 368925, 145847],
    ["31012", 2022, 371344, 150222],
    ["31012", 2023, 372853, 154096],
    ["31012", 2024, 370601, 155237],
    ["31013", 2021, 195417, 82530],
    ["31013", 2022, 205105, 87351],
    ["31013", 2023, 211664, 91148],
    ["31013", 2024, 208816, 90275],
    ["37011", 2021, 228868, 99132],
    ["37012", 2021, 272383, 114278],
  ];
  it("인천·수원·포항 6개 구의 인구와 가구 수가 SGIS 정정값과 일치한다", () => {
    const years = new Set<number>(POPULATION_TREND_YEARS);
    for (const [code, year, population, householdCount] of corrected) {
      if (!years.has(year)) continue;
      const point = getPopulationTrend(code).find((p) => p.year === year);
      expect.soft(point, `${code} / ${year}`).toMatchObject({ population, householdCount });
    }
  });

  it("인구 조회 경로가 연도를 따로 계산하지 않는다 (올해 − 2 금지)", () => {
    const files = [
      "src/lib/api/sgis.ts",
      "src/app/api/population-trend/route.ts",
      "src/lib/data/region-reorganizations.ts",
      "scripts/check-region-stats-integrity.ts",
    ];
    for (const f of files) {
      expect(readFileSync(resolve(ROOT, f), "utf8"), f).not.toMatch(/getFullYear\(\)\s*-\s*2/);
    }
  });
});
