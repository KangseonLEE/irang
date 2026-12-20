import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/share-metadata";
import { Building2, Clock, ExternalLink } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { BreadcrumbJsonLd } from "@/components/seo/breadcrumb-jsonld";
import { CENTERS, getSigunguCentersBySido } from "@/lib/data/centers";
import { PROVINCES } from "@/lib/data/regions";
import { CentersSearch } from "./centers-search";
import s from "./page.module.css";

export const metadata: Metadata = {
  // 문서 제목·설명·canonical·공유 카드를 같은 값에서 — 종전엔 공유 카드가 사이트 기본 제목·설명을
  // 물려받고 og:url 도 없었다 (10/6 QA1 Q2-W3)
  ...pageMetadata({
    title: "전국 귀농귀촌지원센터 찾기 — 시·군별 상담 기관과 홈페이지",
    description:
      "귀농·귀촌을 준비하는 시·군 이름으로 상담 기관을 검색하세요. 지역별 귀농귀촌지원센터, 농업기술센터와 지자체 공식 홈페이지를 안내합니다.",
    path: "/regions/centers",
  }),
  keywords: ["귀농지원센터", "귀농상담", "귀농귀촌지원센터", "귀농 문의"],
};

export default function CentersHubPage() {
  const sidoCenters = CENTERS.filter((c) => c.category === "sido");
  const sigunguCount = CENTERS.filter((c) => c.category === "sigungu").length;

  // 광역별로 시·군 센터 그룹핑 (커버된 광역만 노출)
  const sigunguGroups = PROVINCES.map((province) => ({
    id: province.id,
    shortName: province.shortName,
    centers: getSigunguCentersBySido(province.id),
  })).filter((g) => g.centers.length > 0);

  return (
    <div className={s.page}>
      <BreadcrumbJsonLd items={[
        { name: "지역 탐색", href: "/regions" },
        { name: "지자체 센터", href: "/regions/centers" },
      ]} />
      <PageHeader
        icon={<Building2 size={18} aria-hidden="true" />}
        label="지자체 센터"
        title="귀농 상담은 지역 센터에서"
        description="시·도를 고르고 시·군 이름을 검색하면 지역 상담 기관과 홈페이지를 찾을 수 있어요."
      />

      {/* ── stat strip ── */}
      <div className={s.statStrip}>
        <div className={s.statChip}>
          <span className={s.statNumber}>{sidoCenters.length}</span>
          <span className={s.statLabel}>광역 센터</span>
        </div>
        <div className={s.statChip}>
          <span className={s.statNumber}>{sigunguCount}</span>
          <span className={s.statLabel}>시·군 센터</span>
        </div>
        <div className={s.statBadge}>
          <Clock size={12} aria-hidden="true" />
          평일 09:00 ~ 18:00
        </div>
      </div>

      {/* useSearchParams 를 쓰지 않아 Suspense 경계가 필요 없다 — 목록이 SSR HTML 에 그대로 실린다 (10/6 QA1) */}
      <CentersSearch
        sidoCenters={sidoCenters}
        sigunguGroups={sigunguGroups}
      />

      <aside className={s.notice}>
        <h2 className={s.noticeTitle}>준비 중인 지역</h2>
        <p className={s.noticeDesc}>
          수도권 일부·강원·충북·충남·제주는 순차적으로 추가할 예정이에요.
          그동안은 농림축산식품부 귀농귀촌종합센터에서 전국 안내를 받을 수 있어요.
        </p>
        <a
          href="https://www.greendaero.go.kr/"
          target="_blank"
          rel="noopener" referrerPolicy="origin"
          className={s.noticeLink}
        >
          귀농귀촌종합센터 바로가기
          <ExternalLink size={14} aria-hidden="true" />
        </a>
      </aside>
    </div>
  );
}
