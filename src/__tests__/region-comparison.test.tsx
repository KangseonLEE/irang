import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { parseRegions } from "@/app/regions/compare/region-item";
import { metricDifference } from "@/app/regions/compare/metric-stat-card";
import { countOpenPrograms } from "@/app/regions/compare/open-programs";
import { SuitabilityView } from "@/app/regions/compare/suitability-view";
import { selectRegion } from "@/lib/region-comparison";
import { PROGRAMS, type SupportProgram } from "@/lib/data/programs";
import { REGION_SEARCH_INDEX } from "@/lib/region-search-index";
import { fetchMultipleClimateData } from "@/lib/api/weather";

vi.mock("@/lib/api/weather", () => ({ fetchMultipleClimateData: vi.fn(async () => []) }));
vi.mock("@/app/regions/compare/crop-suitability-selector", () => ({ CropSuitabilitySelector: () => null }));
vi.mock("@/components/ui/app-link", () => ({ default: "a" }));

const trio = ["jeonnam:jangseong", "jeonnam:damyang", "jeonnam:suncheon"];
const places = parseRegions({ regions: trio.join(",") });

describe("지역 비교 후보", () => {
  it("모든 검색 항목을 비교 화면에서 같은 지역으로 복원한다", () => {
    const failed = REGION_SEARCH_INDEX.filter((item) => {
      const [parsed] = parseRegions({ regions: item.id });
      return parsed?.id !== item.id || parsed.label !== item.label;
    });
    expect(failed).toEqual([]);
  });

  it("같은 도의 서로 다른 군을 담고 지목한 자리만 바꾼다", () => {
    expect(trio.reduce<string[]>((ids, id) => selectRegion(ids, id), [])).toEqual(trio);
    expect(selectRegion(trio, "gangwon", trio[1])).toEqual([trio[0], "gangwon", trio[2]]);
    expect(selectRegion(trio, "gangwon")).toBe(trio);
    expect(selectRegion(trio, trio[0], trio[1])).toBe(trio);
    expect(selectRegion(trio, "gangwon", "missing")).toBe(trio);
  });

  it("구 주소와 새 주소, 중복 관측소를 하나로 합치고 유효한 순서대로 3곳만 남긴다", () => {
    expect(parseRegions({ regions: "gyeongbuk:gunwi,daegu:gunwi,wrong," + trio.join(",") })
      .map((r) => r.id)).toEqual(["daegu:gunwi", ...trio.slice(0, 2)]);
    expect(parseRegions({ stations: "259,259,262" }).map((r) => r.id)).toEqual(["jeonnam"]);
  });
});

describe("지역 비교 수치", () => {
  const diff = (values: (number | null)[], emphasis: "highest" | "lowest" = "highest") =>
    metricDifference({ emphasis, rows: values.map((value, i) =>
      ({ value, regionId: places[i].id, regionLabel: places[i].label })) });

  it("한 곳, 전부 동일, 결측 자료는 순위를 붙이지 않는다", () => {
    expect(diff([3])).toBeNull();
    expect(diff([3, 3, 3])).toBeNull();
    expect(diff([3, null, 5])).toBeNull();
    expect(diff([3, NaN, 5])).toBeNull();
  });

  it("공동 최고와 소수 최저의 차이를 그대로 표시한다", () => {
    expect(diff([3, 3, 0])).toEqual({ value: 3, spread: 3, labels: "전남 장성군 · 전남 담양군" });
    expect(diff([19.2, 34.7, 22], "lowest")).toEqual({ value: 19.2, spread: 15.5, labels: "전남 장성군" });
  });

  it("모집 기간을 다시 계산하고 다른 시군 전용·마감·미공고·깨진 사업을 제외한다", () => {
    const program = (id: string, fields: Partial<SupportProgram> = {}): SupportProgram => ({
      ...PROGRAMS[0], id, title: "농가 지원", organization: "전라남도", region: "전라남도",
      sigungu: undefined, status: "마감", applicationStart: "2026-12-01", applicationEnd: "2026-12-20",
      ...fields,
    });
    const rows = [
      program("national", { region: "전국" }), program("shared"),
      program("own", { title: "장성군 농업인 지원" }), program("other", { sigungu: "담양군" }),
      program("expired", { status: "모집중", applicationEnd: "2026-12-19" }),
      program("unannounced", { applicationStart: "9999-12-31", applicationEnd: "9999-12-31" }),
      program("broken", { linkStatus: "broken" }), program("outside", { region: "경기도" }),
    ];
    expect(places.map((p) => countOpenPrograms(rows, p, "2026-12-20"))).toEqual([3, 3, 2]);
    expect(countOpenPrograms(rows, parseRegions({ regions: "jeonnam" })[0], "2026-12-20")).toBe(4);
  });

  it("관측값이 없으면 보통으로 추정하지 않고 가득 찬 목록의 교체 링크를 만들지 않는다", async () => {
    const html = renderToStaticMarkup(await SuitabilityView({ regions: places, selectedCropId: "rice" }));
    expect(fetchMultipleClimateData).toHaveBeenCalledWith(["259"]);
    expect(html).toContain("판단 보류");
    expect(html).not.toContain("기온 적합 지역 없음");
    expect(html).not.toContain("+비교");
  });

  it("추천 주산지를 추가해도 현재 시군의 식별자를 보존한다", async () => {
    const regions = parseRegions({ regions: "gangwon:chuncheon,jeonnam:jangseong" });
    const html = renderToStaticMarkup(await SuitabilityView({ regions, selectedCropId: "rice" }));
    expect(html).toContain("regions=gangwon:chuncheon,jeonnam:jangseong,");
    expect(html).not.toContain("?stations=");
  });
});
