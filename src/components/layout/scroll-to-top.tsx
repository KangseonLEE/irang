"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** 일반 경로 이동만 맨 위로 보낸다. 해시가 있으면 브라우저와 Next의 목적지 이동을 보존한다. */
export function ScrollToTop() {
  const pathname = usePathname();
  const previousPath = useRef(pathname);

  useEffect(() => {
    const navigated = previousPath.current !== pathname;
    previousPath.current = pathname;
    const hash = window.location.hash;
    if (!hash) {
      // 첫 렌더를 기다리는 동안 사용자가 이미 내린 위치나 브라우저가 복원한 위치를 보존한다.
      if (navigated) window.scrollTo(0, 0);
      return;
    }

    // 비교 결과의 링크는 스트리밍으로 대상이 늦게 생기거나 앞선 통계가 뒤늦게 늘어날 수 있다.
    if (!["#sigungu-programs", "#region-programs", "#simulator"].includes(hash)) return;
    const align = () => {
      if (window.location.hash !== hash) return;
      const section = document.getElementById(hash.slice(1));
      if (!section?.getClientRects().length) return;
      const margin = parseFloat(getComputedStyle(section).scrollMarginTop) || 0;
      if (Math.abs(section.getBoundingClientRect().top - margin) > 2) {
        section.scrollIntoView({ block: "start", behavior: "instant" });
      }
    };
    const observer = new ResizeObserver(align);
    observer.observe(document.body);
    const frame = requestAnimationFrame(align);
    const inputs = ["wheel", "touchstart", "pointerdown", "keydown"];
    // 사용자가 직접 움직인 뒤에는 늦게 도착한 자료가 스크롤을 되돌리지 않도록 한다.
    function stop() {
      observer.disconnect();
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      inputs.forEach((event) => window.removeEventListener(event, stop));
    }
    const timer = window.setTimeout(stop, 10_000);
    inputs.forEach((event) => window.addEventListener(event, stop, { passive: true }));
    return stop;
  }, [pathname]);

  return null;
}
