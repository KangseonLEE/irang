import Link from "@/components/ui/app-link";
import { ChevronRight } from "lucide-react";
import s from "./breadcrumb.module.css";

export interface BreadcrumbTrailItem {
  name: string;
  /** 없으면 링크 없는 글자(현재 위치·분류명) */
  href?: string;
}

export function BreadcrumbSkeleton({ pageClassName }: { pageClassName: string }) {
  return (
    <div className={`${pageClassName} ${s.breadcrumb}`} aria-hidden="true">
      <div className={s.placeholder} />
    </div>
  );
}

/** 홈을 앞에 붙이고 마지막 항목은 링크 없이 현재 위치로 읽힌다. */
export function Breadcrumb({ items, pageClassName }: {
  items: BreadcrumbTrailItem[];
  pageClassName: string;
}) {
  const all: BreadcrumbTrailItem[] = [{ name: "이랑", href: "/" }, ...items];
  return (
    <nav className={`${pageClassName} ${s.breadcrumb}`} aria-label="현재 위치">
      <ol className={s.list}>
        {all.map((item, i) => {
          const last = i === all.length - 1;
          return (
            <li key={`${item.name}-${i}`} className={s.item}>
              {i > 0 && <ChevronRight size={14} strokeWidth={1.75} className={s.sep} aria-hidden="true" />}
              {last ? (
                <span className={s.current} aria-current="page" title={item.name}>
                  {item.name}
                </span>
              ) : item.href ? (
                <Link href={item.href} className={s.link}>
                  {item.name}
                </Link>
              ) : (
                <span className={s.text}>{item.name}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
