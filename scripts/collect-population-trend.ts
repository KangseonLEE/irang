/**
 * SGIS population.json 최근 5년치(끝 = 올해 − 2) 일괄 수집 스크립트.
 *
 * - 원천 시·도별 5년치 → low_search=1 조회 후 이랑의 17개 시·도로 나눈다.
 * - 결과를 src/lib/data/population-trend.ts 의 정적 폴백으로 자동 직렬화
 *
 * 실행:
 *   npx tsx scripts/collect-population-trend.ts
 *
 * 환경:
 *   .env.local 의 SGIS_KEY / SGIS_SECRET 사용
 *
 * 데이터 소스:
 *   통계청 SGIS 인구통계 (매년 갱신, 1~2년 지연)
 *
 * ⚠ 빌드 시 SGIS 호출 X — 항상 이 스크립트로 미리 수집한 정적 데이터만 사용한다.
 *   (feedback_static_params_rate_limit.md — 빌드 시 호출 폭증 방지)
 */

import { config } from "dotenv";
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";

// .env.local 우선 로드 (Next.js 컨벤션)
config({ path: resolve(__dirname, "../.env.local") });
import { PROVINCES } from "../src/lib/data/regions";
import { INTEGRATED_CITY_GU_CODES, INTEGRATED_CITY_NAMES } from "../src/lib/data/integrated-cities";
import { HWASEONG_GU_CODES, isGwangjuJeonnam, splitGwangjuJeonnamRows } from "../src/lib/data/sgis-population";
import { REPLACED_SGIS_GU, SGIS_COMPOSITES, compositePopulationRows, oaDongsOf, splitGuOf } from "../src/lib/data/region-composites";

const AUTH_URL =
  "https://sgisapi.mods.go.kr/OpenAPI3/auth/authentication.json";
const POPULATION_URL =
  "https://sgisapi.mods.go.kr/OpenAPI3/stats/population.json";

/**
 * 수집 대상 연도 — 최근 5년. 끝 연도는 화면이 SGIS 에 실시간으로 묻는 해(sgis.ts: 올해 − 2)와 같아야 한다.
 * 2026-10-12: 2018~2022 로 고정돼 있어, 실시간 조회가 실패한 순간 화면이 2년 묵은 2022년 값을 연도 표기 없이
 * 보여 주고 하루 캐시했다(청주 상당구 191,510 vs 2024년 195,499 — 주간 정합성 대조 #173).
 * 해가 바뀌면 끝 연도가 따라 움직이고, data-sources.yml 주간 재수집이 생성본과 달라졌다고 알린다.
 */
const LAST_YEAR = new Date().getFullYear() - 2;
const YEARS = Array.from({ length: 5 }, (_, i) => LAST_YEAR - 4 + i);

/** 끝 연도가 SGIS 에 아직 없을 때만 — 원천 장애·가드 위반과 구분하는 종료 코드 (data-sources.yml 이 읽는다) */
const UNPUBLISHED_EXIT = 3;
class UnpublishedYearError extends Error {}

const GU_CODES_MAP = { ...INTEGRATED_CITY_GU_CODES, "31240": HWASEONG_GU_CODES };
const CITY_NAMES: Record<string, string> = { ...INTEGRATED_CITY_NAMES, "31240": "화성시" };

interface PopulationApiItem {
  adm_cd: string;
  adm_nm: string;
  tot_ppltn: string;
  tot_family: string;
  oldage_suprt_per?: string;
  juv_suprt_per?: string;
}

async function getToken(): Promise<string> {
  const key = process.env.SGIS_KEY;
  const secret = process.env.SGIS_SECRET;
  if (!key || !secret) throw new Error("SGIS_KEY/SGIS_SECRET missing");

  const url = new URL(AUTH_URL);
  url.searchParams.set("consumer_key", key);
  url.searchParams.set("consumer_secret", secret);

  const res = await fetch(url.toString());
  const json = await res.json();
  if (!json.result?.accessToken) {
    throw new Error(`auth failed: ${JSON.stringify(json)}`);
  }
  return json.result.accessToken as string;
}

