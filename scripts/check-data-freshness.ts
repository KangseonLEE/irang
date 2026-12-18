#!/usr/bin/env npx tsx
import { appendFileSync } from "node:fs";
import { PROGRAMS } from "../src/lib/data/programs";
import { EDUCATION_COURSES } from "../src/lib/data/education";
import { EVENTS } from "../src/lib/data/events";
import {
  ALWAYS_OPEN, daysUntilDeadline, deriveEventStatus, deriveStatus,
  kstToday, programStatusLabel,
} from "../src/lib/program-status";

const today = kstToday();

function grade(ratio: number): string {
  if (ratio >= 0.5) return "A";
  if (ratio >= 0.35) return "B";
  if (ratio >= 0.2) return "C";
  if (ratio >= 0.1) return "D";
  return "F";
}

interface Entry {
  id: string;
  title: string;
  deadline?: string;
  status: string;
  expected: string;
  label: string;
}

function summarize(category: string, entries: Entry[]) {
  const counts = new Map<string, number>();
  const findings: string[] = [];
  let open = 0;
  for (const entry of entries) {
    counts.set(entry.label, (counts.get(entry.label) ?? 0) + 1);
    if (entry.expected === "모집중" || entry.expected === "접수중") open++;
    if (entry.status !== entry.expected) {
      findings.push(`상태 불일치 [${entry.id}] ${entry.title} (${entry.status} → ${entry.expected})`);
    }
    const days = daysUntilDeadline(entry.deadline, today);
    if (days >= 0 && days <= 7) {
      findings.push(`7일 내 만료 [${entry.id}] ${entry.title} (${entry.deadline})`);
    }
  }
  const ratio = entries.length ? open / entries.length : 0;
  console.log(`\n${category} (${entries.length}건) · 현재 접수 가능 ${open}건 · 등급 ${grade(ratio)}`);
  for (const [label, count] of counts) console.log(`  ${label} ${count}건`);
  for (const finding of findings) console.log(`  ${finding}`);
  return { open, total: entries.length, findings: findings.length };
}

console.log(`정적 데이터 신선도 점검 (${today} KST)`);
const results = [
  summarize("지원사업", PROGRAMS.map(p => {
    const expected = deriveStatus(p.applicationStart, p.applicationEnd, today);
    const label = expected === "모집중" && p.applicationEnd === ALWAYS_OPEN
      ? "상시모집"
      : programStatusLabel({ ...p, status: expected });
    return { ...p, deadline: p.applicationEnd, expected, label };
  })),
  summarize("교육", EDUCATION_COURSES.map(e => {
    const expected = deriveStatus(e.applicationStart, e.applicationEnd, today);
    return { ...e, deadline: e.applicationEnd, expected, label: expected };
  })),
  summarize("체험·행사", EVENTS.map(e => {
    const expected = deriveEventStatus(e, today);
    return { ...e, deadline: e.applicationEnd ?? e.dateEnd ?? e.date, expected, label: expected };
  })),
];
const open = results.reduce((sum, r) => sum + r.open, 0);
const total = results.reduce((sum, r) => sum + r.total, 0);
console.log(`\n전체 접수 가능 ${open}/${total}건 · 등급 ${grade(total ? open / total : 0)}`);
if (process.env.GITHUB_OUTPUT) {
  appendFileSync(process.env.GITHUB_OUTPUT, `has_findings=${results.some(r => r.findings > 0)}\n`);
}
