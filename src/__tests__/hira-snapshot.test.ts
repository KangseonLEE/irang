// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";
import { changedHiraSnapshotTag, fetchGuMedicalFacilities, fetchMedicalFacilities, fetchSigunguMedicalFacilities } from "@/lib/api/hira";
import { PROVINCES } from "@/lib/data/regions";
import { SIGUNGUS } from "@/lib/data/sigungus";
import worker from "../../workers/datagokr-proxy/src/index";
import units from "../../workers/datagokr-proxy/src/hira-warm-list.json";

const secret = "test";
const headers = { "x-irang-proxy-secret": secret };
const countBody = (n: number, resultCode = "00") =>
  JSON.stringify({ response: { header: { resultCode }, body: { totalCount: n } } });

type Entry = { value: string | null; metadata: { storedAt: number } };
function cache(read: (code: string) => string | null, list?: Entry) {
  const batches = vi.fn((keys: string[]) => new Map(keys.map((key) => {
    const q = new URLSearchParams(key.split("?")[1]);
    const count = { value: read(q.get("sgguCd") ?? ""), metadata: { storedAt: 100 } };
    return [key, q.get("numOfRows") === "1" ? count : list ?? { ...count, value: null }] as const;
  })));
  async function getWithMetadata(key: string): Promise<Entry>;
  async function getWithMetadata(keys: string[]): Promise<Map<string, Entry>>;
  async function getWithMetadata(keys: string | string[]): Promise<Entry | Map<string, Entry>> {
    if (!Array.isArray(keys)) throw new Error("unexpected single KV read");
    return batches(keys);
  }
  const kv = { get: vi.fn(), getWithMetadata, put: vi.fn() };
  return { PROXY_SECRET: secret, DATA_GO_KR_API_KEY: "local", DATAGOKR_CACHE: kv, batches };
}

