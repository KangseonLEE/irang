/**
 * 건강보험심사평가원 의료기관 정보 API 유틸리티
 * - 시도별 의료기관 총 수 조회
 * - 서버 컴포넌트에서만 호출 (API Key 보호)
 */

import { FETCH_TIMEOUT, IS_BUILD_PHASE } from "./_build-phase";
import { buildDataGoKrRequest, isDataGoKrProxied } from "./_datagokr";
import { HIRA_LIST_PAGE_SIZE, isHiraCount, parseHiraPage, type HiraListItem, type HiraResponse } from "./hira-response";
import { GUS, getGusOfCity, type GuDistrict } from "@/lib/data/gus";
import { PROVINCES } from "@/lib/data/regions";
import { SIGUNGUS } from "@/lib/data/sigungus";

export type { HiraListItem } from "./hira-response";

// 8/30: data.go.kr가 AWS 대역을 400(code 10)으로 위장 차단 → 프록시 스위치(_datagokr.ts)
const HIRA_PATH = "B551182/hospInfoServicev2/getHospBasisList";

// Worker가 매일 첫 목록과 그 건수를 함께 예열한다. KV에 없을 때도 화면은 원천의 장시간 대기를 따라가지 않는다.
// 예열이 없는 직접 조회와 상세 목록은 정상 응답도 10초 이상 걸려 12초를 허용한다. 재시도·페이지마다 갱신하지 않는다.
export function hiraDeadline(mode: "card" | "list" = "card"): AbortSignal {
  return AbortSignal.timeout(IS_BUILD_PHASE || (mode === "card" && isDataGoKrProxied()) ? FETCH_TIMEOUT : 12_000);
}

export { HIRA_LIST_PAGE_SIZE };
export type HiraUnit = { sidoCd: string; sgguCd?: string };

/** 카드와 목록 공통. 실패를 빈 목록·부분 합계로 바꾸지 않는다. */
export async function fetchHiraPage(
  unit: HiraUnit, pageNo: number, numOfRows: number, signal: AbortSignal,
  usage: "card" | "list" = numOfRows === 1 ? "card" : "list",
) {
  const params: Record<string, string> = {
    sidoCd: unit.sidoCd, pageNo: String(pageNo), numOfRows: String(numOfRows), _type: "json",
  };
  if (unit.sgguCd) params.sgguCd = unit.sgguCd;
  const req = buildDataGoKrRequest(HIRA_PATH, params);
  if (!req) throw new Error("HIRA key not configured");

  const started = Date.now();
  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted();
    let retryable = true;
    try {
      const res = await fetch(req.url, {
        // 카드·잔여 코드만 ISR을 쓴다. 목록의 실제 행과 재시도는 Worker에서 받는다.
        ...(usage === "card" && attempt === 0
          ? { next: { revalidate: 3600, tags: [hiraSnapshotTag(unit.sidoCd)] } }
          : { cache: "no-store" as const }),
        signal,
        headers: req.headers,
      });
      if (!res.ok) {
        retryable = res.status >= 500 && res.status !== 504;
        throw new Error(`HIRA HTTP ${res.status}`);
      }
      const json: HiraResponse = await res.json();
      const code = json?.response?.header?.resultCode;
      if (code != null && !/^0+$/.test(String(code))) {
        retryable = String(code) === "99";
        throw new Error(`HIRA resultCode ${code}`);
      }
      const page = parseHiraPage(json, unit.sgguCd, pageNo, numOfRows);
      if (!page) throw new Error("Invalid HIRA count or incomplete page");
      return { ...page, stale: res.headers.get("x-irang-proxy") === "kv-stale" };
    } catch (error) {
      // 이미 오래 기다린 호출을 바로 반복하면 심평원 연결 풀이 더 밀린다. 빠른 일시 오류만 한 번 재시도.
      if (attempt || !retryable || signal.aborted || Date.now() - started >= 2_000 ||
          (error instanceof Error && ["AbortError", "TimeoutError"].includes(error.name))) throw error;
      await new Promise((resolve) => setTimeout(resolve, 300));
    }
  }
}

