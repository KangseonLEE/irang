"use client";

/**
 * 빠른 점검 (Quick Check) — 4문항 1분 자기 점검 위저드
 *
 * Phase 2c (2026-05-15) 자기 점검 페이지 sprint
 *
 * 흐름
 *   1. 4문항 단일 선택 (자동 진행, 400ms 전환)
 *   2. 결과에서 선택한 조건과 추천 방향, 지역 순위를 확인
 *   3. 적합도 또는 정착 유형 진단으로 이어서 답하기
 *
 * 디자인 결정
 *   - 네 단계와 현재 선택을 한눈에 볼 수 있는 전용 화면
 *   - URL deep link: /regions/ranking?persona=... (Phase 6 A안 완료된 시스템) — '기본 균등'은 quick-links.ts
 *   - 결과는 "이전 진단 결과"(localStorage)에 남긴다 (2026-10-06 — 재방문 지표. 예전엔 저장 안 함)
 *   - 브라우저 뒤로가기 = 한 문항 뒤로 (lib/diagnosis/use-wizard-back-guard.ts)
 *
 * 분석 이벤트 (analytics.ts 신규)
 *   - quickCheckStart: 마운트 시 1회
 *   - quickCheckStepView: 각 step 진입 시
 *   - quickCheckComplete: 결과 도달 시 (label = 페르소나 ID)
 */

import { ASSESSMENT_INFO } from "@/lib/diagnosis/assessment-info";
import { useState, useCallback, useEffect, useRef } from "react";
import Link from "@/components/ui/app-link";
import {
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  MapPinned,
  Wheat,
  HandCoins,
  ClipboardCheck,
  Check,
  ChevronRight,
  Zap,
} from "lucide-react";
import {
  QUICK_QUESTIONS,
  mapToPersona,
  quickResult,
  type QuickAnswers,
} from "@/lib/data/quick-check";
import { getQuickPrefill } from "@/lib/diagnosis/quick-prefill";
import { ContinueLink, type ContinueDiagnosis } from "./continue-link";
import path from "./result-path.module.css";
import { analytics } from "@/lib/analytics";
import {
  generateResultId,
  saveAssessmentResult,
} from "@/lib/assess-result";
import { quickRecommendationLinks } from "./quick-links";
import { ResultHeading } from "./result-heading";
import { ResultFollowUp } from "./result-follow-up";
import { useDiagnosisFlow } from "./use-diagnosis-flow";
import { useDiagnosisHistory } from "@/lib/diagnosis/use-diagnosis-history";
import { useWizardBackGuard } from "@/lib/diagnosis/use-wizard-back-guard";
import s from "./match-wizard.module.css";
import qs from "./quick-wizard.module.css";

interface QuickWizardProps {
  onContinue?: ContinueDiagnosis;
  onBack?: () => void;
  /**
   * 이전 결과 다시 보기 — 저장해 둔 답으로 결과 화면부터 연다.
   * 다시 보기는 새 점검이 아니라 분석 이벤트·저장을 하지 않는다(M7 완료 지표가 부풀지 않게).
   */
  review?: QuickAnswers;
  /** 다시 보기에서 "다시 점검하기" — 새 점검으로 (게이트웨이가 주소를 바꾼다) */
  onRestart?: () => void;
}

