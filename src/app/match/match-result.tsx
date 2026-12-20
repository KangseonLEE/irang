/**
 * 맞춤 추천 위저드 — 결과 화면
 *
 * match-wizard.tsx에서 분리한 결과 표시 컴포넌트.
 * 정착 유형, 추천 지역, 추천 작물, 추천 지원사업을 보여줍니다.
 */

import Link from "@/components/ui/app-link";
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  ChevronRight,
  MapPin,
  RotateCcw,
  FileText,
} from "lucide-react";
import { IrangSprout as Sprout } from "@/lib/icons/irang-sprout";
import { type SupportProgram } from "@/lib/data/programs";
import { displaySupportType } from "@/lib/programs/display";
import { StatusBadge } from "@/components/ui/status-badge";
import { programStatusLabel } from "@/lib/program-status";
import { CropLinkCard } from "@/components/crops/crop-link-card";
import { ShareButtons } from "@/components/share/share-buttons";
import { ResultHeading } from "./result-heading";
import { ResultFollowUp } from "./result-follow-up";
import { ReferenceNotice } from "@/components/ui/reference-notice";
import type { FarmType } from "@/lib/data/match-questions";
import { PersonalizedRoadmap } from "@/components/match/personalized-roadmap";
import { PersonaRecommendationSection } from "@/components/match/persona-recommendation-section";
import type { ScoredProvince, RecommendedCrop } from "@/lib/match-scoring";
import s from "./match-wizard.module.css";
import path from "./result-path.module.css";

interface MatchResultProps {
  farmType: FarmType;
  topProvinces: Pick<ScoredProvince, "province" | "matchReasons">[];
  recommendedCrops: RecommendedCrop[];
  recommendedPrograms: SupportProgram[];
  resultId: string | null;
  saveStatus: "idle" | "saving" | "saved" | "error";
  ageGroup?: string;
}

type ResultActions = { onBack: () => void; onReset?: never } | { onReset: () => void; onBack?: never };

