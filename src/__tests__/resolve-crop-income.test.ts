import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CROP_DETAILS } from "@/lib/data/crops";
import { resolveCropIncome } from "@/lib/crops/resolve-crop-income";

const phase = vi.hoisted(() => ({ IS_BUILD_PHASE: true, FETCH_TIMEOUT: 3000 }));
vi.mock("@/lib/api/_build-phase", () => phase);

const stored = (id: string) => CROP_DETAILS.find(c => c.id === id)!.income;
const sample = (year: number, unit = "원") => [
  ["총수입", "1400000"], ["경영비", "600000"], ["소득", "800000"],
].map(([name, DT]) => ({
  C1: "00", C1_NM: name, C2_NM: name, ITM_NM: "10a당", UNIT_NM: unit, PRD_DE: String(year), DT,
}));

describe("KOSIS 소득 조회 시점과 연도", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-12-31T14:59:59Z"));
    phase.IS_BUILD_PHASE = true;
    vi.stubEnv("KOSIS_API_KEY", "test");
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("전년산 원표를 보유한 빌드에서는 4개 작물 모두 외부 요청이 없다", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    for (const id of ["rice", "soybean", "garlic", "onion"]) {
      const data = stored(id);
      expect(await resolveCropIncome(id, data)).toBe(data);
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it("한국 시각 새해부터 새 전년산 10a당 소득만 요청한다", async () => {
    vi.setSystemTime(new Date("2026-12-31T15:00:00Z"));
    const fetch = vi.fn(async (url: string) => {
      const q = new URL(url).searchParams;
      expect(q.get("itmId")).toBe("T20");
      expect(q.get("startPrdDe")).toBe("2026");
      expect(q.get("endPrdDe")).toBe("2026");
      return Response.json(sample(2026));
    });
    vi.stubGlobal("fetch", fetch);
    for (const id of ["rice", "soybean"]) {
      const fresh = await resolveCropIncome(id, stored(id));
      expect(fresh.source).toContain("2026년산");
      expect(fresh.revenueRange).toContain("10a당 약 80만 원");
    }
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("운영 재생성에서는 같은 연도의 정정 자료도 반영한다", async () => {
    phase.IS_BUILD_PHASE = false;
    vi.stubGlobal("fetch", vi.fn(async () => Response.json(sample(2025))));
    const fresh = await resolveCropIncome("rice", stored("rice"));
    expect(fresh.revenueRange).toContain("10a당 약 80만 원");
  });

  it.each(["공표 전", "시간 초과", "단위 불일치", "연도 불일치"])("%s이면 재조회 없이 기존 자료를 유지한다", async (reason) => {
    vi.setSystemTime(new Date("2027-01-01T00:00:00Z"));
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const fetch = vi.fn(async () => {
      if (reason === "시간 초과") throw new DOMException("timeout", "TimeoutError");
      if (reason === "공표 전") return Response.json({ err: "30" });
      return Response.json(reason === "연도 불일치" ? sample(2025) : sample(2026, "천원"));
    });
    vi.stubGlobal("fetch", fetch);
    expect(await resolveCropIncome("soybean", stored("soybean"))).toBe(stored("soybean"));
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
