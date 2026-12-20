"use client";

import { useState, useEffect, useLayoutEffect, useCallback, useRef } from "react";
import { usePathname } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { useFocusDodge } from "@/lib/hooks/use-focus-dodge";
import s from "./feedback-widget.module.css";
import { internalRequestHeaders } from "@/lib/internal-traffic";
import { runWhenIdleAfterLoad } from "@/lib/idle-after-load";

type Rating = "good" | "neutral" | "bad";

interface RatingOption {
  value: Rating;
  emoji: string;
  label: string;
}

const RATING_OPTIONS: RatingOption[] = [
  { value: "good", emoji: "\u{1F60A}", label: "좋아요" },
  { value: "neutral", emoji: "\u{1F610}", label: "보통" },
  { value: "bad", emoji: "\u{1F622}", label: "아쉬워요" },
];

const MAX_MESSAGE_LENGTH = 300;

/**
 * 페이지 이름 변환표(`lib/page-names` — 시·도·시·군·구·작물·인터뷰 전체 목록을 담는다)는 첫 화면이 다 그려진 뒤에
 * 받는다 (2026-10-17, 모바일 LCP 2단계). 위젯은 모든 페이지 레이아웃에 있어서 정적 import 면 페이지마다
 * 수백 KB 가 첫 로드에 실렸다. 이름은 의견 창 안(‘현재 페이지’)과 전송 때만 쓴다 — 한가할 때 미리 받고,
 * 창을 먼저 열면 그때 받는다. 전송은 이름표를 받은 뒤에 보내 저장값(page)이 바뀌지 않는다.
 */
type GetPageName = (path: string) => string;
let getPageNameFn: GetPageName | null = null;
let pageNamesPromise: Promise<GetPageName> | null = null;
function loadPageNames(): Promise<GetPageName> {
  pageNamesPromise ??= import("@/lib/page-names").then(
    (m) => (getPageNameFn = m.getPageName),
    (err) => {
      pageNamesPromise = null; // 네트워크 실패 — 다음에 다시 시도
      throw err;
    },
  );
  return pageNamesPromise;
}

/**
 * /api/quick-feedback 으로 피드백 저장 (fire-and-forget).
 * - service_role 경유 INSERT (search-log와 동일 패턴)
 * - anon Supabase client는 RLS로 차단됨 (5/4 hardening)
 */
async function saveFeedback(data: {
  rating: Rating;
  message: string;
  page: string;
}): Promise<void> {
  try {
    await fetch("/api/quick-feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...internalRequestHeaders() },
      body: JSON.stringify({
        rating: data.rating,
        message: data.message,
        page: data.page,
      }),
    });
  } catch {
    // fire-and-forget — 네트워크 실패는 조용히 무시
  }
}

