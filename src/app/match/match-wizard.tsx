"use client";

import { useState, useMemo, useCallback, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowRight, ArrowLeft } from "lucide-react";
import {
  QUESTIONS,
  type Answers,
} from "@/lib/data/match-questions";
import {
  classifyFarmType,
  scoreProvinces,
  recommendCrops,
  getRecommendedPrograms,
} from "@/lib/match-scoring";
import { AGE_OPTIONS, readMatchPrefill } from "@/lib/diagnosis/match-prefill";
import { quickMatchAnswers } from "@/lib/diagnosis/quick-prefill";
import type { Continuation } from "./continue-link";
import { analytics } from "@/lib/analytics";
import {
  generateResultId,
  saveAssessmentResult,
} from "@/lib/assess-result";
import { MatchResult } from "./match-result";
import { useDiagnosisFlow } from "./use-diagnosis-flow";
import { useDiagnosisHistory } from "@/lib/diagnosis/use-diagnosis-history";
import { useWizardBackGuard } from "@/lib/diagnosis/use-wizard-back-guard";
import s from "./match-wizard.module.css";

/* ── 컴포넌트 ── */

interface MatchWizardProps {
  initial?: Extract<Continuation, { mode: "match" }>;
  onBack?: () => void;
}

export function MatchWizard({ onBack, initial }: MatchWizardProps) {
  const searchParams = useSearchParams();
  const [step, setStep] = useState(0);
  const [prefill, setPrefill] = useState(() => {
    const base = initial?.assessment ?? readMatchPrefill(searchParams);
    const quick = initial?.quick;
    return {
      ...base,
      ageGroup: base.ageGroup ?? quick?.ageGroup,
      answers: { ...(quick && quickMatchAnswers(quick)), ...base.answers },
    };
  });
  const [answers, setAnswers] = useState<Answers>(prefill.answers);
  const [showResult, setShowResult] = useState(false);
  const [resultId, setResultId] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const dimScores = prefill.scores;
  const [ageGroup, setAgeGroup] = useState(prefill.ageGroup);
  const { addResult } = useDiagnosisHistory();
  const { firstAnswer, complete, resetFlow } = useDiagnosisFlow("match");

  // 빠른 연타 클릭 방어 — setTimeout 전환 중 추가 클릭 차단
  const transitionRef = useRef(false);
  /**
   * 마지막으로 저장한 결과의 키(답 + 미리 채운 연령대·차원 점수) — 같은 결과는 저장·완료 이벤트를 한 번만 (10/6 2차 QA R2-Q4).
   * 예전엔 saveStatus 1회 가드라 "다시 시작하기"·뒤로가기로 답을 바꿔도 새 결과가 저장되지 않았고(공유 링크도 첫 결과),
   * 완료 이벤트는 결과에 다시 들어올 때마다 나갔다. 적합도 진단(assessment-wizard)과 같은 규칙.
   */
  const savedKeyRef = useRef<string | null>(null);
  /** 지금 화면 결과의 id — 앞선 저장 응답이 늦게 와서 새 결과의 상태를 덮지 않게 */
  const currentIdRef = useRef<string | null>(null);

  // 매칭 시작 이벤트 (마운트 시 1회)
  useEffect(() => {
    analytics.matchStart();
  }, []);

  // 스텝 변경 시 step_view 이벤트 전송
  useEffect(() => {
    const q = QUESTIONS[step];
    if (q) {
      analytics.matchStepView(step + 1, q.id);
    }
  }, [step]);

  const currentQuestion = QUESTIONS[step];
  const totalSteps = QUESTIONS.length;
  const progress = showResult
    ? 100
    : ((step + 1) / totalSteps) * 100;

  const handleSelect = useCallback(
    (optionId: string) => {
      // 단일 선택 전환 중 연타 방어
      if (!currentQuestion.multiple && transitionRef.current) return;

      firstAnswer();
      const qId = currentQuestion.id;
      setAnswers((prev) => {
        const current = prev[qId] || [];
        if (currentQuestion.multiple) {
          // 토글
          const next = current.includes(optionId)
            ? current.filter((id) => id !== optionId)
            : [...current, optionId];
          return { ...prev, [qId]: next };
        }
        // 단일 선택 → 자동 다음
        return { ...prev, [qId]: [optionId] };
      });

      // 단일 선택: 자동으로 다음 단계
      if (!currentQuestion.multiple) {
        transitionRef.current = true;
        setTimeout(() => {
          transitionRef.current = false;
          if (step < totalSteps - 1) {
            setStep((s) => s + 1);
          } else {
            setShowResult(true);
          }
        }, 400);
      }
    },
    [currentQuestion, step, totalSteps, firstAnswer]
  );

  const handleNext = useCallback(() => {
    if (transitionRef.current) return;
    if (step < totalSteps - 1) {
      setStep((s) => s + 1);
    } else {
      setShowResult(true);
    }
  }, [step, totalSteps]);

  const handleBack = useCallback(() => {
    if (showResult) {
      setShowResult(false);
    } else if (step > 0) {
      setStep((s) => s - 1);
    } else if (onBack) {
      onBack();
    }
  }, [step, showResult, onBack]);

  const handleReset = useCallback(() => {
    resetFlow();
    setResultId(null);
    transitionRef.current = false;
    savedKeyRef.current = null; // "다시 시작하기"로 새로 마치면 같은 답이어도 새 결과로 센다
    setStep(0);
    setAnswers({});
    setPrefill({ answers: {}, ageGroup: undefined, scores: undefined });
    setAgeGroup(undefined);
    setShowResult(false);
    window.scrollTo(0, 0);
  }, [resetFlow]);

  // 브라우저 뒤로가기 = 한 문항 뒤로 (결과 → 마지막 문항 → … → 첫 문항, 2026-10-06 QA Q4-W11)
  useWizardBackGuard(showResult ? totalSteps : step, handleBack);

  // 결과 계산
  const topProvinces = useMemo(
    () => (showResult ? scoreProvinces(answers, dimScores) : []),
    [showResult, answers, dimScores]
  );

  const recommendedCrops = useMemo(
    () => (showResult ? recommendCrops(answers, topProvinces) : []),
    [showResult, answers, topProvinces]
  );

  // 유형 분류
  const farmType = useMemo(
    () => (showResult ? classifyFarmType(answers, ageGroup) : null),
    [showResult, answers, ageGroup]
  );

  const recommendedPrograms = useMemo(
    () => (farmType ? getRecommendedPrograms(farmType, ageGroup) : []),
    [farmType, ageGroup]
  );

  // 결과 화면 진입 시 완료 이벤트 + Supabase 저장 + localStorage 저장 — 결과 한 건(키)에 한 번
  useEffect(() => {
    if (!showResult || !farmType) return;
    const key = JSON.stringify([answers, ageGroup ?? null, dimScores ?? null]);
    if (savedKeyRef.current === key) return;
    savedKeyRef.current = key;

    analytics.matchComplete();
    complete();

    const id = generateResultId();
    currentIdRef.current = id;
    setSaveStatus("saving");
    setResultId(id);

    const topRegionIds = topProvinces.map(({ province }) => province.id);
    const topCropIds = recommendedCrops.map(({ crop }) => crop.id);

    // localStorage 히스토리 저장
    addResult({
      kind: "match",
      resultId: id,
      farmTypeId: farmType.id,
      ageGroup,
      farmTypeLabel: farmType.label,
      topRegions: topProvinces.map(({ province }) => province.shortName),
      topRegionIds,
      topCropIds,
      regionReasons: Object.fromEntries(topProvinces.map(({ province, matchReasons }) => [province.id, matchReasons])),
      cropReasons: Object.fromEntries(recommendedCrops.map(({ crop, reasons }) => [crop.id, reasons])),
    });

    // Supabase 저장 (fire-and-forget, 실패해도 결과는 표시)
    saveAssessmentResult({
      id,
      answers,
      farm_type_id: farmType.id,
      top_regions: topRegionIds,
      top_crops: topCropIds,
      recommended_programs: recommendedPrograms.map((program) => program.id),
      // 바깥 유입 주소는 저장 때 document.referrer 로, utm 은 첫 방문 꼬리표(utm_source 컬럼)로 따로 남는다 (10/20)
      referrer: null,
      age_group: ageGroup ?? null,
    })
      .then((res) => {
        if (currentIdRef.current === id) setSaveStatus(res.success ? "saved" : "error");
      })
      .catch(() => {
        if (currentIdRef.current === id) setSaveStatus("error");
      });
  }, [showResult, answers, ageGroup, dimScores, addResult, farmType, topProvinces, recommendedCrops, recommendedPrograms, complete]);

  const selectedForCurrent = answers[currentQuestion?.id] || [];
  const isPrefilled = selectedForCurrent.length > 0 &&
    prefill.answers[currentQuestion?.id]?.[0] === selectedForCurrent[0];

  // 방어: step이 범위를 넘은 경우 결과 화면으로 전환
  if (!showResult && !currentQuestion) {
    setShowResult(true);
  }

  /* ── 결과 화면 ── */
  if (showResult && farmType) {
    return (
      <MatchResult
        farmType={farmType}
        topProvinces={topProvinces}
        recommendedCrops={recommendedCrops}
        recommendedPrograms={recommendedPrograms}
        resultId={resultId}
        saveStatus={saveStatus}
        ageGroup={ageGroup}
        onReset={handleReset}
      />
    );
  }

  /* ── 질문 화면 ── */
  return (
    <div className={s.page}>
      <div className={s.modeTitle}>정착 유형 진단</div>
      <div className={s.progressWrap}>
        <div
          className={s.progressBar}
          role="progressbar"
          aria-valuenow={step + 1}
          aria-valuemin={1}
          aria-valuemax={totalSteps}
          aria-valuetext={`${totalSteps}단계 중 ${step + 1}단계`}
          aria-label="진행률"
        >
          <div
            className={s.progressFill}
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className={s.progressLabel}>
          {step + 1} / {totalSteps}
        </span>
      </div>

      <div className={s.controls}>
        <button
          onClick={handleBack}
          className={s.navBtnBack}
          type="button"
        >
          <ArrowLeft size={16} />
          {step === 0 ? "처음으로" : "이전"}
        </button>
        {step === 0 && (
          <label className={s.ageLabel}>
            연령대
            <select value={ageGroup ?? ""} onChange={(e) => setAgeGroup(e.target.value || undefined)}>
              <option value="">선택 안 함</option>
              {AGE_OPTIONS.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        )}
      </div>

      {/* 질문 */}
      <div className={s.questionWrap}>
        {step === 0 && <p className={s.ageNote}>{prefill.ageGroup && prefill.ageGroup === ageGroup
          ? "앞서 선택한 연령대예요. 바꾸거나 선택을 해제할 수 있어요."
          : "연령은 선택 사항이에요. 만 39세 이하를 선택하면 청년농형도 함께 검토해요."}</p>}
        <h1 aria-live="polite" className={s.questionTitle}>{currentQuestion.title}</h1>
        <p className={s.questionSubtitle}>{currentQuestion.subtitle}{currentQuestion.multiple && " · 복수 선택 가능"}</p>

        {/* pre-fill 안내 */}
        {isPrefilled && (
          <p className={s.prefillHint}>
            {currentQuestion.id === "household" ? "빠른 점검" : "적합도 진단"}에서 답한 내용을 미리 선택했어요. 바꿔도 돼요.
          </p>
        )}

        <div className={s.optionsGrid}>
          {currentQuestion.options.map((opt) => {
            const Icon = opt.icon;
            const isSelected = selectedForCurrent.includes(opt.id);
            return (
              <button
                key={opt.id}
                className={`${s.optionCard} ${isSelected ? s.optionSelected : ""}`}
                aria-pressed={isSelected}
                onClick={() => handleSelect(opt.id)}
                type="button"
              >
                <div className={s.optionIcon}>
                  <Icon size={24} />
                </div>
                <span className={s.optionLabel}>{opt.label}</span>
                {opt.description && (
                  <span className={s.optionDesc}>{opt.description}</span>
                )}
                {currentQuestion.multiple && (
                  <div
                    className={`${s.optionCheck} ${isSelected ? s.optionCheckActive : ""}`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 하단 네비게이션 (다음/건너뛰기) */}
      <div className={s.navBar}>
        {/* 앞서 답한 문항은 그대로 확정할 수 있다. */}
        {!currentQuestion.multiple &&
          isPrefilled && (
            <button
              onClick={handleNext}
              className={s.navBtnNext}
              type="button"
            >
              {step === totalSteps - 1 ? "결과 보기" : "이대로 넘어가기"}
              <ArrowRight size={16} />
            </button>
          )}

        {currentQuestion.multiple && (
          <button
            onClick={handleNext}
            disabled={selectedForCurrent.length === 0}
            className={s.navBtnNext}
            type="button"
          >
            {step < totalSteps - 1 ? "다음" : "결과 보기"}
            <ArrowRight size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
