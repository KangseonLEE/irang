"use client";

import type { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import Link from "@/components/ui/app-link";
import { StatusBadge } from "@/components/ui/status-badge";
import { analytics } from "@/lib/analytics";
import type { SupportProgram } from "@/lib/data/programs";
import { formatApplicationPeriod, formatDate } from "@/lib/format";
import { useKstToday } from "@/lib/hooks/use-kst-today";
import { ALWAYS_OPEN, CYCLE_LABEL, deriveStatus, detailStatusLabel, programStatusLabel } from "@/lib/program-status";
import type { ProgramAlternative } from "@/lib/programs/alternatives";
import s from "./page.module.css";

interface ProgramOverviewProps {
  timing: Pick<SupportProgram, "status" | "applicationStart" | "applicationEnd" | "applicationCycle" | "linkStatus">;
  asOf: string;
  organization: string;
  amount: string | null;
  age: string | null;
  badges: ReactNode;
  heading: ReactNode;
  eligibility: ReactNode;
  source: ReactNode;
  alternatives: ProgramAlternative[];
}

// ISR 생성일 뒤 마감된 공고도 자격 확인 대신 탐색으로 연결한다.
const fallback: ProgramAlternative[] = [{ kind: "all", href: "/programs", label: "다른 지원사업 찾아보기" }];

export function ProgramOverview({
  timing, asOf, organization, amount, age, badges, heading, eligibility, source, alternatives,
}: ProgramOverviewProps) {
  const today = useKstToday(asOf);
  const { applicationStart: start, applicationEnd: end, applicationCycle, linkStatus } = timing;
  const status = today === asOf ? timing.status : deriveStatus(start, end, today);
  const label = detailStatusLabel(programStatusLabel({ ...timing, status }), linkStatus);
  const closed = label === "마감";
  const period = end === ALWAYS_OPEN && start && start !== ALWAYS_OPEN
    ? `${formatDate(start)}부터 상시 모집`
    : formatApplicationPeriod(start, end, applicationCycle);

  return (
    <div className={s.titleSection}>
      <div className={s.badgeRow}>
        {label && <StatusBadge status={label} />}
        {badges}
      </div>
      {heading}
      {closed ? (
        <section className={s.overview} aria-label="마감 공고 안내">
          <div>
            <h2 className={s.overviewTitle}>이 공고는 접수가 끝났어요</h2>
            <p className={s.hint}>{formatDate(end)} 접수 마감</p>
          </div>
          <div className={s.alternatives}>
            {(alternatives.length ? alternatives : fallback).map(({ kind, href, label: text }) => (
              <Link
                key={kind}
                className={kind === "region" ? s.regionAction : s.primaryAction}
                href={href}
                onClick={() => analytics.programAlternativeClick(kind)}
              >
                {text} <ArrowRight size={16} aria-hidden="true" />
              </Link>
            ))}
          </div>
        </section>
      ) : label && (
        <section className={s.overview} aria-label="신청 요약">
          <dl className={s.facts}>
            {amount && <><dt>지원 내용</dt><dd>{amount}</dd></>}
            <dt>접수 시기</dt><dd>{period}</dd>
            {age && <><dt>대상 연령</dt><dd>{age}</dd></>}
            <dt>확인처</dt><dd>{organization}</dd>
          </dl>
          {label === CYCLE_LABEL && <p className={s.hint}>회차별 접수 날짜는 담당 기관의 최신 공고를 확인하세요.</p>}
          {end === ALWAYS_OPEN && start !== ALWAYS_OPEN && <p className={s.hint}>조기 마감될 수 있으니 신청 전에 접수 여부를 확인하세요.</p>}
        </section>
      )}
      <div className={s.actions} data-detail-actions="">
        {!closed && label && eligibility}
        <div className={closed ? s.archivedSource : s.source}>{source}</div>
      </div>
    </div>
  );
}