/** 심평원 시도코드 → 시도명 매핑 */
const SIDO_NAME_MAP: Record<string, string> = {
  "110000": "서울특별시",
  "210000": "부산광역시",
  "220000": "인천광역시",
  "230000": "대구광역시",
  "240000": "광주광역시",
  "250000": "대전광역시",
  "260000": "울산광역시",
  "290000": "세종특별자치시",
  "310000": "경기도",
  "320000": "강원도",
  "330000": "충청북도",
  "340000": "충청남도",
  "350000": "전라북도",
  "360000": "전라남도",
  "370000": "경상북도",
  "380000": "경상남도",
  "390000": "제주특별자치도",
};

/** 심평원이 광주를 '전남광주'(360000) 아래로 옮긴 뒤의 광주 5구 코드 — 동·북·서·광산·남 (10/7 전수 대조) */
const GWANGJU_GU_HIRA_CODES = ["360801", "360802", "360803", "360804", "360805"] as const;

/**
 * 우리 시·도 코드(PROVINCES.hiraSidoCd) → 심평원 조회 방식.
 *
 * 10/7 운영 전수 대조: 심평원이 광주 5구를 '전남광주'(360000) 아래 360801~360805 로 옮겨 240000 에는
 * 3곳만 남았고(광주 서구 의료기관 '0개'), 전남 시·도 합계에는 광주 병원이 섞였다. 세종은 심평원 코드가
 * 410000 이라 우리 290000 으로는 0곳이었다. 우리 시·도 체계(광주·전남 분리, PROVINCES SSOT)는 그대로 두고
 * 여기서만 바꿔 센다.
 */
const HIRA_SIDO_QUERY: Record<string, { sidoCd: string; onlyGu?: readonly string[]; exceptGu?: readonly string[] }> = {
  "240000": { sidoCd: "360000", onlyGu: GWANGJU_GU_HIRA_CODES }, // 광주 = 통합 코드 중 광주 5구
  "360000": { sidoCd: "360000", exceptGu: GWANGJU_GU_HIRA_CODES }, // 전남 = 통합 코드 전체 − 광주 5구
  "290000": { sidoCd: "410000" }, // 세종
};

/** 우리 시·도 코드 → 심평원 조회 코드 */
export function toHiraSidoCd(sidoCd: string): string {
  return HIRA_SIDO_QUERY[sidoCd]?.sidoCd ?? sidoCd;
}

/**
 * 의료기관 수 하나를 셀 때 심평원에 실제로 보내는 (sidoCd, sgguCd) 묶음 — 시·도 코드 변환(광주·전남·세종)과
 * 구가 있는 시의 구 전개까지 fetchSidoMedicalCount·fetchSigunguMedicalFacilities·fetchGuMedicalFacilities 와 같다.
 * 프록시 Worker 예열 목록(scripts/gen-hira-warm-list.ts)이 쓴다 — 예열 키가 앱 요청과 달라 예열이 헛돌지 않게.
 */
export function hiraCountRequests(
  sidoCd: string,
  sgguCd?: string,
  opts: { single?: boolean } = {},
): { sidoCd: string; sgguCd?: string }[] {
  const sido = toHiraSidoCd(sidoCd);
  if (!sgguCd) {
    const q = HIRA_SIDO_QUERY[sidoCd];
    if (q?.onlyGu) return q.onlyGu.map((c) => ({ sidoCd: sido, sgguCd: c }));
    if (q?.exceptGu) return [{ sidoCd: sido }, ...q.exceptGu.map((c) => ({ sidoCd: sido, sgguCd: c }))];
    return [{ sidoCd: sido }];
  }
  const codes = !opts.single && GU_HIRA_CODES_MAP[sgguCd] ? GU_HIRA_CODES_MAP[sgguCd] : [sgguCd];
  return codes.map((c) => ({ sidoCd: sido, sgguCd: c }));
}

