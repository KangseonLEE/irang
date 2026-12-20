import { groupCrawlRows } from "@/lib/crawl-grouping";
import type { SupportProgram } from "@/lib/data/programs";
import { deriveStatus, kstToday } from "@/lib/program-status";
import { regionScopeOf } from "../[id]/region-listings";
import type { RegionItem } from "./region-item";

/** 지역·접수 기간을 먼저 걸러야 타 지역 대표 공고에 묶인 해당 시군의 공고가 사라지지 않는다. */
export function countOpenPrograms(programs: SupportProgram[], region: RegionItem, today = kstToday()) {
  const ctx = { provinceName: region.province.name, local: region.sigungu ?? undefined };
  const open = programs.filter((p) =>
    p.linkStatus !== "broken" &&
    (p.region === "전국" || p.region === ctx.provinceName) &&
    deriveStatus(p.applicationStart, p.applicationEnd, today) === "모집중" &&
    regionScopeOf(p, ctx) !== "other",
  );
  return groupCrawlRows(open).length;
}
