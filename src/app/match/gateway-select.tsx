/** 제목과 진단 링크는 서버에서 렌더하고 모드 전환만 ModeCardLink가 맡는다. */
import { ASSESSMENT_INFO, QUICK_INFO } from "@/lib/diagnosis/assessment-info";
import Link from "@/components/ui/app-link";
import { ArrowRight, Calculator, ClipboardCheck, MapPinned, Zap } from "lucide-react";
import { ModeCardLink } from "./mode-card-link";
import s from "./service-gateway.module.css";

export function GatewayIntro() {
  return (
    <div className={s.hero}>
      <span className={s.eyebrow}>나에게 맞는 농촌 정착</span>
      <h1 className={s.title}>내 정착 유형을 찾아보세요</h1>
    </div>
  );
}

export function GatewayCards() {
  return (
    <>
      <div className={s.cards}>
        <ModeCardLink mode="quick" className={s.quick}>
          <div className={s.quickBody}>
            <span className={s.quickMeta}><Zap size={16} aria-hidden="true" />{QUICK_INFO}</span>
            <h2>빠른 점검</h2>
            <p>어디서부터 시작할지 막막하다면 <br />내게 맞는 방향부터 찾아보세요.</p>
            <span className={s.start}>바로 시작하기 <ArrowRight size={17} aria-hidden="true" /></span>
          </div>
          <span aria-hidden="true" className={s.map} />
        </ModeCardLink>

        <ModeCardLink mode="assess" className={s.detail}>
          <span className={s.icon}><ClipboardCheck size={24} aria-hidden="true" /></span>
          <div className={s.body}>
            <span className={s.meta}>{ASSESSMENT_INFO}</span>
            <h2>농촌 정착 적합도 진단</h2>
            <p>동기부터 재정, 적응력까지 5개 영역의 준비도와 보완할 점을 확인해요.</p>
          </div>
          <ArrowRight className={s.arrow} size={19} aria-hidden="true" />
        </ModeCardLink>

        <ModeCardLink mode="match" className={s.detail}>
          <span className={s.icon}><MapPinned size={24} aria-hidden="true" /></span>
          <div className={s.body}>
            <span className={s.meta}>10문항 · 약 3분</span>
            <h2>정착 유형 진단</h2>
            <p>선호하는 환경과 소득 계획을 바탕으로 정착 유형과 지역, 작물을 추천해요.</p>
          </div>
          <ArrowRight className={s.arrow} size={19} aria-hidden="true" />
        </ModeCardLink>
      </div>

      <section className={s.costCta}>
        <Link href="/costs#simulator" className={s.costCtaCard}>
          <div className={s.costCtaIcon}>
            <Calculator size={20} aria-hidden="true" />
          </div>
          <div className={s.costCtaBody}>
            <h2 className={s.costCtaTitle}>정착 비용, 얼마나 들까?</h2>
            <p className={s.costCtaDesc}>연령·작물·규모별 예상 비용을 바로 계산해 보세요</p>
          </div>
          <ArrowRight size={16} className={s.costCtaArrow} aria-hidden="true" />
        </Link>
      </section>
    </>
  );
}
