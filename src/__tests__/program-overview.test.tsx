import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import ProgramDetailPage from "@/app/programs/[id]/page";
import { getProgramByIdAsync, filterProgramsAsync, PROGRAMS, type SupportProgram } from "@/lib/data/programs";
import { ALWAYS_OPEN } from "@/lib/program-status";
import { programAlternatives } from "@/lib/programs/alternatives";
import { LIST_PAGE_NORMALIZE_OPTIONS, normalizeSearchParams } from "@/lib/search-params/normalize";

vi.mock("@/lib/data/programs", async (load) => ({
  ...await load<typeof import("@/lib/data/programs")>(),
  getProgramByIdAsync: vi.fn(),
  filterProgramsAsync: vi.fn(),
}));

const closed: SupportProgram = {
  ...PROGRAMS.find((p) => p.id === "SP-039")!,
  region: "경상북도",
  status: "마감",
  category: "facility",
  linkStatus: "active",
};
const open: SupportProgram = {
  ...closed,
  id: "SP-045",
  region: "충청북도",
  status: "모집중",
  applicationEnd: ALWAYS_OPEN,
};
const regional = { ...open, id: "SP-046", region: closed.region, status: "모집예정" as const };

async function render(program: SupportProgram) {
  vi.mocked(getProgramByIdAsync).mockResolvedValue(program);
  vi.mocked(filterProgramsAsync).mockResolvedValue({ source: "fallback", programs: [open, regional] });
  const page = await ProgramDetailPage({ params: Promise.resolve({ id: program.id }) });
  return renderToStaticMarkup(page).replace(/<script[\s\S]*?<\/script>/g, "");
}

describe("모집 상태별 지원사업 상세", () => {
  it("마감되면 셀프 체크 대신 같은 분류의 모집 중인 사업과 지역 필터를 안내한다", async () => {
    const html = await render(closed);
    expect(html).not.toContain("자격 셀프 체크하기");
    expect(html).toContain("모집 중인 시설·체류 사업 보기");
    expect(html).toContain("경상북도의 다른 지원사업 보기");
    expect(html).toContain("지난 모집 요약");
    expect(html).toContain("지난 공고 보기");
    const links = programAlternatives(closed, [open, regional]);
    expect(links.map((link) => link.kind)).toEqual(["category", "region"]);
    const params = links.map(({ href }) => new URL(href, "https://irangfarm.com").searchParams);
    expect(params.map((p) => Object.fromEntries(normalizeSearchParams(
      p, LIST_PAGE_NORMALIZE_OPTIONS["/programs"],
    ).cleaned))).toEqual([{ category: "facility", status: "모집중" }, { region: "경상북도" }]);
  });

  it("마감·깨진 링크는 대체 후보에서 제외하고, 같은 분류가 없으면 실제 지원 유형으로 넓힌다", () => {
    const broken: SupportProgram = { ...open, linkStatus: "broken" };
    expect(programAlternatives(closed, [closed, broken])).toMatchObject([{ href: "/programs" }]);
    expect(programAlternatives(closed, [broken, { ...open, category: "youth" }]))
      .toMatchObject([{ kind: "supportType" }]);
  });

  it("수집한 공고의 기본 지원 유형이나 전국을 같은 조건이라고 안내하지 않는다", () => {
    const crawled = { ...closed, id: "crawl-rda-programs-1234", category: undefined, region: "전국" };
    expect(programAlternatives(crawled, [open])).toMatchObject([{ kind: "all" }]);
  });

  it("모집 중이면 자격 체크와 기관 링크가 기본 정보보다 앞에 한 번씩 나온다", async () => {
    const html = await render(open);
    expect(html.match(/자격 셀프 체크하기/g)).toHaveLength(1);
    expect(html.match(/공고 확인하기/g)).toHaveLength(1);
    expect(html.indexOf("기본 정보")).toBeGreaterThan(html.indexOf("공고 확인하기"));
    expect(html).not.toContain("9999-12-31");
  });

  it("정기 접수에는 확인처와 시기를, 시작일 미정에는 공고 발표 예정 안내를 표시한다", async () => {
    const pending = { ...regional, applicationStart: ALWAYS_OPEN, applicationEnd: ALWAYS_OPEN };
    const html = await render({ ...pending, applicationCycle: "매년 9월" });
    expect(html).toContain("매년 9월");
    expect(html).toContain("회차별 접수 날짜");
    expect(html).toContain(pending.organization);
    expect(html).not.toContain("9999-12-31");
    expect(await render({ ...pending, applicationCycle: undefined })).toContain("공고 발표 예정");
  });

  it("연결이 끊긴 공고에는 신청 요약과 자격 체크를 노출하지 않는다", async () => {
    const html = await render({ ...open, linkStatus: "broken" });
    expect(html).not.toContain("자격 셀프 체크하기");
    expect(html).not.toContain("신청 요약");
    expect(html).toContain("검색으로 찾아보기");
  });
});
