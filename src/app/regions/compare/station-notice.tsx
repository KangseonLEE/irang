import type { RegionItem } from "./region-item";
import shared from "./page.module.css";

export function StationNotice({ regions }: { regions: RegionItem[] }) {
  if (!regions.some((r) => r.sigungu)) return null;
  const groups = new Map<string, string[]>();
  for (const region of regions) {
    const station = region.station.name;
    groups.set(station, [...(groups.get(station) ?? []), region.label]);
  }
  return (
    <aside className={shared.oneSummaryCard} aria-label="기후 자료 기준">
      <strong className={shared.oneSummaryTitle}>시·도 대표 관측소 기준</strong>
      {Array.from(groups, ([name, labels]) => (
        <p className={shared.oneSummaryText} key={name}>{labels.join(" · ")} — {name} 관측소</p>
      ))}
      {groups.size < regions.length && (
        <p className={shared.oneSummaryText}>
          같은 관측소를 쓰는 지역은 기후 자료가 같아요. 시·군·구별 차이는 생활 인프라 탭에서 확인하세요.
        </p>
      )}
    </aside>
  );
}
