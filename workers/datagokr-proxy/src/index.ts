/**
 * data.go.kr 프록시 Worker — 허용된 두 경로만, 공유 시크릿 헤더가 맞을 때만 전달한다.
 *
 * 요청:  GET https://<worker>/proxy/<upstream path>?<params>   (serviceKey 제외)
 *        헤더 x-irang-proxy-secret: <PROXY_SECRET>
 * 응답:  upstream 본문 그대로. resultCode 00 인 성공 응답만 KV(전역, 경로별 TTL) + 엣지 캐시, HTTP 200 이라도
 *        resultCode 가 00 이 아니면 502 로 바꿔 돌려준다(12/9 — 심평원 장애 본문이 7일 저장됐던 것).
 * 마지막 정상 값(12/14): 저장분은 신선 기간(PATH_TTL)이 지나도 보존 기간(KEEP_TTL)까지 남긴다. 신선 기간이 지난
 *        저장분은 바로 돌려주고(x-irang-proxy: kv-stale) 원천 갱신은 뒤에서 한다 — 원천 장애가 길어도 마지막 정상 값이
 *        보이고, 앱(12초 시간 초과)이 원천 지연을 기다리지 않는다. 대조(fresh)는 예전처럼 원천만 본다.
 * 예열:  GET /warm?offset=N (같은 시크릿) 또는 cron — 40개 지역씩 첫 목록과 그 응답의 총계를 함께 채운다.
 *        HIRA는 콜드 7~13초라 사용자 요청 전에 채워 두는 것이 이 Worker의 두 번째 목적(8/30).
 * 집계:  GET /proxy/hira-counts?sidoCd=... — 예열된 시·군·구 건수만 묶는다. 원천 조회는 하지 않는다.
 *
 * 시크릿(wrangler secret): DATA_GO_KR_API_KEY, PROXY_SECRET(앱·Vercel) / KV: DATAGOKR_CACHE
 *   PROXY_SECRET_CI(선택, 10/7): GitHub 자동 대조(region-integrity) 전용 키 — 조회(/proxy)만, 예열(/warm)은 안 된다.
 *   앱 키를 CI 에 복사하지 않고 따로 둬서 한쪽만 바꾸거나 끊을 수 있다. 값은 GitHub 시크릿 DATAGOKR_PROXY_CI_KEY 가
 *   원본이고 deploy-datagokr-proxy.yml 이 Worker 에 넣는다.
 */

import { HIRA_LIST_PAGE_SIZE, parseHiraPage, type HiraResponse } from "../../../src/lib/api/hira-response";
import WARM_LIST from "./hira-warm-list.json";

interface Env {
  DATA_GO_KR_API_KEY: string;
  PROXY_SECRET: string;
  PROXY_SECRET_CI?: string;
  DATAGOKR_CACHE: KVNamespace;
}

type KvEntry = { value: string | null; metadata: unknown };

interface KVNamespace {
  get(key: string, type: "text"): Promise<string | null>;
  getWithMetadata?(key: string, type: "text"): Promise<KvEntry>;
  getWithMetadata?(keys: string[], type: "text"): Promise<Map<string, KvEntry>>;
  put(key: string, value: string, opts?: { expirationTtl?: number; metadata?: unknown }): Promise<void>;
}

interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
}

interface ScheduledController {
  scheduledTime: number;
}

const UPSTREAM_ORIGIN = "https://apis.data.go.kr";
const ASOS_PATH = "1360000/AsosDalyInfoService/getWthrDataList"; // 기상청 ASOS 일자료
const HIRA_PATH = "B551182/hospInfoServicev2/getHospBasisList"; // 심평원 의료기관 기본정보

/** 허용 경로 → KV/엣지 TTL(초). 새 data.go.kr API를 붙일 때 여기에 추가 (그 외는 404) */
const PATH_TTL: Record<string, number> = {
  [ASOS_PATH]: 6 * 60 * 60, // 일자료는 하루 단위 갱신, endDt가 매일 바뀌어 키도 매일 바뀜
  [HIRA_PATH]: 7 * 24 * 60 * 60, // 기관 수는 주 단위로도 거의 안 변함
};