/** 시 단위 대표 코드 대신 실제 구 코드를 사용한다. 전남은 통합 코드 아래의 광주 5구를 포함하지 않는다. */
export function provinceGuCodes(sidoCd: string): string[] {
  const province = PROVINCES.find((p) => p.hiraSidoCd === sidoCd);
  if (!province) return [];
  return SIGUNGUS.filter((sg) => sg.sidoId === province.id && sg.hiraSgguCd).flatMap(
    (sg) => GU_HIRA_CODES_MAP[sg.hiraSgguCd] ?? [sg.hiraSgguCd]
  );
}

// 같은 심평원 시·도의 시·도/시·군·구/구 카드가 한 URL과 Next 데이터 캐시를 공유한다.
// 시·도 총계를 따로 예열한 시점과 하위 지역 갱신 시점이 달라 생기는 차이를 막는다.
type HiraSnapshot = { counts: Map<string, number>; total: number };
const pendingSnapshots = new Map<string, Promise<HiraSnapshot | null>>();

function hiraSnapshotTag(sidoCd: string) {
  return `hira-counts:${sidoCd}`;
}

async function readHiraSnapshot(sidoCd: string, signal: AbortSignal, bypassCache = false) {
  const req = buildDataGoKrRequest("hira-counts", { sidoCd });
  if (!req) return null;
  const res = await fetch(req.url, {
    headers: req.headers,
    ...(bypassCache
      ? { cache: "no-store" as const }
      : { next: { revalidate: 3600, tags: [hiraSnapshotTag(sidoCd)] } }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(1500)]),
  });
  if (!res.ok) return null;
  const data = await res.json();
  if (data?.sidoCd !== sidoCd || !data.counts) return null;
  // Worker와 앱의 코드표가 어긋난 배포 중에도 일부 지역만 더한 값을 쓰지 않는다.
  const codes = PROVINCES.filter((p) => toHiraSidoCd(p.hiraSidoCd) === sidoCd)
    .flatMap((p) => provinceGuCodes(p.hiraSidoCd));
  if (!codes.length || Object.keys(data.counts).length !== codes.length) return null;
  const counts = new Map<string, number>();
  let total = 0;
  for (const code of codes) {
    const n = data.counts[code];
    if (!isHiraCount(n, code) || counts.has(code)) return null;
    counts.set(code, n);
    total += n;
  }
  return isHiraCount(total) ? { counts, total } : null;
}

/** 목록도 카드와 같은 하위 지역별 집계로 쪽 경계를 정한다. 누락된 코드를 0으로 보지 않는다. */
export async function hiraListSnapshot(units: HiraUnit[], signal: AbortSignal): Promise<number[] | null> {
  const sidoCd = units[0]?.sidoCd;
  if (!sidoCd || !isDataGoKrProxied() || units.some((unit) => unit.sidoCd !== sidoCd)) return null;
  const snapshot = await readHiraSnapshot(sidoCd, signal, true).catch(() => null);
  if (!snapshot) return null;
  const counts: number[] = [];
  for (const { sgguCd } of units) {
    const n = sgguCd ? snapshot.counts.get(sgguCd) : snapshot.total;
    if (n === undefined) return null;
    counts.push(n);
  }
  return counts;
}

/** 목록이 카드와 다를 때만 Worker의 최신 집계를 확인한다. 목록 한 건으로 시·도 합을 보정하지 않는다. */
export async function changedHiraSnapshotTag(units: HiraUnit[], listTotal: number) {
  const sidoCd = units[0]?.sidoCd;
  if (!sidoCd || !isDataGoKrProxied() || units.some((u) => u.sidoCd !== sidoCd)) return null;
  const totalForList = (snapshot: HiraSnapshot | null) => {
    if (!snapshot) return null;
    let sum = 0;
    for (const { sgguCd } of units) {
      const count = sgguCd ? snapshot.counts.get(sgguCd) : snapshot.total;
      if (count === undefined) return null;
      sum += count;
    }
    return sum;
  };
  const signal = AbortSignal.timeout(3000);
  const cached = totalForList(await readHiraSnapshot(sidoCd, signal));
  if (cached === null || cached === listTotal) return null;
  const latest = totalForList(await readHiraSnapshot(sidoCd, signal, true));
  return latest === listTotal ? hiraSnapshotTag(sidoCd) : null;
}

