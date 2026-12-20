import type { QuickAnswers } from "@/lib/data/quick-check";
import type { Answers as MatchAnswers } from "@/lib/data/match-questions";
import { AGE_OPTIONS } from "./match-prefill";

/** 준비 자금은 투자 예산과, 이주 가족 구성은 가족의 동의 정도와 다르다. */
export function getQuickPrefill(answers: QuickAnswers) {
  const age = answers.ageGroup === "30s" ? "youth" : answers.ageGroup;
  const ageGroup = AGE_OPTIONS.find((option) => option.value === age)?.value;
  const household = answers.family === "alone" ? "solo"
    : answers.family === "couple" ? "couple"
    : answers.family === "children" ? "family-kids" : undefined;
  // 1억 미만은 아직 모아 둔 자금이 없는 경우와 구별할 수 없다.
  const capitalScore = answers.capital === "mid" ? 3 : answers.capital === "high" ? 4 : undefined;
  return { ageGroup, household, capitalScore, lowCapital: answers.capital === "low" };
}

export type QuickPrefill = ReturnType<typeof getQuickPrefill>;

export function quickMatchAnswers(prefill: QuickPrefill): MatchAnswers {
  return prefill.household ? { household: [prefill.household] } : {};
}
