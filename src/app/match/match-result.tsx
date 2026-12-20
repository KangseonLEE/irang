/**
 * 맞춤 추천 위저드 — 결과 화면
 *
 * match-wizard.tsx에서 분리한 결과 표시 컴포넌트.
 * 정착 유형, 추천 지역, 추천 작물, 추천 지원사업을 보여줍니다.
 */

import Link from "@/components/ui/app-link";
import {
  ArrowRight,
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
import { ResultFollowUp } from "./result-follow-up";
import { ReferenceNotice } from "@/components/ui/reference-notice";
import type { FarmType } from "@/lib/data/match-questions";
import { PersonalizedRoadmap } from "@/components/match/personalized-roadmap";
import { PersonaRecommendationSection } from "@/components/match/persona-recommendation-section";
import type { ScoredProvince, RecommendedCrop } from "@/lib/match-scoring";
import s from "./match-wizard.module.css";

interface MatchResultProps {
  farmType: FarmType;
  topProvinces: ScoredProvince[];
  recommendedCrops: RecommendedCrop[];
  recommendedPrograms: SupportProgram[];
  resultId: string | null;
  saveStatus: "idle" | "saving" | "saved" | "error";
  ageGroup?: string;
  onReset: () => void;
}

export function MatchResult({
  farmType,
  topProvinces,
  recommendedCrops,
  recommendedPrograms,
  resultId,
  saveStatus,
  ageGroup,
  onReset,
}: MatchResultProps) {
  return (
    <div className={s.page} data-assess-result="match">
      {/* 유형 카드 — 최상단 */}
      <div className={s.farmTypeCard}>
        <span className={s.farmTypeEmoji}>{farmType.emoji}</span>
        <span className={s.farmTypeOverline}>나의 정착 유형</span>
        <h1 className={s.farmTypeLabel}>{farmType.label}</h1>
        <p className={s.farmTypeTagline}>{farmType.tagline}</p>
        <p className={s.farmTypeDesc}>{farmType.description}</p>
        <div className={s.farmTypeTraits}>
          {farmType.traits.map((t) => (
            <span key={t} className={s.farmTypeTrait}>#{t}</span>
          ))}
        </div>
      </div>

      <ResultFollowUp mode="match" resultId={resultId} />

      <ReferenceNotice text="유형 분류와 추천 정보는 공공데이터 기반 참고 가이드예요. 최종 결정은 현지 방문과 전문가 상담을 권장해요." />

      {/* 추천 지역 */}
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
                <p className={s.resultCardDesc}>
                  {sp.province.description}
                </p>
                {sp.matchReasons.length > 0 && (
                  <div className={s.resultCardTags}>
                    {sp.matchReasons.slice(0, 4).map((r) => (
                      <span key={r} className={s.resultCardTag}>
                        {r}
                      </span>
                    ))}
                  </div>
                )}
                <span className={s.resultCardLink}>
                  상세 보기 <ChevronRight size={14} />
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 페르소나 추천 — 시군구 deep link + 추천 picks (작물 + 사업) */}
      <PersonaRecommendationSection ageGroup={ageGroup} rankingOnly />

      {/* 추천 작물 */}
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

      {/* 공유 버튼 */}
      {/* 맞춤 로드맵 */}
      <PersonalizedRoadmap
        farmTypeId={farmType.id}
        farmTypeLabel={farmType.label}
      />

      {resultId && saveStatus === "saved" && (
        <ShareButtons resultId={resultId} farmTypeLabel={farmType.label} />
      )}
      {saveStatus === "saving" && (
        <p className={s.savingHint}>공유 링크를 준비하고 있어요…</p>
      )}

      {/* 액션 버튼 */}
      <div className={s.resultActions}>
        <button onClick={onReset} className={s.resetBtn}>
          <RotateCcw size={16} />
          다시 시작하기
        </button>
        <Link href="/regions" className={s.exploreBtn}>
          전체 지역 탐색
          <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );
}
