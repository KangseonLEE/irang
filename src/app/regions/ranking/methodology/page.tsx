// /regions/ranking/methodology — 차원별 점수 산식 공개 (Phase 4)
//
// 사용자 신뢰 확보. 회장 작업철학 #1 (데이터 근거) 직접 부합.
// 5차원 각각의 데이터 출처 + 정규화 방식 + 갱신 주기 + 누락 시군구를 명시.

import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo/share-metadata";
import { Fragment } from "react";
import Link from "@/components/ui/app-link";
import { BookOpen } from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { BreadcrumbJsonLd } from "@/components/seo/breadcrumb-jsonld";
import { DataSource } from "@/components/ui/data-source";
import { POPULAR_RETURN_FARM_CODES } from "@/lib/data/popular-tags";
import { DIMENSION_SCORES } from "@/lib/data/dimension-scores";
import { RETURN_FARM_RATE_SIGUNGU } from "@/lib/data/return-farm-rate";
import { PERSONAS } from "@/lib/data/personas";
import { CROPS } from "@/lib/data/crops";
import { PROGRAMS } from "@/lib/data/programs";
import {
  rankCropsForPersona,
  rankProgramsForPersona,
} from "@/lib/data/persona-fit";
import s from "./page.module.css";

export const metadata: Metadata = {
  // 문서 제목·설명·canonical·공유 카드를 같은 값에서 — 종전엔 공유 카드가 사이트 기본 제목·설명을
  // 물려받고 og:url 도 없었다 (10/6 QA1 Q2-W3)
  ...pageMetadata({
    title: "점수는 어떻게 만들었나요? — 산식 공개",
    description:
      "이랑의 차원별 점수가 어떤 데이터로 어떻게 계산되는지 자세히 보여드려요. 모두 공공 데이터 기반이에요.",
    path: "/regions/ranking/methodology",
  }),
};

export const revalidate = 86400;

/** 정착 비율 자료 연도 — 최신 연도에 비공개('X')로 빠진 곳은 전년도 값을 쓴다(collect-return-farm-rate) */
const RETURN_FARM_YEARS = [...new Set(RETURN_FARM_RATE_SIGUNGU.map((r) => r.year))].sort((a, b) => b - a);
const RETURN_FARM_YEAR_LABEL = `${RETURN_FARM_YEARS[0]}년${RETURN_FARM_YEARS.length > 1 ? ", 비공개 지역은 전년도" : ""}`;

const DIMENSIONS = [
  {
    label: "인구 추세",
    desc: "최근 5년 동안 인구가 늘었는지 줄었는지를 보여드려요.",
    source: "통계청 SGIS 인구통계 (5년치)",
    formula:
      "(가장 최근 인구 - 5년 전 인구) / 5년 전 인구 × 100 = 변화율(%)",
    normalize:
      "변화율을 0~100 점수로 바꿔요. -10% 이하면 0점, +5% 이상이면 100점, 그 사이는 일정하게 펼쳐요.",
    note: "+1% 이상이면 ‘회복 중’, -5% 이하면 ‘가속 감소’, 그 사이는 ‘안정’으로 표시해요. 2026년 7월 새로 생긴 인천 제물포·영종·서해·검단구는 옛 행정동 통계를 새 구대로 더해 계산했어요.",
    cycle: "1년에 한 번 갱신",
  },
  {
    label: "농가 활성도",
    desc: "그 지역에 농가가 얼마나 활발한지를 인구 대비로 보여드려요.",
    source: "국가데이터처 KOSIS 농림어업총조사 (2025년 확정)",
    formula: "인구 1만 명당 농가 수 = 농가 수(2025년) / (인구 / 10,000)",
    normalize:
      "전국 시군구를 줄 세워서 위에서 몇 %인지를 1~100점으로 표시해요. 점수가 높을수록 농업이 활발해요.",
    note: "도시 자치구는 귀농 통계가 따로 없어 농가·귀농 두 점수를 함께 빼요. 인구는 인구 추이 점수와 같은 최근 연도 값을 써요. 2025년 조사부터 농지대장 같은 행정자료로 조사 대상이 넓어져 2020년 값과 바로 비교하기는 어려워요.",
    cycle: "5년에 한 번 갱신 (농림어업총조사 주기)",
  },
  {
    label: "의료 인프라",
    desc: "그 지역에 의료기관이 인구 대비 얼마나 많은지를 보여드려요.",
    source: "건강보험심사평가원 의료기관 정보",
    formula: "인구 1만 명당 의료기관 수 = 의료기관 수 / (인구 / 10,000)",
    normalize:
      "전국 시군구를 줄 세워서 위에서 몇 %인지를 1~100점으로 표시해요.",
    note: null,
    cycle: "1년에 한 번 갱신",
  },
  {
    label: "학교 인프라",
    desc: "초·중·고 학교가 인구 대비 얼마나 많은지를 보여드려요.",
    source: "교육부 NEIS 학교정보",
    formula: "인구 1만 명당 학교 수 = 학교 수 / (인구 / 10,000)",
    normalize:
      "전국 시군구를 줄 세워서 위에서 몇 %인지를 1~100점으로 표시해요.",
    note: null,
    cycle: "1년에 한 번 갱신",
  },
  {
    label: "농촌 정착 활성도",
    desc: "그 지역에 정착 인구가 얼마나 들어왔는지를 인구 대비로 보여드려요.",
    source: `통계청 KOSIS 귀농어·귀촌인 통계 (${RETURN_FARM_YEAR_LABEL})`,
    formula: "정착 인구 수 / 그 지역 전체 인구 × 100 = 정착 비율(%)",
    normalize:
      "전국 시군구를 줄 세워서 위에서 몇 %인지를 1~100점으로 표시해요.",
    note: "도시 자치구는 농촌 정착 통계가 따로 잡히지 않아 빠져 있어요.",
    cycle: "1년에 한 번 갱신",
  },
] as const;

