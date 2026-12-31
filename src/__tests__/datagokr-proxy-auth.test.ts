// @vitest-environment node
/**
 * data.go.kr 프록시 Worker 인증 — 앱 키·CI 전용 키 (2026-10-07)
 *
 * 앱(Vercel)은 PROXY_SECRET, GitHub 자동 대조(region-integrity)는 PROXY_SECRET_CI.
 * 앱 키 값은 Vercel(sensitive)·Worker 시크릿 어디서도 다시 볼 수 없어(10/7) CI 에 복사하지 않고 따로 뒀다.
 * CI 키는 조회(/proxy)만 — 예열(/warm)은 앱 키로만.
 * upstream 을 부르지 않는 응답(허용 밖 경로 404, /warm 403)으로 인증 단계만 본다.
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../../workers/datagokr-proxy/src/index";
import units from "../../workers/datagokr-proxy/src/hira-warm-list.json";

afterEach(() => {
  vi.unstubAllGlobals();
});

const APP = "a".repeat(64);
const CI = "c".repeat(64);
const kv = { get: async () => null, put: async () => {} };
/** 원천 정상 본문(resultCode 00) — n 으로 값 구분 */
const ok = (n: number) => `{"response":{"header":{"resultCode":"00"},"body":{"totalCount":${n}}}}`;
function firstPage(n: number) {
  const item = Array.from({ length: Math.min(30, n) }, (_, i) => ({ yadmNm: `의원 ${i}` }));
  return JSON.stringify({ response: { header: { resultCode: "00" }, body: { totalCount: n, items: { item } } } });
}
const env = (extra: Record<string, unknown> = {}) => ({
  DATA_GO_KR_API_KEY: "k",
  PROXY_SECRET: APP,
  DATAGOKR_CACHE: kv,
  ...extra,
});
const call = (path: string, secret: string | null, e: Record<string, unknown> = env({ PROXY_SECRET_CI: CI })) =>
  worker.fetch(
    new Request(`https://proxy.test${path}`, { headers: secret ? { "x-irang-proxy-secret": secret } : {} }),
    e as never,
  );

describe("data.go.kr 프록시 Worker 인증", () => {
  it("키 없음·틀린 키 → 401", async () => {
    expect((await call("/proxy/not-allowed", null)).status).toBe(401);
    expect((await call("/proxy/not-allowed", "x".repeat(64))).status).toBe(401);
  });

  it("앱 키·CI 키 모두 인증 통과 — 허용 밖 경로라 404 (upstream 미호출)", async () => {
    expect((await call("/proxy/not-allowed", APP)).status).toBe(404);
    expect((await call("/proxy/not-allowed", CI)).status).toBe(404);
  });

  it("CI 키로는 예열(/warm) 불가 → 403", async () => {
    expect((await call("/warm", CI)).status).toBe(403);
  });

  it("CI 키가 없는 Worker 는 CI 키를 거절하고, 빈 값끼리도 일치로 보지 않는다", async () => {
    expect((await call("/proxy/not-allowed", CI, env())).status).toBe(401);
    expect((await call("/proxy/not-allowed", "", env({ PROXY_SECRET_CI: "" }))).status).toBe(401);
  });

  it("앱 키가 빠진 Worker 는 500 + 누락 이름(값은 응답하지 않음)", async () => {
    const r = await call("/proxy/not-allowed", APP, env({ PROXY_SECRET: "" }));
    expect(r.status).toBe(500);
    expect(await r.json()).toMatchObject({ missing: ["PROXY_SECRET"] });
  });
});

/**
 * 저장분 건너뛰기(x-irang-proxy-fresh) — 정합성 대조 기준값 (10/7)
 * 저장분(KV)끼리 비교하면 시·도 합계와 구별 건수의 저장 시점이 달라 대구 4,236 ≠ 4,235 가 '불일치'로 잡혔다.
 * 대조는 원천에서 새로 받고, 받은 새 값은 저장분에도 써서 앱도 최신이 된다. 앱 요청(헤더 없음)은 종전대로 저장분.
 */
