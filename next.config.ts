import type { NextConfig } from "next";
import { withSentryConfig } from "@sentry/nextjs/config";
import bundleAnalyzer from "@next/bundle-analyzer";

/* ── 번들 실측 (ANALYZE=true npm run build) ──
   대형 정적 데이터(CROPS·DIMENSION_SCORES 등)의 client chunk 유입을 수치로 확인.
   기본(ANALYZE 미설정) 빌드에는 아무 영향 없음. */
const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

const nextConfig: NextConfig = {
  poweredByHeader: false,
  /* ── dev 환경 외부 도메인 허용 (Cloudflare Tunnel 등) ── */
  allowedDevOrigins: ["dev.irangfarm.com"],
  /* ── Server Actions origin 허용 (CF Access reverse proxy 뒤 dev에서 x-forwarded-host
       불일치로 host 에러 발생 — Next.js 16 CSRF 검증. prod는 직접 접속이라 영향 없음.
       allowedDevOrigins는 next dev 서버 CORS용으로 별개 — Server Actions는 이 설정이 필요) ── */
  experimental: {
    serverActions: {
      allowedOrigins: ["dev.irangfarm.com"],
    },
  },
  /* ── 영구 리다이렉트 (308) ── */
  async redirects() {
    return [
      // /stats sub 페이지 → 통합 페이지의 해당 탭으로 영구 이전
      { source: "/stats/population", destination: "/stats?tab=farming", permanent: true },
      { source: "/stats/satisfaction", destination: "/stats?tab=farming", permanent: true },
      { source: "/stats/youth", destination: "/stats?tab=youth", permanent: true },
      { source: "/stats/mountain", destination: "/stats?tab=mountain", permanent: true },
      { source: "/stats/smartfarm", destination: "/stats?tab=smartfarm", permanent: true },
      // 행정구역 개편으로 옮긴 지역 상세 (10/7) — src/lib/data/region-reorganizations.ts MOVED_REGION_PATHS 와 같은 표
      // (region-moved-paths.test.ts 가 맞춰 본다). 나뉜 구(인천 중구·서구)는 시·도 화면으로, 통째로 옮긴 곳은 새 상세로
      // 통째로 옮긴 곳은 하위 경로 없는 주소를 먼저 받는다 — `:path*` 가 비면 '/jemulpo/' 처럼 끝 '/'가 붙어 두 번 넘어간다
      { source: "/regions/incheon/dong-gu-incheon", destination: "/regions/incheon/jemulpo", permanent: true },
      { source: "/regions/gyeongbuk/gunwi", destination: "/regions/daegu/gunwi", permanent: true },
      { source: "/regions/incheon/jung-gu-incheon/:path*", destination: "/regions/incheon", permanent: true },
      { source: "/regions/incheon/dong-gu-incheon/:path*", destination: "/regions/incheon/jemulpo/:path*", permanent: true },
      { source: "/regions/incheon/seo-gu-incheon/:path*", destination: "/regions/incheon", permanent: true },
      { source: "/regions/gyeongbuk/gunwi/:path*", destination: "/regions/daegu/gunwi/:path*", permanent: true },
      // 지원사업 목록에서 뺀 안내 항목 (10/8) — SP-029 '치유농업센터(광역거점)'는 신청하는 사업이 아니라 센터 안내라
      // 치유농업 페이지(시·도 치유농업센터 17곳 안내)로 보낸다. 색인·공유 링크가 404 로 끊기지 않게
      { source: "/programs/SP-029", destination: "/education/therapy?tab=healing", permanent: true },
    ];
  },
  /* ── 리라이트 ── */
  async rewrites() {
    return {
      /* /sitemap.xml → 분할 사이트맵 목록(sitemapindex) (10/6). app/sitemap.ts 가 분할(generateSitemaps)이어도
         이 경로를 예약해 같은 자리에 route 를 두면 "Conflicting route and metadata" 로 dev 가 통째로 멈춘다 —
         파일 라우팅 전에 다른 경로(app/sitemap-index.xml)로 넘긴다 */
      beforeFiles: [{ source: "/sitemap.xml", destination: "/sitemap-index.xml" }],
      afterFiles: [
        // 매칭 결과 단축 URL: /r/:id → /assess/result/:id
        {
          source: "/r/:id/opengraph-image",
          destination: "/assess/result/:id/opengraph-image",
        },
        {
          source: "/r/:id",
          destination: "/assess/result/:id?utm_source=share&utm_medium=shorturl",
        },
        // 진단 결과 단축 URL: /a/:data → /assess/r/:data
        {
          source: "/a/:data/opengraph-image",
          destination: "/assess/r/:data/opengraph-image",
        },
        {
          source: "/a/:data",
          destination: "/assess/r/:data?utm_source=share&utm_medium=shorturl",
        },
      ],
    };
  },
  images: {
    remotePatterns: [
      /* images.unsplash.com 은 2026-10-16 보안 QA(🟡8)로 제거 — 9/2 Unsplash 전면 제거 뒤 사용처 0인데
         경로 제한이 없어 아무 Unsplash 사진이나 우리 이미지 변환 한도로 변환됐다. */
      {
        // 농촌에서 살아보기 마을 사진 (9/30) — 원본 7MB 라 반드시 next/image 최적화 경유
        protocol: "https",
        hostname: "www.greendaero.go.kr",
        pathname: "/svc/common/board/img/**",
      },
      {
        /* 청년농 사례 카드 썸네일(youth-case-cards.tsx) — 쓰는 경로는 `/vi/<id>/mqdefault.jpg` 하나뿐.
           호스트째 열면 남이 아무 영상 썸네일이나 우리 변환 한도로 돌릴 수 있다 (보안 QA 🟡8) */
        protocol: "https",
        hostname: "img.youtube.com",
        port: "",
        pathname: "/vi/*/mqdefault.jpg",
        search: "",
      },
      /* 홍보 팝업 포스터 — admin 업로드가 Supabase Storage 공개 버킷 `promo` 로 간다 (2026-09-29) */
      {
        protocol: "https",
        hostname: "ghujphlzdzucfezqgmwz.supabase.co",
        pathname: "/storage/v1/object/public/promo/**",
      },
      /* 행사 포스터 (2026-10-08, src/lib/data/event-posters.ts) — 남의 CDN 이라 파일 하나씩만 연다.
         디렉터리째(`/**`) 열면 그 CDN 의 아무 이미지나 우리 이미지 최적화 한도로 변환된다. 쿼리 문자열도 막는다.
         포스터를 추가하면 여기에도 한 줄 — src/__tests__/event-posters.test.ts 가 빠진 것을 잡는다 */
      {
        protocol: "https",
        hostname: "cdn2.micehub.com",
        port: "",
        pathname: "/home/2016/micehub/Files/20260225_151211_1844335168.png",
        search: "",
      },
      {
        protocol: "https",
        hostname: "d3hjmc9lw655td.cloudfront.net",
        port: "",
        pathname:
          "/wp-content/uploads/2026/09/29021142/KFARM-HOMEPAGE-PNG2%EB%B0%B0%EC%A0%80%EC%9E%A5-1-1-scaled.png",
        search: "",
      },
    ],
    /* ── Vercel data transfer 절감 (P0) ──
       quality 기본 75 → 70: 시각 차이 거의 없이 transfer ~10% 감소.
       deviceSizes 7개 → 4개: Vercel이 각 사이즈마다 변환 이미지를
       생성·전송하므로 가짓수 줄이면 transfer + 빌드 시간 모두 감소. */
    qualities: [70],
    deviceSizes: [640, 828, 1200, 1920],
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 31_536_000, // 1년 — 정적 이미지 (작물 사진 등)
  },
  async headers() {
    return [
      /* dev 서버 전용 — dev.irangfarm.com(CF 터널 → 로컬 3000)이 Cloudflare 를 거친다. Turbopack dev 청크는 파일명이
         내용이 바뀌어도 그대로라(src_0ujn5vx._.css 등) 엣지에 남으면 폰이 옛 CSS·JS 를 받는다(10/2 회장 "dev 에서 여전히 같다").
         CF 전용 헤더로 엣지 캐시를 끈다 — 브라우저 캐시 정책(Next 기본)은 건드리지 않는다. 프로덕션 빌드엔 없다. */
      ...(process.env.NODE_ENV === "development"
        ? [
            {
              source: "/:path*",
              headers: [
                { key: "Cloudflare-CDN-Cache-Control", value: "no-store" },
                { key: "CDN-Cache-Control", value: "no-store" },
              ],
            },
          ]
        : []),
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              // 개발 서버에서만 'unsafe-eval' — React 개발 빌드가 콜스택 재구성 등에 eval 을 쓴다.
              // 없으면 dev 에서 "eval() is not supported…" 에러가 떠 Next 오버레이 배지가 상시 1건(9/28 회장 실기기).
              // 프로덕션 번들은 eval 을 쓰지 않으므로 운영 CSP 는 그대로 둔다.
              `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'"} https://www.googletagmanager.com https://va.vercel-scripts.com https://t1.kakaocdn.net https://*.sentry-cdn.com`,
              "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://fonts.googleapis.com",
              "img-src 'self' data: https: blob:",
              // 9/29: 외부 http 서브리소스(지역 언론 og:image 등)를 브라우저가 https 로 올려 요청 — img-src 완화 없이 해결
              "upgrade-insecure-requests",
              "font-src 'self' https://cdn.jsdelivr.net https://fonts.gstatic.com",
              // 9/30: 우리 DSN 은 지역 호스트 `o….ingest.us.sentry.io` 인데 CSP 호스트 와일드카드는
              // 접미가 정확히 일치해야 매칭된다 — `*.ingest.sentry.io` 로는 `.ingest.us.sentry.io` 가
              // 잡히지 않아 **브라우저에서 올라가는 Sentry 이벤트가 전부 차단되고 있었다**(서버 측만 도달).
              // 오류 보고(User Feedback·스크린샷)도 같은 ingest 로 가므로 지역 호스트를 명시한다.
              "connect-src 'self' https://*.supabase.co https://www.google-analytics.com https://sgisapi.mods.go.kr https://apis.data.go.kr https://va.vercel-scripts.com https://kapi.kakao.com https://sharer.kakao.com https://*.ingest.sentry.io https://*.ingest.us.sentry.io",
              // 2026-09-16 보안 점검 — XSS 성공 시 피해를 줄이는 두 줄.
              // object-src: 플러그인·<embed> 기반 실행 경로 차단
              // base-uri: <base> 태그 주입으로 상대경로 스크립트를 외부로 돌리는 공격 차단
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              "frame-ancestors 'none'",
            ].join("; "),
          },
        ],
      },
      /* ── 메인 페이지 CDN cache (P1-B 결재 2026-05-11) ──
         / 는 ISR 1h지만 영구 URL 단일 → CF s-maxage=21600(6h)로 CF/Vercel 양쪽 transfer 절감.
         stale-while-revalidate=86400 → 1일 동안 stale 응답 후 백그라운드 갱신. */
      {
        source: "/",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=21600, stale-while-revalidate=86400",
          },
        ],
      },
      /* ── list 페이지 CDN cache (봇 트래픽 절감) ──
         /events, /programs, /education, /crops는 searchParams 사용 → 자동 dynamic SSR.
         Vercel CDN이 query string별로 1시간 cache → 동일 query 재호출 시 function 호출 X.
         stale-while-revalidate=86400 → 1일 동안은 stale 응답 반환 후 백그라운드 갱신. */
      {
        source: "/events",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=3600, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/programs",
        headers: [
          {
            // 2026-05-11 SP-015~020 stale 사고 대응: s-maxage 3600→600 단축.
            // 신규 push 후 cf 캐시 최대 4시간 stale → 10분으로 축소.
            // page.tsx의 revalidate=300과 합쳐 신규 데이터 10분 내 노출 보장.
            key: "Cache-Control",
            value: "public, s-maxage=600, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/education",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=3600, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/crops",
        headers: [
          {
            key: "Cache-Control",
            value: "public, s-maxage=3600, stale-while-revalidate=86400",
          },
        ],
      },
    ];
  },
};

export default withSentryConfig(withBundleAnalyzer(nextConfig), {
  // Sentry 빌드 설정
  // org/project는 환경변수 또는 .sentryclirc에서 읽음
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,

  // 소스맵 업로드 (프로덕션 빌드 시)
  silent: !process.env.CI,

  // Vercel 배포 시 자동으로 릴리즈/커밋 연결
  widenClientFileUpload: true,

  // 빌드 후 소스맵 파일 삭제 (보안 — 클라이언트에 노출 방지)
  sourcemaps: {
    filesToDeleteAfterUpload: [".next/static/**/*.map"],
  },

  // 트리 셰이킹으로 번들 크기 최소화 (debug 로깅 제거)
  bundleSizeOptimizations: {
    excludeDebugStatements: true,
  },

  // SENTRY_AUTH_TOKEN이 없으면 소스맵 업로드 건너뜀
  authToken: process.env.SENTRY_AUTH_TOKEN,
});
