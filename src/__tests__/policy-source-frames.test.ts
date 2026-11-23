/**
 * check-policy §본문 — 생활법령 2026-11 개편: 본문이 iframe 으로 옮겨가 키워드 0건 오경보(#209).
 */
import { describe, expect, it } from "vitest";
import { staticContentFrames } from "../../scripts/policy-source-frames";

describe("staticContentFrames", () => {
  it("생활법령 본문 iframe 주소를 뽑는다 (11/23 실제 마크업)", () => {
    const html = `<div class="law_article law_static_content">
      <iframe class="law_static_content_frame"
              src="/CSA/template/hwp/csm/1765/3-2-1-8/parsed/content.view.html?v=20261120"
              title="생활법령 본문: 농업창업자금 지원" loading="eager"></iframe></div>`;
    expect(staticContentFrames(html)).toEqual(["/CSA/template/hwp/csm/1765/3-2-1-8/parsed/content.view.html?v=20261120"]);
  });
  it("다른 iframe(지도·영상)은 따라가지 않는다", () => {
    expect(staticContentFrames(`<iframe src="https://www.youtube.com/embed/x"></iframe><iframe class="map" src="/m"></iframe>`)).toEqual([]);
  });
  it("iframe 이 없으면 빈 목록 — 다른 출처 검사는 그대로", () => {
    expect(staticContentFrames("<html><body>농업창업자금 3억원</body></html>")).toEqual([]);
  });
});
