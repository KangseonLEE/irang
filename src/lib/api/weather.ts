import { unstable_cache } from "next/cache";
import { FETCH_TIMEOUT } from "./_build-phase";
import { buildDataGoKrRequest } from "./_datagokr";

const ASOS_PATH = "1360000/AsosDalyInfoService/getWthrDataList";

interface ASOSItem {
  stnId: string;
  stnNm: string;
  tm: string;        // 날짜 (YYYY-MM-DD)
  avgTa: string;     // 평균기온 (℃)
  maxTa: string;     // 최고기온 (℃)
  minTa: string;     // 최저기온 (℃)
  sumRn: string;     // 일강수량 (mm)
  sumSsHr: string;   // 합계일조시간 (hr)
  avgRhm: string;    // 평균상대습도 (%)
  avgWs: string;     // 평균풍속 (m/s)
}

export interface ClimateData {
  stnId: string;
  stnName: string;
  avgTemp: number;
  maxTemp: number;
  minTemp: number;
  totalPrecipitation: number;
  totalSunshine: number;
  avgHumidity: number;
  /** 평균기온이 관측된 일수. 다른 지표의 결측일은 각각 다를 수 있다. */
  dataCount: number;
  period: string;
}

// 서버 시간대와 무관하게 한국의 마지막 완료일을 쓴다. 1월 1일에는 전년 12월 31일이다.
function observationEnd(daysAgo: number) {
  return new Date(Date.now() + 9 * 3600_000 - daysAgo * 86400_000)
    .toISOString().slice(0, 10).replaceAll("-", "");
}

function numbers(items: ASOSItem[], key: keyof ASOSItem) {
  return items.map((item) => Number.parseFloat(item[key])).filter(Number.isFinite);
}

async function readStation(stnId: string, endDt: string): Promise<ClimateData> {
  const year = endDt.slice(0, 4);
  const startDt = year + "0101";
  const req = buildDataGoKrRequest(ASOS_PATH, {
    dataCd: "ASOS",
    dateCd: "DAY",
    startDt,
    endDt,
    stnIds: stnId,
    dataType: "JSON",
    numOfRows: "366",
  });
  if (!req) throw new Error("기상청 연결 설정 없음");

  // 날짜마다 달라지는 원문 URL 대신 검증한 지점별 집계만 저장한다.
  const response = await fetch(req.url, {
    cache: "no-store",
    signal: AbortSignal.timeout(FETCH_TIMEOUT),
    headers: { Accept: "application/json", ...req.headers },
  });
  if (!response.ok) throw new Error(`ASOS HTTP ${response.status}`);
  const body = (await response.json())?.response;
  const items: ASOSItem[] = body?.body?.items?.item;
  if (!Array.isArray(items) || !items.length ||
      (body.header?.resultCode && body.header.resultCode !== "00")) {
    throw new Error("관측 자료 없음");
  }
  // 한 항목이 결측이어도 나머지 일자료는 집계에 사용한다.
  const valid = items.filter((row) =>
    String(row.stnId) === stnId && row.stnNm &&
    [row.avgTa, row.minTa, row.maxTa, row.sumRn, row.sumSsHr, row.avgRhm]
      .some((value) => Number.isFinite(Number.parseFloat(value))) &&
    /^\d{4}-\d{2}-\d{2}$/.test(row.tm) && row.tm.replaceAll("-", "") >= startDt &&
    row.tm.replaceAll("-", "") <= endDt
  );
  const temps = numbers(valid, "avgTa");
  const max = numbers(valid, "maxTa");
  const min = numbers(valid, "minTa");
  if (!temps.length || !max.length || !min.length) throw new Error("유효한 기온 관측값 없음");
  const dates = valid.map((row) => row.tm).sort();
  const first = dates[0].replaceAll("-", ".");
  const last = dates[dates.length - 1].slice(5).replace("-", ".");
  return {
    stnId,
    stnName: valid[0].stnNm,
    avgTemp: round(avg(temps)),
    maxTemp: round(Math.max(...max)),
    minTemp: round(Math.min(...min)),
    totalPrecipitation: round(sum(numbers(valid, "sumRn"))),
    totalSunshine: round(sum(numbers(valid, "sumSsHr"))),
    avgHumidity: round(avg(numbers(valid, "avgRhm"))),
    dataCount: temps.length,
    period: first + " ~ " + last,
  };
}

// 시·군·구 페이지가 같은 관측소를 동시에 요청해도 원본은 한 번만 받는다.
// 완료와 실패 모두 즉시 해제해 다음 조회의 재검증을 막지 않는다.
const inFlight = new Map<string, Promise<ClimateData>>();

function loadStation(id: string, daysAgo: number) {
  const end = observationEnd(daysAgo);
  const key = id + "/" + end;
  const pending = inFlight.get(key);
  if (pending) return pending;

  const result = readStation(id, end).catch((error) => {
    if (daysAgo !== 1) throw error;
    return readStation(id, end);
  }).finally(() => inFlight.delete(key));
  inFlight.set(key, result);
  return result;
}

// 날짜를 캐시 키에서 빼고 마지막 정상 집계를 지점별로 유지한다.
// 재검증이 실패하면 Next가 이전 값을 보존하고 다음 요청에서 재시도한다.
const latest = unstable_cache((id: string) => loadStation(id, 1),
  ["asos-summary-v2"], { revalidate: 21600 });

// 최초 요청에 저장분이 없으면 프록시에 남아 있을 수 있는 전날 조회분을 확인한다.
const previous = unstable_cache((id: string) => loadStation(id, 2),
  ["asos-previous-v2"], { revalidate: 3600 });

export async function fetchMultipleClimateData(stnIds: string[]): Promise<ClimateData[]> {
  if (!process.env.DATA_GO_KR_API_KEY && !(process.env.DATA_GO_KR_PROXY_URL && process.env.DATA_GO_KR_PROXY_SECRET)) {
    return [];
  }
  const ids = [...new Set(stnIds)];
  const results = await Promise.allSettled(ids.map((id) => latest(id).catch(() => previous(id))));
  return results.flatMap((result, i) => {
    if (result.status === "fulfilled") return [result.value];
    console.warn("기후 정보 조회 실패", ids[i]);
    return [];
  });
}

// --- 유틸 ---

function sum(nums: number[]): number {
  return nums.reduce((a, b) => a + b, 0);
}

function avg(nums: number[]): number {
  if (nums.length === 0) return 0;
  return sum(nums) / nums.length;
}

function round(num: number, decimals = 1): number {
  const factor = Math.pow(10, decimals);
  return Math.round(num * factor) / factor;
}
