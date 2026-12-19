import type { TrendTypeId } from "./landing";

/**
 * 홈 정착 유형별 배경. AI로 만든 사진풍 장면이며 실제 인터뷰 대상자나 농장을 촬영한 사진이 아니다.
 *
 * 쓰는 곳:
 *  - 히어로 회전 배경 (components/landing/hero-search-hub · hero-rotator)
 *  - 트렌드·비용 섹션의 유형별 인터뷰 띠 (components/landing/type-interview-band) — 탭을 바꾸면 그림도 바뀐다
 *
 * 크기·화질도 여기서 함께 정한다. 두 곳의 `sizes`·`quality` 가 같아야 `/_next/image` 주소가 같아지고,
 * 히어로가 이미 받은 그림을 띠가 브라우저 캐시에서 그대로 쓴다(탭을 바꿀 때마다 새로 받지 않는다).
 * 원본은 1536×1024 WebP. 기존 수채화와 URL을 분리해 교체 전 이미지 캐시와 섞이지 않게 한다.
 */
export const SETTLEMENT_SCENE_IMAGE: Record<TrendTypeId, string> = {
  farming: "/landing/hero/orchard.webp",
  rural: "/landing/hero/village-garden.webp",
  mountain: "/landing/hero/mountain-paddies.webp",
  youth: "/landing/hero/young-farmer.webp",
  smartfarm: "/landing/hero/strawberry-greenhouse.webp",
};

/** 두 곳 모두 화면 폭 전체를 덮는 배경이다 */
export const SETTLEMENT_SCENE_SIZES = "100vw";
export const SETTLEMENT_SCENE_QUALITY = 70;