async function cardCount(unit: HiraUnit, signal: AbortSignal) {
  if (isDataGoKrProxied()) {
    const { sidoCd } = unit;
    let pending = pendingSnapshots.get(sidoCd);
    if (!pending) {
      pending = readHiraSnapshot(sidoCd, signal)
        .catch(() => null)
        .finally(() => pendingSnapshots.delete(sidoCd));
      pendingSnapshots.set(sidoCd, pending);
    }
    const snapshot = await pending;
    const count = unit.sgguCd ? snapshot?.counts.get(unit.sgguCd) : snapshot?.total;
    if (count !== undefined) return count;
  }
  // 구버전 Worker·예열 누락·직접 조회는 기존 단위의 전체 건수만 사용한다. 최초 대기 한도를 유지한다.
  return (await fetchHiraPage(unit, 1, 1, signal)).totalCount;
}

// 광주·전남 비교나 시·구 동시 조회에서 같은 공개 통계를 여러 번 요청하지 않는다.
// 진행 중인 요청만 공유한다. 실패를 포함해 완료된 값은 다음 호출로 넘기지 않는다.
const pendingCounts = new Map<string, Promise<number | null>>();

function fetchHiraTotal(sidoCd: string, sgguCd?: string): Promise<number | null> {
  const unit = { sidoCd: toHiraSidoCd(sidoCd), sgguCd };
  const key = `${unit.sidoCd}/${sgguCd ?? ""}`;
  const pending = pendingCounts.get(key);
  if (pending) return pending;
  const result = cardCount(unit, hiraDeadline())
    .catch((error) => {
      console.error(`Failed to fetch medical facility count for ${key}:`, error);
      return null;
    })
    .finally(() => pendingCounts.delete(key));
  pendingCounts.set(key, result);
  return result;
}

/** 여러 구 코드의 합 — 하나라도 실패하면 null. 덜 센 합을 숫자로 내보내지 않는다 (10/7) */
async function sumHiraTotals(sidoCd: string, sgguCds: readonly string[]): Promise<number | null> {
  const parts = await Promise.all(sgguCds.map((c) => fetchHiraTotal(sidoCd, c)));
  if (parts.some((p) => p === null)) return null;
  const sum = (parts as number[]).reduce((a, b) => a + b, 0);
  // 구 하나(화성 시 단위 코드 312500 등)는 0 일 수 있어도 시 전체가 0 일 수는 없다 — 0 은 실패(T17, 11/2 #197)
  return sum === 0 ? null : sum;
}

/**
 * 구 분할 시: 시 hiraSgguCd → 전체 구 코드 매핑.
 * HIRA는 구별로 sgguCd가 다르므로 시 전체 의료기관 수를 얻으려면
 * 각 구의 totalCount를 합산해야 한다.
 */
export const GU_HIRA_CODES_MAP: Record<string, string[]> = {
  "310604": ["310601", "310602", "310603", "310604"], // 수원시 (권선·장안·팔달·영통)
  "310403": ["310401", "310402", "310403"],           // 성남시 (수정·중원·분당)
  "310702": ["310701", "310702"],                     // 안양시 (만안·동안)
  "310303": ["310301", "310302", "310303"],           // 부천시 (소사·오정·원미)
  "311102": ["311101", "311102"],                     // 안산시 (단원·상록)
  "311903": ["311901", "311902", "311903"],           // 고양시 (덕양·일산서·일산동)
  "312003": ["312001", "312002", "312003"],           // 용인시 (기흥·수지·처인)
  // 화성시: 2026년 구 신설(만세·효행·병점·동탄) — 우리 312504 는 동탄구 하나라 시 전체가 468 로 보였다(실제 1,034, 10/7).
  // 312500 은 시 단위로 남은 2곳
  "312504": ["312500", "312501", "312502", "312503", "312504"], // 화성시 (시·만세·효행·병점·동탄)
  "330104": ["330101", "330102", "330103", "330104"], // 청주시 (상당·흥덕·청원·서원)
  "340202": ["340201", "340202"],                     // 천안시 (서북·동남)
  "350402": ["350401", "350402"],                     // 전주시 (완산·덕진)
  "370702": ["370701", "370702"],                     // 포항시 (남·북)
  "380705": ["380701", "380702", "380703", "380704", "380705"], // 창원시 (마산회원·마산합포·진해·의창·성산)
};

