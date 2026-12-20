import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ClimateView } from "@/app/regions/compare/climate-view";
import { parseRegions } from "@/app/regions/compare/region-item";
import { fetchMultipleClimateData, type ClimateData } from "@/lib/api/weather";
import { PROVINCES } from "@/lib/data/regions";
import { STATIONS } from "@/lib/data/stations";

vi.mock("@/lib/api/weather", () => ({ fetchMultipleClimateData: vi.fn() }));
vi.mock("@/lib/api/_build-phase", () => ({ IS_BUILD_PHASE: true, FETCH_TIMEOUT: 3000 }));

const fetchClimate = vi.mocked(fetchMultipleClimateData);
const regions = parseRegions({ regions: "jeonnam,gangwon" });
const values: ClimateData[] = regions.map(({ station }) => ({
  stnId: station.stnId, stnName: station.name, period: "2026.01.01 ~ 12.19", dataCount: 353,
  avgTemp: 13, maxTemp: 31, minTemp: -9, totalPrecipitation: 1210, totalSunshine: 2157, avgHumidity: 70,
}));

beforeEach(() => { fetchClimate.mockReset(); });

describe("지역별 기후 자료", () => {
  it("빌드할 때 모든 관측소를 중복 없이 나누어 준비하고 응답이 비어도 정적 경로를 유지한다", async () => {
    fetchClimate.mockResolvedValue([]);
    const { generateStaticParams } = await import("@/app/regions/[id]/page");
    expect(await generateStaticParams()).toEqual(PROVINCES.map(({ id }) => ({ id })));
    const batches = fetchClimate.mock.calls.map(([ids]) => ids);
    expect(batches.flat().sort()).toEqual(STATIONS.map((station) => station.stnId).sort());
    expect(batches.every((batch) => batch.length <= 4)).toBe(true);
  });

  it("기간이 다르면 관측소별 기간을 표시하고 순위와 종합 차트를 숨긴다", async () => {
    fetchClimate.mockResolvedValue([values[0], { ...values[1], period: "2026.01.01 ~ 12.18" }]);
    const html = renderToStaticMarkup(await ClimateView({ regions }));
    expect(html).toContain("관측 기간이 달라");
    expect(html).toContain("강진군 2026.01.01 ~ 12.19");
    expect(html).toContain("춘천 2026.01.01 ~ 12.18");
    expect(html).not.toContain("기후 종합 비교");
    expect(html).not.toContain("비가 가장 많아요");
  });

  it("특정 지역의 값만 없는 경우 어느 지역이 빠졌는지 안내한다", async () => {
    fetchClimate.mockResolvedValue([values[0]]);
    const html = renderToStaticMarkup(await ClimateView({ regions }));
    expect(html).toContain(regions[1].label + " 기후 자료가 없어");
    expect(html).toContain("2026.01.01 ~ 12.19 기준 관측 데이터");
    expect(html).not.toContain("2026년 2026");
  });

  it("같은 도 세 곳은 관측소 하나만 조회하고 기후 순위나 중복 차트를 만들지 않는다", async () => {
    const selected = parseRegions({ regions: "jeonnam:jangseong,jeonnam:damyang,jeonnam:suncheon" });
    fetchClimate.mockResolvedValue([values[0]]);
    const html = renderToStaticMarkup(await ClimateView({ regions: selected }));
    expect(fetchClimate).toHaveBeenCalledWith(["259"]);
    expect(html).toContain("같은 관측소");
    expect(html).not.toContain("가장 따뜻해요");
    expect(html).not.toContain("기후 종합 비교");
    expect(html).not.toContain("주요 차이");
  });
});
