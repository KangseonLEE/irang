"use client";

import { useState } from "react";
import Link from "@/components/ui/app-link";
import {
  Ruler,
  Users,
  Building2,
  GraduationCap,
  Sprout,
  Home,
  Tractor,
  ExternalLink,
} from "lucide-react";
import { Icon } from "@/components/ui/icon";
import { Modal } from "@/components/ui/modal";
import { ClimateSection } from "@/components/stats/climate-section";
import type { ClimateInfo } from "@/components/stats/climate-section";
import {
  SigunguPopulationTrendChart,
} from "@/components/charts/lazy";
import { formatPopulation, seoulAreaCompare } from "@/lib/format";
import { AreaModal } from "../modals/area-modal";
import { MedicalModal } from "../modals/medical-modal";
import { SchoolModal } from "../modals/school-modal";
// recharts 의존 모달은 지연 로드 — 초기 JS에서 recharts 제외 (../modals/lazy 주석 참조)
import { PopulationModal, ReturnFarmModal } from "../modals/lazy";
import { FarmHouseholdModal } from "../modals/farm-household-modal";
import { PersonaScorePicker } from "./persona-score-picker";
import type { RegionReorganization } from "@/lib/data/region-reorganizations";
import s from "./page.module.css";

// ── Props (서버 컴포넌트에서 전달) ──

export interface SigunguStatsProps {
  provinceShortName: string;
  provinceName: string;
  sigunguName: string;
  area: number;
  population: {
    population: number;
    householdCount: number;
    agingRate: number;
  } | null;
  isPopulationFallback: boolean;
  medical: { totalCount: number } | null;
  /** 이전 서버 응답에 포함된 시·도 합계를 지역 건수로 쓰지 않는다. */
  isMedicalFallback?: boolean;
  school: { totalCount: number } | null;
  isSchoolFallback: boolean;
  returnFarm: {
    returnFarmPerson: number;
    returnFarmHousehold: number;
    returnRuralPerson: number;
    year: number;
  } | null;
  climate: ClimateInfo | null;
  hasFallback: boolean;
  /** 농가 통계 (2025 농림어업총조사 — KOSIS, lib/data/farms.ts) */
  farm: {
    farmCount: number;
    farmPopulation: number;
    avgPopulation: number;
    isFallback: boolean;
  } | null;
  /** 같은 시도 평균 가구원수 (비교용) */
  sidoFarmAvgPopulation: number | null;
  /** 시도 평균 대비 가구원수 차이(%, 양수=많음) */
  farmRatioVsSido: number | null;
  /** 인구 5년 추이 (정적 폴백 — SGIS 인구통계) */
  populationTrend: Array<{
    year: number;
    population: number;
    sidoAvg?: number;
  }>;
  /** 인구 추이 연도 (최근 5년, 예: [2020,2021,2022,2023,2024]) */
  populationTrendYears: number[];
  /** 인구 5년 변화율 (%, 양수=증가) */
  populationChangePct: number | null;
  /**
   * 차원별 5점수 (Phase 4 — 정적 분위 모델).
   * null = 도시 자치구 또는 데이터 부재 (UI에서 카드 hide).
   */
  dimensionScores: {
    /** 인구 추세 점수 (0~100). 5년 변화율 선형 정규화 */
    populationTrend: number | null;
    /** 농가 활성도 분위 (1~100). 도시 자치구 null */
    farmActivity: number | null;
    /** 의료 인프라 분위 (1~100) */
    medical: number | null;
    /** 학교 인프라 분위 (1~100). 군위 null */
    school: number | null;
    /** 농촌 정착 활성도 분위 (1~100). 도시 자치구 null */
    returnFarm: number | null;
  } | null;
  // 모달 데이터 페칭용 코드
  sgisCode: string;
  hiraSidoCd: string;
  hiraSgguCd: string;
  eduCode: string;
  sigunguNameForNeis: string;
  /** KOSIS 행정코드 (귀농귀촌 추이 모달용) */
  admCode?: string;
  /**
   * 귀농·귀촌 수가 이 화면 단위가 아니라 상위 시 전체 값일 때 그 시 이름 — 시 아래 구 상세(gu-data)가 넘긴다.
   * 통계청 귀농어·귀촌인통계는 시·군 단위라 구 값이 없다. 카드 이름·안내 창에 밝힌다(10/7 — 처인구에 용인시 전체
   * 70명이 '귀농 70명 · 2025년 기준'으로만 보여 구의 숫자처럼 읽혔다).
   */
  returnFarmScope?: string;
  /**
   * 농가 수가 이 화면 단위가 아니라 상위 시 전체 값일 때 그 시 이름 — 2025 농림어업총조사에 없는 신설 구(화성 2026)의
   * 구 상세가 넘긴다. 카드 이름·안내 창에 밝힌다(10/8, returnFarmScope 와 같은 방식).
   */
  farmScope?: string;
  /**
   * 원천(심평원·교육부)만 새 구로 바뀌어 셀 수 없게 된 지역(region-reorganizations countsUnavailable).
   * 있으면 의료기관·학교 카드를 '확인 불가'로 두고 새 구청 안내 창을 연다 — 옛 코드·이름으로 세면 0을
   * 돌려줘 '0개'로 보이던 것(10/7 B안의 인천 옛 3개 구). A안 이후 지금은 해당 지역이 없다.
   */
  reorg?: RegionReorganization | null;
  /** 시 아래 구 상세 — 의료기관 목록을 구 하나로 (gu-data 가 넘김) */
  medicalUnit?: "gu";
}

