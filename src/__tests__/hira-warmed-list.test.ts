// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/medical-list/route";
import { fetchGuMedicalFacilities, fetchMedicalFacilities, fetchSigunguMedicalFacilities, provinceGuCodes } from "@/lib/api/hira";
import { GUS } from "@/lib/data/gus";
import { PROVINCES } from "@/lib/data/regions";
import { SIGUNGUS } from "@/lib/data/sigungus";
import worker from "../../workers/datagokr-proxy/src/index";
import units from "../../workers/datagokr-proxy/src/hira-warm-list.json";

vi.mock("next/server", async (original) => ({
  ...await original<typeof import("next/server")>(),
  after: vi.fn(),
}));

const secret = "fixture";
type Entry = { value: string | null; metadata: unknown };

function makeWorker() {
  const store = new Map<string, Entry>();
  const read = (key: string) => store.get(key) ?? { value: null, metadata: null };
  async function getWithMetadata(key: string): Promise<Entry>;
  async function getWithMetadata(keys: string[]): Promise<Map<string, Entry>>;
  async function getWithMetadata(key: string | string[]) {
    return Array.isArray(key) ? new Map(key.map((k) => [k, read(k)])) : read(key);
  }
  const env = {
    PROXY_SECRET: secret, DATA_GO_KR_API_KEY: "fixture",
    DATAGOKR_CACHE: {
      getWithMetadata,
      get: async (key: string) => read(key).value,
      put: async (key: string, value: string, opts?: { metadata?: unknown }) => {
        store.set(key, { value, metadata: opts?.metadata });
      },
    },
  };
  // 경북 하위 지역 합계 3,405곳과 별도 도 단위 응답 3,406곳을 재현한다.
  const gb = provinceGuCodes("370000");
  const upstream = vi.fn(async (url: string) => {
    const params = new URL(url).searchParams;
    const code = params.get("sgguCd");
    let totalCount = 51;
    if (code === "330102") totalCount = 411;
    if (code === "312500") totalCount = 0;
    if (params.get("sidoCd") === "370000") {
      totalCount = !code ? 3406 : code === gb[0] ? 8 : code === gb[1] ? 3405 - 8 - (gb.length - 2) * 150 : 150;
    }
    const item = Array.from({ length: Math.min(totalCount, 30) }, (_, i) => ({ yadmNm: (code ?? "도") + "-" + i }));
    return Response.json({ response: { header: { resultCode: "00" }, body: { totalCount, items: { item } } } });
  });
  vi.stubGlobal("fetch", (url: string, init: RequestInit) =>
    new URL(url).hostname === "proxy.test" ? worker.fetch(new Request(url, init), env) : upstream(url));
  return { env, store, upstream };
}

async function warm() {
  const fixture = makeWorker();
  for (let i = 0; i < 7; i++) await worker.scheduled({ scheduledTime: Date.now() }, fixture.env);
  expect(fixture.upstream).toHaveBeenCalledTimes(units.length);
  fixture.upstream.mockReset().mockImplementation(async () => new Response(null, { status: 503 }));
  return fixture;
}