async function fetchProvinceSubPopulation(
  token: string,
  provinceSgisCode: string,
  year: number,
): Promise<PopulationApiItem[]> {
  const url = new URL(POPULATION_URL);
  url.searchParams.set("accessToken", token);
  url.searchParams.set("adm_cd", provinceSgisCode);
  url.searchParams.set("year", String(year));
  url.searchParams.set("low_search", "1");

  // 일시 오류(SGIS 응답 지연·errCd)는 두 번 더 묻고, 그래도 안 되면 멈춘다 — 예전엔 그 해를 빈 목록으로 넘겨
  // 시·도 합을 0 으로 쓴 채 성공으로 끝났다(10/7 독립 QA 재현: 서울 2018 = 0). 덜 받은 파일을 쓰지 않는다
  let last = "";
  let lastErrCd = "";
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 1500 * attempt));
    try {
      const res = await fetch(url.toString(), { signal: AbortSignal.timeout(30_000) });
      const json = await res.json();
      if (json.errCd === 0 || json.errCd === "0") {
        const rows = (json.result as PopulationApiItem[]) ?? [];
        if (rows.length > 0) return rows;
        last = "빈 결과";
      } else {
        last = `${json.errMsg ?? json.errCd}`;
        lastErrCd = String(json.errCd);
      }
    } catch (e) {
      last = e instanceof Error ? e.message : String(e);
    }
  }
  // 끝 연도(올해 − 2)는 해가 바뀐 직후 SGIS 공표 전이라 없다(-100 '검색결과가 존재하지 않습니다', 10/12 실측: 2025·2026).
  // 원천 장애와 구분한다 — 주간 재수집(data-sources.yml)이 공표 전 몇 달 동안 매주 실패 이슈를 띄워
  // 다른 수집기 신호를 가리지 않게(10/12 2차 QA 🟡). 화면은 SGIS_POPULATION_YEAR(정적 마지막 해)를 계속 쓴다
  if (year === LAST_YEAR && lastErrCd === "-100") {
    throw new UnpublishedYearError(`SGIS 인구 ${year}년 자료 아직 공표 전(sgis=${provinceSgisCode}, -100 ${last}) — 생성본 유지`);
  }
  throw new Error(`SGIS 인구 sgis=${provinceSgisCode} year=${year} 세 번 실패(${last}) — 정적 데이터 갱신 중단`);
}

function calcAgingRate(item: PopulationApiItem): number {
  // SGIS population.json은 65세 이상 비율을 직접 제공하지 않으므로
  // 부양비로 역산: agingRate = oldage / (100 + oldage + juv) × 100
  const oldageDep = parseFloat(item.oldage_suprt_per || "0");
  const juvDep = parseFloat(item.juv_suprt_per || "0");
  return oldageDep + juvDep > 0
    ? Math.round((oldageDep / (100 + oldageDep + juvDep)) * 1000) / 10
    : 0;
}

interface Point {
  sgisCode: string;
  name: string;
  year: number;
  population: number;
  householdCount: number;
  agingRate: number;
}