type ModalType =
  | "area"
  | "population"
  | "medical"
  | "school"
  | "returnFarm"
  | "farm"
  | "reorg"
  | null;

export function SigunguStats({
  provinceShortName,
  provinceName,
  sigunguName,
  area,
  population,
  isPopulationFallback,
  medical,
  isMedicalFallback,
  school,
  isSchoolFallback,
  returnFarm,
  climate,
  hasFallback,
  farm,
  sidoFarmAvgPopulation,
  farmRatioVsSido,
  populationTrend,
  populationTrendYears,
  populationChangePct,
  dimensionScores,
  sgisCode,
  hiraSidoCd,
  hiraSgguCd,
  eduCode,
  sigunguNameForNeis,
  admCode,
  returnFarmScope,
  farmScope,
  reorg = null,
  medicalUnit,
}: SigunguStatsProps) {
  const [activeModal, setActiveModal] = useState<ModalType>(null);
  const [listMedicalCount, setListMedicalCount] = useState<number | null>(null);
  const medicalCount = listMedicalCount ?? (isMedicalFallback ? null : medical?.totalCount ?? null);
  const closeModal = () => setActiveModal(null);

  const seoulCompare = seoulAreaCompare(area);
  const density = population ? Math.round(population.population / area) : null;

  // 트렌드 배지 분류 (5년 변화율 기준)
  const trendBadge: {
    label: string;
    color: string;
    bg: string;
  } | null = (() => {
    if (populationChangePct === null) return null;
    const v = populationChangePct;
    if (v >= 1) {
      return {
        label: `회복 중 +${v.toFixed(1)}%`,
        // 글자만 상태색 66% + 검정(StatusBadge 와 같은 식) — #059669 그대로는 3.25:1 (10/4 axe)
        color: "color-mix(in srgb, #059669 66%, #000)",
        bg: "color-mix(in srgb, #059669 12%, transparent)",
      };
    }
    if (v <= -5) {
      return {
        label: `가속 감소 ${v.toFixed(1)}%`,
        color: "color-mix(in srgb, #d97706 66%, #000)",
        bg: "color-mix(in srgb, #d97706 12%, transparent)",
      };
    }
    return {
      label: `안정 ${v >= 0 ? "+" : ""}${v.toFixed(1)}%`,
      color: "var(--muted-foreground)",
      bg: "var(--muted)",
    };
  })();

  const hasTrendChart = populationTrend.length >= 2;
  const trendYearStart = populationTrendYears[0];
  const trendYearEnd = populationTrendYears[populationTrendYears.length - 1];

  return (
    <>
      {/* ── Stats Grid (클릭 가능) ── */}
      <section className={s.statsGrid} aria-label="주요 통계">
        <button
          type="button"
          className={s.statCard}
          onClick={() => setActiveModal("area")}
          aria-haspopup="dialog"
        >
          <Icon icon={Ruler} size="lg"  />
          <div className={s.statBody}>
            <span className={s.statLabel}>면적</span>
            <span className={s.statValue}>{area.toLocaleString("ko-KR")} km²</span>
            <span className={s.statSub}>{seoulCompare.sentence}</span>
          </div>
        </button>

        {population && (
          <button
            type="button"
            className={s.statCard}
            onClick={() => setActiveModal("population")}
            aria-haspopup="dialog"
          >
            <Icon icon={Users} size="lg"  />
            <div className={s.statBody}>
              <span className={s.statLabel}>실거주 인구</span>
              <span className={s.statValue}>{formatPopulation(population.population)}</span>
              <span className={s.statSub}>
                고령화율 {population.agingRate}%
                {isPopulationFallback && (
                  <>
                    <br />({provinceShortName} 기준)
                  </>
                )}
              </span>
            </div>
          </button>
        )}

        {reorg ? (
          <button
            type="button"
            className={s.statCard}
            onClick={() => setActiveModal("reorg")}
            aria-haspopup="dialog"
          >
            <Icon icon={Building2} size="lg" />
            <div className={s.statBody}>
              <span className={s.statLabel}>의료기관</span>
              <span className={s.statValue}>확인 불가</span>
              <span className={s.statSub}>개편 안내 보기 →</span>
            </div>
          </button>
        ) : hiraSgguCd && (
          <button
            type="button"
            className={s.statCard}
            onClick={() => setActiveModal("medical")}
            aria-haspopup="dialog"
          >
            <Icon icon={Building2} size="lg"  />
            <div className={s.statBody}>
              <span className={s.statLabel}>의료기관</span>
              <span className={s.statValue}>
                {medicalCount === null ? "확인 불가" : `${medicalCount.toLocaleString("ko-KR")}개`}
              </span>
              <span className={s.statSub}>{medicalCount === null ? "목록 조회하기" : "상세 보기"} →</span>
            </div>
          </button>
        )}

        {reorg ? (
          <button
            type="button"
            className={s.statCard}
            onClick={() => setActiveModal("reorg")}
            aria-haspopup="dialog"
          >
            <Icon icon={GraduationCap} size="lg" />
            <div className={s.statBody}>
              <span className={s.statLabel}>학교</span>
              <span className={s.statValue}>확인 불가</span>
              <span className={s.statSub}>개편 안내 보기 →</span>
            </div>
          </button>
        ) : school && (
          <button
            type="button"
            className={s.statCard}
            onClick={() => setActiveModal("school")}
            aria-haspopup="dialog"
          >
            <Icon icon={GraduationCap} size="lg"  />
            <div className={s.statBody}>
              <span className={s.statLabel}>학교</span>
              <span className={s.statValue}>{school.totalCount.toLocaleString("ko-KR")}개</span>
              <span className={s.statSub}>
                {isSchoolFallback ? `${provinceShortName} 기준 ·` : ""} 상세 보기 →
              </span>
            </div>
          </button>
        )}

        {farm && (
          <button
            type="button"
            className={s.statCard}
            onClick={() => setActiveModal("farm")}
            aria-haspopup="dialog"
          >
            <Icon icon={Tractor} size="lg" />
            <div className={s.statBody}>
              <span className={s.statLabel}>{farmScope ? `${farmScope} 농가` : "농가"}</span>
              <span className={s.statValue}>
                {farm.farmCount.toLocaleString("ko-KR")}호
              </span>
              <span className={s.statSub}>
                가구당 {farm.avgPopulation.toFixed(1)}명
                {farmRatioVsSido !== null && farmRatioVsSido !== 0 && (
                  <>
                    {" · "}
                    {provinceShortName} 평균 대비{" "}
                    {farmRatioVsSido > 0 ? "+" : ""}
                    {farmRatioVsSido}%
                  </>
                )}
              </span>
            </div>
          </button>
        )}

        {returnFarm && (
          <button
            type="button"
            className={s.statCard}
            onClick={() => setActiveModal("returnFarm")}
            aria-haspopup="dialog"
          >
            <Icon icon={Sprout} size="lg" />
            <div className={s.statBody}>
              <span className={s.statLabel}>{returnFarmScope ? `${returnFarmScope} 귀농` : "귀농"}</span>
              <span className={s.statValue}>
                {returnFarm.returnFarmPerson.toLocaleString("ko-KR")}명
              </span>
              <span className={s.statSub}>
                {returnFarm.returnFarmHousehold.toLocaleString("ko-KR")}가구 · {returnFarm.year}년 기준
              </span>
            </div>
          </button>
        )}

        {returnFarm && (
          <button
            type="button"
            className={s.statCard}
            onClick={() => setActiveModal("returnFarm")}
            aria-haspopup="dialog"
          >
            <Icon icon={Home} size="lg" />
            <div className={s.statBody}>
              <span className={s.statLabel}>{returnFarmScope ? `${returnFarmScope} 귀촌` : "귀촌"}</span>
              <span className={s.statValue}>
                {returnFarm.returnRuralPerson.toLocaleString("ko-KR")}명
              </span>
              <span className={s.statSub}>
                {returnFarm.year}년 기준 · 상세 보기 →
              </span>
            </div>
          </button>
        )}
      </section>

      {/* ── 인구 5년 추이 ── */}
      {hasTrendChart && (
        <section className={s.trendSection} aria-label="인구 5년 추이">
          <div className={s.trendHeader}>
            <div>
              <h2 className={s.trendTitle}>인구 5년 추이</h2>
              <p className={s.trendDesc}>
                {trendYearStart}년부터 {trendYearEnd}년까지 {sigunguName} 인구
                변화예요.
              </p>
            </div>
            {trendBadge && (
              <span
                className={s.trendBadge}
                style={{
                  color: trendBadge.color,
                  background: trendBadge.bg,
                }}
              >
                {trendBadge.label}
              </span>
            )}
          </div>
          <SigunguPopulationTrendChart
            data={populationTrend}
            sigunguName={sigunguName}
            showSidoCompare
          />
        </section>
      )}

      {/* ── 차원별 5점수 (Phase 4 — 전국 분위 정규화) ── */}
      {dimensionScores && (
        <section className={s.scoreSection} aria-label="차원별 점수">
          <div className={s.scoreHeader}>
            <div>
              <h2 className={s.scoreSectionTitle}>{sigunguName} 차원별 점수</h2>
              <p className={s.scoreSectionDesc}>
                전국에서 어디쯤인지 5가지 차원으로 보여드려요.
              </p>
            </div>
          </div>
          <div className={s.dimensionGrid}>
            {dimensionScores.populationTrend !== null && (
              <DimensionCard
                label="인구 추세"
                score={dimensionScores.populationTrend}
                kind="trend"
                changePct={populationChangePct}
              />
            )}
            {dimensionScores.farmActivity !== null && (
              <DimensionCard
                label="농가 활성도"
                score={dimensionScores.farmActivity}
                kind="percentile"
              />
            )}
            {dimensionScores.medical !== null && (
              <DimensionCard
                label="의료 인프라"
                score={dimensionScores.medical}
                kind="percentile"
              />
            )}
            {dimensionScores.school !== null && (
              <DimensionCard
                label="학교 인프라"
                score={dimensionScores.school}
                kind="percentile"
              />
            )}
            {dimensionScores.returnFarm !== null && (
              <DimensionCard
                label="농촌 정착 활성도"
                score={dimensionScores.returnFarm}
                kind="percentile"
              />
            )}
          </div>
          <p className={s.scoreFootnote}>
            <Link href="/regions/ranking/methodology" className={s.scoreLink}>
              점수는 어떻게 만들었나요? →
            </Link>
          </p>
        </section>
      )}

      {/* ── 페르소나별 종합 점수 (Phase 5) ── */}
      <PersonaScorePicker
        dimensionScores={dimensionScores}
        sigunguName={sigunguName}
      />


      {/* ── 기후 정보 (공용 컴포넌트) ── */}
      {climate ? (
        <ClimateSection
          climate={climate}
          provinceShortName={provinceShortName}
          notice={`${provinceShortName} 지역의 ${climate.stnName} 관측소 자료예요.`}
        />
      ) : (
        <p className={s.fallbackNotice}>기후 정보를 불러오지 못했어요. 잠시 후 다시 확인해 주세요.</p>
      )}

      {hasFallback && (
        <p className={s.fallbackNotice}>
          일부 데이터는 시군구 수준 제공이 불가하여 {provinceShortName} 기준으로 표시돼요.
        </p>
      )}

      {/* ── 모달 ── */}
      <Modal open={activeModal === "area"} onClose={closeModal} title={`${sigunguName} 면적 정보`}>
        <AreaModal
          provinceName={provinceName}
          provinceShortName={sigunguName}
          area={area}
          population={population?.population ?? null}
        />
      </Modal>

      <Modal open={activeModal === "population"} onClose={closeModal} title={`${sigunguName} 인구 통계`}>
        <PopulationModal
          provinceShortName={sigunguName}
          population={population}
          sgisCode={sgisCode}
          density={density}
        />
      </Modal>

      <Modal open={activeModal === "medical"} onClose={closeModal} title={`${sigunguName} 의료기관`}>
        <MedicalModal
          provinceShortName={sigunguName}
          totalCount={medicalCount}
          onTotalCount={setListMedicalCount}
          hiraSidoCd={hiraSidoCd}
          sgguCd={hiraSgguCd}
          single={medicalUnit === "gu"}
        />
      </Modal>

      <Modal open={activeModal === "school"} onClose={closeModal} title={`${sigunguName} 학교`}>
        <SchoolModal
          provinceShortName={sigunguName}
          totalCount={school?.totalCount ?? 0}
          eduCode={eduCode}
          sigunguName={sigunguNameForNeis}
        />
      </Modal>

      {reorg && (
        <Modal
          open={activeModal === "reorg"}
          onClose={closeModal}
          title={`${sigunguName} 행정구역 개편`}
        >
          <div className={s.reorgModal}>
            <p>{reorg.summary}</p>
            <p>
              건강보험심사평가원 의료기관·교육부 학교 자료가 새 구 기준으로 바뀌어, 개편 전 {sigunguName}{" "}
              기준으로는 수를 셀 수 없어요. 새 구청 누리집에서 확인하세요.
            </p>
            <ul className={s.reorgLinks}>
              {reorg.successors.map((successor) => (
                <li key={successor.url}>
                  <a
                    href={successor.url}
                    target="_blank"
                    rel="noopener" referrerPolicy="origin"
                    className={s.reorgLink}
                    aria-label={`${successor.name} 누리집 (새 창)`}
                  >
                    {successor.name}
                    <ExternalLink size={14} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </Modal>
      )}

      {returnFarm && admCode && (
        <Modal open={activeModal === "returnFarm"} onClose={closeModal} title={`${returnFarmScope ?? sigunguName} 귀농·귀촌`}>
          <ReturnFarmModal
            returnFarm={returnFarm}
            regionCode={admCode}
            sigunguName={returnFarmScope ?? sigunguName}
          />
        </Modal>
      )}

      {farm && (
        <Modal
          open={activeModal === "farm"}
          onClose={closeModal}
          title={`${farmScope ?? sigunguName} 농가 통계`}
        >
          <FarmHouseholdModal
            sigunguName={farmScope ?? sigunguName}
            provinceShortName={provinceShortName}
            farm={farm}
            sidoAvgPopulation={sidoFarmAvgPopulation}
            ratioVsSido={farmRatioVsSido}
          />
        </Modal>
      )}
    </>
  );
}

// ── 차원별 점수 카드 (Phase 4) ──

interface DimensionCardProps {
  label: string;
  /** 0~100 점수 (분위 또는 절대값) */
  score: number;
  /** 'trend' = 인구 추세 (점수 + 변화율), 'percentile' = 전국 분위 */
  kind: "trend" | "percentile";
  /** kind='trend' 일 때 5년 변화율 (%, 양수=증가) */
  changePct?: number | null;
}

function DimensionCard({ label, score, kind, changePct }: DimensionCardProps) {
  // 분위 → 어르신 친화 카피
  let summary: string;
  if (kind === "trend") {
    if (changePct === null || changePct === undefined) {
      summary = `${score}점`;
    } else if (changePct >= 1) {
      summary = `회복 중 +${changePct.toFixed(1)}%`;
    } else if (changePct <= -5) {
      summary = `가속 감소 ${changePct.toFixed(1)}%`;
    } else {
      summary = `안정 ${changePct >= 0 ? "+" : ""}${changePct.toFixed(1)}%`;
    }
  } else {
    // 점수 50 이상은 평균 위 → "상위 N%", 50 미만은 평균 아래 → "하위 N%"로 솔직하게
    if (score >= 50) {
      const topPct = Math.max(1, 100 - score);
      summary = `전국 상위 ${topPct}%`;
    } else {
      const bottomPct = Math.max(1, score);
      summary = `전국 하위 ${bottomPct}%`;
    }
  }

  // 색상: 분위 또는 점수에 따라
  const tone = score >= 70 ? "high" : score >= 40 ? "mid" : "low";

  return (
    <div className={s.dimensionCard} data-tone={tone}>
      <span className={s.dimensionLabel}>{label}</span>
      <div className={s.dimensionValueRow}>
        <span className={s.dimensionValue}>{score}</span>
        <span className={s.dimensionUnit}>점</span>
      </div>
      <div className={s.dimensionBar} aria-hidden="true">
        <span
          className={s.dimensionBarFill}
          style={{ width: `${score}%` }}
        />
      </div>
      <span className={s.dimensionSummary}>{summary}</span>
    </div>
  );
}
