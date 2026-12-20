import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/share-metadata";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import Image from "next/image";
import Link from "@/components/ui/app-link";
import { ShareButton } from "@/components/ui/share-button";
import { KakaoShareButton } from "@/components/ui/kakao-share-button";
import { RegionShareMenu } from "@/components/region/region-share-menu";
import { AutoGlossary } from "@/components/ui/auto-glossary";
import {
  ArrowRight,
  Building2,
} from "lucide-react";
import { getSidoCenter } from "@/lib/data/centers";
import { CenterCard } from "@/components/region/center-card";
import { IrangSprout as Sprout } from "@/lib/icons/irang-sprout";
import { PROVINCES } from "@/lib/data/regions";
import { IS_BUILD_PHASE } from "@/lib/api/_build-phase";
import { fetchMultipleClimateData } from "@/lib/api/weather";
import { getSigungusBySidoId } from "@/lib/data/sigungus";
import { CROPS, CROP_DETAILS } from "@/lib/data/crops";
import { Icon } from "@/components/ui/icon";
import { CropRichCard } from "@/components/crops/crop-rich-card";
import { CropLinkCard } from "@/components/crops/crop-link-card";
import { SidebarTabs } from "@/components/ui/sidebar-tabs";
import st from "@/components/ui/sidebar-tabs.module.css";
import { RegionProfileCard } from "@/components/region/region-profile-card";
import { AnchorTabNav } from "@/components/ui/anchor-tab-nav";
import { convertToPyeongLabel, withJosa } from "@/lib/format";
import { BreadcrumbJsonLd } from "@/components/seo/breadcrumb-jsonld";
import { Breadcrumb } from "@/components/ui/breadcrumb";
import { CommunityNotes } from "@/components/community/community-notes";
import { CommunityJumpLink } from "@/components/community/community-jump-link";
import { InterviewContextSection } from "@/components/interview/interview-context-section";
import { PersonaCta } from "@/components/persona/persona-cta";
import { JsonLd } from "@/components/seo/json-ld";
import type { Place } from "schema-dts";
import { ReferenceNotice } from "@/components/ui/reference-notice";
import { getSidoReorganization, sidoReorgNoticeText } from "@/lib/data/region-reorganizations";
import { RegionAsyncData } from "./region-async-data";
import { loadRegionListings } from "./region-listings";
import { RegionAsyncSkeleton } from "./region-async-skeleton";
import { StickyRegionHeader, type StickyChip } from "./sticky-region-header";
import { getCropFit } from "@/lib/data/crop-fit";
import {
  computePersonaScore,
  getPersona,
} from "@/lib/data/personas";
import { getDimensionScores } from "@/lib/data/dimension-scores";
import { buildSidoEvidence } from "@/lib/data/sido-evidence";
import { SettlementScoreBreakdown } from "@/components/region/settlement-score-breakdown";
import s from "./page.module.css";

interface PageProps {
  params: Promise<{ id: string }>;
}

export async function generateStaticParams() {
  // 여러 지역을 한꺼번에 렌더하면 의료·인구 API 요청과 기상청의 큰 일자료 응답이
  // 몰린다. 빌드에서만 먼저 소량씩 집계하고, 실패한 지점은 페이지에서 재시도한다.
  if (IS_BUILD_PHASE) {
    const ids = [...new Set(PROVINCES.flatMap((province) => province.stationIds))];
    const batchSize = 4;
    for (let i = 0; i < ids.length; i += batchSize) {
      await fetchMultipleClimateData(ids.slice(i, i + batchSize));
    }
  }
  return PROVINCES.map((p) => ({ id: p.id }));
}

/**
 * 시·도 id 는 PROVINCES 17건이 전집합 — 목록 밖 slug 는 라우터 단계에서 404.
 * notFound() 만으로는 loading.tsx Suspense 스트리밍 때문에 헤더가 먼저 나가 200 이 굳는다(9/4 실측).
 * 시·군·구/구 하위 라우트는 on-demand ISR 이라(빌드 시 230건 API 호출 회피) 이 옵션을 켤 수 없음.
 */