describe("data.go.kr 프록시 Worker 저장분 건너뛰기", () => {
  const HIRA = "/proxy/B551182/hospInfoServicev2/getHospBasisList?sidoCd=230000&pageNo=1&numOfRows=1&_type=json";

  it("헤더 없으면 저장분, 있으면 원천에서 새로 받아 저장분도 갱신", async () => {
    const store = new Map<string, string>();
    const kv = {
      get: vi.fn(async (k: string) => store.get(k) ?? null),
      put: vi.fn(async (k: string, v: string) => void store.set(k, v)),
    };
    let upstreamBody = ok(1);
    const upstream = vi.fn(async () => new Response(upstreamBody, { status: 200 }));
    vi.stubGlobal("fetch", upstream);
    const req = (fresh: boolean) =>
      worker.fetch(
        new Request(`https://proxy.test${HIRA}`, {
          headers: { "x-irang-proxy-secret": CI, ...(fresh ? { "x-irang-proxy-fresh": "1" } : {}) },
        }),
        env({ PROXY_SECRET_CI: CI, DATAGOKR_CACHE: kv }) as never,
      );

    expect(await (await req(false)).text()).toBe(ok(1)); // 처음 — 원천에서 받아 저장
    upstreamBody = ok(2); // 원천이 바뀜
    const cached = await req(false);
    expect(cached.headers.get("x-irang-proxy")).toBe("kv-hit");
    expect(await cached.text()).toBe(ok(1)); // 앱 요청은 저장분
    expect(upstream).toHaveBeenCalledTimes(1);

    const fresh = await req(true);
    expect(fresh.headers.get("x-irang-proxy")).toBe("upstream");
    expect(await fresh.text()).toBe(ok(2)); // 대조는 원천의 새 값
    expect(upstream).toHaveBeenCalledTimes(2);
    expect(await (await req(false)).text()).toBe(ok(2)); // 저장분도 새 값으로
  });
});

/**
 * KV 저장은 덤 — 쓰기 한도 초과에도 응답은 그대로 (10/7 밤)
 * Free 플랜 KV 쓰기 하루 1,000회를 넘기자 put 예외가 응답을 502 로 바꿔, 저장분에 없는 의료기관·기상 조회가
 * 전부 실패했다(주간 대조 CI 'KV put() limit exceeded for the day'). 대조(fresh)는 값이 같으면 쓰지 않는다.
 */
