/**
 * /assess/r/[data] — 농촌 정착 적합도 진단 결과 공유 랜딩 페이지
 *
 * URL 경로에 인코딩된 결과 데이터를 디코딩하여 표시합니다.
 * - 데이터 포맷: {tierNum}-{totalScore}-{dim1}-{dim2}-{dim3}-{dim4}-{dim5}
 * - 예: /assess/r/2-22-50-38-75-63-25
 *
 * OG 메타 태그로 카카오톡/SNS 공유 시 동적 카드가 표시됩니다.
 * 하단 CTA로 "나도 진단 받아보기" 전환을 유도합니다.
 */

import { ASSESSMENT_QUESTIONS } from "@/lib/diagnosis/assessment-info";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Link from "@/components/ui/app-link";
import { ArrowRight, BarChart3, RotateCcw } from "lucide-react";
import { decodeAssessScore } from "@/lib/assess-share";
import { shareMetadata } from "@/lib/seo/share-metadata";
import { DIMENSIONS } from "@/lib/data/assessment";
import { PersonaRecommendationSection } from "@/components/match/persona-recommendation-section";
import s from "./share.module.css";

// ── 타입 ──

interface PageProps {
  params: Promise<{ data: string }>;
}

// ── OG 메타 태그 ──

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { data } = await params;
  const result = decodeAssessScore(data);

  if (!result) {
    // 레이아웃 템플릿이 " | 이랑" 을 붙인다 — 여기서 또 붙이면 "| 이랑 | 이랑" (10/6 QA Q2-W2)
    return { title: "결과를 찾지 못했어요" };
  }

  const { tier, totalScore } = result;
  const title = `${tier.emoji} 나의 정착 준비도: ${tier.title}`;
  const description = `총점 ${totalScore}/40점 — ${tier.summary}`;
  // 공유 단축 주소 /a/{data} (next.config 리라이트) — 진단 결과 화면의 "결과 공유하기"가 이 주소를 복사한다 (10/6).
  // canonical 이 없으면 레이아웃의 "/"(홈)를 물려받았다
  const shortPath = `/a/${data}`;

  return {
    title,
    description,
    robots: { index: false, follow: true },
    alternates: { canonical: shortPath },
    // 공유 카드 이미지는 이 라우트의 opengraph-image(점수 카드) — 설정의 images 가 파일 기반 이미지를 덮으므로 경로를 직접 싣는다
    // (shareMetadata 기본값이면 사이트 기본 카드가 나간다, 10/6 dev 실측)
    ...shareMetadata({
      title,
      description,
      path: shortPath,
      image: { url: `/assess/r/${data}/opengraph-image`, width: 1200, height: 630, alt: title },
    }),
  };
}

// ── 페이지 컴포넌트 ──

export default async function AssessSharePage({ params }: PageProps) {
  const { data } = await params;
  const result = decodeAssessScore(data);

  if (!result) notFound();

  const { tier, totalScore, dimensions, ageGroup } = result;

  return (
    <div className={s.page}>
      {/* 히어로 — 결과 요약 */}
      <div className={s.hero}>
        <span className={s.emoji}>{tier.emoji}</span>
        <span className={s.overline}>농촌 정착 적합도 진단 결과</span>
        <h1 className={s.title}>{tier.title}</h1>
        <span className={s.score}>총점 {totalScore}점 / 40점</span>
        <p className={s.summary}>{tier.summary}</p>
      </div>

      {/* 차원별 분석 바 차트 */}
      <div className={s.card}>
        <div className={s.cardHeader}>
          <h2 className={s.cardTitle}>
            <BarChart3 size={18} />
            차원별 분석
          </h2>
        </div>
        <div className={s.cardContent}>
          <div className={s.dimList}>
            {dimensions.map((dim) => {
              const meta = DIMENSIONS.find((d) => d.id === dim.id);
              const isLow = dim.percent <= 37;
              return (
                <div key={dim.id} className={s.dimRow}>
                  <div className={s.dimMeta}>
                    <span className={s.dimLabel}>
                      <span className={s.dimIcon}>{meta?.icon}</span>
                      {dim.label}
                    </span>
                    <span className={`${s.dimPercent} ${isLow ? s.dimPercentLow : ""}`}>
                      {dim.percent}%
                    </span>
                  </div>
                  <div className={s.dimBarWrap}>
                    <div
                      className={`${s.dimBarFill} ${isLow ? s.dimBarLow : ""}`}
                      style={{ width: `${dim.percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 상세 설명 */}
      <div className={s.card}>
        <div className={s.cardContent}>
          <p className={s.desc}>{tier.description}</p>
        </div>
      </div>

      {/* 페르소나 추천 — v2 URL(8 tokens)만 노출. legacy 7 tokens 는 ageGroup=undefined → 미노출 */}
      <PersonaRecommendationSection ageGroup={ageGroup} />

      {/* CTA — 나도 진단 받아보기 */}
      <section className={s.cta}>
        <h2 className={s.ctaTitle}>나도 진단 받아보기</h2>
        <p className={s.ctaDesc}>
          {ASSESSMENT_QUESTIONS}으로 나의 정착 준비 상태를 점검하고,
          부족한 영역별 보강 방법까지 알아보세요
        </p>
        {/* /assess 는 넘기기만 하는 페이지라 utm 을 잃었다 — 진단 화면으로 바로 (10/6 QA Q2-X5) */}
        <Link
          href="/match?mode=assess&utm_source=share&utm_medium=assess_result"
          className={s.ctaBtn}
        >
          나도 진단하기
          <ArrowRight size={18} />
        </Link>
      </section>

      {/* 이랑 둘러보기 */}
      <div className={s.actions}>
        <Link href="/" className={s.exploreBtn}>
          <RotateCcw size={16} />
          이랑 둘러보기
        </Link>
      </div>
    </div>
  );
}
