"use client";

import { ClipboardCheck, Zap } from "lucide-react";
import Link from "@/components/ui/app-link";
import { ASSESSMENT_INFO, QUICK_INFO } from "@/lib/diagnosis/assessment-info";
import { useDiagnosisImpression } from "@/lib/diagnosis/use-diagnosis-impression";
import s from "./detail-diagnosis-entry.module.css";

type Props =
  | { from: "crop_detail_top"; cropName: string }
  | { from: "program_detail_top" };

export function DetailDiagnosisEntry(props: Props) {
  const ref = useDiagnosisImpression(props.from);
  return (
    <section className={s.entry} ref={ref} aria-labelledby="detail-diagnosis-title">
      <div className={s.copy}>
        <h2 id="detail-diagnosis-title">
          {props.from === "crop_detail_top"
            ? `${props.cropName} 재배를 고민 중이신가요?`
            : "농촌 정착, 얼마나 준비됐을까요?"}
        </h2>
        <p>{props.from === "crop_detail_top"
          ? "내게 맞는 정착 방향과 준비도를 확인해 보세요."
          : "이 사업의 신청 자격과는 별개의 진단이에요."}</p>
      </div>
      <div className={s.choices} data-detail-actions="">
        <Link href="/match?mode=quick" data-assess-entry={props.from} data-assess-mode="quick">
          <span><Zap size={16} aria-hidden="true" />빠른 점검</span>
          {QUICK_INFO}
        </Link>
        <Link href="/match?mode=assess" data-assess-entry={props.from} data-assess-mode="assess" className={s.primary}>
          <span><ClipboardCheck size={16} aria-hidden="true" />적합도 진단</span>
          {ASSESSMENT_INFO}
        </Link>
      </div>
    </section>
  );
}