describe("data.go.kr 프록시 Worker — KV 쓰기 실패·한도", () => {
  const HIRA = "/proxy/B551182/hospInfoServicev2/getHospBasisList?sidoCd=310000&pageNo=1&numOfRows=1&_type=json";
  const req = (e: Record<string, unknown>, fresh = false) =>
    worker.fetch(
      new Request(`https://proxy.test${HIRA}`, {
        headers: { "x-irang-proxy-secret": APP, ...(fresh ? { "x-irang-proxy-fresh": "1" } : {}) },
      }),
      e as never,
    );

  it("put 이 한도 초과로 실패해도 원천 응답을 200 으로 돌려준다", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(ok(7), { status: 200 })));
    const kv = {
      get: async () => null,
      put: vi.fn(async () => {
        throw new Error("KV put() limit exceeded for the day.");
      }),
    };
    const r = await req(env({ DATAGOKR_CACHE: kv }));
    expect(r.status).toBe(200);
    expect(await r.text()).toBe(ok(7));
    expect(kv.put).toHaveBeenCalledTimes(1);
  });

  it("get 이 실패하면 저장분 없음으로 보고 원천에서 받는다", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(ok(8), { status: 200 })));
    const kv = {
      get: async () => {
        throw new Error("KV get failed");
      },
      put: async () => {},
    };
    const r = await req(env({ DATAGOKR_CACHE: kv }));
    expect(r.status).toBe(200);
    expect(await r.text()).toBe(ok(8));
  });

  it("대조(fresh)는 저장분과 같으면 쓰지 않고, 다르면 쓴다", async () => {
    const store = new Map<string, string>();
    const kv = {
      get: vi.fn(async (k: string) => store.get(k) ?? null),
      put: vi.fn(async (k: string, v: string) => void store.set(k, v)),
    };
    let body = ok(1);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(body, { status: 200 })));
    await req(env({ DATAGOKR_CACHE: kv })); // 앱 요청 — 저장
    expect(kv.put).toHaveBeenCalledTimes(1);
    await req(env({ DATAGOKR_CACHE: kv }), true); // 대조 — 같은 값
    expect(kv.put).toHaveBeenCalledTimes(1);
    body = ok(2);
    await req(env({ DATAGOKR_CACHE: kv }), true); // 대조 — 바뀐 값
    expect(kv.put).toHaveBeenCalledTimes(2);
    expect([...store.values()]).toEqual([ok(2)]);
  });

  it("예열은 40개 중 한 번에 최대 4개씩만 원천을 조회한다", async () => {
    let active = 0;
    let peak = 0;
    const upstream = vi.fn(async (url: string) => {
      const params = new URL(url).searchParams;
      expect(params.get("numOfRows")).toBe("30");
      expect(params.get("pageNo")).toBe("1");
      peak = Math.max(peak, ++active);
      await Promise.resolve();
      active--;
      return new Response(firstPage(100));
    });
    vi.stubGlobal("fetch", upstream);
    const result = await call("/warm?offset=0", APP);
    expect(await result.json()).toMatchObject({ done: 40, failed: 0, next: 40 });
    expect(peak).toBe(4);
    expect(upstream).toHaveBeenCalledTimes(40);
  });

  it("예열 중 일시 실패한 지역은 가장 오래된 4곳만 다시 조회하고 영덕 58곳을 저장한다", async () => {
    const offset = units.findIndex((u) => u.sgguCd === "370012") - 4;
    const batch = units.slice(offset, offset + 40);
    const codes = batch.map((u) => u.sgguCd);
    const called: string[] = [];
    const put = vi.fn();
    const getWithMetadata = vi.fn(async (keys: string[]) => new Map(keys.map((key, i) =>
      [key, { value: ok(59), metadata: { storedAt: 100 - i } }] as const)));
    vi.stubGlobal("fetch", async (url: string) => {
      const code = new URL(url).searchParams.get("sgguCd")!;
      const index = codes.indexOf(code);
      called.push(code);
      if (index < 5 && called.length <= batch.length) return Response.json({ response: { header: { resultCode: 99 } } });
      if (index === 5) return new Response("busy", { status: 429 });
      if (index === 6) return Response.json({ response: { header: { resultCode: "30" } } });
      return new Response(firstPage(code === "370012" ? 58 : 100));
    });
    const res = await call(`/warm?offset=${offset}`, APP, env({ DATAGOKR_CACHE: { ...kv, put, getWithMetadata } }));
    expect(called.slice(batch.length)).toEqual(codes.slice(1, 5).reverse());
    expect(getWithMetadata).toHaveBeenCalledTimes(1);
    expect(put).toHaveBeenCalledWith(expect.stringMatching(/numOfRows=30.*sgguCd=370012/), firstPage(58), expect.anything());
    expect(await res.json()).toMatchObject({ done: batch.length - 3, failed: 3 });
  });

  it("cron 예열은 커서 저장이 실패해도 예외를 던지지 않는다", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(ok(0), { status: 200 })));
    const kv = {
      get: async () => null,
      put: async () => {
        throw new Error("KV put() limit exceeded for the day.");
      },
    };
    await expect(worker.scheduled({ scheduledTime: Date.now() } as never, env({ DATAGOKR_CACHE: kv }) as never)).resolves.toBeUndefined();
  });
});

/**
 * 원천 오류 본문은 저장·재사용하지 않는다 (12/9)
 * 12/7~12/9 심평원이 HTTP 200 + resultCode 99(ResourceLimitException)를 줬고, 상태 코드만 보던 Worker 가 그 본문을
 * KV 에 7일 저장해 서울·경기·오산 의료기관 카드가 원천 회복 뒤에도 비어 있었다(운영 KV 실측: kv-hit + resultCode 99).
 */
