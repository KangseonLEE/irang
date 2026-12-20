/**
 * 농촌 정착 적합도 진단 결과 — URL 인코딩/디코딩
 *
 * DB 저장 없이 결과 데이터를 URL 경로에 직접 인코딩하여
 * 공유 링크로 활용합니다.
 *
 * 포맷 v1 (legacy, 7 tokens):
 *   {tierNum}-{totalScore}-{dim1}-{dim2}-{dim3}-{dim4}-{dim5}
 *   예: 2-22-50-38-75-63-25
 *
 * 포맷 v2 (Phase 6 옵션 A, 8 tokens, ageGroup 추가):
 *   {tierNum}-{totalScore}-{dim1}-{dim2}-{dim3}-{dim4}-{dim5}-{ageCode}
 *   예: 2-20-50-38-75-63-25-2
 *
 * ageCode: 0=balanced/none, 1=youth, 2=30s, 3=40s, 4=50s, 5=60plus
 * (mapDemographicToPersona 와 동일 도메인)
 *
 * 차원 순서: motivation, finance, family, experience, adaptability
 *
 * Backward compatibility: 7 tokens legacy URL 진입 시 ageGroup=undefined.
 *   페르소나 섹션은 자동 미노출 (mapDemographicToPersona → balanced).
 */

import {
  RESULT_TIERS,
  DIMENSIONS,
  type DimensionId,
  type DimensionScore,
  type ResultTier,
} from "@/lib/data/assessment";

/* ── 티어 인덱스 매핑 ── */

const TIER_IDS = ["starter", "sprout", "seedling", "ready"] as const;

/* ── ageGroup 인덱스 매핑 (URL 압축용) ── */
const AGE_GROUP_BY_CODE: Record<number, string | undefined> = {
  0: undefined, // 미지정
  1: "youth",
  2: "30s",
  3: "40s",
  4: "50s",
  5: "60plus",
};

export interface DecodedAssessScore {
  tier: ResultTier;
  totalScore: number;
  dimensions: DimensionScore[];
  /** v2 포맷에서만 존재. legacy 7 토큰 URL 은 undefined */
  ageGroup?: string;
}

/* ── 디코딩 ── */

/**
 * URL 경로 세그먼트에서 진단 결과 복원.
 * 7 tokens(legacy) 와 8 tokens(v2 with ageGroup) 모두 지원.
 * @returns 복원된 결과 or null (잘못된 데이터)
 */
export function decodeAssessScore(data: string): DecodedAssessScore | null {
  const tokens = data.split("-");
  if (tokens.some((value) => !/^\d{1,3}$/.test(value))) return null;
  const parts = tokens.map(Number);

  // 7 tokens (legacy v1) 또는 8 tokens (v2 with ageGroup)
  if (parts.length !== 7 && parts.length !== 8) return null;

  const [tierIdx, totalScore, ...rest] = parts;
  const dimPercents = rest.slice(0, 5);
  const ageCodeRaw = parts.length === 8 ? rest[5] : undefined;

  // 유효성 검증
  if (tierIdx < 1 || tierIdx > 4) return null;
  if (totalScore < 10 || totalScore > 40) return null;
  if (dimPercents.some((p) => p < 0 || p > 100)) return null;
  if (ageCodeRaw !== undefined && (ageCodeRaw < 0 || ageCodeRaw > 5)) return null;

  const tierId = TIER_IDS[tierIdx - 1];
  const tier = RESULT_TIERS.find((t) => t.id === tierId);
  if (!tier || totalScore < tier.range[0] || totalScore > tier.range[1]) return null;

  const dimensions: DimensionScore[] = DIMENSIONS.map((d, i) => ({
    id: d.id as DimensionId,
    label: d.label,
    score: Math.round((dimPercents[i] / 100) * 8), // percent → raw score 복원
    percent: dimPercents[i],
  }));

  // 현재 형식은 2문항(각 1~4점)씩 5개 영역이다. 과거 7칸 주소는 기존 비율 표기를 허용한다.
  if (ageCodeRaw !== undefined) {
    if (dimensions.some((d) => d.score < 2 || Math.round(d.score / 8 * 100) !== d.percent)) return null;
    if (dimensions.reduce((sum, d) => sum + d.score, 0) !== totalScore) return null;
  }

  const ageGroup = ageCodeRaw !== undefined ? AGE_GROUP_BY_CODE[ageCodeRaw] : undefined;

  return { tier, totalScore, dimensions, ageGroup };
}
