import Link from "@/components/ui/app-link";
import { ChevronDown, MapPin } from "lucide-react";
import type { CrawlGroupInfo } from "@/lib/crawl-grouping";
import s from "./crawl-group-note.module.css";

type Member = CrawlGroupInfo["others"][number];

function memberLabel(m: Member): string {
  if (m.sigungu && m.sigungu !== m.region) return `${m.region} ${m.sigungu}`;
  return m.region;
}

function deadline(date?: string): string {
  if (!date || date === "9999-12-31" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return "";
  const [, month, day] = date.split("-").map(Number);
  return ` · ${month}.${day} 마감`;
}

/**
 * 크롤 그룹 대표 카드 아래에 붙는 "같은 사업, 다른 지역" 안내.
 * 나머지 지역 공고로 접근할 수 있는 지역 칩(각 공고 상세로 링크)을 노출한다.
 *
 * 카드 전체가 <Link>라 중첩 링크가 되지 않도록, 이 컴포넌트는 카드의 형제로 배치한다.
 */
export function CrawlGroupNote({
  group,
  basePath,
}: {
  group: CrawlGroupInfo;
  basePath: string;
}) {
  const { others } = group;
  if (!others.length) return null;

  const isProgram = basePath === "/programs";
  // 같은 시군구가 두 번 나오면 마감일로 구분하고, 그래도 같은 공고만 순번을 붙인다.
  const places = others.map((m) => isProgram ? memberLabel(m) : m.region);
  const labels = places.map((place, i) =>
    isProgram && places.indexOf(place) !== places.lastIndexOf(place)
      ? place + deadline(others[i].applicationEnd) : place,
  );
  const seen = new Map<string, number>();
  const chips = (
    <div className={s.chips}>
      {others.map((m, i) => {
        const label = labels[i];
        const repeated = labels.indexOf(label) !== labels.lastIndexOf(label);
        const nth = (seen.get(label) ?? 0) + 1;
        seen.set(label, nth);
        const closed = m.status === "마감";
        return (
          <Link
            key={m.id}
            href={`${basePath}/${m.id}`}
            className={closed ? `${s.chip} ${s.chipClosed}` : s.chip}
          >
            {label}
            {repeated && <span className={s.chipDetail}>{nth}</span>}
            {closed && <span className={s.closedTag}>마감</span>}
          </Link>
        );
      })}
    </div>
  );

  if (isProgram) {
    return (
      <details className={s.disclosure}>
        <summary>
          <MapPin size={15} aria-hidden="true" />
          같은 사업의 다른 공고 {others.length}건
          <ChevronDown size={16} aria-hidden="true" />
        </summary>
        {chips}
      </details>
    );
  }

  return (
    <div className={s.note}>
      <span className={s.label}>
        <MapPin size={13} aria-hidden="true" />
        같은 사업, 다른 지역 {others.length}곳
      </span>
      {chips}
    </div>
  );
}
