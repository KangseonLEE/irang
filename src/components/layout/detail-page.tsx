import type { ReactNode } from "react";
import { BreadcrumbJsonLd, type BreadcrumbItem } from "@/components/seo/breadcrumb-jsonld";
import { Breadcrumb, BreadcrumbSkeleton } from "@/components/ui/breadcrumb";

interface DetailBody {
  className: string;
  children: ReactNode;
}

/** 본문 폭과 관계없이 경로는 공통 탑바 바로 아래에서 시작한다. */
export function DetailPage({ trail, className, children }: DetailBody & { trail: BreadcrumbItem[] }) {
  return (
    <>
      <Breadcrumb items={trail} />
      <BreadcrumbJsonLd items={trail} />
      <div className={className}>{children}</div>
    </>
  );
}

export function DetailPageSkeleton({ className, children }: DetailBody) {
  return (
    <>
      <BreadcrumbSkeleton />
      <div className={className}>{children}</div>
    </>
  );
}