describe("data.go.kr 프록시 Worker — 원천 오류 본문(HTTP 200 + resultCode ≠ 00)", () => {
  const HIRA = "/proxy/B551182/hospInfoServicev2/getHospBasisList?sidoCd=110000&pageNo=1&numOfRows=1&_type=json";
  const POOL =
    '{"response":{"header":{"resultCode":99,"resultMsg":"weblogic.common.resourcepool.ResourceLimitException: No resources currently available in pool dsOpenapi"}}}';
  const mkKv = (store: Map<string, string>) => ({
    get: vi.fn(async (k: string) => store.get(k) ?? null),
    put: vi.fn(async (k: string, v: string) => void store.set(k, v)),
  });
  const req = (kvStore: ReturnType<typeof mkKv>) =>
    worker.fetch(new Request(`https://proxy.test${HIRA}`, { headers: { "x-irang-proxy-secret": APP } }), env({ DATAGOKR_CACHE: kvStore }) as never);

  it("오류 본문은 저장하지 않고 502·no-store 로 돌려준다", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(POOL, { status: 200 })));
    const store = new Map<string, string>();
    const k = mkKv(store);
    const r = await req(k);
    expect(r.status).toBe(502);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(await r.text()).toContain("ResourceLimitException");
    expect(k.put).not.toHaveBeenCalled();
  });

  it("이미 저장된 오류 본문은 저장분으로 쓰지 않고 원천에서 다시 받아 덮어쓴다", async () => {
    const upstream = vi.fn(async () => new Response(ok(19944), { status: 200 }));
    vi.stubGlobal("fetch", upstream);
    const store = new Map<string, string>();
    const k = mkKv(store);
    await req(k); // 정상 저장
    const key = [...store.keys()][0];
    store.set(key, POOL); // 장애 때 저장된 것처럼 오염
    const r = await req(k);
    expect(r.status).toBe(200);
    expect(r.headers.get("x-irang-proxy")).toBe("upstream");
    expect(await r.text()).toBe(ok(19944));
    expect(store.get(key)).toBe(ok(19944));
    expect(upstream).toHaveBeenCalledTimes(2);
  });

  it("예열(cron)도 오류 본문을 저장하지 않는다 — 커서만 쓴다", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(POOL, { status: 200 })));
    const store = new Map<string, string>();
    const k = mkKv(store);
    await worker.scheduled({ scheduledTime: Date.now() } as never, env({ DATAGOKR_CACHE: k }) as never);
    expect([...store.keys()]).toEqual(["__warm_cursor"]);
  });

  it("숫자 0 resultCode 도 정상으로 본다", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response('{"response":{"header":{"resultCode":0},"body":{"totalCount":3}}}', { status: 200 })));
    const store = new Map<string, string>();
    const r = await req(mkKv(store));
    expect(r.status).toBe(200);
    expect(store.size).toBe(1);
  });
});

/**
 * 마지막 정상 값 보존(12/14 회장 A안) — 12/7~ 심평원 장애가 8일 넘게 이어지자 7일 TTL 이 만료되며 정상 값까지 사라져
 * 시·도 10곳 의료기관 카드가 빠졌다. 신선 기간(7일)이 지난 정상 값은 보존 기간(60일)까지 남기고, 장애 중에도 그 값을 돌려준다.
 */
