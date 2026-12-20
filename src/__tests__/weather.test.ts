import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchMultipleClimateData } from "@/lib/api/weather";

// 서버 밖에서는 캐시를 우회하고 HTTP·빈 응답·재시도·지점별 격리를 검증한다.
vi.mock("next/cache", () => ({ unstable_cache: (fn: unknown) => fn }));

const row = {
  stnId: "259", stnNm: "강진군", tm: "2026-12-17",
  avgTa: "4.1", maxTa: "10", minTa: "-2.1", sumRn: "", sumSsHr: "7", avgRhm: "65",
};
const reply = (items: (typeof row)[]) =>
  Response.json({ response: { header: { resultCode: "00" }, body: { items: { item: items } } } });

describe("기상청 ASOS 관측 자료", () => {
  const request = vi.fn<typeof fetch>();
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-20T01:30:00+09:00"));
    vi.stubEnv("DATA_GO_KR_PROXY_URL", "");
    vi.stubEnv("DATA_GO_KR_API_KEY", "test");
    vi.stubGlobal("fetch", request);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    request.mockReset();
  });

  it("잘못된 응답과 빈 관측값을 재조회하고 실제 기간과 수치를 집계한다", async () => {
    request.mockResolvedValueOnce(reply([])).mockResolvedValueOnce(reply([
      { ...row, tm: "2026-12-18", avgTa: "1.1", sumRn: "3.5" }, row,
      { ...row, stnId: "262", maxTa: "80" }, { ...row, tm: "2025-12-17", minTa: "-60" },
    ]));
    expect(await fetchMultipleClimateData(["259"])).toMatchObject([{
      stnName: "강진군", avgTemp: 2.6, maxTemp: 10, minTemp: -2.1, totalPrecipitation: 3.5,
      totalSunshine: 14, dataCount: 2, period: "2026.12.17 ~ 12.18",
    }]);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("평균기온이 결측인 날의 일조시간과 강수량도 각 지표에 반영한다", async () => {
    request.mockResolvedValueOnce(reply([
      row,
      { ...row, tm: "2026-10-07", avgTa: "", sumSsHr: "4.5", sumRn: "2", maxTa: "23.6" },
      { ...row, tm: "2026-10-08", avgTa: "", sumSsHr: "1.7", maxTa: "26" },
      { ...row, tm: "2026-12-12", avgTa: "", sumSsHr: "7.5" },
    ]));
    expect(await fetchMultipleClimateData(["259"])).toMatchObject([{
      avgTemp: 4.1, maxTemp: 26, totalSunshine: 20.7, totalPrecipitation: 2, dataCount: 1,
    }]);
  });

  it("당일 요청이 모두 실패하면 전날 조회분을 확인한다", async () => {
    request.mockRejectedValueOnce(new Error("timeout")).mockResolvedValueOnce(new Response("", { status: 502 }))
      .mockResolvedValueOnce(reply([row]));
    expect(await fetchMultipleClimateData(["259"])).toMatchObject([{ period: "2026.12.17 ~ 12.17" }]);
    expect(request.mock.calls.map(([url]) => new URL(String(url)).searchParams.get("endDt")))
      .toEqual(["20261219", "20261219", "20261218"]);
  });

  it("동시 조회와 중복 지점은 원본 한 번으로 처리하고 완료 후에는 다시 조회한다", async () => {
    request.mockImplementation(async () => reply([row]));
    const jobs = [["259", "259"], ["259"]].map((ids) => fetchMultipleClimateData(ids));
    const results = await Promise.all(jobs);
    expect(results.map((r) => r.length)).toEqual([1, 1]);
    expect(request).toHaveBeenCalledTimes(1);
    await fetchMultipleClimateData(["259"]);
    expect(request).toHaveBeenCalledTimes(2);
  });

  it("한국 시각 1월 1일에는 직전 연도의 12월 31일까지 조회한다", async () => {
    vi.setSystemTime(new Date("2026-12-31T15:10:00Z"));
    request.mockResolvedValueOnce(reply([{ ...row, tm: "2026-12-31" }]));
    expect(await fetchMultipleClimateData(["259"])).toHaveLength(1);
    const params = new URL(String(request.mock.calls[0][0])).searchParams;
    expect([params.get("startDt"), params.get("endDt")]).toEqual(["20260101", "20261231"]);
  });

  it("다른 지점 자료만 반환된 관측소는 제외하고 정상 지점은 표시한다", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    request.mockImplementation(async () => reply([row]));
    expect(await fetchMultipleClimateData(["262", "259"])).toMatchObject([{ stnId: "259" }]);
    expect(request).toHaveBeenCalledTimes(4);
  });
});
