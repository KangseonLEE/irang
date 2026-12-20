import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { routePageFile } from "./fixtures/route-page";
import { StartCardsSection } from "@/components/landing/start-cards-section";
import { ASSESSMENT_INFO } from "@/lib/diagnosis/assessment-info";
import { PROGRAMS_DUE_HREF } from "@/components/landing/hero-search-hub";

describe("StartCardsSection — 이랑에서 할 수 있는 것 3카드 (9/7)", () => {
  const html = renderToStaticMarkup(<StartCardsSection openProgramCount={12} dueSoonProgramCount={3} />);

  it("카드 3장이 전부 <a> 이고 start_card 계측 라벨이 있다", () => {
    expect(html.match(/<a /g)?.length).toBe(3);
    for (const id of ["assess", "ranking", "programs"]) expect(html).toContain(`data-track="start_card:${id}"`);
  });

  it("정착 적합도 진단 카드에는 진단 화면과 같은 문항 수와 시간이 보인다", () => {
    expect(html).toContain(ASSESSMENT_INFO);
    expect(html).not.toContain("5분 진단");
  });

  it("href 가 실제 라우트로 존재", () => {
    // 유형 진단 카드는 모드 선택을 건너뛰고 진단으로 바로(10/3 진단 직행 복원) — 경로 실존은 쿼리를 뗀 경로로 본다
    for (const href of ["/match?mode=assess", "/regions/ranking", PROGRAMS_DUE_HREF]) {
      expect(html).toContain(`href="${href.replace(/&/g, "&amp;")}"`);
      const path = href.split("?")[0];
      expect(routePageFile(path), href).not.toBeNull();
    }
  });

  it("지원사업 카드는 숫자가 나오는 목록으로 — 모집중·마감 가까운 순(10/8), 신청할 수 있는 게 없으면 전체", () => {
    expect(PROGRAMS_DUE_HREF).toBe(`/programs?${new URLSearchParams({ status: "모집중", sort: "deadline" })}`);
    const none = renderToStaticMarkup(<StartCardsSection openProgramCount={0} dueSoonProgramCount={0} />);
    expect(none).toContain('href="/programs"');
    expect(none).not.toContain("status=");
  });

  it("지원사업 카드에 서버 집계 숫자가 들어간다", () => {
    expect(html).toContain("12건");
    expect(html).toContain("이번 주 마감 3건");
  });

  it("일러스트 3장이 public 에 실존", () => {
    for (const f of ["farm-youth", "commuter", "family"]) {
      // next/image 가 src 를 /_next/image?url=%2F... 로 감싸므로 인코딩된 경로로 확인
      expect(html).toContain(encodeURIComponent(`/landing/personas/${f}.webp`));
      expect(existsSync(join(process.cwd(), "public", "landing", "personas", `${f}.webp`)), f).toBe(true);
    }
  });

  it("버튼 요소가 카드 안에 없다 (카드 전체가 링크)", () => {
    // 위치 점(role=tab)은 트랙 밖. 카드 내부 <button> 0
    const cardHtml = html.slice(html.indexOf("<ul"), html.indexOf("</ul>"));
    expect(cardHtml).not.toContain("<button");
  });
});