export interface MedicalFacilityData {
  sidoCd: string;
  sidoName: string;
  totalCount: number;
}

/**
 * 특정 시도의 의료기관 총 수를 조회한다.
 * 통합 시·도(전남광주)는 같은 묶음의 전체에서 광주 5구를 제외한다.
 */
async function fetchSidoMedicalCount(
  sidoCd: string
): Promise<MedicalFacilityData | null> {
  const q = HIRA_SIDO_QUERY[sidoCd];
  let total: number | null;
  if (q?.onlyGu) {
    total = await sumHiraTotals(sidoCd, q.onlyGu);
  } else if (q?.exceptGu) {
    const [all, excluded] = await Promise.all([fetchHiraTotal(sidoCd), sumHiraTotals(sidoCd, q.exceptGu)]);
    total = all === null || excluded === null ? null : all - excluded;
  } else {
    total = await fetchHiraTotal(sidoCd);
  }
  if (total === null || total <= 0) return null;

  return {
    sidoCd,
    sidoName: SIDO_NAME_MAP[sidoCd] ?? sidoCd,
    totalCount: total,
  };
}

/**
 * 특정 시군구의 의료기관 총 수를 조회한다.
 * sidoCd + sgguCd 조합으로 시군구 수준 필터링.
 */
async function fetchSigunguMedicalCount(
  sidoCd: string,
  sgguCd: string
): Promise<MedicalFacilityData | null> {
  const total = await fetchHiraTotal(sidoCd, sgguCd);
  // 시·군·구(구 포함)는 보건소가 있어 0 곳일 수 없다 — 심평원이 간헐적으로 resultCode 00 + totalCount 0 을 주면
  // 그 0 이 하루 캐시(ISR)로 굳는다(11/2 안양 만안구 '0개' 22시간, #197). 목록에서 다시 확인한다.
  if (total === null || total === 0) return null;
  return {
    sidoCd: `${sidoCd}_${sgguCd}`,
    sidoName: sgguCd,
    totalCount: total,
  };
}

/**
 * 시군구 단위 의료기관 수 조회.
 * 구 분할 시(성남시 등)는 각 구의 totalCount를 합산한다.
 * API 실패 시 null을 반환하고 지역 목록에서 다시 확인한다.
 */
export async function fetchSigunguMedicalFacilities(
  sidoCd: string,
  sgguCd: string
): Promise<MedicalFacilityData | null> {
  if (!isDataGoKrProxied() && !process.env.DATA_GO_KR_API_KEY) {
    console.error("DATA_GO_KR_API_KEY is not set");
    return null;
  }

  // 구 분할 시: 각 구의 의료기관 수를 병렬 조회하여 합산
  const guCodes = GU_HIRA_CODES_MAP[sgguCd];
  if (guCodes) {
    // 한 구라도 실패하면 null — 예전엔 성공한 구만 더해 시 전체를 덜 센 숫자로 보였다 (10/7)
    const total = await sumHiraTotals(sidoCd, guCodes);
    if (total === null) return null;
    return {
      sidoCd: `${sidoCd}_${sgguCd}`,
      sidoName: sgguCd,
      totalCount: total,
    };
  }

  return fetchSigunguMedicalCount(sidoCd, sgguCd);
}

/** 우리 시·도 코드 + 구 심평원 코드 → 시 아래 구 (없으면 undefined) */
function findGuByHira(sidoCd: string, sgguCd: string): GuDistrict | undefined {
  const province = PROVINCES.find((p) => p.hiraSidoCd === sidoCd);
  return province ? GUS.find((g) => g.sidoId === province.id && g.hiraSgguCd === sgguCd) : undefined;
}