export function QuickWizard({ onBack, review, onRestart, onContinue }: QuickWizardProps) {
  const isReview = review !== undefined;
  const totalSteps = QUICK_QUESTIONS.length;
  const [step, setStep] = useState(isReview ? totalSteps - 1 : 0);
  const [answers, setAnswers] = useState<QuickAnswers>(review ?? {});
  const [showResult, setShowResult] = useState(isReview);
  const [resultId, setResultId] = useState<string | null>(null);
  const { addResult } = useDiagnosisHistory();
  const { firstAnswer, complete, resetFlow } = useDiagnosisFlow("quick");

  // 빠른 연타 클릭 방어
  const transitionRef = useRef(false);
  /** 마지막으로 저장한 답 — 결과 화면을 앞뒤로 오가도 같은 결과는 한 번만 저장 */
  const savedAnswersRef = useRef<string | null>(null);

  const currentQuestion = QUICK_QUESTIONS[step];

  // 시작 이벤트 (마운트 시 1회) — 다시 보기는 새 점검이 아니다
  useEffect(() => {
    if (!isReview) analytics.quickCheckStart();
  }, [isReview]);

  // 스텝 변경 시 step_view 이벤트 전송
  useEffect(() => {
    if (isReview) return;
    const q = QUICK_QUESTIONS[step];
    if (q) {
      analytics.quickCheckStepView(step + 1, q.id);
    }
  }, [step, isReview]);

  const handleSelect = useCallback(
    (optionId: string) => {
      if (transitionRef.current) return;

      firstAnswer();
      const qId = currentQuestion.id;
      setAnswers((prev) => ({ ...prev, [qId]: optionId } as QuickAnswers));

      transitionRef.current = true;
      setTimeout(() => {
        transitionRef.current = false;
        if (step < totalSteps - 1) {
          setStep((s) => s + 1);
        } else {
          setShowResult(true);
        }
      }, 400);
    },
    [currentQuestion, step, totalSteps, firstAnswer],
  );

  const handleBack = useCallback(() => {
    if (isReview) {
      onBack?.(); // 다시 보기의 뒤로 = 목록으로
    } else if (showResult) {
      setShowResult(false);
    } else if (step > 0) {
      setStep((s) => s - 1);
    } else if (onBack) {
      onBack();
    }
  }, [step, showResult, onBack, isReview]);

  const handleReset = useCallback(() => {
    if (isReview) {
      onRestart?.();
      return;
    }
    resetFlow();
    setResultId(null);
    transitionRef.current = false;
    savedAnswersRef.current = null;
    setStep(0);
    setAnswers({});
    setShowResult(false);
    window.scrollTo(0, 0);
  }, [isReview, onRestart, resetFlow]);

  // 브라우저 뒤로가기 = 한 단계 뒤로 (결과 → 마지막 문항 → … → 첫 문항). 다시 보기는 게이트웨이 몫이라 끈다
  useWizardBackGuard(isReview ? 0 : showResult ? totalSteps : step, handleBack);

  // 결과 도달 시 분석 이벤트 + Supabase 가벼운 row 적재 (2026-05-18 A안) + 이전 결과 목록 저장 (10/6)
  // 같은 답의 결과는 이벤트·저장 모두 한 번 — 결과에 다시 들어올 때마다 완료 이벤트가 나가던 것 (10/6 2차 QA R2-Q4)
  useEffect(() => {
    if (!showResult || isReview) return;
    const key = JSON.stringify(answers);
    if (savedAnswersRef.current === key) return;
    savedAnswersRef.current = key;

    const persona = mapToPersona(answers);
    analytics.quickCheckComplete(persona);
    complete();

    const id = generateResultId();
    setResultId(id);
    addResult({ kind: "quick", resultId: id, answers });

    // Quick wizard 적재 — source='quick'으로 정식 wizard와 구분.
    // 마이그레이션 미적용 시 route가 202 fallback 반환, 라이브 silent fail X.
    saveAssessmentResult({
      id,
      answers: answers as Record<string, unknown>,
      top_regions: [],
      top_crops: [],
      recommended_programs: [],
      referrer: null,
      source: "quick",
      persona,
    }).catch(() => {
      // fire-and-forget — 학습 데이터 적재 실패해도 UX는 결과 화면 유지
    });
  }, [showResult, answers, isReview, addResult, complete]);

  /* ═══ 결과 화면 ═══ */
  if (showResult) {
    const { persona, message, capitalHint } = quickResult(answers);
    const quick = getQuickPrefill(answers);
    const selectedLabels = QUICK_QUESTIONS.flatMap(({ id, options }) => {
      const label = options.find((option) => option.id === answers[id])?.label;
      return id !== "capital" && label ? [{ id, label }] : [];
    });
    const recommend = quickRecommendationLinks(persona);
    /** '기본 균등'은 작물·지원사업을 맞춤 정렬하지 않고 전체 목록으로 보낸다 */
    const generic = persona === "balanced";

    return (
      <div className={s.page} data-assess-result="quick">
        <div className={s.progressWrap}>
          <button
            type="button"
            onClick={handleBack}
            className={qs.backBtn}
            aria-label={isReview ? "이전 진단 목록으로" : "이전 단계로"}
          >
            <ArrowLeft size={18} />
          </button>
          <div className={s.progressBar}>
            <div className={s.progressFill} style={{ width: "100%" }} />
          </div>
          <span className={s.progressLabel}>결과</span>
        </div>

        <section className={qs.resultHero} aria-labelledby="quick-result-title">
          <span className={qs.resultEyebrow}>{message.eyebrow}</span>
          <ResultHeading id="quick-result-title" className={qs.resultTitle}>
            {message.title}
          </ResultHeading>
          <ul className={path.facts} aria-label="빠른 점검에서 선택한 조건">
            {selectedLabels.map(({ id, label }) => (
              <li key={id}>{id === "farming" ? `농업 ${label}` : label}</li>
            ))}
          </ul>
          <p className={qs.resultDesc}>{message.description}</p>
          {capitalHint && <p className={qs.capitalHint}>{capitalHint}</p>}
          <Link href={recommend.rankingUrl} className={path.primary}>
            {generic ? "5개 지표로 지역 순위 보기" : "내 조건으로 지역 순위 보기"}
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </section>

        {!isReview && <ResultFollowUp mode="quick" resultId={resultId} />}

        <section className={path.next} aria-labelledby="quick-upgrade-title">
          <h2 id="quick-upgrade-title">무엇을 더 알아볼까요?</h2>
          <ContinueLink next={{ mode: "assess", quick }} onContinue={onContinue} className={path.choice}>
            <strong><ClipboardCheck size={18} aria-hidden="true" />적합도 진단</strong>
            <ArrowRight size={16} aria-hidden="true" />
            <span>정착 준비도와 먼저 보완할 점을 확인해요.</span>
            <small>{ASSESSMENT_INFO} · {quick.capitalScore ? "연령·자금" : "연령"} 이어서 답하기</small>
          </ContinueLink>
          <ContinueLink next={{ mode: "match", quick }} onContinue={onContinue} className={path.choice}>
            <strong><MapPinned size={18} aria-hidden="true" />정착 유형 진단</strong>
            <ArrowRight size={16} aria-hidden="true" />
            <span>이주할 지역과 작물, 지원사업을 추천받아요.</span>
            <small>10문항 · 약 3분 · 연령·가족 이어서 답하기</small>
          </ContinueLink>
        </section>

        <section className={qs.recommendGrid} aria-label="추천 페이지">
          <Link href={recommend.cropsUrl} className={qs.recommendCard}>
            <div className={qs.recommendIcon}>
              <Wheat size={22} aria-hidden="true" />
            </div>
            <div className={qs.recommendBody}>
              <h2 className={qs.recommendTitle}>{generic ? "작물 둘러보기" : "맞춤 작물"}</h2>
              <p className={qs.recommendDesc}>
                {generic
                  ? "난이도·소득을 비교하며 골라 보세요"
                  : "나에게 어울리는 작물부터 살펴 보세요"}
              </p>
            </div>
            <ArrowRight size={16} className={qs.recommendArrow} aria-hidden="true" />
          </Link>

          <Link href={recommend.programsUrl} className={qs.recommendCard}>
            <div className={qs.recommendIcon}>
              <HandCoins size={22} aria-hidden="true" />
            </div>
            <div className={qs.recommendBody}>
              <h2 className={qs.recommendTitle}>{generic ? "지원 사업 둘러보기" : "맞춤 지원 사업"}</h2>
              <p className={qs.recommendDesc}>
                {generic
                  ? "지금 신청할 수 있는 사업부터 살펴보세요"
                  : "나에게 맞는 지원 사업을 우선 보여드려요"}
              </p>
            </div>
            <ArrowRight size={16} className={qs.recommendArrow} aria-hidden="true" />
          </Link>
        </section>

        <button className={qs.upgradeSecondary} onClick={handleReset} type="button">
          <RotateCcw size={15} aria-hidden="true" /> 다시 점검하기
        </button>
      </div>
    );
  }

  return (
    <div className={qs.page}>
      <div className={qs.top}>
        <button type="button" onClick={handleBack} className={qs.navBtnBack}
          aria-label={step === 0 ? "이전 화면으로" : "이전 단계로"}>
          <ArrowLeft size={17} aria-hidden="true" />
          {step === 0 ? "처음으로" : "이전"}
        </button>
        <span className={qs.mode}><Zap size={16} aria-hidden="true" />빠른 점검</span>
        <span className={qs.count}>{step + 1} / {totalSteps}</span>
      </div>
      <div className={qs.progress} role="progressbar" aria-label="빠른 점검 진행률"
        aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={totalSteps}
        aria-valuetext={`${totalSteps}단계 중 ${step + 1}단계, ${currentQuestion.stepLabel}`}>
        {QUICK_QUESTIONS.map((q, index) => (
          <span key={q.id} data-state={index === step ? "current" : index < step ? "done" : "next"}>
            {index < step && <Check size={14} aria-hidden="true" />}{q.stepLabel}
          </span>
        ))}
      </div>
      <div className={qs.questionWrap}>
        <h1 className={qs.questionTitle} aria-live="polite">{currentQuestion.title}</h1>
        <p className={qs.questionSubtitle}>{currentQuestion.subtitle}</p>
        <div className={qs.optionsList}>
          {currentQuestion.options.map((option) => {
            const Icon = option.icon;
            const selected = answers[currentQuestion.id] === option.id;
            return (
              <button key={option.id} type="button" onClick={() => handleSelect(option.id)}
                className={qs.optionCard} aria-pressed={selected}>
                <span aria-hidden="true" className={qs.optionIcon}><Icon size={21} /></span>
                <span className={qs.optionBody}>
                  <span className={qs.optionLabel}>{option.label}</span>
                  {option.description && <span className={qs.optionDesc}>{option.description}</span>}
                </span>
                {selected ? <Check size={19} aria-hidden="true" /> : <ChevronRight size={18} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
