"use client";

import { ChevronRight, History } from "lucide-react";
import Link from "@/components/ui/app-link";
import { analytics } from "@/lib/analytics";
import { useDiagnosisHistory } from "@/lib/diagnosis/use-diagnosis-history";
import s from "./page.module.css";

export function DiagnosisHistoryLink() {
  const { history } = useDiagnosisHistory();
  if (!history.length) return null;

  return (
    <Link
      href="/match#gateway-history-title"
      className={s.historyLink}
      onClick={() => analytics.diagnosisFlow("more_history", "all", "click")}
    >
      <History size={18} aria-hidden="true" />
      이전 진단 결과 {history.length}건
      <ChevronRight size={16} aria-hidden="true" />
    </Link>
  );
}