/**
 * 저장분 보존 기간(초) — 신선 기간(PATH_TTL)이 지나도 여기까지는 '마지막 정상 값'으로 남긴다(12/14 회장 A안).
 * 12/7~ 심평원 장애가 8일 넘게 이어지자 7일 TTL 이 만료돼 정상 값까지 사라졌다. 키가 날짜별인 ASOS 는 짧게.
 */
const KEEP_TTL: Record<string, number> = {
  [ASOS_PATH]: 2 * 24 * 60 * 60,
  [HIRA_PATH]: 60 * 24 * 60 * 60,
};

const WARM_BATCH = 40; // Free 플랜 서브요청 50/호출 — 여유 두고 40
const WARM_CONCURRENCY = 4; // 연결 풀 과부하 방지. 20초씩 10묶음이어도 다음 5분 주기 전에 끝난다.
const WARM_CURSOR_KEY = "__warm_cursor";

const BROWSER_UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });
}

/** 길이 노출 없는 상수 시간 비교 */
function secretMatches(given: string | null, expected: string): boolean {
  if (!given || given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

/**
 * data.go.kr 본문이 정상 응답인가 — `response.header.resultCode` 가 "00"(또는 0) 일 때만.
 * 12/7~12/9 심평원 장애 때 원천이 **HTTP 200 + resultCode 99**(`ResourceLimitException: pool dsOpenapi`)를 줬는데,
 * 상태 코드만 보고 이 오류 본문을 KV 에 7일 저장했다 → 서울·경기·오산 등 의료기관 카드가 원천 회복 뒤에도 사라져 있었다.
 * 저장·재사용·성공 응답 모두 이 판정을 거친다.
 */
function parseBody(body: string): HiraResponse | null {
  try {
    return JSON.parse(body) as HiraResponse;
  } catch {
    return null;
  }
}

function parseSuccess(body: string): HiraResponse | null {
  const json = parseBody(body);
  const rc = json?.response?.header?.resultCode;
  return rc != null && String(rc).padStart(2, "0") === "00" ? json : null;
}

function isUpstreamSuccess(body: string, path: string, params: URLSearchParams): boolean {
  const json = parseSuccess(body);
  return json !== null && (path !== HIRA_PATH || parseHiraPage(
    json, params.get("sgguCd"), Number(params.get("pageNo")), Number(params.get("numOfRows")),
  ) !== null);
}

/** 파라미터를 정렬해 키로 — 앱이 붙이는 순서와 무관하게 같은 조회는 같은 키 */
function cacheKeyFor(path: string, params: URLSearchParams): string {
  const pairs = [...params.entries()].filter(([k]) => k.toLowerCase() !== "servicekey").sort(([a], [b]) => a.localeCompare(b));
  return `${path}?${new URLSearchParams(pairs).toString()}`;
}

async function fetchUpstream(env: Env, path: string, params: URLSearchParams): Promise<Response> {
  const upstream = new URL(`${UPSTREAM_ORIGIN}/${path}`);
  for (const [k, v] of params) {
    if (k.toLowerCase() === "servicekey") continue; // 키는 Worker 시크릿만 사용
    upstream.searchParams.append(k, v);
  }
  upstream.searchParams.set("serviceKey", env.DATA_GO_KR_API_KEY);
  return fetch(upstream.toString(), {
    headers: { "User-Agent": BROWSER_UA, Accept: "application/json,text/plain,*/*" },
    signal: AbortSignal.timeout(20_000),
  });
}

/**
 * KV 저장은 덤이다 — 실패해도 응답은 그대로 돌려준다. Free 플랜 KV 쓰기는 하루 1,000회(00:00 UTC 초기화)라
 * 넘기면 put 이 예외를 던지는데, 10/7 밤 그 예외가 응답을 502 로 바꿔 저장분에 없는 의료기관·기상 조회가 전부
 * 실패했다(주간 대조 CI 가 'KV put() limit exceeded for the day' 로 발견).
 */
async function storeBestEffort(env: Env, key: string, body: string, ttl: number, metadata?: unknown): Promise<void> {
  try {
    await env.DATAGOKR_CACHE.put(key, body, metadata === undefined ? { expirationTtl: ttl } : { expirationTtl: ttl, metadata });
  } catch (err) {
    console.warn(`KV put 실패 — 응답은 그대로: ${err instanceof Error ? err.message : String(err)}`);
  }
}

/** KV 읽기 실패는 저장분 없음으로 본다 */
async function readCache(env: Env, key: string): Promise<string | null> {
  return (await readCacheEntry(env, key)).value;
}

function storedAt(metadata: unknown) {
  const at = (metadata as { storedAt?: unknown } | null)?.storedAt;
  return typeof at === "number" && Number.isFinite(at) ? at : null;
}

/** 저장분 + 저장 시각(ms). 12/14 이전 저장분은 저장 시각이 없다(null) — 그때 TTL 이 7일이라 신선한 것으로 본다 */
async function readCacheEntry(env: Env, key: string): Promise<{ value: string | null; storedAt: number | null }> {
  try {
    const kv = env.DATAGOKR_CACHE;
    if (!kv.getWithMetadata) return { value: await kv.get(key, "text"), storedAt: null };
    const { value, metadata } = await kv.getWithMetadata(key, "text");
    return { value, storedAt: storedAt(metadata) };
  } catch (err) {
    console.warn(`KV get 실패 — 저장분 없음으로: ${err instanceof Error ? err.message : String(err)}`);
    return { value: null, storedAt: null };
  }
}

/**
 * 한 조회를 upstream에서 받아 KV에 저장. `skipIfSame` 이면 저장분과 같을 때 쓰지 않는다 — 정합성 대조(fresh)는
 * 하루에 수백 건을 새로 받는데 값은 대부분 그대로라, 쓰기 한도를 대조가 다 쓰지 않게(10/7).
 * 예열은 TTL 을 늘리려고 같아도 쓴다.
 */
async function fetchAndStore(
  env: Env,
  path: string,
  params: URLSearchParams,
  opts: { skipIfSame?: boolean } = {},
) {
  const res = await fetchUpstream(env, path, params);
  const body = await res.text();
  const ok = res.ok && isUpstreamSuccess(body, path, params);
  if (ok) {
    const key = cacheKeyFor(path, params);
    const same = opts.skipIfSame ? (await readCache(env, key)) === body : false;
    if (!same) await storeBestEffort(env, key, body, KEEP_TTL[path] ?? PATH_TTL[path], { storedAt: Date.now() });
  }
  // HTTP 200 이어도 resultCode 가 정상이 아니면 실패로 돌려준다(502) — 앱 fetch 데이터 캐시(24시간)가 오류 본문을 담지 않게
  const retryable = res.status >= 500 ||
    (res.ok && !ok && String(parseBody(body)?.response?.header?.resultCode) === "99");
  return { status: ok ? res.status : res.ok ? 502 : res.status, body, ok, retryable };
}

function firstPageParams(unit: { sidoCd: string; sgguCd?: string }, rows: number) {
  const params = new URLSearchParams({ sidoCd: unit.sidoCd, pageNo: "1", numOfRows: String(rows), _type: "json" });
  if (unit.sgguCd) params.set("sgguCd", unit.sgguCd);
  return params;
}

/** 카드 전용. 같은 시·도의 모든 페이지가 같은 집계 묶음을 쓰도록 원천 시·도 총계는 제외한다.
 * 예열 목록에 있는 코드만 읽고(최대 경기 48개) 하나라도 없거나 비정상이면 부분 집계를 캐시하지 않는다. */
async function hiraCounts(env: Env, sidoCd: string | null): Promise<Response> {
  const units = WARM_LIST.filter((unit): unit is { sidoCd: string; sgguCd: string } =>
    unit.sidoCd === sidoCd && !!unit.sgguCd
  );
  if (!units.length) return json(400, { error: "unknown sidoCd" });
  // 원천의 건수 응답이 지연된 사이 첫 목록이 갱신될 수도 있다. 둘 중 최근 정상 값만 쓴다.
  // 경기 48개 × 2개 키까지 한 번에 읽는다. KV 일괄 조회 한도는 100개다.
  const pairs = units.map((unit) => [1, HIRA_LIST_PAGE_SIZE].map((rows) => ({
    rows, key: cacheKeyFor(HIRA_PATH, firstPageParams(unit, rows)),
  })));
  const keys = pairs.flat().map(({ key }) => key);
  const values = await env.DATAGOKR_CACHE.getWithMetadata?.(keys, "text").catch(() => null);
  if (!values) return json(503, { error: "HIRA cache unavailable" });
  const counts: Record<string, number> = {};
  for (const [index, { sgguCd }] of units.entries()) {
    let newest = -1;
    for (const { rows, key } of pairs[index]) {
      const entry = values.get(key);
      if (!entry?.value) continue;
      const time = storedAt(entry.metadata) ?? 0;
      if (time <= newest) continue;
      const data = parseSuccess(entry.value);
      const page = data && parseHiraPage(data, sgguCd, 1, rows);
      if (!page) continue;
      counts[sgguCd] = page.totalCount;
      newest = time;
    }
    if (newest < 0) return json(503, { error: "incomplete HIRA counts" });
  }
  return json(200, { sidoCd, counts });
}

async function handleProxy(request: Request, env: Env, upstreamPath: string, ctx?: ExecutionContext): Promise<Response> {
  if (!(upstreamPath in PATH_TTL)) return json(404, { error: "path not allowed" });
  const params = new URL(request.url).searchParams;
  const key = cacheKeyFor(upstreamPath, params);

  // 정합성 대조(region-integrity)는 기준값을 원천에서 새로 받아야 한다 — 저장분(KV)을 건너뛰고 upstream 을 부른 뒤
  // 성공하면 KV 도 새 값으로 갱신한다(예열과 같은 효과). 10/7: 저장 시점이 다른 시·도 합계와 구별 건수를 비교해
  // 대구 4,236 ≠ 4,235 가 '불일치'로 잡혔다 — 앱 요청은 이 헤더를 보내지 않는다
  const fresh = request.headers.get("x-irang-proxy-fresh") === "1";
  const entry = fresh ? { value: null, storedAt: null } : await readCacheEntry(env, key);
  const hit = entry.value;
  // 예전에 저장된 오류 본문(위 isUpstreamSuccess 이전)은 저장분 없음으로 보고 원천에서 다시 받는다 — 성공하면 덮어쓴다
  if (hit !== null && isUpstreamSuccess(hit, upstreamPath, params)) {
    const ageSec = entry.storedAt === null ? 0 : (Date.now() - entry.storedAt) / 1000;
    const stale = ageSec > PATH_TTL[upstreamPath];
    if (stale) {
      // 신선 기간이 지난 마지막 정상 값 — 바로 돌려주고 원천 갱신은 뒤에서(성공할 때만 덮어쓴다)
      const refresh = fetchAndStore(env, upstreamPath, params).catch((err) => {
        console.warn(`뒤 갱신 실패 — 마지막 정상 값 유지: ${err instanceof Error ? err.message : String(err)}`);
      });
      if (ctx) ctx.waitUntil(refresh);
      else await refresh;
    }
    return new Response(hit, {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        // 오래된 값임을 표시만 한다 — 앱(hira.ts)은 next.revalidate 86400 을 명시해 이 헤더와 무관하게 24시간 든다
        "cache-control": `public, max-age=${stale ? 3600 : PATH_TTL[upstreamPath]}`,
        "x-irang-proxy": stale ? "kv-stale" : "kv-hit",
      },
    });
  }

  let result: { status: number; body: string; ok: boolean };
  try {
    const pending = fetchAndStore(env, upstreamPath, params, { skipIfSame: fresh });
    // 앱이 먼저 대기를 끝내도 이미 시작한 심평원 조회는 KV 저장까지 마친다. 추가 요청은 보내지 않는다.
    if (ctx && upstreamPath === HIRA_PATH && !fresh) ctx.waitUntil(pending.catch(() => undefined));
    result = await pending;
  } catch (err) {
    return json(502, { error: "upstream fetch failed", detail: err instanceof Error ? err.message : String(err) });
  }
  return new Response(result.body, {
    status: result.status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": result.ok ? `public, max-age=${PATH_TTL[upstreamPath]}` : "no-store",
      "x-irang-proxy": "upstream",
    },
  });
}

