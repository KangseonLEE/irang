"use client";

import { useEffect, useRef } from "react";
import { analytics } from "@/lib/analytics";

/** 영역이 절반 이상 보인 시점에 한 번만 센다. */
export function useDiagnosisImpression(from: string, visible = true) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!visible || !node || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (!entries.some((entry) => entry.intersectionRatio >= 0.5)) return;
      observer.disconnect();
      analytics.diagnosisFlow(from, "all", "view");
    }, { threshold: 0.5 });
    observer.observe(node);
    return () => observer.disconnect();
  }, [from, visible]);
  return ref;
}
