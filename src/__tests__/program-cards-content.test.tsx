import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProgramCard } from "@/app/programs/program-card";
import { CrawlGroupNote } from "@/components/ui/crawl-group-note";
import { groupCrawlRows, type CrawlGroupable } from "@/lib/crawl-grouping";
import { PROGRAMS } from "@/lib/data/programs";

describe("지원사업 카드의 실제 데이터 표기", () => {
  it("금액과 단위를 유지하고, 금액이 없는 카드에는 요약을 보여준다", () => {
    const row = { ...PROGRAMS[0], supportAmount: "농지 임차 7,500만 원 / 월 30만 원", summary: "안내 문구" };
    const html = renderToStaticMarkup(<ProgramCard program={row} today="2026-12-20" />);
    expect(html).toMatch(/>7,500만 원<\/span>/);
    expect(html).toMatch(/>30만 원<\/span>/);
    expect(html).not.toContain("안내 문구");
    const short = renderToStaticMarkup(<ProgramCard program={{ ...row, supportAmount: "" }} today="2026-12-20" />);
    expect(short).toContain("안내 문구");
    expect(short).not.toContain("상세보기");
  });

  it("묶음 공고를 펼쳐 시·군명과 링크를 확인할 수 있다", () => {
    const rows: CrawlGroupable[] = ["고성", "밀양", "남해"].map((sigungu, i) => ({
      id: `crawl-rda-programs-${i}`, sigungu, region: "경상남도", status: "모집중" as const,
      title: "2027년 청년창업농 맞춤형 지원사업 신청 공고", applicationEnd: `2026-12-2${i}`,
    }));
    const [rep] = groupCrawlRows(rows);
    const html = renderToStaticMarkup(<CrawlGroupNote basePath="/programs" group={rep.crawlGroup!} />);
    expect(html).toContain("<details");
    expect(html).toContain("같은 사업의 다른 공고 2건");
    expect(html).toContain("경상남도 밀양시");
    expect(html).toContain("경상남도 남해군");
    expect(html).toContain("/programs/crawl-rda-programs-1");
    expect(html).toContain("/programs/crawl-rda-programs-2");
  });
});