/** 예열 1회분. 일부 지역만 실패하면 오래된 건수부터 한 묶음만 다시 확인한다. */
async function warmBatch(env: Env, offset: number): Promise<{ done: number; failed: number; next: number; total: number }> {
  const list = WARM_LIST as { sidoCd: string; sgguCd?: string }[];
  const slice = list.slice(offset, offset + WARM_BATCH);
  const retry: URLSearchParams[] = [];
  let done = 0;
  for (let i = 0; i < slice.length; i += WARM_CONCURRENCY) {
    // 1행 건수 전용 응답으로는 목록을 열 때 다시 원천을 기다려야 한다. 같은 1회 호출로
    // 실제 첫 페이지를 저장한다. hiraCounts도 이 페이지의 totalCount를 읽는다.
    const chunk = slice.slice(i, i + WARM_CONCURRENCY).map((unit) => firstPageParams(unit, HIRA_LIST_PAGE_SIZE));
    const results = await Promise.allSettled(
      chunk.map((params) => fetchAndStore(env, HIRA_PATH, params)),
    );
    for (const [index, r] of results.entries()) {
      if (r.status === "fulfilled" && r.value.ok) done += 1;
      else if (r.status === "rejected" || r.value.retryable) retry.push(chunk[index]);
    }
  }
  // 40+4회 이내. 전면 장애·인증 실패·호출 제한 때는 재시도하지 않는다.
  if (done > 0 && retry.length > 0) {
    if (retry.length > WARM_CONCURRENCY) {
      const keys = retry.map((params) => cacheKeyFor(HIRA_PATH, params));
      const entries = await env.DATAGOKR_CACHE.getWithMetadata?.(keys, "text").catch(() => null);
      const times = new Map(retry.map((params, i) => [params, storedAt(entries?.get(keys[i])?.metadata) ?? 0]));
      retry.sort((a, b) => times.get(a)! - times.get(b)!);
    }
    const retried = await Promise.allSettled(
      retry.slice(0, WARM_CONCURRENCY).map((params) => fetchAndStore(env, HIRA_PATH, params)),
    );
    done += retried.filter((r) => r.status === "fulfilled" && r.value.ok).length;
  }
  const next = offset + WARM_BATCH >= list.length ? 0 : offset + WARM_BATCH;
  return { done, failed: slice.length - done, next, total: list.length };
}

