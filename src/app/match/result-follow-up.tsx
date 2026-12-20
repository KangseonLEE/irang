"use client";

import { ArrowLeft, History } from "lucide-react";
import Link from "@/components/ui/app-link";
import { readDetailEntry } from "@/lib/assess-entry";
import { useDiagnosisHistory } from "@/lib/diagnosis/use-diagnosis-history";
import type { WizardMode } from "./gateway-mode";
import s from "./result-follow-up.module.css";

/** 브라우저 기록과 공유 링크용 서버 저장은 서로 독립적이다. */
export function ResultFollowUp({ mode, resultId }: { mode: WizardMode; resultId: string | null }) {
  const { history } = useDiagnosisHistory();
  if (!resultId) return null;
  const saved = history.some((item) => item.resultId === resultId);
  const detail = readDetailEntry(mode);

  return (
    <div className={s.followUp}>
      {saved ? (
        <Link href="/match#gateway-history-title">
          <History size={16} aria-hidden="true" />
          <span>이 브라우저의 <strong>이전 진단 결과</strong>에 저장했어요.</span>
        </Link>
      ) : (
        <p role="status">이 브라우저에 저장된 기록이 없어요. 지금 결과는 계속 볼 수 있어요.</p>
      )}
      {detail && (
        <Link href={detail.path}>
          <ArrowLeft size={16} aria-hidden="true" />
          <strong>{detail.label}</strong>
        </Link>
      )}
    </div>
  );
}