describe("data.go.kr 프록시 Worker — 마지막 정상 값(신선 7일·보존 60일)", () => {
  const HIRA = "/proxy/B551182/hospInfoServicev2/getHospBasisList?sidoCd=210000&pageNo=1&numOfRows=1&_type=json";
  const POOL = '{"response":{"header":{"resultCode":99,"resultMsg":"ResourceLimitException"}}}';
  const DAY = 24 * 60 * 60;
  type Entry = { v: string; meta?: unknown; ttl?: number };
  const mkKv = (store: Map<string, Entry>) => ({
    get: vi.fn(async (k: string) => store.get(k)?.v ?? null),
    getWithMetadata: vi.fn(async (k: string) => ({ value: store.get(k)?.v ?? null, metadata: store.get(k)?.meta ?? null })),
    put: vi.fn(async (k: string, v: string, o?: { expirationTtl?: number; metadata?: unknown }) => {
      store.set(k, { v, meta: o?.metadata, ttl: o?.expirationTtl });
    }),
  });
  const waits: Promise<unknown>[] = [];
  const ctx = { waitUntil: (p: Promise<unknown>) => void waits.push(p) };
  const req = (k: ReturnType<typeof mkKv>, fresh = false) =>
    worker.fetch(
      new Request(`https://proxy.test${HIRA}`, {
        headers: { "x-irang-proxy-secret": APP, ...(fresh ? { "x-irang-proxy-fresh": "1" } : {}) },
      }),
      env({ DATAGOKR_CACHE: k }) as never,
      ctx as never,
    );
  /** 저장분을 n 일 전에 저장된 것으로 */
  const age = (store: Map<string, Entry>, days: number) => {
    for (const e of store.values()) e.meta = { storedAt: Date.now() - days * DAY * 1000 };
  };

  it("정상 값은 60일 보존 + 저장 시각을 남긴다", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(ok(8100), { status: 200 })));
    const store = new Map<string, Entry>();
    await req(mkKv(store));
    const e = [...store.values()][0];
    expect(e.ttl).toBe(60 * DAY);
    expect(typeof (e.meta as { storedAt?: unknown }).storedAt).toBe("number");
  });

  it("저장분이 없으면 원천을 한 번만 부르고 응답 종료 뒤에도 저장을 마칠 수 있게 한다", async () => {
    const upstream = vi.fn(async () => new Response(ok(42)));
    vi.stubGlobal("fetch", upstream);
    const store = new Map<string, Entry>();
    const k = mkKv(store);
    waits.length = 0;
    await req(k);
    expect(waits).toHaveLength(1);
    await Promise.all(waits.splice(0));
    expect((await req(k)).headers.get("x-irang-proxy")).toBe("kv-hit");
    expect(upstream).toHaveBeenCalledTimes(1);
  });

  it("정상 코드가 와도 0건·잘못된 건수는 마지막 정상 값을 덮지 않는다", async () => {
    const store = new Map<string, Entry>();
    const k = mkKv(store);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(ok(123))));
    await req(k);
    age(store, 9);
    for (const n of [0, -1, 2.5]) {
      vi.stubGlobal("fetch", vi.fn(async () => new Response(ok(n))));
      expect(await (await req(k)).text()).toBe(ok(123));
      await Promise.all(waits.splice(0));
      expect((await req(k, true)).status).toBe(502);
      expect([...store.values()][0].v).toBe(ok(123));
    }
  });

  it("건수에 못 미치는 목록은 캐시하지 않는다", async () => {
    const store = new Map<string, Entry>();
    vi.stubGlobal("fetch", vi.fn(async () => new Response(ok(30))));
    const response = await call(HIRA.replace("numOfRows=1", "numOfRows=30"), APP, env({ DATAGOKR_CACHE: mkKv(store) }));
    expect(response.status).toBe(502);
    expect(store.size).toBe(0);
  });

  it("7일 안 저장분은 원천을 부르지 않는다(kv-hit)", async () => {
    const upstream = vi.fn(async () => new Response(ok(8100), { status: 200 }));
    vi.stubGlobal("fetch", upstream);
    const store = new Map<string, Entry>();
    const k = mkKv(store);
    await req(k);
    age(store, 3);
    const r = await req(k);
    expect(r.headers.get("x-irang-proxy")).toBe("kv-hit");
    expect(upstream).toHaveBeenCalledTimes(1);
  });

  it("7일 지난 저장분 + 원천 장애 → 마지막 정상 값을 200 으로 돌려주고 덮어쓰지 않는다", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(ok(8100), { status: 200 })));
    const store = new Map<string, Entry>();
    const k = mkKv(store);
    await req(k);
    age(store, 9);
    const before = [...store.values()][0].meta;
    vi.stubGlobal("fetch", vi.fn(async () => new Response(POOL, { status: 200 })));
    const r = await req(k);
    await Promise.all(waits.splice(0));
    expect(r.status).toBe(200);
    expect(r.headers.get("x-irang-proxy")).toBe("kv-stale");
    expect(r.headers.get("cache-control")).toBe("public, max-age=3600");
    expect(await r.text()).toBe(ok(8100));
    expect([...store.values()][0]).toMatchObject({ v: ok(8100), meta: before });
  });

  it("7일 지난 저장분 + 원천 시간 초과(예외)도 마지막 정상 값", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(ok(8100), { status: 200 })));
    const store = new Map<string, Entry>();
    const k = mkKv(store);
    await req(k);
    age(store, 9);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new DOMException("timeout", "TimeoutError"); }));
    const r = await req(k);
    await Promise.all(waits.splice(0));
    expect(r.status).toBe(200);
    expect(await r.text()).toBe(ok(8100));
  });

  it("7일 지난 저장분은 뒤에서 원천을 다시 받아, 성공하면 새 값으로 바꾼다", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(ok(8100), { status: 200 })));
    const store = new Map<string, Entry>();
    const k = mkKv(store);
    await req(k);
    age(store, 9);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(ok(8123), { status: 200 })));
    const r = await req(k);
    expect(await r.text()).toBe(ok(8100)); // 이번 응답은 기다리지 않고 저장분
    await Promise.all(waits.splice(0));
    const e = [...store.values()][0];
    expect(e.v).toBe(ok(8123));
    expect((e.meta as { storedAt: number }).storedAt).toBeGreaterThan(Date.now() - 60_000);
    expect((await (await req(k)).headers.get("x-irang-proxy"))).toBe("kv-hit");
  });

  it("뒤 갱신이 끝나지 않아도 응답은 바로 온다(원천 지연을 기다리지 않음)", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(ok(8100), { status: 200 })));
    const store = new Map<string, Entry>();
    const k = mkKv(store);
    await req(k);
    age(store, 9);
    vi.stubGlobal("fetch", vi.fn(() => new Promise<Response>(() => {}))); // 영원히 안 끝나는 원천
    const r = await Promise.race([req(k), new Promise<"hang">((res) => setTimeout(() => res("hang"), 200))]);
    expect(r).not.toBe("hang");
    expect(await (r as Response).text()).toBe(ok(8100));
    waits.splice(0); // 끝나지 않는 갱신은 버린다
  });

  it("저장 시각이 숫자가 아니면(NaN·문자열) 신선한 것으로 본다", async () => {
    const upstream = vi.fn(async () => new Response(POOL, { status: 200 }));
    vi.stubGlobal("fetch", upstream);
    const store = new Map<string, Entry>();
    const key = "B551182/hospInfoServicev2/getHospBasisList?_type=json&numOfRows=1&pageNo=1&sidoCd=210000";
    for (const bad of [Number.NaN, "2026-12-01"]) {
      store.set(key, { v: ok(7000), meta: { storedAt: bad } });
      const r = await req(mkKv(store));
      expect(r.headers.get("x-irang-proxy")).toBe("kv-hit");
    }
    expect(upstream).not.toHaveBeenCalled();
  });

  it("대조(fresh)는 마지막 정상 값을 쓰지 않는다 — 원천 장애는 502", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(ok(8100), { status: 200 })));
    const store = new Map<string, Entry>();
    const k = mkKv(store);
    await req(k);
    age(store, 9);
    vi.stubGlobal("fetch", vi.fn(async () => new Response(POOL, { status: 200 })));
    const r = await req(k, true);
    expect(r.status).toBe(502);
  });

  it("저장 시각이 없는 예전 저장분(12/14 이전)은 신선한 것으로 본다", async () => {
    const upstream = vi.fn(async () => new Response(POOL, { status: 200 }));
    vi.stubGlobal("fetch", upstream);
    const store = new Map<string, Entry>();
    const k = mkKv(store);
    store.set("B551182/hospInfoServicev2/getHospBasisList?_type=json&numOfRows=1&pageNo=1&sidoCd=210000", { v: ok(7000) });
    const r = await req(k);
    expect(r.headers.get("x-irang-proxy")).toBe("kv-hit");
    expect(await r.text()).toBe(ok(7000));
    expect(upstream).not.toHaveBeenCalled();
  });
});