export const dynamicParams = false;

/** 기후·인구·의료 등 외부 API 데이터를 24h마다 재검증 (봇 트래픽 절감) */
export const revalidate = 86400;

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params;
  const province = PROVINCES.find((p) => p.id === id);
  if (!province) notFound();
  const title = `${province.shortName} 귀농 — 지원사업·정착금·기후·작물 정보`;
  const description = `${province.name} 귀농·귀촌을 준비하시나요? ${province.highlights.slice(0, 3).join(" · ")} 등 지역의 특징과 지원사업을 살펴보고 시·군·구별 인구와 의료·교육 시설을 확인하세요.`;
  // 공유 카드 제목·설명 = 검색 결과 제목·설명 (10/6 "귀농" 복원과 일치 — QA1 Q2-W3)
  return pageMetadata({
    title,
    description,
    path: `/regions/${id}`,
    image: { url: `/regions/${id}/opengraph-image`, width: 1200, height: 630, alt: `${province.shortName} 귀농 정보` },
  });
}

export default async function RegionDetailPage({ params }: PageProps) {
  const { id } = await params;
  const province = PROVINCES.find((p) => p.id === id);
  if (!province) notFound();

  // 정적 데이터 — API 호출 없이 즉시 사용 가능
  const sidoReorg = getSidoReorganization(province.id);
  const sigungus = getSigungusBySidoId(province.id);
  const sidoCenter = getSidoCenter(province.id);

  // 작물 + 상세 + 평수 환산값을 한 번에 계산 → 수익 내림차순 정렬
  const allMatchedCrops = CROPS.flatMap((crop) => {
    const detail = CROP_DETAILS.find((d) => d.id === crop.id);
    if (!detail?.majorRegions?.includes(province.name)) return [];
    const { value, label } = convertToPyeongLabel(detail.income.revenueRange);
    return [{ crop, detail, revenueValue: value, revenueLabel: label }];
  }).sort((a, b) => (b.revenueValue ?? 0) - (a.revenueValue ?? 0));

  const topCrops = allMatchedCrops.slice(0, 6);
  const remainingCount = allMatchedCrops.length - topCrops.length;
  // 상위 3개만 근거 카드(적합도·수익 비교), 나머지는 압축 목록 (2026-09-17).
  // 같은 카드 6장이면 모바일에서 이 섹션만 2,432px — 화면 3개 분량이다.
  // 작물 추천은 이 페이지의 핵심 가치라 상위 3개는 밀도를 유지한다.
  const featuredCrops = topCrops.slice(0, 3);
  const compactCrops = topCrops.slice(3);
  // 바 길이 정규화 기준 (이 섹션 내 최대 수익값)
  const revenueMax = topCrops.reduce(
    (max, c) => (c.revenueValue !== null ? Math.max(max, c.revenueValue) : max),
    0
  );

  // 도시(매칭 작물 0종)일 때 친화 메시지용 근교 시군구 후보 (상위 3개)
  const nearbyRuralSigungus = allMatchedCrops.length === 0 ? sigungus.slice(0, 3) : [];

  // 시도 단위 정착 점수 (balanced 페르소나, 산하 시군구 평균).
  // 도시 자치구만 있으면 점수 null 가능 → 칩 자체 미표시.
  const balancedPersona = getPersona("balanced")!;
  const sidoScores = sigungus
    .map((sg) => {
      const scores = getDimensionScores(sg.sgisCode);
      return scores ? computePersonaScore(scores, balancedPersona) : null;
    })
    .filter((v): v is number => v !== null);
  const sidoSettlementScore =
    sidoScores.length > 0
      ? Math.round(sidoScores.reduce((a, b) => a + b, 0) / sidoScores.length)
      : null;
  const sidoIncludedSigunguCount = sidoScores.length;

  // 시도 차원별 평균 (산하 시군구 중 데이터 있는 것만 평균).
  // breakdown 카드 표시용. 도시 자치구는 farm/returnFarm 부재가 흔하므로
  // 그 차원만 별도 평균. school 부재(군위)도 마찬가지.
  function avgDimension(
    key:
      | "populationTrend"
      | "farmActivity"
      | "medical"
      | "school"
      | "returnFarm",
  ): number | null {
    const values = sigungus
      .map((sg) => getDimensionScores(sg.sgisCode))
      .filter((v): v is NonNullable<typeof v> => v !== null)
      .map((v) => v[key])
      .filter((n): n is number => n !== null);
    if (values.length === 0) return null;
    return Math.round(values.reduce((a, b) => a + b, 0) / values.length);
  }
  const sidoDimensions =
    sidoSettlementScore !== null
      ? {
          populationTrend: avgDimension("populationTrend"),
          farmActivity: avgDimension("farmActivity"),
          medical: avgDimension("medical"),
          school: avgDimension("school"),
          returnFarm: avgDimension("returnFarm"),
        }
      : null;

  // 시도 evidence — 산하 시군구 raw 평균 + 해석 + Top 시군구.
  // sidoDimensions가 null이면 evidence도 무의미.
  const sidoEvidence =
    sidoDimensions !== null
      ? buildSidoEvidence(
          sigungus.map((sg) => ({
            sgisCode: sg.sgisCode,
            name: sg.name,
            id: sg.id,
          })),
        )
      : null;

  // 지원사업 · 교육 · 체험·행사 — DB ∪ 정적, 날짜 파생 상태, 마감 제외 (region-listings.ts).
  // 지원사업은 시·도 공통 → 전국 → 도 안의 시·군 전용 순 (10/6 QA2 — 경북 6칸 중 4칸을 시·군 사업이 차지하던 것)
  // 탭이 실제로 그려질 섹션만 가리키도록 여기서 먼저 불러 RegionAsyncData 에 넘긴다 (10/6 QA1 Q3-🟡7)
  const listings = await loadRegionListings({ provinceName: province.name });
  const regionPrograms = listings.programs.slice(0, 6);
  const regionEducation = listings.education.slice(0, 4);
  const regionEvents = listings.events.slice(0, 4);

  // 탭 순서 = 화면(DOM) 순서 (10/6 QA2 R2-Q3 F3 — "정착 점수" 탭이 맨 앞인데 섹션은 아래쪽이라 스크롤하면
  // 활성 탭이 앞뒤로 튀었다). 지원사업~시·군·구는 RegionAsyncData(스트리밍)가, 그 뒤는 이 파일이 그린다
  const tabSections = [
    ...(regionPrograms.length > 0 ? [{ id: "region-programs", label: "지원사업" }] : []),
    { id: "region-land", label: "필지·임지" },
    ...(regionEducation.length > 0 ? [{ id: "region-education", label: "정착 교육" }] : []),
    ...(regionEvents.length > 0 ? [{ id: "region-events", label: "체험·행사" }] : []),
    ...(sigungus.length > 0 ? [{ id: "region-sigungu", label: "시·군·구" }] : []),
    ...(sidoSettlementScore !== null && sidoDimensions
      ? [{ id: "settlement-score", label: "정착 점수" }]
      : []),
    { id: "region-crops", label: "추천 작물" },
    ...(sidoCenter ? [{ id: "region-center", label: "지원센터" }] : []),
    { id: "community-notes", label: "현장 이야기", track: "region_tab" },
  ];

  // sticky 칩 구성. 페이지 anchor가 있으면 부드러운 스크롤로 연결.
  const stickyChips: StickyChip[] = [];
  if (sidoSettlementScore !== null) {
    stickyChips.push({
      label: `정착 점수 ${sidoSettlementScore}`,
      href: "#settlement-score",
      tone: "primary",
    });
  }
  if (allMatchedCrops.length > 0) {
    stickyChips.push({
      label: `추천 작물 ${allMatchedCrops.length}종`,
      href: "#region-crops",
    });
  }

  return (
    <div className={s.page}>
      <BreadcrumbJsonLd items={[
        { name: "지역 탐색", href: "/regions" },
        { name: province.name, href: `/regions/${id}` },
      ]} />
      {/* ── Place schema (시도 광역행정구역) ── */}
      <JsonLd<Place>
        data={{
          "@context": "https://schema.org",
          "@type": "Place",
          name: province.name,
          alternateName: province.shortName,
          description: province.description,
          address: {
            "@type": "PostalAddress",
            addressCountry: "KR",
            addressRegion: province.name,
          },
          containedInPlace: {
            "@type": "Country",
            name: "Republic of Korea",
          },
          ...(province.area > 0
            ? {
                additionalProperty: {
                  "@type": "PropertyValue",
                  name: "면적",
                  value: `${province.area} km²`,
                },
              }
            : {}),
          mainEntityOfPage: `https://irangfarm.com/regions/${province.id}`,
          keywords: [
            `${province.shortName} 귀농`,
            `${province.shortName} 귀촌`,
            ...province.highlights,
          ].join(", "),
        }}
      />
      {/* 스크롤 시 노출되는 sticky 헤더 — 모바일 전용 (CSS에서 데스크탑 hide) */}
      <StickyRegionHeader
        overline={province.name}
        shortName={province.shortName}
        watchTargetId="region-hero"
        chips={stickyChips}
        actions={
          <>
            <KakaoShareButton
              title={`${province.shortName} — 농촌 정착 지역 정보 | 이랑`}
              description={`${province.name} 농촌 정착 정보: ${province.description}`}
              imageUrl={`https://irangfarm.com/regions/${province.id}/opengraph-image`}
              contentType="region"
            />
            <ShareButton
              title={`${province.shortName} — 농촌 정착 지역 정보 | 이랑`}
              text={`${province.name} 농촌 정착 정보: ${province.description}`}
              contentType="region"
              variant="ghost"
              size="sm"
              showLabel={false}
            />
          </>
        }
      />

      {/* Hero — 정적 이미지 + 텍스트 정보. 모바일에서 텍스트는 이미지 위 absolute. */}
      <section className={s.hero} id="region-hero">
        <div className={s.heroBanner}>
          <Image
            src={`/images/regions/scenes/${province.id}.webp`}
            alt=""
            fill
            sizes="(max-width: 768px) 100vw, 1280px"
            style={{ objectFit: "cover" }}
            preload
          />
        </div>

        {/* 모바일 한정 ⋯ 메뉴 — 데스크탑에선 CSS로 숨김.
            heroActions inline 3버튼은 데스크탑에서만 노출되며 변경 없음. */}
        <div className={s.heroMobileMenu}>
          <RegionShareMenu
            shareTitle={`${province.shortName} — 농촌 정착 지역 정보 | 이랑`}
            shareDescription={`${province.name} 농촌 정착 정보: ${province.description}`}
            shareImageUrl={`https://irangfarm.com/regions/${province.id}/opengraph-image`}
            contentType="region"
          />
        </div>

        <header className={s.heroInfo}>
          <div className={s.heroInfoMain}>
            <span className={s.heroOverline}>{province.name}</span>
            <div className={s.heroTitleRow}>
              <h1 className={s.heroTitle}>{province.shortName}</h1>
              <div className={s.heroActions}>
                <KakaoShareButton
                  title={`${province.shortName} — 농촌 정착 지역 정보 | 이랑`}
                  description={`${province.name} 농촌 정착 정보: ${province.description}`}
                  imageUrl={`https://irangfarm.com/regions/${province.id}/opengraph-image`}
                  contentType="region"
                />
                <ShareButton
                  title={`${province.shortName} — 농촌 정착 지역 정보 | 이랑`}
                  text={`${province.name} 농촌 정착 정보: ${province.description}`}
                  contentType="region"
                  variant="ghost"
                  size="sm"
                  showLabel={false}
                />
              </div>
            </div>
            <p className={s.heroDesc}><AutoGlossary text={province.description} /></p>
            {sidoSettlementScore !== null && (
              <>
                {/* 모바일: inline 큰 숫자 (이미지 위 텍스트 영역 안). */}
                <a
                  href="#settlement-score"
                  className={s.heroScoreInline}
                  aria-label={`정착 점수 ${sidoSettlementScore}점 — 산정 근거 보기`}
                >
                  <span className={s.heroScoreInlineLabel}>정착 점수</span>
                  <span className={s.heroScoreInlineValue}>
                    {sidoSettlementScore}
                  </span>
                  <span className={s.heroScoreInlineUnit}>/ 100</span>
                  <span className={s.heroScoreInlineArrow} aria-hidden="true">
                    →
                  </span>
                </a>
                {/* 데스크탑: 기존 흰 pill 배지 그대로. 모바일에선 CSS로 숨김. */}
                <a
                  href="#settlement-score"
                  className={s.heroScoreBadge}
                  aria-label={`정착 점수 ${sidoSettlementScore}점 — 산정 근거 보기`}
                >
                  <span className={s.heroScoreLabel}>정착 점수</span>
                  <span className={s.heroScoreValue}>{sidoSettlementScore}</span>
                  <span className={s.heroScoreUnit}>점</span>
                  <span className={s.heroScoreMeta}>
                    · 산하 {sidoIncludedSigunguCount}곳 평균
                  </span>
                  <span className={s.heroScoreArrow} aria-hidden="true">→</span>
                </a>
              </>
            )}
            <div className={s.heroTags}>
              {province.highlights.map((tag) => (
                <span key={tag} className={s.heroTag}>
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </header>
      </section>

      {/* 브레드크럼 — 히어로 아래·탭 위 공통 위치 (2026-10-02 회장). 의견 바로가기는 같은 줄 끝 (9/17) */}
      <div className={s.topBar}>
        <Breadcrumb
          items={[
            { name: "지역 탐색", href: "/regions" },
            { name: province.name },
          ]}
        />
        <CommunityJumpLink from="region_detail" />
      </div>

      {/* 시·도 단위 개편 안내(10/7 전남광주통합특별시) — 모바일 히어로는 글씨가 사진 위라 공통 안내 자리에 둔다 */}
      {sidoReorg && <ReferenceNotice text={sidoReorgNoticeText(sidoReorg)} />}
      <ReferenceNotice />

      {/* 섹션 탐색 탭 — 작물 상세와 같은 패턴 (2026-09-17). 그리드 밖·Suspense 밖에 둔다:
          스트리밍 전에 마운트돼도 AnchorTabNav 는 없는 id 를 스크롤 스파이에서 조용히 건너뛴다.
          탭 목록은 실제로 그려지는 섹션만 (10/6 QA1 — 체험·행사 16/17 시·도·지원센터 광역 8곳이 빈 탭이었다) */}
      <AnchorTabNav sections={tabSections} />

      {/* Main Content Grid — 탭 내비 바로 아래에서 2열 시작 (2026-09-17 회장: 탭에 진입하는 순간 사이드바가 붙어야 한다).
          통계·기후·지원사업 등 API 스트리밍 섹션도 좌측 컬럼 안에 둔다. */}
      <div className={s.contentGrid}>
        {/* Left Column */}
        {/* 사이드 탭 — 모바일에선 본문 위, 1024+ 에선 오른쪽 컬럼 첫 요소(grid-template-areas). 회장 9/28 */}
        <div className={s.tabsSlot}>
            <SidebarTabs
              tabs={[
                ...(topCrops.length > 0
                  ? [
                      {
                        id: "crops",
                        label: "추천 작물",
                        content: (
                          <>
                            <div className={st.sideTabCropList}>
                              {topCrops.slice(0, 4).map(({ crop, revenueLabel }) => (
                                <CropLinkCard
                                  key={crop.id}
                                  cropId={crop.id}
                                  name={crop.name}
                                  href={`/crops/${crop.id}`}
                                  meta={revenueLabel}
                                />
                              ))}
                            </div>
                            <a href="#region-crops" className={st.sideTabMore}>
                              적합도·수익 근거 보기
                              <Icon icon={ArrowRight} size="sm" />
                            </a>
                          </>
                        ),
                      },
                    ]
                  : []),
                {
                  id: "personas",
                  label: "이런 분에게",
                  content: (
                    <div className={s.personaList}>
                      {province.personas.map((persona, i) => (
                        <div key={i} className={s.personaCard}>
                          <h4 className={s.personaTitle}>{persona.title}</h4>
                          <p className={s.personaDesc}><AutoGlossary text={persona.description} /></p>
                        </div>
                      ))}
                    </div>
                  ),
                },
                {
                  id: "stories",
                  label: "현장 이야기",
                  content: (
                    <div className={st.sideTabNotes}>
                      <p className={st.sideTabNotesText}>
                        {province.shortName}에 대해 겪은 것, 궁금한 것을 한마디 남겨 주세요. 검토 후 게시돼요.
                      </p>
                      <a href="#community-notes" className={st.sideTabMore} data-community-jump="region_side">
                        한마디 남기기
                        <Icon icon={ArrowRight} size="sm" />
                      </a>
                      <Link href={`/regions/${province.id}/stories`} className={st.sideTabMore} data-community-jump="region_side_more">
                        이야기 전체 보기
                        <Icon icon={ArrowRight} size="sm" />
                      </Link>
                    </div>
                  ),
                },
              ]}
            />
        </div>

        <div className={s.mainContent}>
          {/* API 의존 데이터 — 스트리밍 (Suspense). 정적 부분(Hero·작물·사이드바)이 먼저 렌더된다. */}
          <Suspense fallback={<RegionAsyncSkeleton />}>
            <RegionAsyncData
              province={province}
              sigungus={sigungus}
              programs={regionPrograms}
              education={regionEducation}
              events={regionEvents}
            />
          </Suspense>

          {/* ── 정착 점수 산식 breakdown (sticky 칩의 anchor target) ── */}
          {sidoSettlementScore !== null && sidoDimensions && (
            <SettlementScoreBreakdown
              mode="sido"
              regionName={province.shortName}
              provinceId={province.id}
              score={sidoSettlementScore}
              dimensions={sidoDimensions}
              includedSigunguCount={sidoIncludedSigunguCount}
              evidence={sidoEvidence}
            />
          )}

          {/* 추천 작물 — 정적 데이터 */}
          <section className={s.section} id="region-crops">
            <div className={s.sectionHeader}>
              <Icon icon={Sprout} size="lg" />
              <div className={s.sectionHeaderBody}>
                <h2 className={s.sectionTitle}>추천 작물</h2>
                <p className={s.sectionDesc}>
                  {province.shortName}에서 재배하기 좋은 작물이에요.
                </p>
              </div>
              {topCrops.length > 0 && (
                <Link
                  href={`/regions/compare?stations=${province.representativeStationId}`}
                  className={s.sectionHeaderCta}
                >
                  지역별 작물 비교 →
                </Link>
              )}
            </div>

            {topCrops.length > 0 ? (
              <>
                <div className={s.cropGrid}>
                  {featuredCrops.map(({ crop, detail, revenueValue, revenueLabel }) => {
                    const fit = getCropFit(province.shortName, crop.name, sigungus);
                    return (
                      <CropRichCard
                        key={crop.id}
                        cropId={crop.id}
                        name={crop.name}
                        href={`/crops/${crop.id}`}
                        meta={`${crop.growingSeason} 재배`}
                        revenueLabel={revenueLabel}
                        revenueValue={revenueValue}
                        revenueMax={revenueMax > 0 ? revenueMax : null}
                        laborIntensity={detail.income.laborIntensity}
                        difficulty={crop.difficulty}
                        source={detail.income.source}
                        fitLevel={fit.level}
                        fitReason={fit.reason}
                      />
                    );
                  })}
                </div>
                {compactCrops.length > 0 && (
                  <div className={s.cropCompactList}>
                    {compactCrops.map(({ crop, revenueLabel }) => (
                      <CropLinkCard
                        key={crop.id}
                        cropId={crop.id}
                        name={crop.name}
                        href={`/crops/${crop.id}`}
                        meta={revenueLabel}
                      />
                    ))}
                  </div>
                )}
                {remainingCount > 0 && (
                  <Link href="/crops" className={s.cropMoreLink}>
                    {province.shortName}의 다른 작물 {remainingCount}개 더 보기 →
                  </Link>
                )}
              </>
            ) : (
              <div className={s.urbanNotice}>
                <p className={s.urbanNoticeText}>
                  {withJosa(province.shortName, "은")} 도시 인프라 중심이라 매칭된 추천 작물이
                  없어요. 근교 시군구도 둘러보세요.
                </p>
                {nearbyRuralSigungus.length > 0 && (
                  <ul className={s.urbanNoticeList}>
                    {nearbyRuralSigungus.map((sg) => (
                      <li key={sg.id}>
                        <Link
                          href={`/regions/${province.id}/${sg.id}`}
                          className={s.urbanNoticeLink}
                        >
                          {sg.name} →
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </section>

          {/* 이 지역 귀농지원센터 — 정적 */}
          {sidoCenter && (
            <section className={s.section} id="region-center">
              <div className={s.sectionHeader}>
                <Icon icon={Building2} size="lg" />
                <div>
                  <h2 className={s.sectionTitle}>이 지역 귀농지원센터</h2>
                  <p className={s.sectionDesc}>
                    상담·교육·정착 지원은 여기서 시작해요.
                  </p>
                </div>
              </div>
              <CenterCard center={sidoCenter} />
            </section>
          )}

          {/* 이 지역에 정착한 사람 — 시·도 전체의 언론 인터뷰 (10/5 B안). 0명이면 렌더 안 함 */}
          <InterviewContextSection context={{ kind: "sido", sidoId: province.id }} />

          {/* 커뮤니티 1단계 — 한 줄 의견 (사전 승인제, 2026-09-02) */}
          <PersonaCta from="region_detail" copy="이 지역이 내 조건에 맞을까요?" />
          <CommunityNotes
            targetType="region"
            targetId={province.id}
            targetLabel={province.name}
            moreHref={`/regions/${province.id}/stories`}
          />
        </div>

        {/* Right Sidebar — 정적. 작물 상세와 같은 구성(2026-09-17):
            개요 카드(고정) → 탭[추천 작물 | 이런 분에게 | 현장 이야기].
            "다른 지역과 비교"는 개요 카드 CTA 로 흡수. 페르소나 블록(384px)까지 탭에 넣어야
            사이드바가 뷰포트(900px) 안에 들어 sticky 가 실제로 작동한다(실측 1,370px). */}
        <aside className={s.sidebar}>

          <RegionProfileCard
            overline={province.name}
            title={province.shortName}
            rows={[
              ...(sidoSettlementScore !== null
                ? [{ label: "정착 점수", value: `${sidoSettlementScore}점` }]
                : []),
              { label: "시·군·구", value: `${sigungus.length}곳` },
              ...(province.area > 0 ? [{ label: "면적", value: `${province.area.toLocaleString()} km²` }] : []),
              { label: "추천 작물", value: `${allMatchedCrops.length}종` },
            ]}
            chips={province.highlights.slice(0, 4)}
            ctas={[
              { href: `/regions/compare?stations=${province.representativeStationId}`, label: "다른 지역과 비교", primary: true },
              { href: `/regions/ranking?sido=${encodeURIComponent(province.shortName)}`, label: "맞춤 시·군·구 찾기" },
            ]}
          />


        </aside>
      </div>
    </div>
  );
}