export function MatchResult({
  farmType,
  topProvinces,
  recommendedCrops,
  recommendedPrograms,
  resultId,
  saveStatus,
  ageGroup,
  onReset,
  onBack,
}: MatchResultProps & ResultActions) {
  return (
    <div className={s.page} data-assess-result="match">
      {onBack && (
        <button type="button" onClick={onBack} className={s.navBtnBack}>
          <ArrowLeft size={16} aria-hidden="true" /> 이전 진단 목록
        </button>
      )}
      <div className={s.farmTypeCard}>
        <span aria-hidden="true" className={s.farmTypeEmoji}>{farmType.emoji}</span>
        <span className={s.farmTypeOverline}>나의 정착 유형</span>
        <ResultHeading className={s.farmTypeLabel}>{farmType.label}</ResultHeading>
        <p className={s.farmTypeTagline}>{farmType.tagline}</p>
        <p className={s.farmTypeDesc}>{farmType.description}</p>
        <div className={s.farmTypeTraits}>
          {farmType.traits.map((t) => (
            <span key={t} className={s.farmTypeTrait}>#{t}</span>
          ))}
        </div>
        {topProvinces.length >= 2 && (
          <div className={s.compare}>
            <p>{topProvinces.map(({ province }) => province.shortName).join(" · ")}</p>
            <Link
              href={`/regions/compare?regions=${topProvinces.map(({ province }) => province.id).join(",")}`}
              className={path.primary}
            >
              <MapPin size={17} aria-hidden="true" />
              추천 지역 {topProvinces.length}곳 비교하기 <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        )}
      </div>

      {!onBack && <ResultFollowUp mode="match" resultId={resultId} />}

      <ReferenceNotice text="유형 분류와 추천 정보는 공공데이터 기반 참고 가이드예요. 최종 결정은 현지 방문과 전문가 상담을 권장해요." />

      {/* 추천 지역 */}
      {topProvinces.length > 0 && (
        <section className={s.resultSection}>
          <h2 className={s.resultSectionTitle}>
            <MapPin size={18} />
            {farmType.label}에 어울리는 지역
          </h2>
          <div className={s.resultCards}>
            {topProvinces.map((sp, i) => (
              <Link
                key={sp.province.id}
                href={`/regions/${sp.province.id}`}
                className={s.resultCard}
              >
                <div className={s.resultCardRank}>
                  {i + 1}
                </div>
                <div className={s.resultCardBody}>
                  <h3 className={s.resultCardTitle}>{sp.province.shortName}</h3>
                  {sp.matchReasons.length > 0 && (
                    <div className={s.resultCardTags} role="group" aria-label="추천 이유">
                      {sp.matchReasons.slice(0, 4).map((r) => (
                        <span key={r} className={s.resultCardTag}>
                          {r}
                        </span>
                      ))}
                    </div>
                  )}
                  <p className={s.resultCardDesc}>
                    {sp.province.description}
                  </p>
                  <span className={s.resultCardLink}>
                    상세 보기 <ChevronRight size={14} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* 시군구별 생활·영농 여건 비교 */}
      <PersonaRecommendationSection ageGroup={ageGroup} rankingOnly />

      {/* 추천 작물 */}
      {recommendedCrops.length > 0 && (
        <section className={s.resultSection}>
          <h2 className={s.resultSectionTitle}>
            <Sprout size={18} />
            {farmType.label}에 적합한 작물
          </h2>
          <div className={s.cropCards}>
            {recommendedCrops.map((rc) => (
              <CropLinkCard
                key={rc.crop.id}
                cropId={rc.crop.id}
                name={rc.crop.name}
                href={`/crops/${rc.crop.id}`}
                meta={`${rc.crop.category} · 난이도 ${rc.crop.difficulty}${rc.reasons.length > 0 ? ` · ${rc.reasons.join(" · ")}` : ""}`}
              />
            ))}
          </div>
        </section>
      )}

      {/* 추천 지원사업 */}
      {recommendedPrograms.length > 0 && (
        <section className={`${s.resultSection} ${s.programSection}`}>
          <h2 className={s.resultSectionTitle}>
            <FileText size={18} />
            {farmType.label} 관련 지원사업
          </h2>
          <p className={s.questionSubtitle}>연령과 영농 경력 등 세부 신청 조건은 각 공고에서 확인하세요.</p>
          <div className={s.programCards}>
            {recommendedPrograms.map((prog) => (
              <Link
                key={prog.id}
                href={`/programs/${prog.id}`}
                className={s.programCard}
              >
                <div className={s.programCardBody}>
                  <div className={s.programCardTitleRow}>
                    <h3 className={s.programCardTitle}>{prog.title}</h3>
                    {/* 공용 상태 배지 + 표기 SSOT — 연례 사업은 "정기 접수", 글자 대비 4.5:1 이상 (10/6 QA axe: 예전 초록 글자 2.9:1) */}
                    <StatusBadge status={programStatusLabel(prog)} />
                  </div>
                  <p className={s.programCardDesc}>{prog.summary}</p>
                  <div className={s.programCardMeta}>
                    {/* 수집 행의 "보조금"은 수집기 기본값이라 감춘다 (lib/programs/display, 10/6 QA) */}
                    {displaySupportType(prog.id, prog.supportType) && (
                      <span className={s.programCardBadge}>{prog.supportType}</span>
                    )}
                    <span className={s.programCardRegion}>{prog.region}</span>
                  </div>
                </div>
                <ChevronRight size={16} className={s.programCardArrow} />
              </Link>
            ))}
          </div>
          <Link href="/programs" className={s.programViewAll}>
            전체 지원사업 보기 <ArrowRight size={14} />
          </Link>
        </section>
      )}

      {/* 맞춤 로드맵 */}
      <PersonalizedRoadmap
        farmTypeId={farmType.id}
        farmTypeLabel={farmType.label}
      />

      {/* 비용 계산 바로가기 */}
      <Link href="/costs#simulator" className={s.costCtaCard}>
        <div className={s.costCtaIcon}>
          <Calculator size={20} />
        </div>
        <div className={s.costCtaBody}>
          <h3 className={s.costCtaTitle}>정착 비용, 얼마나 들까?</h3>
          <p className={s.costCtaDesc}>
            연령·작물·규모별 예상 비용을 바로 계산해 보세요
          </p>
        </div>
        <ArrowRight size={16} className={s.costCtaArrow} />
      </Link>

      {resultId && saveStatus === "saved" && (
        <ShareButtons resultId={resultId} farmTypeLabel={farmType.label} />
      )}
      {saveStatus === "saving" && (
        <p className={s.savingHint}>공유 링크를 준비하고 있어요…</p>
      )}

      {/* 액션 버튼 */}
      <div className={s.resultActions}>
        <button type="button" onClick={onBack ?? onReset} className={s.resetBtn}>
          <RotateCcw size={16} aria-hidden="true" />
          {onBack ? "목록으로 돌아가기" : "다시 시작하기"}
        </button>
        <Link href="/regions" className={s.exploreBtn}>
          전체 지역 탐색
          <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );
}