function connect() {
  vi.stubEnv("DATA_GO_KR_PROXY_URL", "https://proxy.test");
  vi.stubEnv("DATA_GO_KR_PROXY_SECRET", secret);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("심평원 지역별 카드 공통 집계", () => {
  it("시·도 17곳과 시·군·구 230곳을 같은 16개 묶음에서 세고 구와 시를 중복 합산하지 않는다", async () => {
    connect();
    const env = cache((code) => code ? countBody(code === "312500" ? 0 : Number(code.slice(-2)) + 1) : null);
    const fetcher = vi.fn(async (url: string, init: RequestInit) => {
      if (new URL(url).pathname !== "/proxy/hira-counts") throw new Error("unexpected origin request");
      return worker.fetch(new Request(url, init), env);
    });
    vi.stubGlobal("fetch", fetcher);
    const provinces = PROVINCES.map((p) => p.hiraSidoCd);
    const [parents, children, bundang] = await Promise.all([
      fetchMedicalFacilities(provinces),
      Promise.all(SIGUNGUS.map((sg) => fetchSigunguMedicalFacilities(
        PROVINCES.find((p) => p.id === sg.sidoId)!.hiraSidoCd, sg.hiraSgguCd,
      ))),
      fetchGuMedicalFacilities("310000", "310403"),
    ]);
    expect(parents).toHaveLength(17);
    expect(children).toHaveLength(230);
    expect(children).not.toContain(null);
    PROVINCES.forEach((p, i) => {
      const sum = children.reduce((n, r, j) => n + (SIGUNGUS[j].sidoId === p.id ? r!.totalCount : 0), 0);
      expect(parents[i].totalCount, p.id).toBe(sum);
    });
    expect(bundang?.totalCount).toBe(4);
    expect(fetcher).toHaveBeenCalledTimes(16);
    expect(env.batches).toHaveBeenCalledTimes(16);
    const keys = env.batches.mock.calls.flatMap(([batch]) => batch);
    expect(new Set(keys).size).toBe(units.filter((unit) => unit.sgguCd).length * 2);
    expect(env.batches.mock.calls.every(([batch]) => batch.length <= 100)).toBe(true);
    expect(keys).toHaveLength(new Set(keys).size);
    expect(env.DATAGOKR_CACHE.put).not.toHaveBeenCalled();
  });

  it.each([null, "bad json", countBody(0), countBody(99, "99")])(
    "예열 누락·오류가 하나라도 있으면 원천을 연쇄 호출하거나 부분 합을 반환하지 않는다 (%s)",
    async (bad) => {
      const fetcher = vi.fn();
      vi.stubGlobal("fetch", fetcher);
      const env = cache((code) => code === "310401" ? bad : countBody(20));
      const res = await worker.fetch(new Request("https://proxy.test/proxy/hira-counts?sidoCd=310000", { headers }), env);
      expect(res.status).toBe(503);
      expect(await res.json()).not.toHaveProperty("counts");
      expect(fetcher).not.toHaveBeenCalled();
    },
  );

  it.each([[101, 30, 533], [99, 30, 534], [101, 29, 534]])(
    "저장 시각 %i, 첫 목록 %i행이면 최근 정상 집계 %i개를 쓴다",
    async (time, length, expected) => {
      const item = Array.from({ length }, () => ({ yadmNm: "의원" }));
      const value = JSON.stringify({ response: { header: { resultCode: "00" }, body: { totalCount: 533, items: { item } } } });
      const env = cache(() => countBody(534), { value, metadata: { storedAt: time } });
      const res = await worker.fetch(new Request("https://proxy.test/proxy/hira-counts?sidoCd=210000", { headers }), env);
      expect(await res.json()).toMatchObject({ counts: { "210003": expected } });
    },
  );

  it("KV 일괄 읽기 오류를 성공으로 저장하지 않는다", async () => {
    const env = cache(() => { throw new Error("unavailable"); });
    const res = await worker.fetch(new Request("https://proxy.test/proxy/hira-counts?sidoCd=410000", { headers }), env);
    expect(res.status).toBe(503);
    expect(res.headers.get("cache-control")).toBe("no-store");
  });

  it.each([
    ["370012", 58, 58, "hira-counts:370000"],
    [undefined, 3406, 58, "hira-counts:370000"],
    [undefined, 3406, 59, null],
    ["370012", 58, 57, null],
    ["370012", 58, null, null],
    ["370012", 59, 58, null],
  ] as const)("영덕군 59곳·경북 3407곳 캐시 대조 (코드 %s, 목록 %i, 최신 영덕 %s)", async (sgguCd, listTotal, latest, tag) => {
    connect();
    const snapshot = (yeongdeok: number | null) => {
      // 12/20 심평원 경북 단일 응답을 시·군·구별로 집계. 포항은 남구·북구 두 코드다.
      const counts: Record<string, number> = {
        370002: 46, 370007: 36, 370010: 62, 370013: 21, 370017: 73, 370018: 8,
        370019: 65, 370021: 82, 370022: 70, 370023: 40, 370024: 121, 370100: 305,
        370200: 471, 370300: 157, 370400: 225, 370500: 142, 370600: 151, 370701: 272,
        370702: 395, 370800: 110, 370900: 145, 371000: 351,
      };
      if (yeongdeok !== null) counts["370012"] = yeongdeok;
      return Response.json({ sidoCd: "370000", counts });
    };
    const fetcher = vi.fn().mockResolvedValueOnce(snapshot(59)).mockResolvedValueOnce(snapshot(latest));
    vi.stubGlobal("fetch", fetcher);
    expect(await changedHiraSnapshotTag([{ sidoCd: "370000", sgguCd }], listTotal)).toBe(tag);
    expect(fetcher).toHaveBeenCalledTimes(listTotal === 59 ? 1 : 2);
    expect(fetcher.mock.calls[0][1].next.tags).toEqual(["hira-counts:370000"]);
    if (listTotal !== 59) expect(fetcher.mock.calls[1][1].cache).toBe("no-store");
    for (const [url] of fetcher.mock.calls) expect(new URL(url).pathname).toBe("/proxy/hira-counts");
  });

  it("인증, 코드 목록, 원천 대조 경로를 우회할 수 없다", async () => {
    const env = cache(() => countBody(10));
    const request = (code: string, h: Record<string, string>) =>
      worker.fetch(new Request("https://proxy.test/proxy/hira-counts?sidoCd=" + code, { headers: h }), env);
    expect((await request("310000", {})).status).toBe(401);
    expect((await request("000000", headers)).status).toBe(400);
    expect((await request("310000", { ...headers, "x-irang-proxy-fresh": "1" })).status).toBe(400);
    expect(env.batches).not.toHaveBeenCalled();
  });

  it("코드표가 일치하지 않으면 부분 합 대신 기존 전체 건수를 조회한다", async () => {
    connect();
    const fetcher = vi.fn()
      .mockResolvedValueOnce(Response.json({ sidoCd: "310000", counts: { "310401": 500 } }))
      .mockResolvedValueOnce(new Response(countBody(18000)));
    vi.stubGlobal("fetch", fetcher);
    const result = await fetchMedicalFacilities(["310000"]);
    expect(result[0].totalCount).toBe(18000);
    expect(fetcher.mock.calls[1][0]).toContain("/getHospBasisList?sidoCd=310000");
  });
});
