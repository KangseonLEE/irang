import { getDimensionGuide, type DimensionScore } from "@/lib/data/assessment";

/** 낮은 영역부터 제시하고 동점이면 질문 순서를 유지한다. */
export function assessmentPriorities(dimensions: DimensionScore[]) {
  return dimensions
    .flatMap((dimension) => {
      const guide = getDimensionGuide(dimension.id, dimension.percent);
      return guide ? [{ dimension, guide }] : [];
    })
    .sort((a, b) => a.dimension.score - b.dimension.score);
}
