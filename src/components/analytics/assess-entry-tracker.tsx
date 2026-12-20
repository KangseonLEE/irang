"use client";

import { useEffect } from "react";
import { analytics } from "@/lib/analytics";
import { rememberAssessEntry, resultClickTarget } from "@/lib/assess-entry";

/**
 * 진단 진입 · 커뮤니티 점프 · 진단 결과 뒤 동선 계측 — 사이트 전역 클릭 위임 (2026-09-16, 9/17·10/20 확장).
 *
 * `data-assess-entry="<지면>"` 만 붙이면 여기서 한 번에 잡는다. 링크마다 onClick 을 달려고
 * Server Component 를 Client 로 바꾸지 않기 위해서 (LandingClickTracker 와 같은 패턴).
 * 랜딩 전용인 LandingClickTracker(`data-track`)와 속성이 달라 이중 발화하지 않는다.
 * 진입 지면은 sessionStorage 에도 남겨 진단 결과 저장 때 entry_from 으로 보낸다(lib/assess-entry).
 *
 * `data-assess-result="<진단 종류>"` 안의 링크 클릭 = assess_result_click,
 * `data-assess-reopen="<진단 종류>"` 클릭 = assess_result_reopen.
 *
 * 리스너는 document 에 1개, 언마운트 시 해제. GA 미로드 환경에서는 trackEvent 가 조용히 no-op.
 */
export function AssessEntryTracker() {
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      const entry = target.closest<HTMLElement>("[data-assess-entry]");
      const from = entry?.dataset.assessEntry;
      if (from) {
        analytics.assessEntryClick(from);
        const mode = entry?.dataset.assessMode;
        if (mode === "quick" || mode === "assess") {
          analytics.diagnosisFlow(from, mode, "click");
        }
        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
          rememberAssessEntry(from, Date.now(), mode);
        }
      }

      const jump = target.closest<HTMLElement>("[data-community-jump]");
      const jumpFrom = jump?.dataset.communityJump;
      if (jumpFrom) analytics.communityJumpClick(jumpFrom);

      const link = target.closest<HTMLAnchorElement>("a[href]");
      const scope = link?.closest<HTMLElement>("[data-assess-result]")?.dataset.assessResult;
      if (link && scope) {
        analytics.assessResultClick(scope, resultClickTarget(link.getAttribute("href") ?? "", window.location.origin));
      }

      const reopen = target.closest<HTMLElement>("[data-assess-reopen]")?.dataset.assessReopen;
      if (reopen) analytics.assessResultReopen(reopen);
    };
    document.addEventListener("click", onClick, { capture: true, passive: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);
  return null;
}
