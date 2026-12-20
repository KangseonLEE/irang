"use client";

import { useEffect, useRef, type ComponentPropsWithoutRef } from "react";

/** 작은 화면에서 마지막 선택지까지 내린 뒤에도 결과의 첫 줄부터 읽게 한다. */
export function ResultHeading(props: ComponentPropsWithoutRef<"h1">) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    title.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);
  return <h1 {...props} ref={title} tabIndex={-1} />;
}
