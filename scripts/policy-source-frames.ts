/**
 * 정책 출처 본문 검증 — 본문을 iframe 으로 싣는 출처의 iframe 주소 추출. check-policy-sources.ts 가 쓴다(테스트가 import).
 *
 * 생활법령(easylaw)은 2026-11 개편 뒤 상세 페이지 껍데기에 본문을
 * `<iframe class="law_static_content_frame" src="/CSA/template/.../content.view.html">` 로 싣는다(#209).
 * 클래스로 좁혀 광고·지도 같은 다른 iframe 은 따라가지 않는다.
 */
export function staticContentFrames(html: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/<iframe\b[^>]*>/gi)) {
    const tag = m[0];
    if (!/class="[^"]*\blaw_static_content_frame\b/.test(tag)) continue;
    const src = /\bsrc="([^"]+)"/.exec(tag)?.[1];
    if (src) out.push(src.replace(/&amp;/g, "&"));
  }
  return out;
}
