import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

// 상세의 핵심 정보와 주요 작업을 먼저 보여 주고, 본문에 앞서 진단을 선택하게 한다.
const read = (p: string) => readFileSync(resolve(__dirname, "..", p), "utf8");

describe("진단 진입 배치", () => {
  it("작물 상세: 핵심 지표 아래, 개요 앞에 crop_detail_top, 하단 crop_detail 도 유지", () => {
    const src = read("app/crops/[id]/page.tsx");
    const top = src.indexOf('from="crop_detail_top"');
    expect(top).toBeGreaterThan(src.indexOf('className={s.quickStats}'));
    expect(top).toBeLessThan(src.indexOf("{sourceBadge &&"));
    expect(src).toContain('from="crop_detail"');
  });
  it("지원사업 상세: 자격 확인과 신청 아래, 요약 앞에 program_detail_top, 하단 program_detail 도 유지", () => {
    const src = read("app/programs/[id]/page.tsx");
    const top = src.indexOf('from="program_detail_top"');
    expect(top).toBeGreaterThan(src.indexOf("<EligibilityCheck"));
    expect(top).toBeGreaterThan(src.indexOf("<ExternalLinkBlock"));
    expect(top).toBeLessThan(src.indexOf("{summary && (closed"));
    expect(src).toContain('from="program_detail"');
  });
  it("초보 작물 가이드: 추천 작물 목록보다 앞에 guide_beginner_crops", () => {
    const src = read("app/guides/beginner-crops/page.tsx");
    const cta = src.indexOf('from="guide_beginner_crops"');
    expect(cta).toBeGreaterThan(-1);
    expect(cta).toBeLessThan(src.indexOf("s.cropsSection"));
  });
});