export default function MethodologyPage() {
  const totalSigungu = DIMENSION_SCORES.length;
  const popularCount = POPULAR_RETURN_FARM_CODES.size;

  return (
    <div className={s.page}>
      <BreadcrumbJsonLd
        items={[
          { name: "지역 탐색", href: "/regions" },
          { name: "차원별 점수", href: "/regions/ranking" },
          {
            name: "산식 공개",
            href: "/regions/ranking/methodology",
          },
        ]}
      />

      <PageHeader
        icon={<Icon icon={BookOpen} size="lg" />}
        label="차원별 점수"
        title="점수는 어떻게 만들었나요?"
        description="이랑의 점수는 모두 공공 데이터를 그대로 가공한 거예요. 임의로 만든 추정값은 쓰지 않아요."
      />

      {/* 원칙 */}
      <section className={s.principleBox} aria-label="점수 원칙">
        <h2 className={s.principleTitle}>점수 산출 원칙</h2>
        <ul className={s.principleList}>
          <li>임의로 만든 추정값은 쓰지 않아요. 공공 통계가 있는 데이터만 점수로 바꿔요.</li>
          <li>
            차원별로 따로 보여드려요. 종합 한 점으로 묶지 않아요. 사람마다 중요하게
            보는 항목이 다르기 때문이에요.
          </li>
          <li>
            데이터가 없는 시군구는 그 차원을 표시하지 않아요. 0점으로 처리해
            오해를 만들지 않아요.
          </li>
          <li>
            정규화는 ‘전국에서 어디쯤인지(상위 N%)’로 통일했어요. 점수 해석이
            한결 같도록요.
          </li>
        </ul>
      </section>

      {/* 차원별 상세 */}
      <section aria-label="차원별 상세">
        <h2 className={s.sectionTitle}>5가지 차원</h2>
        <div className={s.dimList}>
          {DIMENSIONS.map((d) => (
            <article key={d.label} className={s.dimCard}>
              <h3 className={s.dimLabel}>{d.label}</h3>
              <p className={s.dimDesc}>{d.desc}</p>
              <dl className={s.dimMeta}>
                <div>
                  <dt>데이터 출처</dt>
                  <dd>{d.source}</dd>
                </div>
                <div>
                  <dt>계산 방식</dt>
                  <dd>{d.formula}</dd>
                </div>
                <div>
                  <dt>점수로 바꾸기</dt>
                  <dd>{d.normalize}</dd>
                </div>
                <div>
                  <dt>갱신 주기</dt>
                  <dd>{d.cycle}</dd>
                </div>
              </dl>
              {d.note && <p className={s.dimNote}>📌 {d.note}</p>}
            </article>
          ))}
        </div>
      </section>

      {/* 정착 인기 라벨 */}
      <section className={s.principleBox} aria-label="정착 인기 라벨 기준">
        <h2 className={s.principleTitle}>‘정착 인기’ 라벨은 어떻게 정해지나요?</h2>
        <p className={s.principleText}>
          이전에는 손으로 표시한 라벨이었지만, 객관성을 높이기 위해{" "}
          <strong>KOSIS 농촌 정착 인구 비율 전국 상위 25%</strong>를 자동으로
          ‘정착 인기’로 표시해요. 현재 기준 <strong>{popularCount}개</strong> 시군구가
          해당돼요.
        </p>
      </section>

      {/* 페르소나 가중치 */}
      <section aria-label="정착 스타일 가중치">
        <h2 className={s.sectionTitle}>맞춤 점수 계산 방식</h2>
        <p className={`${s.principleText} ${s.principleTextSpacedBelow}`}>
          ‘정착 스타일 맞춤’ 모드는 사람마다 중요하게 보는 차원이 다르다는 점을
          반영해요. 5가지 차원에 스타일별로 다른 가중치를 곱해서 종합 점수를
          만들어요. 가중치 합은 100이에요.
        </p>

        {/* 가중치 매트릭스 — 한눈에 비교 (Phase 5 / C3) */}
        <div
          className={s.weightHeatmap}
          role="table"
          aria-label="정착 스타일별 차원 가중치 비교 매트릭스"
        >
          <div className={s.weightHeatmapCorner} aria-hidden="true" />
          <div className={s.weightHeatmapHeader}>인구</div>
          <div className={s.weightHeatmapHeader}>농가</div>
          <div className={s.weightHeatmapHeader}>의료</div>
          <div className={s.weightHeatmapHeader}>학교</div>
          <div className={s.weightHeatmapHeader}>귀농</div>
          {PERSONAS.map((p) => {
            const cells: Array<[string, number]> = [
              ["인구 추세", p.weights.populationTrend],
              ["농가 활성도", p.weights.farmActivity],
              ["의료 인프라", p.weights.medical],
              ["학교 인프라", p.weights.school],
              ["농촌 정착 활성도", p.weights.returnFarm],
            ];
            return (
              <Fragment key={p.id}>
                <div className={s.weightHeatmapRowLabel}>{p.label}</div>
                {cells.map(([label, v]) => (
                  <div
                    key={label}
                    className={s.weightCell}
                    style={{
                      // 진한 칸도 어두운 글자로 읽히도록 지도와 같은 65% 상한을 둔다.
                      background: `color-mix(in srgb, var(--primary) ${Math.min(65, Math.round(v * 1.6))}%, white)`,
                    }}
                    aria-label={`${p.label} ${label} ${v}%`}
                  >
                    {v}
                  </div>
                ))}
              </Fragment>
            );
          })}
        </div>

        <div className={s.dimList}>
          {PERSONAS.map((p) => (
            <article key={p.id} className={s.dimCard}>
              <h3 className={s.dimLabel}>{p.label}</h3>
              <p className={s.dimDesc}>
                {p.audience} · {p.desc}
              </p>
              <dl className={s.dimMeta}>
                <div>
                  <dt>인구 추세</dt>
                  <dd>{p.weights.populationTrend}%</dd>
                </div>
                <div>
                  <dt>농가 활성도</dt>
                  <dd>{p.weights.farmActivity}%</dd>
                </div>
                <div>
                  <dt>의료 인프라</dt>
                  <dd>{p.weights.medical}%</dd>
                </div>
                <div>
                  <dt>학교 인프라</dt>
                  <dd>{p.weights.school}%</dd>
                </div>
                <div>
                  <dt>농촌 정착 활성도</dt>
                  <dd>{p.weights.returnFarm}%</dd>
                </div>
              </dl>
            </article>
          ))}
        </div>

        {/* Phase 6 B1 — 가중치 커스터마이징 안내 */}
        <div className={s.customizeBox} aria-label="가중치 커스터마이징 안내">
          <h3 className={s.customizeTitle}>‘내 기준’으로 가중치 바꾸기</h3>
          <p className={s.customizeText}>
            정착 스타일 맞춤 모드 안에 슬라이더 5개가 있어요. 인구·농가·의료·학교·귀농
            비중을 직접 끌어 옮기면 합계는 자동으로 100이 되고, 시군구 순위가 즉시
            새로 줄을 서요. 학교가 가장 중요하다면 학교 슬라이더를 60% 근처까지
            올리는 식이에요.
          </p>
          <ul className={s.customizeList}>
            <li>
              주소창의 <code>?w=20-15-15-35-15</code> 형식으로 가중치가 따라붙어요.
              그 URL을 그대로 공유하면 상대도 같은 비중으로 같은 순위를 봐요.
            </li>
            <li>
              한 번 조정한 비중은 자동으로 기억돼요. 다음에 같은 스타일로 다시 들어와도
              마지막 조정값으로 복원돼요.
            </li>
            <li>
              ‘기본값 복원’ 버튼을 누르면 스타일의 기본 가중치로 되돌아가고, URL에서도{" "}
              <code>?w=</code> 가 사라져요.
            </li>
          </ul>
        </div>
      </section>

      {/* Phase 6 — 페르소나 추천 매핑 산식 */}
      <section className={s.principleBox} aria-label="정착 스타일 추천">
        <h2 className={s.principleTitle}>정착 스타일은 작물·지원사업도 추천해요</h2>
        <p className={s.principleText}>
          시군구 점수뿐 아니라 작물·지원사업도 스타일에 맞게 우선순위를 정해요.
          <strong> 카테고리·난이도·연령 요건</strong>으로 1~5점을 자동 계산하고,
          예외는 명시 보정으로 잡아요. 점수 4 이상만 추천에 노출돼요.
        </p>
        <p className={`${s.principleText} ${s.principleTextSpacedAbove}`}>
          추천 카드의 <strong>‘왜 추천?’</strong>을 누르면 점수 산정에 쓰인 이유를
          그 자리에서 바로 보여드려요. 카테고리·난이도·연령 같은 기본 요인과,
          개별 작물·사업에 부여된 보정 사유까지 사용자에게 모두 공개해요.
        </p>
        <div className={s.dimList}>
          {PERSONAS.filter((p) => p.id !== "balanced").map((p) => {
            const topCrops = rankCropsForPersona(CROPS, p.id)
              .filter((r) => r.score === 5)
              .slice(0, 3)
              .map((r) => `${r.crop.emoji} ${r.crop.name}`);
            const topPrograms = rankProgramsForPersona(PROGRAMS, p.id)
              .filter((r) => r.score === 5)
              .slice(0, 2)
              .map((r) => r.program.title.replace(/\(.*?\)/g, "").trim());
            return (
              <article key={p.id} className={s.dimCard}>
                <h3 className={s.dimLabel}>{p.label}</h3>
                <p className={s.dimDesc}>{p.audience}</p>
                <dl className={s.dimMeta}>
                  <div>
                    <dt>추천 작물 (5점)</dt>
                    <dd>{topCrops.length > 0 ? topCrops.join(" · ") : "-"}</dd>
                  </div>
                  <div>
                    <dt>추천 사업 (5점)</dt>
                    <dd>
                      {topPrograms.length > 0 ? topPrograms.join(" · ") : "-"}
                    </dd>
                  </div>
                </dl>
              </article>
            );
          })}
        </div>
      </section>

      {/* 통계 요약 */}
      <section className={s.principleBox} aria-label="통계">
        <h2 className={s.principleTitle}>전체 통계</h2>
        <p className={s.principleText}>
          현재 <strong>{totalSigungu}개</strong> 시군구의 차원별 점수가 만들어져
          있고, <strong>{PERSONAS.length}개</strong> 정착 스타일로 가중 평균이 계산돼요.
          작물 <strong>{CROPS.length}종</strong>·지원사업{" "}
          <strong>{PROGRAMS.length}건</strong>도 스타일별로 매핑돼 있어요.
          데이터가 갱신되면 자동으로 점수도 새로 계산돼요.
        </p>
      </section>

      <p className={s.backLink}>
        <Link href="/regions/ranking">← 맞춤 시군구 찾기로 돌아가기</Link>
      </p>

      <DataSource source="통계청 SGIS · 농림어업총조사 2025(KOSIS) · 심평원 · 교육부 NEIS · KOSIS" />
    </div>
  );
}
