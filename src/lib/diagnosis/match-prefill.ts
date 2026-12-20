import { DEMOGRAPHIC_QUESTIONS, type Answers, type DimensionScore } from "@/lib/data/assessment";
import { isValidOptionId, type Answers as MatchAnswers } from "@/lib/data/match-questions";
import type { MatchDimensionScores } from "@/lib/match-scoring";

export const AGE_OPTIONS = DEMOGRAPHIC_QUESTIONS.find((q) => q.id === "ageGroup")!.options;

/** 총점으로 생활 방식이나 영농 경력을 추측하지 않고, 실제로 고른 답만 넘긴다. */
export function assessmentMatchHref(
  answers: Answers,
  track: MatchAnswers,
  dimensions: DimensionScore[],
  ageGroup?: string,
) {
  const params = new URLSearchParams({ mode: "match" });
  if (ageGroup && AGE_OPTIONS.some((o) => o.value === ageGroup)) params.set("ageGroup", ageGroup);
  // 4점은 교육만 이수한 경우도 있어 "경험 많음"으로 단정할 수 없다.
  if (answers.q7 === 1) params.set("experience", "none");
  if (answers.q7 === 2 || answers.q7 === 3) params.set("experience", "some");
  for (const key of ["income-goal", "settlement-type"]) {
    const value = track[key]?.[0];
    if (value && isValidOptionId(key, value)) params.set(key, value);
  }
  for (const { id, percent } of dimensions) {
    params.set(id === "experience" ? "experienceScore" : id, String(percent));
  }
  return `/match?${params}`;
}

export function readMatchPrefill(params: Pick<URLSearchParams, "get" | "getAll">) {
  const answers: MatchAnswers = {};
  for (const key of ["experience", "lifestyle", "income-goal", "settlement-type"]) {
    const value = params.get(key);
    if (value && isValidOptionId(key, value)) answers[key] = [value];
  }
  const scores: MatchDimensionScores = {};
  for (const key of ["motivation", "finance", "family", "experience", "adaptability"] as const) {
    // 구 주소에서는 experience=none&...&experience=75 로 두 값이 들어왔다.
    const raw = key === "experience"
      ? params.get("experienceScore") ?? params.getAll("experience")[1]
      : params.get(key);
    if (raw && /^\d{1,3}$/.test(raw) && Number(raw) <= 100) scores[key] = Number(raw);
  }
  const ageGroup = AGE_OPTIONS.find((o) => o.value === params.get("ageGroup"))?.value;
  return { answers, ageGroup, scores: Object.keys(scores).length ? scores : undefined };
}