/** 랜딩 히어로와 상세 버튼, 지역 비교의 선택·수치 영역 위에서는 피드백 버튼을 잠시 숨긴다. */
function useAvoidPageActions(
  ref: React.RefObject<HTMLElement | null>,
  pathname: string | null,
  /** 버튼이 그려진 뒤에만 잰다(마운트 전엔 ref 가 비어 있다) */
  enabled: boolean,
): void {
  useLayoutEffect(() => {
    const fab = ref.current;
    if (!enabled || !fab) return;
    const landing = pathname === "/";
    const comparing = pathname === "/regions/compare" || pathname === "/regions/ranking";
    if (!landing && !comparing && !/^\/(crops|programs)\/[^/]+$/.test(pathname ?? "")) {
      fab.removeAttribute("data-over-actions");
      return;
    }
    const selector = landing ? "[data-landing-hero]" : comparing ? "[data-compare-actions]" : "[data-detail-actions]";
    let raf = 0;
    const measure = () => {
      raf = 0;
      // 본문이 스트리밍되는 동안 대상이 뒤늦게 나타날 수 있다.
      const targets = document.querySelectorAll(selector);
      const f = fab.getBoundingClientRect();
      const overlaps = f.width > 0 && Array.from(targets).some((target) => {
        const r = target.getBoundingClientRect();
        return r.left < f.right && r.right > f.left && r.top < f.bottom && r.bottom > f.top - 8;
      });
      fab.toggleAttribute("data-over-actions", overlaps);
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    // 탭 전환·선택 변경과 의료 통계의 늦은 도착에도 겹침을 다시 계산한다.
    const main = comparing ? document.querySelector("main") : null;
    const observer = main && typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
    if (main) observer?.observe(main);
    measure();
    // 본문 스트리밍·스타일시트·웹폰트가 늦게 붙어도 맞게 — 다음 프레임과 잠시 뒤 두 번 더 잰다
    schedule();
    const lates = [700, 2000].map((ms) => window.setTimeout(schedule, ms));
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    window.addEventListener("load", schedule);
    return () => {
      observer?.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("load", schedule);
      lates.forEach((t) => window.clearTimeout(t));
      if (raf) cancelAnimationFrame(raf);
      fab.removeAttribute("data-over-actions");
    };
  }, [ref, pathname, enabled]);
}

export function FeedbackWidget() {
  const pathname = usePathname();
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState<Rating | null>(null);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const fabRef = useRef<HTMLButtonElement>(null);
  /* 키보드 포커스(푸터 '이용약관' 등)를 가리면 비켜난다 — 10/3 QA 1440 41% 가림 */
  const dodge = useFocusDodge(fabRef);
  useAvoidPageActions(fabRef, pathname, mounted);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- SSR hydration 우회 표준 패턴
  useEffect(() => { setMounted(true); }, []);

  const [pageNameFn, setPageNameFn] = useState<GetPageName | null>(() => getPageNameFn);
  useEffect(() => {
    if (pageNameFn) return;
    let cancelled = false;
    const run = () => {
      loadPageNames().then((fn) => {
        if (!cancelled) setPageNameFn(() => fn);
      }, () => {});
    };
    if (open) {
      run();
      return () => {
        cancelled = true;
      };
    }
    const cancelIdle = runWhenIdleAfterLoad(run, { delayMs: 2500 });
    return () => {
      cancelled = true;
      cancelIdle();
    };
  }, [pageNameFn, open]);
  const pageName = (pageNameFn ?? ((p: string) => p))(pathname ?? "/");

  const resetForm = useCallback(() => {
    setRating(null);
    setMessage("");
    setSubmitting(false);
    setSent(false);
  }, []);

  const handleOpen = useCallback(() => {
    resetForm();
    setOpen(true);
  }, [resetForm]);

  const handleClose = useCallback(() => {
    setOpen(false);
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!rating || submitting) return;
    setSubmitting(true);

    // 이름표를 아직 못 받았으면 받고 보낸다 — 받기 실패면 경로 그대로(종전 getPageName 의 마지막 반환과 같음)
    const toName = await loadPageNames().catch(() => (p: string) => p);
    await saveFeedback({
      rating,
      message: message.trim(),
      page: toName(pathname ?? "/"),
    });

    setSubmitting(false);
    setSent(true);

    // 2초 후 자동 닫기
    window.setTimeout(() => {
      setOpen(false);
    }, 2000);
  }, [rating, message, submitting, pathname]);

  if (!mounted) return null;

  return (
    <>
      <button
        ref={fabRef}
        type="button"
        className={s.fab}
        data-dodge={dodge ? "true" : undefined}
        /* 키보드 포커스를 가리면 스스로 비켜난다 — 전역 포커스 노출(use-focus-reveal)이 문서를 밀 띠로 세지 않게 */
        data-focus-reveal-ignore=""
        onClick={handleOpen}
        aria-label="피드백 보내기"
      >
        <MessageCircle size={20} aria-hidden="true" />
      </button>

      <Modal open={open} onClose={handleClose} title="의견 보내기">
        {sent ? (
          <div className={s.success}>
            <span className={s.successEmoji} aria-hidden="true">
              {"\u{1F64F}"}
            </span>
            <h3 className={s.successTitle}>소중한 의견 감사해요!</h3>
            <p className={s.successDesc}>
              더 나은 서비스를 만드는 데 큰 힘이 돼요.
            </p>
          </div>
        ) : (
          <>
            <p className={s.intro}>
              이랑을 사용하면서 느낀 점을 알려주세요.
            </p>

            {/* 이모지 선택 */}
            <div
              className={s.emojiRow}
              role="radiogroup"
              aria-label="만족도"
            >
              {RATING_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={s.emojiBtn}
                  data-active={rating === opt.value || undefined}
                  role="radio"
                  aria-checked={rating === opt.value}
                  aria-label={opt.label}
                  onClick={() => setRating(opt.value)}
                >
                  <span className={s.emoji} aria-hidden="true">
                    {opt.emoji}
                  </span>
                  <span className={s.emojiLabel}>{opt.label}</span>
                </button>
              ))}
            </div>

            {/* 텍스트 입력 */}
            <textarea
              className={s.textarea}
              placeholder="더 나은 서비스를 위해 의견을 남겨주세요"
              maxLength={MAX_MESSAGE_LENGTH}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
            <span className={s.pagePath}>
              현재 페이지: {pageName}
            </span>

            {/* 제출 */}
            <button
              type="button"
              className={s.submitBtn}
              onClick={handleSubmit}
              disabled={!rating || submitting}
            >
              {submitting ? "보내는 중..." : "보내기"}
            </button>
          </>
        )}
      </Modal>
    </>
  );
}