/**
 * 구가 생긴 뒤에도 시 단위 코드로 남은 심평원 코드 — 그 시의 코드 목록(GU_HIRA_CODES_MAP) 중 어느 구 코드도 아닌 것.
 * 10/7: 화성 312500 에 송산보건지소(송산면)·안석보건진료소(남양읍) 2곳 — 둘 다 만세구인데 주소에 구 이름이 없다.
 */
function residualHiraCodesOfGu(gu: GuDistrict): string[] {
  const city = SIGUNGUS.find((s) => s.id === gu.parentSigunguId && s.sidoId === gu.sidoId);
  const all = city ? (GU_HIRA_CODES_MAP[city.hiraSgguCd] ?? []) : [];
  const guCodes = new Set(getGusOfCity(gu.sidoId, gu.parentSigunguId).map((g) => g.hiraSgguCd));
  return all.filter((c) => !guCodes.has(c));
}

/** 코드 하나의 목록 전부 — 실패면 null (시 단위로 남은 코드처럼 몇 건뿐인 목록에만 쓴다) */
async function fetchHiraItems(sidoCd: string, sgguCd: string, signal: AbortSignal): Promise<HiraListItem[] | null> {
  const out: HiraListItem[] = [];
  const unit = { sidoCd: toHiraSidoCd(sidoCd), sgguCd };
  // 화성 잔여 코드도 매일 준비한 첫 목록을 그대로 쓴다. 기존 조회 상한은 약 1천 건이다.
  for (let page = 1; page <= Math.ceil(1000 / HIRA_LIST_PAGE_SIZE); page += 1) {
    try {
      const { totalCount, items } = await fetchHiraPage(unit, page, HIRA_LIST_PAGE_SIZE, signal, "card");
      out.push(...items);
      if (out.length >= totalCount) return out.length === totalCount ? out : null;
    } catch (error) {
      console.error(`Failed to fetch medical facility list for ${sidoCd}/${sgguCd}:`, error);
      return null;
    }
  }
  return null;
}

/**
 * 시 단위 코드로 남은 기관 중 이 구에 놓인 것 — 읍·면·동 이름(emdongNm), 없으면 주소 낱말을 구의 법정 읍·면·동
 * (gus.ts legalAreas)에 맞춰 본다. 한 구로만 가리키는 기관만 그 구로 센다. 남은 코드가 없으면 [], 못 받으면 null.
 */
export async function fetchGuResidualItems(sidoCd: string, gu: GuDistrict, signal = hiraDeadline()): Promise<HiraListItem[] | null> {
  const codes = residualHiraCodesOfGu(gu);
  if (codes.length === 0 || !gu.legalAreas) return [];
  const lists = await Promise.all(codes.map((c) => fetchHiraItems(sidoCd, c, signal)));
  if (lists.some((l) => l === null)) return null;
  const siblings = getGusOfCity(gu.sidoId, gu.parentSigunguId);
  return (lists as HiraListItem[][]).flat().filter((item) => residualItemGuId(item, siblings) === gu.id);
}

/**
 * 시 단위 코드로 남은 기관 하나가 놓인 구 id — 읍·면·동 이름(emdongNm), 없으면 주소 낱말을 그 시 구들의
 * 법정 읍·면·동(legalAreas)에 맞춰 본다. 한 구로만 가리킬 때만, 아니면 null(어느 구에도 넣지 않는다).
 * 주간 정합성 대조가 같은 함수로 '모든 기관이 한 구에 배정되는가'를 0 허용으로 본다(10/7 독립 QA).
 */
export function residualItemGuId(item: HiraListItem, siblings: readonly GuDistrict[]): string | null {
  const areaToGu = new Map(siblings.flatMap((g) => (g.legalAreas ?? []).map((a) => [a, g.id] as const)));
  const byName = item.emdongNm ? areaToGu.get(item.emdongNm.trim()) : undefined;
  if (byName) return byName;
  const hits = new Set((item.addr ?? "").split(/[\s(),]+/).flatMap((t) => areaToGu.get(t) ?? []));
  return hits.size === 1 ? [...hits][0] : null;
}