async function main() {
  console.log(
    `[collect-population-trend] sido=${PROVINCES.length} × years=[${YEARS.join(",")}]`,
  );
  const token = await getToken();
  console.log(`[collect-population-trend] token ok (len=${token.length})`);

  const all: Point[] = [];
  /** 시·도 아래 시·군·구 원본 행 (시·도 코드/연도) — 신설 구가 통째로 들어온 옛 구 값을 쓴다 */
  const rawByProvinceYear = new Map<string, PopulationApiItem[]>();
  const mergedByYear = new Map<number, PopulationApiItem[]>();

  for (const p of PROVINCES) {
    for (const year of YEARS) {
      let items: PopulationApiItem[];
      if (isGwangjuJeonnam(p.sgisCode)) {
        const merged = mergedByYear.get(year) ?? await fetchProvinceSubPopulation(token, "12", year);
        mergedByYear.set(year, merged);
        const selected = splitGwangjuJeonnamRows(merged, p.sgisCode);
        if (!selected) throw new Error(`전남광주 ${year}년 시·군·구 27곳 대조 실패 — 정적 데이터 갱신 중단`);
        items = selected;
      } else {
        items = await fetchProvinceSubPopulation(token, p.sgisCode, year);
      }
      rawByProvinceYear.set(`${p.sgisCode}/${year}`, items);
      for (const it of items) {
        all.push({
          sgisCode: it.adm_cd,
          name: it.adm_nm,
          year,
          population: parseInt(it.tot_ppltn, 10) || 0,
          householdCount: parseInt(it.tot_family, 10) || 0,
          agingRate: calcAgingRate(it),
        });
      }
      // SGIS 부담 완화 (rate limit 회피)
      await new Promise((r) => setTimeout(r, 200));
    }
    console.log(
      `[ok] ${p.shortName}(${p.sgisCode}) — ${YEARS.length}년치 수집 완료`,
    );
  }

  console.log(`[collect-population-trend] total points=${all.length}`);

  // ── 통합시 합산 (구 분할 시: 성남/수원 등) ──
  // 시도별로 수집된 구 단위 데이터를 합산해 통합시 시계열을 추가한다.
  const integratedPoints: Point[] = [];
  for (const [cityCode, guCodes] of Object.entries(GU_CODES_MAP)) {
    const guSet = new Set(guCodes);
    for (const year of YEARS) {
      const matched = all.filter(
        (p) => p.year === year && guSet.has(p.sgisCode),
      );
      // 구 하나라도 없으면 멈춘다 — 덜 센 합도, 그 해만 빠진 추이도 남기지 않는다 (10/7 · 10/12: 예전엔 그 해를 건너뛰고
      // 파일을 써서, 순위 점수의 '5년 변화율'이 다른 기간 값이 되고 주간 재수집도 성공으로 봤다)
      // 개편 전 자료에는 화성시 자체가 있고, 개편 후에는 4개 구만 있다.
      if (all.some((p) => p.year === year && p.sgisCode === cityCode)) {
        if (matched.length) throw new Error(`${cityCode} ${year}: 시와 구가 함께 있어 합산 불가`);
        continue;
      }
      if (matched.length !== guSet.size || new Set(matched.map((p) => p.sgisCode)).size !== guSet.size) {
        throw new Error(`통합시 ${cityCode} ${year}: 구 ${matched.length}/${guSet.size} — 정적 데이터 갱신 중단`);
      }
      const totalPop = matched.reduce((s, p) => s + p.population, 0);
      const totalHousehold = matched.reduce(
        (s, p) => s + p.householdCount,
        0,
      );
      const weightedAging = matched.reduce(
        (s, p) => s + p.agingRate * p.population,
        0,
      );
      integratedPoints.push({
        sgisCode: cityCode,
        name: CITY_NAMES[cityCode] ?? cityCode,
        year,
        population: totalPop,
        householdCount: totalHousehold,
        agingRate:
          totalPop > 0
            ? Math.round((weightedAging / totalPop) * 10) / 10
            : 0,
      });
    }
  }
  console.log(
    `[collect-population-trend] integrated cities=${integratedPoints.length} points`,
  );

  // ── 시도 합산 (시군구 합산 — 통합시 더하기 전 원본 데이터만 사용) ──
  const sidoTotals = new Map<string, Map<number, Point>>();
  for (const p of PROVINCES) {
    sidoTotals.set(
      p.sgisCode,
      new Map(
        YEARS.map((y) => [
          y,
          {
            sgisCode: p.sgisCode,
            name: p.shortName,
            year: y,
            population: 0,
            householdCount: 0,
            agingRate: 0,
          },
        ]),
      ),
    );
  }
  // 시군구별 인구를 시도 단위로 합산 + 인구 가중 평균 고령화율
  const sidoAgingWeighted: Record<string, Record<number, number>> = {};
  for (const item of all) {
    const sidoCode = item.sgisCode.slice(0, 2);
    const yearMap = sidoTotals.get(sidoCode);
    const t = yearMap?.get(item.year);
    if (!t) continue;
    t.population += item.population;
    t.householdCount += item.householdCount;
    sidoAgingWeighted[sidoCode] ??= {};
    sidoAgingWeighted[sidoCode][item.year] =
      (sidoAgingWeighted[sidoCode][item.year] ?? 0) +
      item.agingRate * item.population;
  }
  const sidoArr: Point[] = [];
  for (const [sidoCode, yearMap] of sidoTotals.entries()) {
    for (const t of yearMap.values()) {
      const weighted = sidoAgingWeighted[sidoCode]?.[t.year] ?? 0;
      t.agingRate = t.population > 0
        ? Math.round((weighted / t.population) * 10) / 10
        : 0;
      sidoArr.push(t);
    }
  }

  // 신설 구가 없는 연도만 옛 구·행정동으로 복원한다. 원천에 이미 있는 구는 다시 더하지 않는다.
  const compositePoints: Point[] = [];
  for (const year of YEARS) {
    const missing = SGIS_COMPOSITES.filter((c) => !all.some((p) => p.year === year && p.sgisCode === c.sgisCode));
    const splitGu = splitGuOf(missing);
    const oaDongs = oaDongsOf(missing);
    const dongRowsByGu = new Map<string, PopulationApiItem[]>();
    for (const gu of splitGu) {
      dongRowsByGu.set(gu, await fetchProvinceSubPopulation(token, gu, year));
      await new Promise((r) => setTimeout(r, 200));
    }
    const oaRowsByDong = new Map<string, PopulationApiItem[]>();
    for (const dong of oaDongs) {
      oaRowsByDong.set(dong, await fetchProvinceSubPopulation(token, dong, year));
      await new Promise((r) => setTimeout(r, 200));
    }
    for (const c of missing) {
      const guRows = rawByProvinceYear.get(`${c.sgisCode.slice(0, 2)}/${year}`) ?? [];
      const rows = compositePopulationRows(c, guRows, dongRowsByGu, oaRowsByDong);
      if (!rows) {
        // 그 해만 빠진 추이를 쓰지 않는다 (10/12) — 행정동 정의(region-composites)를 원천과 다시 맞춘 뒤 수집
        throw new Error(`신설 구 ${c.name} ${year}: 행정동 정의와 응답이 맞지 않음 — 정적 데이터 갱신 중단`);
      }
      const population = rows.reduce((a, r) => a + (parseInt(r.tot_ppltn, 10) || 0), 0);
      const elderly = rows.reduce((a, r) => a + (parseInt(r.tot_ppltn, 10) || 0) * (calcAgingRate(r) / 100), 0);
      compositePoints.push({
        sgisCode: c.sgisCode,
        name: c.name,
        year,
        population,
        householdCount: rows.reduce((a, r) => a + (parseInt(r.tot_family, 10) || 0), 0),
        agingRate: population > 0 ? Math.round((elderly / population) * 1000) / 10 : 0,
      });
    }
  }
  console.log(`[collect-population-trend] 신설 구=${compositePoints.length} points`);

  // 시도 합산이 끝났으니 통합시·신설 구를 시군구 시계열에 합치고, 신설 구로 바뀐 옛 구는 뺀다
  // (옛 구가 남으면 '시·도 시·군·구 평균' 같은 집계가 같은 땅을 두 번 센다)
  const current = all.filter((p) => !REPLACED_SGIS_GU.has(p.sgisCode));
  all.length = 0;
  all.push(...current, ...integratedPoints, ...compositePoints);

  // 직렬화
  const filePath = resolve(__dirname, "../src/lib/data/population-trend.ts");
  const body = `/**
 * 인구 추이 정적 폴백 데이터 (자동 생성)
 *
 * 생성 스크립트: scripts/collect-population-trend.ts
 * 데이터 소스: 통계청 SGIS 인구통계 (1~2년 지연)
 * 수집 연도: ${YEARS.join(", ")}
 * 마지막 수집: ${new Date().toISOString().slice(0, 10)}
 *
 * ⚠ 절대 수동 편집 금지. 갱신은 \`npx tsx scripts/collect-population-trend.ts\`
 *
 * 빌드 안정성을 위해 SGIS API population.json 시계열 호출은 빌드 시점에 하지 않고
 * 이 정적 폴백만 사용한다 (시도×연도 = 85회 호출이 빌드 폭증을 일으킴).
 */

export interface PopulationTrendPoint {
  /** SGIS 코드 (시도 2자리 또는 시군구 5자리) */
  sgisCode: string;
  /** 행정구역명 */
  name: string;
  /** 통계 연도 */
  year: number;
  /** 총 인구 */
  population: number;
  /** 총 세대수 */
  householdCount: number;
  /** 65세 이상 비율 (%) — 부양비 역산 */
  agingRate: number;
}

/** 수집 대상 연도 */
export const POPULATION_TREND_YEARS = ${JSON.stringify(YEARS)} as const;

/** 시군구 인구 시계열 (SGIS 5자리 × 연도) */
export const POPULATION_TREND_SIGUNGU: PopulationTrendPoint[] = ${JSON.stringify(all, null, 2)};

/** 시도 인구 시계열 (SGIS 2자리 × 연도, 시군구 합산) */
const POPULATION_TREND_SIDO: PopulationTrendPoint[] = ${JSON.stringify(sidoArr, null, 2)};

/**
 * 특정 SGIS 코드의 연도별 시계열을 반환한다.
 * 시군구·시도 모두 지원. 연도 오름차순.
 */
export function getPopulationTrend(
  sgisCode: string,
): PopulationTrendPoint[] {
  const source = sgisCode.length === 2
    ? POPULATION_TREND_SIDO
    : POPULATION_TREND_SIGUNGU;
  return source
    .filter((p) => p.sgisCode === sgisCode)
    .sort((a, b) => a.year - b.year);
}
`;

  // 마지막 가드 (10/12): 모든 지역이 수집 연도 전부를 정확히 한 번씩 갖는지 — 빠진 해·겹친 해가 있으면 쓰지 않는다
  const yearsOk = (rows: { sgisCode: string; year: number }[], label: string) => {
    const byCode = new Map<string, number[]>();
    for (const r of rows) byCode.set(r.sgisCode, [...(byCode.get(r.sgisCode) ?? []), r.year]);
    const want = YEARS.join(",");
    const bad = [...byCode].filter(([, ys]) => [...ys].sort((a, b) => a - b).join(",") !== want);
    if (bad.length) {
      throw new Error(`${label} 연도 불완전 ${bad.length}곳 (예: ${bad.slice(0, 3).map(([c, ys]) => `${c}=[${ys.join(",")}]`).join(" ")}) — 정적 데이터 갱신 중단`);
    }
  };
  yearsOk(all, "시·군·구");
  yearsOk(sidoArr, "시·도");

  writeFileSync(filePath, body, "utf-8");
  console.log(`[collect-population-trend] wrote ${filePath}`);
}

main().catch((err) => {
  if (err instanceof UnpublishedYearError) {
    // 실패가 아니라 '아직 새 해 없음' — data-sources.yml 이 exit 3 을 이슈 없는 안내로 처리한다
    console.log(`[collect-population-trend] ${err.message}`);
    process.exit(UNPUBLISHED_EXIT);
  }
  console.error(err);
  process.exit(1);
});
