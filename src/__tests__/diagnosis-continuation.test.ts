import { describe, expect, it } from "vitest";
import { calculateResult, QUESTIONS } from "@/lib/data/assessment";
import { isValidOptionId } from "@/lib/data/match-questions";
import { getQuickPrefill, quickMatchAnswers } from "@/lib/diagnosis/quick-prefill";
import { assessmentPriorities } from "@/lib/diagnosis/assessment-priorities";
import { assessmentMatchPrefill } from "@/lib/diagnosis/match-prefill";
import { parseHistory } from "@/lib/diagnosis/history";

describe("진단 이어서 답하기", () => {
  it("빠른 점검의 135개 조합에서 연령·가구·준비 자금만 같은 뜻으로 연결한다", () => {
    const ages = { youth: "youth", "30s": "youth", "40s": "40s", "50s": "50s", "60plus": "60plus" };
    const households = { alone: "solo", children: "family-kids", couple: "couple" };
    const capitalScores = { low: undefined, mid: 3, high: 4 };
    let cases = 0;
    for (const ageGroup of Object.keys(ages) as (keyof typeof ages)[]) {
      for (const family of Object.keys(households) as (keyof typeof households)[]) {
        for (const farming of ["main", "side", "none"] as const) {
          for (const capital of ["low", "mid", "high"] as const) {
            const quick = getQuickPrefill({ ageGroup, family, farming, capital });
            expect(quick.ageGroup).toBe(ages[ageGroup]);
            expect(quick.capitalScore).toBe(capitalScores[capital]);
            expect(quick.lowCapital).toBe(capital === "low");
            expect(quickMatchAnswers(quick)).toEqual({ household: [households[family]] });
            expect(isValidOptionId("household", households[family])).toBe(true);
            cases++;
          }
        }
      }
    }
    expect(cases).toBe(135);
  });

  it("비어 있거나 의미가 모호한 답은 임의로 고르지 않는다", () => {
    const empty = getQuickPrefill({});
    expect(quickMatchAnswers(empty)).toEqual({});
    expect(empty.ageGroup).toBeUndefined();
    expect(empty.capitalScore).toBeUndefined();
    const prefill = assessmentMatchPrefill({ q7: 4 }, { "income-goal": ["unknown"] }, [], "unknown");
    expect(prefill.answers).toEqual({});
    expect(prefill.ageGroup).toBeUndefined();
    expect(prefill.scores).toBeUndefined();
  });

  it("준비도가 절반 이하인 영역만 낮은 점수 순으로 보여주고 동점이면 문항 순서를 따른다", () => {
    const strong = Object.fromEntries(QUESTIONS.map(({ id }) => [id, 4]));
    expect(assessmentPriorities(calculateResult(strong).dimensions)).toEqual([]);
    const { dimensions } = calculateResult({ ...strong, q1: 2, q2: 2, q3: 1, q4: 1, q5: 3, q6: 1 });
    expect(assessmentPriorities(dimensions).map(({ dimension }) => dimension.id)).toEqual(["finance", "motivation", "family"]);
    expect(dimensions[0].id).toBe("motivation");
  });

  it("이전 기록의 추천 근거가 없어도 목록은 보존하고 잘못된 근거는 무시한다", () => {
    const old = { resultId: "old", farmTypeId: "guinong", farmTypeLabel: "귀농형", savedAt: "2026-12-20", topRegions: ["강원"] };
    const evidence = { regionReasons: { gangwon: ["서늘한 기후"] }, cropReasons: { potato: ["재배 경험"] } };
    const items = parseHistory([old, { ...old, ...evidence }, { ...old, cropReasons: { potato: [4] } }]);
    expect(items).toEqual([{ ...old, kind: "match" }, { ...old, kind: "match", ...evidence }, { ...old, kind: "match" }]);
  });
});