const worker = {
  async fetch(request: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
    if (request.method !== "GET") return json(405, { error: "GET only" });
    if (!env.PROXY_SECRET || !env.DATA_GO_KR_API_KEY) {
      const missing = ["PROXY_SECRET", "DATA_GO_KR_API_KEY"].filter((k) => !(env as unknown as Record<string, unknown>)[k]);
      return json(500, { error: "worker secrets not configured", missing });
    }
    const given = request.headers.get("x-irang-proxy-secret");
    const isApp = secretMatches(given, env.PROXY_SECRET);
    const isCi = !isApp && !!env.PROXY_SECRET_CI && secretMatches(given, env.PROXY_SECRET_CI);
    if (!isApp && !isCi) {
      return json(401, { error: "unauthorized" });
    }

    const url = new URL(request.url);
    if (url.pathname === "/proxy/hira-counts") {
      if (request.headers.get("x-irang-proxy-fresh") === "1") return json(400, { error: "cache only" });
      return hiraCounts(env, url.searchParams.get("sidoCd"));
    }
    if (url.pathname === "/warm") {
      if (!isApp) return json(403, { error: "warm needs the app key" });
      const offset = Number(url.searchParams.get("offset") ?? "0") || 0;
      const r = await warmBatch(env, offset);
      return json(200, { offset, ...r });
    }
    const match = url.pathname.match(/^\/proxy\/(.+)$/);
    return handleProxy(request, env, match?.[1] ?? "", ctx);
  },

  /**
   * cron: 커서를 KV에 두고 40건씩 순환 — 하루 한 바퀴(wrangler.toml 7회 × 40 = 280 ≥ 목록 273).
   * 10/7 까지는 5분 간격 2시간(24회 ≈ KV 쓰기 984회)이라 예열만으로 하루 쓰기 한도(1,000)를 거의 다 썼다.
   * HIRA 저장분은 신선 7일·보존 60일이라 하루 한 바퀴면 늘 신선하게 다시 채워지고, 원천 장애 중엔 마지막 정상 값이 남는다.
   */
  async scheduled(_controller: ScheduledController, env: Env): Promise<void> {
    const cursor = Number((await readCache(env, WARM_CURSOR_KEY)) ?? "0") || 0;
    const r = await warmBatch(env, cursor);
    await storeBestEffort(env, WARM_CURSOR_KEY, String(r.next), 30 * 24 * 60 * 60);
  },
};

export default worker;
