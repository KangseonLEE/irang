import { describe, expect, it } from "vitest";
import { decodeAssessScore } from "@/lib/assess-share";
import { calculateResult, DEMOGRAPHIC_QUESTIONS, QUESTIONS } from "@/lib/data/assessment";
import { FARM_TYPES, TRACK_QUESTIONS } from "@/lib/data/match-questions";
import { PROGRAMS } from "@/lib/data/programs";
import { quickResult } from "@/lib/data/quick-check";
import { assessmentMatchHref, readMatchPrefill } from "@/lib/diagnosis/match-prefill";
import { classifyFarmType, getRecommendedPrograms } from "@/lib/match-scoring";
import { ASSESSMENT_QUESTIONS } from "@/lib/diagnosis/assessment-info";
import { addHistoryItem, parseHistory } from "@/lib/diagnosis/history";

describe("정착 진단 결과 일관성", () => {
  it("기본 정보와 트랙은 문항 수에 포함하되 준비도 점수에는 포함하지 않는다", () => {
    expect(ASSESSMENT_QUESTIONS).toBe(`${QUESTIONS.length + DEMOGRAPHIC_QUESTIONS.length + TRACK_QUESTIONS.length}문항`);
    const result = calculateResult({ ...Object.fromEntries(QUESTIONS.map(q => [q.id, 4])), extra: 6 });
    expect(result.totalScore).toBe(40);
    expect(result.dimensions.map(d => d.percent)).toEqual([100, 100, 100, 100, 100]);
  });

  it("공유 점수의 총점과 등급, 각 영역 점수가 서로 맞아야 한다", () => {
    expect(decodeAssessScore("2-20-50-38-75-63-25-3")?.totalScore).toBe(20);
    expect(decodeAssessScore("2-22-50-38-75-63-25-3")).toBeNull();
    expect(decodeAssessScore("4-20-50-38-75-63-25-3")).toBeNull();
    expect(decodeAssessScore("2-20-50-37-75-63-25-3")).toBeNull();
    expect(decodeAssessScore("2-20-50-38-75-63-25")?.ageGroup).toBeUndefined();
  });

  it("적합도 총점이 높아도 농사 경험이 없으면 경험 없음이 유지된다", () => {
    const answers = { ...Object.fromEntries(QUESTIONS.map(q => [q.id, 4])), q7: 1 };
    const result = calculateResult(answers);
    const track = { "income-goal": ["forestry"], "settlement-type": ["mountain"] };
    const url = new URL(assessmentMatchHref(answers, track, result.dimensions, "youth"), "https://irangfarm.com");
    expect(url.searchParams.getAll("experience")).toEqual(["none"]);
    const prefill = readMatchPrefill(url.searchParams);
    expect(prefill.answers).toEqual({ experience: ["none"], ...track });
    expect(prefill.scores?.experience).toBe(63);
    expect(prefill.ageGroup).toBe("youth");
    expect(classifyFarmType(prefill.answers, prefill.ageGroup).id).toBe("guisanchon");
  });

  it("구 주소의 중복 경험 키를 읽고 범위 밖의 점수·알 수 없는 연령은 무시한다", () => {
    const old = readMatchPrefill(new URLSearchParams("experience=some&experience=38&finance=110&ageGroup=unknown&lifestyle=moderate"));
    expect(old).toEqual({ answers: { experience: ["some"], lifestyle: ["moderate"] }, scores: { experience: 38 }, ageGroup: undefined });
  });

  it("기존 직업 유지와 산림 활동에 청년농 가산점을 적용하지 않는다", () => {
    for (const income of ["remote-work", "forestry"]) {
      for (const place of TRACK_QUESTIONS[1].options) {
        expect(classifyFarmType({ "income-goal": [income], "settlement-type": [place.id] }, "youth").id).not.toBe("cheongnyeon");
      }
    }
  });

  it("마감됐거나 연령 범위가 맞지 않는 사업을 추천하지 않는다", () => {
    for (const type of FARM_TYPES) {
      for (const id of type.programIds) expect(PROGRAMS.some(p => p.id === id), id).toBe(true);
      const picks = getRecommendedPrograms(type, "60plus");
      expect(picks.length).toBeGreaterThan(0);
      for (const p of picks) {
        expect(p.eligibilityAgeMax).toBeGreaterThanOrEqual(60);
        expect(p.status).not.toBe("마감");
      }
      expect(getRecommendedPrograms(type).some(p => p.category === "youth")).toBe(false);
    }
  });

  it("비청년 전업 귀농은 결과 문구와 자금 조언을 유지하고 청년으로 안내하지 않는다", () => {
    const hints = ["low", "mid", "high"].map((capital) => {
      const r = quickResult({ ageGroup: "60plus", farming: "main", capital: capital as "low" | "mid" | "high" });
      expect(r.farming).toBe(true);
      expect(r.message.title).toContain("본업");
      expect(r.message.description).not.toContain("청년");
      return r.capitalHint;
    });
    expect(new Set(hints).size).toBe(3);
  });

  it("연령을 바꾼 진단은 이전 결과를 덮어쓰지 않고 재열람 때 연령을 복원한다", () => {
    const row = { kind: "match", farmTypeId: "smartfarm", farmTypeLabel: "스마트팜형", topRegions: ["경기"] } as const;
    let items = addHistoryItem([], { ...row, topRegions: [...row.topRegions], resultId: "a", ageGroup: "youth" }, "1");
    items = addHistoryItem(items, { ...row, topRegions: [...row.topRegions], resultId: "b", ageGroup: "60plus" }, "2");
    expect(parseHistory(items)).toMatchObject([{ ageGroup: "60plus" }, { ageGroup: "youth" }]);
  });
});
