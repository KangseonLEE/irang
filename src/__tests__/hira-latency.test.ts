// @vitest-environment node
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/medical-list/route";
import { fetchGuMedicalFacilities, fetchMedicalFacilities, fetchSigunguMedicalFacilities } from "@/lib/api/hira";
import { createHiraAuditLookup } from "../../scripts/lib/hira-audit";

const count = (totalCount: number) => Response.json({ response: { header: { resultCode: "00" }, body: { totalCount } } });
const waitForTimeout = (_url: string, { signal }: { signal: AbortSignal }) =>
  new Promise<Response>((_, reject) => signal.addEventListener("abort", () => reject(signal.reason), { once: true }));

// 묶음이 없는 구버전 Worker에서도 기존 개별 조회의 재시도·중복 제거를 보장한다.
function stubLegacyWorker(fetcher: typeof waitForTimeout) {
  vi.stubGlobal("fetch", (url: string, options: { signal: AbortSignal }) =>
    url.includes("/proxy/hira-counts?") ? new Response(null, { status: 404 }) : fetcher(url, options));
}

beforeEach(() => {
  vi.stubEnv("DATA_GO_KR_PROXY_URL", "https://proxy.test");
  vi.stubEnv("DATA_GO_KR_PROXY_SECRET", "local-test");
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(new DOMException("timeout", "TimeoutError")), ms);
    return controller.signal;
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("심평원 지연·재시도", () => {
  it("5초에 끝나며, 같은 구의 진행 중 요청만 공유하고 다음 조회는 회복된다", async () => {
    const fetcher = vi.fn(waitForTimeout);
    stubLegacyWorker(fetcher);
    const load = () => fetchGuMedicalFacilities("310000", "310403");
    const pending = Promise.all([load(), load()]);
    await vi.advanceTimersByTimeAsync(5000);
    expect(await pending).toEqual([null, null]);
    expect(fetcher).toHaveBeenCalledTimes(1);
    fetcher.mockResolvedValueOnce(count(1077));
    expect(await load()).toMatchObject({ totalCount: 1077 });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("묶음 응답이 지연돼도 개별 조회와 합쳐 최초 5초 안에 끝난다", async () => {
    const fetcher = vi.fn(waitForTimeout);
    vi.stubGlobal("fetch", fetcher);
    const pending = fetchSigunguMedicalFacilities("290000", "410000");
    await vi.advanceTimersByTimeAsync(1500);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls[0][0]).toContain("/proxy/hira-counts?sidoCd=410000");
    expect(fetcher.mock.calls[1][0]).toContain("sgguCd=410000");
    await vi.advanceTimersByTimeAsync(3500);
    expect(await pending).toBeNull();
  });

  it("빠른 일시 오류 재시도도 최초 대기 한도를 공유한다", async () => {
    const fetcher = vi.fn(waitForTimeout).mockResolvedValueOnce(new Response("busy", { status: 502 }));
    stubLegacyWorker(fetcher);
    const result = fetchSigunguMedicalFacilities("360000", "360017");
    await vi.advanceTimersByTimeAsync(299);
    expect(fetcher).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(4701);
    expect(await result).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher.mock.calls[1][1].signal).toBe(fetcher.mock.calls[0][1].signal);
    expect(fetcher.mock.calls[1][1]).toMatchObject({ cache: "no-store" });
  });

  it("뒤늦은 연결 풀 오류와 권한 오류는 반복하지 않는다", async () => {
    const fetcher = vi.fn()
      .mockImplementationOnce(async () => {
        await new Promise((resolve) => setTimeout(resolve, 3100));
        return Response.json({ response: { header: { resultCode: 99 } } });
      })
      .mockResolvedValueOnce(new Response("denied", { status: 403 }));
    stubLegacyWorker(fetcher);
    const result = fetchSigunguMedicalFacilities("360000", "360008");
    await vi.advanceTimersByTimeAsync(3100);
    expect(await result).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(await fetchGuMedicalFacilities("310000", "310401")).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it("한 구만 0인 비정상 응답을 시 합계에 넣지 않는다", async () => {
    const fetcher = vi.fn(async (url: string) => count(url.includes("310403") ? 0 : 500));
    stubLegacyWorker(fetcher);
    const pending = fetchSigunguMedicalFacilities("310000", "310403");
    await vi.advanceTimersByTimeAsync(300);
    expect(await pending).toBeNull();
  });

  it("광주·전남 동시 비교에서 공통 5개 구를 다시 부르지 않는다", async () => {
    const fetcher = vi.fn(async (url: string) => count(url.includes("sgguCd") ? 10 : 250));
    stubLegacyWorker(fetcher);
    const result = await fetchMedicalFacilities(["240000", "360000"]);
    expect(result.map((r) => r.totalCount)).toEqual([50, 200]);
    expect(fetcher).toHaveBeenCalledTimes(6);
  });

  it("목록은 구별 건수와 실제 페이지를 합쳐 12초 안에 실패하고 저장하지 않는다", async () => {
    const fetcher = vi.fn(async (url: string, options: { signal: AbortSignal }) => {
      if (url.includes("numOfRows=1&")) {
        await new Promise((resolve) => setTimeout(resolve, 4000));
        return count(100);
      }
      return waitForTimeout(url, options);
    });
    vi.stubGlobal("fetch", fetcher);
    const pending = GET(new NextRequest("http://localhost/api/medical-list?sidoCd=310000&sgguCd=310403"));
    await vi.advanceTimersByTimeAsync(12_000);
    const res = await pending;
    expect(res.status).toBe(502);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(fetcher.mock.calls[0][0]).toContain("/proxy/hira-counts");
    // 1.5초 안에 묶음을 못 받아도 구 3곳과 목록 1쪽이 최초 한도를 공유한다.
    const pages = fetcher.mock.calls.slice(1);
    expect(pages).toHaveLength(4);
    expect(new Set(pages.map(([, opts]) => opts.signal)).size).toBe(1);
  });
});

describe("원천 대조의 심평원 조회", () => {
  it("시·구와 사전 점검 중복을 제거하고 동시 요청은 3개로 제한한다", async () => {
    let active = 0;
    let peak = 0;
    const load = vi.fn(async (sido: string, gu?: string) => {
      peak = Math.max(peak, ++active);
      await new Promise((resolve) => setTimeout(resolve, 100));
      active--;
      return gu ?? sido;
    });
    const read = createHiraAuditLookup(load);
    const codes = [undefined, "310401", "310402", "310403", "310403", "310601", "310602"];
    const all = Promise.all(codes.map((code) => read("310000", code)));
    await vi.runAllTimersAsync();
    expect(await all).toEqual(codes.map((code) => code ?? "310000"));
    await read("310000", "310401");
    expect(peak).toBe(3);
    expect(load).toHaveBeenCalledTimes(6);
  });

  it("대조 실패를 0건이나 정상 저장분으로 바꾸지 않고 다시 조회할 수 있다", async () => {
    const load = vi.fn().mockRejectedValueOnce(new Error("pool")).mockResolvedValueOnce(1077);
    const read = createHiraAuditLookup(load);
    await expect(read("310000", "310403")).rejects.toThrow("pool");
    await expect(read("310000", "310403")).resolves.toBe(1077);
  });
});
