"use client";

import type { MouseEvent, ReactNode } from "react";
import type { QuickPrefill } from "@/lib/diagnosis/quick-prefill";
import type { MatchPrefill } from "@/lib/diagnosis/match-prefill";
import { gatewayModeHref } from "./gateway-mode";

export type Continuation =
  | { mode: "assess"; quick: QuickPrefill }
  | { mode: "match"; quick?: QuickPrefill; assessment?: MatchPrefill };

export type ContinueDiagnosis = (next: Continuation) => void;

/** 같은 탭에서는 게이트웨이 메모리로만 답을 전달한다. 새 탭과 새로고침은 빈 진단을 연다. */
export function ContinueLink({ next, onContinue, children, className }: {
  next: Continuation;
  onContinue?: ContinueDiagnosis;
  children: ReactNode;
  className: string;
}) {
  function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (!onContinue || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onContinue(next);
  }

  return <a className={className} href={gatewayModeHref(next.mode)} onClick={handleClick}>{children}</a>;
}
