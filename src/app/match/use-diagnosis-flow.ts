"use client";

import { useCallback, useRef } from "react";
import { analytics } from "@/lib/analytics";
import { readDetailEntry } from "@/lib/assess-entry";
import type { WizardMode } from "./gateway-mode";

/** 첫 선택과 완료를 시도당 한 번만 기록한다. 이전 문항 이동과 결과 다시 보기는 제외한다. */
export function useDiagnosisFlow(mode: WizardMode) {
  const progress = useRef<"ready" | "answered" | "complete">("ready");
  const firstAnswer = useCallback(() => {
    if (progress.current !== "ready") return;
    progress.current = "answered";
    analytics.diagnosisFlow(readDetailEntry(mode)?.from ?? "other", mode, "first_answer");
  }, [mode]);
  const complete = useCallback(() => {
    if (progress.current === "complete") return;
    progress.current = "complete";
    analytics.diagnosisFlow(readDetailEntry(mode)?.from ?? "other", mode, "complete");
  }, [mode]);
  const resetFlow = useCallback(() => { progress.current = "ready"; }, []);
  return { firstAnswer, complete, resetFlow };
}
