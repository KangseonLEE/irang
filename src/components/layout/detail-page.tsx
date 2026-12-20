import type { ReactNode } from "react";
import { BreadcrumbJsonLd, type BreadcrumbItem } from "@/components/seo/breadcrumb-jsonld";
import { Breadcrumb, BreadcrumbSkeleton } from "@/components/ui/breadcrumb";
import { MobileDetailTitle } from "./mobile-detail-title";

interface DetailBody {
  className: string;
  children: ReactNode;
}

interface DetailPageProps extends DetailBody {
  trail: BreadcrumbItem[];
  /** 지역·작물처럼 전용 모바일 요약 바를 제공하는 경우 */
  hasMobileHeader?: boolean;
}

/** 경로와 본문은 페이지별 폭과 좌우 여백을 공유한다. */
export function DetailPage({ trail, className, children, hasMobileHeader }: DetailPageProps) {
  const title = trail.at(-1)?.name;
  return (
    <>
      <Breadcrumb items={trail} pageClassName={className} />
      <BreadcrumbJsonLd items={trail} />
      <div className={className} data-detail-body>
        {children}
        {!hasMobileHeader && title && <MobileDetailTitle title={title} />}
      </div>
    </>
  );
}

export function DetailPageSkeleton({ className, children }: DetailBody) {
  return (
    <>
      <BreadcrumbSkeleton pageClassName={className} />
      <div className={className}>{children}</div>
    </>
  );
}
