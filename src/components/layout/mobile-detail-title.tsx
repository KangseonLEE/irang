"use client";

import { useEffect, useRef, useState } from "react";
import s from "./mobile-detail-title.module.css";

/** 본문 제목을 지나친 뒤에만 현재 위치를 한 줄로 표시한다. */
export function MobileDetailTitle({ title }: { title: string }) {
  const bar = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const heading = bar.current?.parentElement?.querySelector("h1");
    if (!heading || typeof IntersectionObserver === "undefined") return;
    const mobile = window.matchMedia("(max-width: 767px)");
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(!entry.isIntersecting && entry.boundingClientRect.bottom <= 0);
    });
    const sync = () => {
      if (mobile.matches) observer.observe(heading);
      else observer.disconnect();
    };
    sync();
    mobile.addEventListener("change", sync);
    return () => {
      mobile.removeEventListener("change", sync);
      observer.disconnect();
    };
  }, [title]);

  return (
    <div ref={bar} className={s.bar} aria-hidden="true" data-mobile-detail-title={visible}>
      <span>{title}</span>
    </div>
  );
}