const list = (params: string, client = "default") => GET(new NextRequest("http://localhost/api/medical-list?" + params, {
  headers: { "x-forwarded-for": client },
}));
beforeEach(() => {
  vi.stubEnv("DATA_GO_KR_PROXY_URL", "https://proxy.test");
  vi.stubEnv("DATA_GO_KR_PROXY_SECRET", secret);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("의료기관 예약 예열 → 원천 장애 → 운영 목록", () => {
  it("17개 시·도의 첫 쪽과 흥덕구는 원천 호출 없이 열리고 카드 합계와 일치한다", async () => {
    const { upstream } = await warm();
    const cards = await fetchMedicalFacilities(PROVINCES.map((p) => p.hiraSidoCd));
    expect(cards).toHaveLength(17);
    for (const card of cards) {
      const res = await list("sidoCd=" + card.sidoCd);
      const body = await res.json();
      expect(body, card.sidoCd).toMatchObject({ totalCount: card.totalCount, verified: true, stale: false });
      expect(body.items).toHaveLength(30);
      if (card.sidoCd === "370000") {
        expect(body.totalCount).toBe(3405);
        expect(body.items[7].name).toBe(provinceGuCodes("370000")[0] + "-7");
        expect(body.items[8].name).toBe(provinceGuCodes("370000")[1] + "-0");
      }
    }
    const gu = await list("sidoCd=330000&sgguCd=330102&unit=gu");
    expect(await gu.json()).toMatchObject({ totalCount: 411, verified: true });
    expect(upstream).not.toHaveBeenCalled();
  });

  it("저장분 하나라도 빠지면 전체 목록으로 대체하고 이어 보는 목록의 기준을 지킨다", async () => {
    const { store, upstream } = await warm();
    const key = [...store.keys()].find((k) => k.includes("sgguCd=370012"))!;
    const saved = store.get(key)!;
    store.delete(key);
    const fallback = await list("sidoCd=370000");
    expect(await fallback.json()).toMatchObject({ totalCount: 3406, layout: "province", verified: false });
    expect(fallback.headers.get("cache-control")).toBe("no-store");
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect((await list("sidoCd=370000&layout=districts&page=2")).status).toBe(502);
    expect(upstream).not.toHaveBeenCalled();
    store.set(key, saved);
    upstream.mockImplementationOnce(async (url) => {
      const params = new URL(url).searchParams;
      const item = Array.from({ length: 30 }, (_, i) => ({ yadmNm: "도-" + (30 + i) }));
      if (params.has("sgguCd") || params.get("pageNo") !== "2") return new Response(null, { status: 400 });
      return Response.json({ response: { header: { resultCode: "00" }, body: { totalCount: 3406, items: { item } } } });
    });
    const next = await list("sidoCd=370000&layout=province&page=2");
    expect(await next.json()).toMatchObject({ totalCount: 3406, layout: "province", verified: false });
    expect(await (await list("sidoCd=370000")).json()).toMatchObject({ totalCount: 3405, layout: "districts" });
  });

  it("이전 예열 건수만 있고 첫 지역의 행 조회가 실패하면 도 전체 첫 페이지로 복구한다", async () => {
    const { store, upstream } = await warm();
    const code = provinceGuCodes("370000")[0];
    const key = [...store.keys()].find((k) => k.includes("sgguCd=" + code))!;
    store.delete(key);
    store.set(key.replace("numOfRows=30", "numOfRows=1"), {
      value: JSON.stringify({ response: { header: { resultCode: "00" }, body: { totalCount: 8 } } }),
      metadata: { storedAt: Date.now() },
    });
    const res = await list("sidoCd=370000");
    expect(await res.json()).toMatchObject({ totalCount: 3406, layout: "province", verified: false });
    expect(upstream).toHaveBeenCalledTimes(2);
  });

  it("시·군·구와 시 아래 구도 모두 예열된 첫 페이지를 사용한다", async () => {
    const { upstream } = await warm();
    const provinceCodes = new Map(PROVINCES.map((p) => [p.id, p.hiraSidoCd]));
    for (const area of [...SIGUNGUS, ...GUS]) {
      const sido = provinceCodes.get(area.sidoId)!;
      const code = area.hiraSgguCd;
      const isGu = "parentSigunguId" in area;
      const card = isGu ? await fetchGuMedicalFacilities(sido, code) : await fetchSigunguMedicalFacilities(sido, code);
      const query = `sidoCd=${sido}&sgguCd=${code}` + (isGu ? "&unit=gu" : "");
      const res = await list(query, area.id);
      const body = await res.json();
      expect(res.status, query).toBe(200);
      expect(body.totalCount, query).toBe(card?.totalCount);
      expect(body.items, query).toHaveLength(Math.min(30, body.totalCount));
    }
    expect(upstream).not.toHaveBeenCalled();
  });

  it("7일이 지난 정상 목록은 갱신 실패에도 바로 쓰고 오래된 값임을 표시한다", async () => {
    const { store, upstream } = await warm();
    const key = [...store.keys()].find((k) => k.includes("sgguCd=330102"))!;
    const prior = store.get(key)!;
    prior.metadata = { storedAt: Date.now() - 8 * 86400000 };
    const res = await list("sidoCd=330000&sgguCd=330102&unit=gu");
    expect(await res.json()).toMatchObject({ totalCount: 411, stale: true, verified: false });
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(upstream).toHaveBeenCalledTimes(1);
    expect(store.get(key)).toBe(prior);
  });
});
