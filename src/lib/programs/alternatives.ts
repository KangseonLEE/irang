import {
  PROGRAM_CATEGORY_LABELS,
  REGIONS,
  type SupportProgram,
} from "@/lib/data/programs";
import { displaySupportType } from "./display";

export interface ProgramAlternative {
  kind: "category" | "supportType" | "all" | "region";
  href: string;
  label: string;
}

/** 목록과 같은 데이터에서 실제로 열려 있는 분류를 찾는다. 수집기의 기본 지원 유형은 추천에 쓰지 않는다. */
export function programAlternatives(
  program: SupportProgram,
  available: SupportProgram[],
): ProgramAlternative[] {
  const others = available.filter((p) => p.id !== program.id && p.linkStatus !== "broken" && p.status !== "마감");
  const open = others.filter((p) => p.status === "모집중");
  const category = program.category;
  const type = displaySupportType(program.id, program.supportType);
  const links: ProgramAlternative[] = [];
  const href = (filters: Record<string, string>) => `/programs?${new URLSearchParams(filters)}`;

  if (category && PROGRAM_CATEGORY_LABELS[category] && open.some((p) => p.category === category)) {
    links.push({
      kind: "category",
      href: href({ category, status: "모집중" }),
      label: `모집 중인 ${PROGRAM_CATEGORY_LABELS[category]} 사업 보기`,
    });
  } else if (type && open.some((p) => displaySupportType(p.id, p.supportType) === type)) {
    links.push({
      kind: "supportType",
      href: href({ supportType: type, status: "모집중" }),
      label: `모집 중인 ${type} 사업 보기`,
    });
  } else {
    links.push(open.length
      ? { kind: "all", href: href({ status: "모집중" }), label: "모집 중인 전체 사업 보기" }
      : { kind: "all", href: "/programs", label: "다른 지원사업 찾아보기" });
  }

  // 지역 필터에는 전국 사업도 포함된다. 해당 지역에 고유한 공고가 있을 때만 지역 버튼을 더한다.
  const region = program.region;
  if (region !== "전국" && REGIONS.some((name) => name === region) && others.some((p) => p.region === region)) {
    links.push({ kind: "region", href: href({ region }), label: `${region}의 다른 지원사업 보기` });
  }
  return links;
}