/**
 * 시 아래 구 하나의 의료기관 수 — 구 코드 하나만 센다.
 * 시 대표 코드는 그 시의 구 코드 하나와 같아서(수원 310604 = 영통구) fetchSigunguMedicalFacilities 로
 * 구를 물으면 시 전체가 합쳐졌다(영통구 1,806 → 실제 549, 10/7). 구 상세는 반드시 이 함수로.
 * 구 신설 뒤 시 단위 코드로 남은 기관(화성 312500)은 법정 읍·면·동으로 그 구에 더한다 — 하나라도 못 받으면 null.
 */
export async function fetchGuMedicalFacilities(
  sidoCd: string,
  sgguCd: string
): Promise<MedicalFacilityData | null> {
  if (!isDataGoKrProxied() && !process.env.DATA_GO_KR_API_KEY) {
    console.error("DATA_GO_KR_API_KEY is not set");
    return null;
  }
  const gu = findGuByHira(sidoCd, sgguCd);
  const [base, residual] = await Promise.all([
    fetchSigunguMedicalCount(sidoCd, sgguCd),
    gu ? fetchGuResidualItems(sidoCd, gu) : Promise.resolve([] as HiraListItem[]),
  ]);
  if (!base || !residual) return null;
  return residual.length ? { ...base, totalCount: base.totalCount + residual.length } : base;
}

/**
 * 의료기관 목록(/api/medical-list)을 이어 붙일 심평원 조회 단위.
 * - 시 아래 구(single) → 구 코드 하나 / 구가 있는 시 → 그 시의 구 전부 / 그 밖 시·군·구 → 코드 하나
 * - 시·도: 카드와 같은 시·군·구 코드 목록을 넘기면 그 순서대로 이어 붙인다. 광주는 항상 5구만 쓴다.
 *   하위 코드가 없는 직접 조회는 시·도 전체를 쓴다. 전남은 통합 코드에서 광주를 빼기 위해 하위 코드가 필요하다.
 */
export function hiraListUnits(
  sidoCd: string,
  sgguCd: string | null,
  opts: { single?: boolean; provinceGuCodes?: readonly string[]; byDistrict?: boolean } = {}
): { sidoCd: string; sgguCd?: string }[] {
  const hiraSido = toHiraSidoCd(sidoCd);
  if (sgguCd) {
    const codes = (!opts.single && GU_HIRA_CODES_MAP[sgguCd]) || [sgguCd];
    return codes.map((c) => ({ sidoCd: hiraSido, sgguCd: c }));
  }
  const q = HIRA_SIDO_QUERY[sidoCd];
  if (q?.onlyGu) return q.onlyGu.map((c) => ({ sidoCd: hiraSido, sgguCd: c }));
  if ((opts.byDistrict || q?.exceptGu) && opts.provinceGuCodes?.length) {
    return opts.provinceGuCodes.map((c) => ({ sidoCd: hiraSido, sgguCd: c }));
  }
  return [{ sidoCd: hiraSido }];
}

/**
 * 여러 시도의 의료기관 수를 병렬 조회한다.
 * API 실패 시 빈 배열을 반환한다 (graceful degradation).
 */
export async function fetchMedicalFacilities(
  sidoCodes: string[]
): Promise<MedicalFacilityData[]> {
  if (!isDataGoKrProxied() && !process.env.DATA_GO_KR_API_KEY) {
    console.error("DATA_GO_KR_API_KEY is not set");
    return [];
  }

  // 중복 제거
  const uniqueCodes = [...new Set(sidoCodes)];

  const results = await Promise.allSettled(
    uniqueCodes.map((code) => fetchSidoMedicalCount(code))
  );

  return results
    .filter(
      (r): r is PromiseFulfilledResult<MedicalFacilityData | null> =>
        r.status === "fulfilled"
    )
    .map((r) => r.value)
    .filter((v): v is MedicalFacilityData => v !== null);
}
