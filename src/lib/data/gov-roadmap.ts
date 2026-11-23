/* ==========================================================================
   정부사업 진입 가이드 데이터
   5대 핵심 사업의 자격 요건, 신청 절차, 필요 서류, 의무사항 등
   ========================================================================== */

import {
  UserCheck,
  Landmark,
  TreePine,
  Monitor,
  type LucideIcon,
} from "lucide-react";
import { IrangSprout as Sprout } from "@/lib/icons/irang-sprout";
import {
  FOREST_VILLAGE_LOAN,
  POLICY_TEXT,
  RETURN_FARM_LOAN,
  SMARTFARM_FUND,
  YOUTH_SETTLEMENT,
  formatManwon,
} from "./policy-facts";

/* ── 타입 ── */

interface EligibilityItem {
  label: string;
  detail: string;
  required: boolean; // true면 필수, false면 우대
}

interface StepInfo {
  order: number;
  title: string;
  description: string;
  duration: string;
  documents?: string[];
  tips?: string[];
}

interface SubProgram {
  name: string;
  target: string;
  support: string;
  conditions: string[];
}

/** 공식 출처 정보 — 정책 데이터 검증용 */
interface PolicySource {
  /** 출처 이름 (예: "찾기쉬운 생활법령") */
  label: string;
  /** 크롤링/확인 대상 URL */
  url: string;
  /** 이 출처에서 검증하는 데이터 필드 */
  covers: string[];
  /**
   * 본문 필수 키워드 — check-policy-sources.ts가 페이지 본문(태그 제거)에 전부 있는지 확인.
   * 하나라도 없으면 "내용 실패"로 집계 (8/29: HTTP 200인 메인·게시판·소프트 404 페이지 4건이
   * ✅로 통과하던 사각지대. 5/11 SP-019 eduIframe 함정과 동형)
   */
  mustContain?: string[];
}

export interface GovProgramRoadmap {
  id: string;
  name: string;
  shortName: string;
  agency: string;
  icon: LucideIcon;
  summary: string;
  targetAudience: string;
  supportAmount: string;
  supportType: "보조금" | "융자" | "현물" | "혼합";
  eligibility: EligibilityItem[];
  applicationPeriod: {
    typical: string;
    frequency: string;
  };
  steps: StepInfo[];
  requiredDocuments: string[];
  obligations: string[];
  caution: string;
  relatedLinks: { label: string; href: string; external?: boolean }[];
  subPrograms?: SubProgram[];
  /** 공식 출처 목록 — 정책 데이터 검증 스크립트에서 사용 */
  sources?: PolicySource[];
  /** 마지막 공식 데이터 검증일 (YYYY-MM-DD) */
  lastVerified?: string;
}

/* ── 데이터 ── */

export const GOV_PROGRAMS: GovProgramRoadmap[] = [
  /* ═══════════════════════════════════════════
     1. 귀농귀촌 종합지원
     ═══════════════════════════════════════════ */
  {
    id: "return-farming",
    name: "귀농귀촌 종합 지원사업",
    shortName: "귀농귀촌",
    agency: "농림축산식품부 · 각 지자체",
    icon: Sprout,
    summary:
      `도시에서 농촌으로 이주하여 농업에 종사하려는 분을 위한 포괄적 정착 지원 사업이에요. 창업자금 최대 ${POLICY_TEXT.returnFarmStartupMax}(${RETURN_FARM_LOAN.interestRate.value}, ${RETURN_FARM_LOAN.repayment.value})과 주택구입비 최대 ${POLICY_TEXT.returnFarmHousingMax}을 융자 지원해요.`,
    targetAudience: "귀농인 · 재촌비농업인(주택자금 제외) · 귀농 희망자 (만 18~65세, 주택 구입·신축 자금은 연령 상한 없음)",
    supportAmount: `창업자금 최대 ${POLICY_TEXT.returnFarmStartupMax} + 주택자금 최대 ${POLICY_TEXT.returnFarmHousingMax} (융자)`,
    supportType: "융자",
    eligibility: [
      {
        label: "정착 교육 이수",
        detail: `농업교육 ${RETURN_FARM_LOAN.minEducationHours.value}시간 이상 이수 — ${RETURN_FARM_LOAN.lowestGradeBelowHours.value}시간 미만이면 심사 최저 등급(D)이라 ${RETURN_FARM_LOAN.lowestGradeBelowHours.value}시간 이상 권장`,
        required: true,
      },
      {
        label: "농촌 전입",
        detail: "농촌 지역 주민등록 전입 완료 (만 6년 이내)",
        required: true,
      },
      {
        label: "영농 계획",
        detail: "영농 계획서 제출 (작물·규모·투자 계획 포함)",
        required: true,
      },
      {
        label: "농업경영체 등록",
        detail: "농업경영체 등록 (국립농산물품질관리원)",
        required: true,
      },
      {
        label: "연령 기준",
        detail: "신청연도 기준 만 65세 이하",
        required: true,
      },
      {
        label: "전입 전 거주",
        detail: "농촌 전입 전 1년 이상 타 지역 거주 이력",
        required: true,
      },
      {
        label: "영농 경력",
        detail: "영농 경력이 있으면 선정 시 가산점 부여",
        required: false,
      },
    ],
    applicationPeriod: {
      typical: "상반기 1월 1일~2월 10일 · 하반기 6월 1일~7월 10일 (원칙, 시·군별 상이)",
      frequency: "연 2회 (원칙)",
    },
    steps: [
      {
        order: 1,
        title: "정착 교육 이수",
        description:
          `농림수산식품교육문화정보원(농정원) 또는 각 시·도 농업기술원에서 운영하는 정착 교육을 이수해요. 자격 요건은 ${RETURN_FARM_LOAN.minEducationHours.value}시간 이상이지만, ${RETURN_FARM_LOAN.lowestGradeBelowHours.value}시간 미만이면 심사에서 최저 등급(D)을 받아 사실상 ${RETURN_FARM_LOAN.lowestGradeBelowHours.value}시간 이상이 필요해요.`,
        duration: "2~6개월",
        tips: [
          "온라인 교육은 최대 50시간까지 인정돼요",
          "농업마이스터대학, 귀농귀촌종합센터 교육도 인정 대상",
          "교육 이수증은 신청 시 필수 제출 서류예요",
        ],
      },
      {
        order: 2,
        title: "이주 지역 탐색 및 결정",
        description:
          "귀농 희망 지역을 방문하고, 지자체 귀농 담당자와 상담해요. 임시 거주(농촌체험) 프로그램을 활용하면 좋아요.",
        duration: "1~3개월",
        tips: [
          "귀농귀촌종합센터(1899-9097)에서 지역별 정보 상담 가능",
          "농촌 체험·체류형 프로그램으로 미리 생활 적응도를 확인하세요",
          "지역별 지원 규모와 조건이 다르니 복수 지역 비교 필수",
        ],
      },
      {
        order: 3,
        title: "주민등록 전입 + 농업경영체 등록",
        description:
          "선택한 농촌 지역으로 전입신고를 하고, 국립농산물품질관리원(농관원)에 농업경영체 등록을 해요.",
        duration: "1~2주",
        documents: [
          "전입신고서",
          "농업경영체 등록 신청서",
          "농지 임대차 계약서 또는 소유 증빙",
        ],
        tips: [
          "농업경영체 등록은 신청 자격의 핵심 조건이에요",
          "농지 확보(임대 또는 매입) 후 등록해야 해요",
        ],
      },
      {
        order: 4,
        title: "지원사업 공고 확인 및 신청",
        description:
          "거주지 시·군·구 홈페이지 또는 귀농귀촌종합센터에서 공고를 확인하고 신청해요.",
        duration: "공고 후 2~4주",
        documents: [
          "사업 신청서 (지자체 양식)",
          "농업창업계획서 (작물, 규모, 투자 계획)",
          `정착 교육 이수 확인서 (${RETURN_FARM_LOAN.minEducationHours.value}시간 이상 · ${RETURN_FARM_LOAN.lowestGradeBelowHours.value}시간 이상 권장)`,
          "농업경영체 등록 확인서",
          "주민등록등본 (농촌 전입 확인)",
          "가족관계증명서",
          "금융기관 신용조사서",
          "사업자등록사실여부 증명서",
          "소득금액증명원 (직전 3년)",
        ],
        tips: [
          "지자체별 추가 서류가 있을 수 있으니 공고문을 반드시 확인하세요",
          "온라인 신청 시 농림사업통합정보시스템(AgriX)에서 접수",
        ],
      },
      {
        order: 5,
        title: "심사 및 선정",
        description:
          "서류 심사 → 현장 확인 → 심사위원회 평가를 거쳐 최종 선정돼요. 결과는 개별 통보돼요.",
        duration: "1~2개월",
        tips: [
          "영농 계획의 구체성과 실현 가능성이 핵심 평가 항목",
          "현장 확인 시 실제 영농 준비 상태를 점검해요",
        ],
      },
    ],
    requiredDocuments: [
      "사업 신청서 (지자체 양식)",
      "농업창업계획서 (작물, 규모, 투자 계획)",
      `정착 교육 이수 확인서 (${RETURN_FARM_LOAN.minEducationHours.value}시간 이상 · ${RETURN_FARM_LOAN.lowestGradeBelowHours.value}시간 이상 권장)`,
      "농업경영체 등록 확인서",
      "주민등록등본 (농촌 전입 확인)",
      "가족관계증명서",
      "금융기관 신용조사서",
      "사업자등록사실여부 증명서",
      "소득금액증명원 (직전 3년)",
      "농지 임대차 계약서 또는 소유 증빙",
      "견적서 등 투자 계획 증빙",
    ],
    obligations: [
      "선정 후 5년 이상 계속 영농 종사 의무",
      `융자금 상환: ${RETURN_FARM_LOAN.interestRate.value}, ${RETURN_FARM_LOAN.repayment.value}(원금균등분할)`,
      "매년 영농 실적 보고 (시·군·구에 제출)",
      "사업 목적 외 자금 사용 시 전액 환수",
      "농촌 거주지 이탈(도시 전출) 시 지원금 반환",
    ],
    caution:
      `교육은 최소 ${RETURN_FARM_LOAN.minEducationHours.value}시간만 이수해도 신청할 수 있지만, ${RETURN_FARM_LOAN.lowestGradeBelowHours.value}시간 미만이면 심사에서 최저 등급(D)을 받아 사실상 ${RETURN_FARM_LOAN.lowestGradeBelowHours.value}시간이 기준이에요. 교육은 반드시 사전에 완료해야 하며, 일부 지자체는 해당 지역 교육만 인정하는 경우도 있으니 공고문을 꼼꼼히 확인하세요.`,
    relatedLinks: [
      { label: "지역 비교하기", href: "/regions" },
      { label: "귀농 5단계 가이드", href: "/guide" },
      { label: "지원사업 검색", href: "/programs" },
      {
        label: "귀농귀촌 그린대로",
        href: "https://www.greendaero.go.kr",
        external: true,
      },
    ],
    sources: [
      {
        label: "찾기쉬운 생활법령 — 농업창업자금",
        url: "https://www.easylaw.go.kr/CSP/csp1/lifeLawDetail/getLifeLawDetail.do?csmfldSeq=1765&csmfldClsfSeq=6&itrfldNo=3&itritmNo=2&itrrlNo=1",
        covers: ["eligibility", "supportAmount", "requiredDocuments"],
        mustContain: ["농업창업자금", "3억원", "8시간", "만 6년"],
      },
      {
        label: "농진청 청년농업인 지원정책",
        url: "https://www.rda.go.kr/young/content/custom0201.do",
        covers: ["eligibility", "supportAmount", "obligations", "steps"],
        mustContain: ["청년농업인", "영농정착", "3억"],
      },
      {
        label: "그린대로 정책자금 — 귀농 농업창업 및 주택구입 지원사업",
        url: "https://www.greendaero.go.kr/svc/rfph/cpif/front/frtHome.do",
        covers: ["steps", "applicationPeriod"],
        mustContain: ["귀농농업창업자금", "5년 거치 10년", "상·하반기 2회", "선정단계"],
      },
    ],
    lastVerified: "2026-08-29",
  },

  /* ═══════════════════════════════════════════
     2. 청년창업농 지원사업
     ═══════════════════════════════════════════ */
  {
    id: "youth-startup",
    name: "청년창업농 영농정착 지원사업",
    shortName: "청년창업농",
    agency: "농림축산식품부",
    icon: UserCheck,
    summary:
      `만 ${YOUTH_SETTLEMENT.ageRange.value[0]}~${YOUTH_SETTLEMENT.ageRange.value[1]}세 청년이 새롭게 농업에 진입할 수 있도록 영농 정착금(${POLICY_TEXT.youthMonthlyMax})을 최대 3년간 지원해요. 2026년부터 선발 규모는 시·도, 시·군별로 자체 수립하며, 청년농업희망카드(바우처)로 지급돼요.`,
    targetAudience: "만 18~39세, 영농 경력이 없거나 3년 이하인 청년",
    supportAmount: `${POLICY_TEXT.youthMonthlyMax} (최대 3년, 매년 감액)`,
    supportType: "보조금",
    eligibility: [
      {
        label: "연령 조건",
        detail: "만 18세 이상 ~ 39세 이하 (사업 시행연도 기준, 2026년은 1986~2008년생)",
        required: true,
      },
      {
        label: "영농 경력",
        detail: "영농에 종사한 경력이 없거나 3년 이하 (예정자도 신청 가능)",
        required: true,
      },
      {
        label: "병역 요건",
        detail: "병역필 또는 면제자 (면접 심사 전일 기준)",
        required: true,
      },
      {
        label: "영농 교육 이수",
        detail: `신청 자격은 아니에요 — 농고·농대 미졸업자는 2022년 이후 농업교육 이수 시간이 서류평가 배점(10점)에 반영되고, ${YOUTH_SETTLEMENT.educationFullScoreHours.value}시간 이상이면 만점`,
        required: false,
      },
      {
        label: "농업경영체 등록",
        detail: "신청 시점 필수 아님 — 독립경영 예정자는 선정 후 다음 해 3월 31일까지 경영주 등록",
        required: false,
      },
      {
        label: "경영 계획서",
        detail: "5개년 영농(창농) 계획서 제출",
        required: true,
      },
      {
        label: "소득 기준 (배제 요건)",
        detail: "본인 세대 건강보험료가 중위소득 140%(4인 기준) 초과 시 신청 불가 — 2026년 기준 직장가입자 327,091원·지역가입자 284,606원",
        required: true,
      },
      {
        label: "농업 관련 학위",
        detail: "농고·농대 졸업자는 교육 시간 대신 졸업 여부로 서류평가",
        required: false,
      },
    ],
    applicationPeriod: {
      typical: "전년도 11~12월 접수, 익년 1월 선발 (지자체별 2차 모집 별도)",
      frequency: "연 1~2회",
    },
    steps: [
      {
        order: 1,
        title: "자격 요건 확인",
        description:
          "연령, 영농 경력, 병역, 거주지 4가지 신청 자격과 건강보험료 소득 배제 기준을 확인해요. 부모 농장을 이어받은 경우에도 독립 경영 인정 조건이 있어요.",
        duration: "수시",
        tips: [
          "연령은 사업 시행 연도 기준이에요 (2026년은 1986~2008년생)",
          "부모 명의 농업경영체에서 독립해야 해요",
          "건강보험료 기준액은 매년 바뀌니 최신 시행지침을 확인하세요",
        ],
      },
      {
        order: 2,
        title: "교육 이수 및 경영 계획 수립",
        description:
          `5개년 영농(창농) 계획서를 작성해요. 농고·농대를 나오지 않았다면 농업교육 이수 시간이 서류평가에 반영되니(${YOUTH_SETTLEMENT.educationFullScoreHours.value}시간 이상 만점) 미리 채워두면 유리해요.`,
        duration: "2~6개월",
        tips: [
          "농업 마이스터대학, 농업기술센터 교육 모두 인정",
          "경영 계획서에는 작물 선택 이유, 매출 목표, 투자 계획을 구체적으로",
          "멘토 매칭을 위한 희망 분야도 미리 정리하세요",
        ],
      },
      {
        order: 3,
        title: "신청서 접수",
        description:
          `${YOUTH_SETTLEMENT.applyChannel.value}으로 신청해요(2026년 대상 1차는 당시 시스템 Agrix로 받았어요). 방문 접수는 받지 않아요. 독립경영 예정자는 영농 기반을 마련할 시·군에 신청해요.`,
        duration: "공고 후 2~3주",
        documents: [
          "사업 신청서 (소정 양식)",
          "영농(창농) 계획서 (5개년)",
          "농업교육 이수 확인서 (농고·농대 미졸업자, 배점용)",
          "농업경영체 등록 확인서 (기 등록자)",
          "건강보험납부확인서 또는 지역보험료부과내역 + 건강보험자격확인서 (본인 세대)",
          "가족관계증명서 (배우자 내역)",
          "주민등록등본",
          "졸업증명서 (농업계 학교 해당 시)",
          "건강보험자격득실확인서",
        ],
      },
      {
        order: 4,
        title: "심사 (서류 + 면접)",
        description:
          "1차 서류 심사 후 2차 면접 심사를 진행해요. 영농 의지, 경영 계획의 실현 가능성, 지역 정착 의지가 주요 평가 항목이에요.",
        duration: "1~2개월",
        tips: [
          "면접에서는 '왜 농업인가'에 대한 명확한 비전이 중요",
          "경영 계획의 숫자(매출, 비용)를 구체적으로 설명할 수 있어야 해요",
          "지역 농업 현황을 미리 조사해가면 좋은 인상을 줘요",
        ],
      },
      {
        order: 5,
        title: "선정 및 정착금 지급",
        description:
          `선정 후 청년농업희망카드(바우처)로 매월 정착금이 지급돼요. ${POLICY_TEXT.youthMonthly}으로 해마다 줄어요.`,
        duration: "최대 3년",
        tips: [
          "분기별 영농 활동 보고서를 제출해야 해요",
          "멘토와 정기적으로 상담하며 경영 역량을 강화하세요",
          "중도 포기 시 지급된 정착금 일부 반환 가능성 있어요",
        ],
      },
    ],
    requiredDocuments: [
      "사업 신청서 (소정 양식)",
      "영농(창농) 계획서 (5개년)",
      "농업교육 이수 확인서 (농고·농대 미졸업자, 배점용)",
      "농업경영체 등록 확인서 (기 등록자)",
      "주민등록등본",
      "건강보험납부확인서 또는 지역보험료부과내역 + 건강보험자격확인서 (본인 세대)",
      "가족관계증명서 (배우자 내역)",
      "졸업증명서 (농업계 학교 해당 시)",
      "건강보험자격득실확인서",
    ],
    obligations: [
      "독립경영 이행: 다음 연도 3월 31일까지 경영주 등록",
      "경영장부 다음 달 25일까지 전월 기록 온라인 제출",
      "농업재해보험 의무 가입 · 의무자조금은 지급 기간의 80% 이상 가입 유지",
      "의무교육 과정 이수 (미이수 시 2개월 지급 중단)",
      "전업적 독립영농 유지 (상근직·학업 병행 불가)",
      "지급 완료 후 동일 기간 영농 종사 의무",
      "서류 거짓 작성 시 전액 환수 및 자격 박탈",
    ],
    caution:
      "청년창업농은 '독립 경영'이 핵심 조건이에요. 부모 농장에서 근무하더라도 별도 경영체를 등록해야 하며, 이중 취업(농업 외 정규직)은 지원 대상에서 제외될 수 있어요.",
    relatedLinks: [
      { label: "작물 추천받기", href: "/match" },
      { label: "작물 정보", href: "/crops" },
      { label: "귀농 5단계 가이드", href: "/guide" },
      {
        label: "청년농 탄탄대로",
        href: "https://youngfarmer.greendaero.go.kr",
        external: true,
      },
    ],
    sources: [
      {
        label: "찾기쉬운 생활법령 — 청년후계농 지원",
        url: "https://www.easylaw.go.kr/CSP/csp1/lifeLawDetail/getLifeLawDetail.do?csmfldSeq=1765&csmfldClsfSeq=6&itrfldNo=3&itritmNo=4&itrrlNo=2",
        covers: ["eligibility", "obligations", "supportAmount"],
        mustContain: ["청년후계농", "영농정착", "110만원"],
      },
      {
        label: "서울시 2026 청년농업인 선발 공고",
        url: "https://agro.seoul.go.kr/archives/54938",
        covers: ["eligibility", "applicationPeriod", "requiredDocuments"],
        mustContain: ["영농정착지원사업", "청년농업인", "영농경력"],
      },
      {
        label: "농림축산식품부 2026년 영농정착지원사업 시행지침(2차)",
        url: "https://www.mafra.go.kr/bbs/home/791/577920/artclView.do",
        covers: ["eligibility", "applicationPeriod", "requiredDocuments", "obligations", "supportAmount"],
        mustContain: ["청년농업인", "영농정착지원사업", "시행지침", "2026"],
      },
      {
        label: "찾기쉬운 생활법령 — 청년후계농 선발",
        url: "https://www.easylaw.go.kr/CSP/csp1/lifeLawDetail/getLifeLawDetail.do?csmfldSeq=1765&csmfldClsfSeq=6&itrfldNo=3&itritmNo=4&itrrlNo=1",
        covers: ["eligibility"],
        mustContain: ["청년후계농", "선발"],
      },
    ],
    lastVerified: "2026-08-29",
  },

  /* ═══════════════════════════════════════════
     3. 농지은행 지원사업
     ═══════════════════════════════════════════ */
  {
    id: "farmland-bank",
    name: "농지은행 지원사업",
    shortName: "농지은행",
    agency: "한국농어촌공사",
    icon: Landmark,
    summary:
      "농지를 확보하기 어려운 정착자와 청년 농업인에게 임대수탁, 선임대후매도, 매매 등의 서비스를 제공해요. 농지를 맡기는 분이 농업인이면 위탁 수수료(연 임대료의 5%)가 면제되고, 2026년 7월부터 경영회생 환매 고정요율이 연 2.0%로 내렸어요.",
    targetAudience: "농업인, 정착자, 청년 농업인, 농업법인",
    supportAmount: "임대 표준임차료 기준 · 매매 연리 1% (최장 30년)",
    supportType: "현물",
    eligibility: [
      {
        label: "농업인 자격",
        detail: "농업경영체 등록자 또는 등록 예정자",
        required: true,
      },
      {
        label: "영농 의지",
        detail: "직접 농업에 종사할 의사가 있는 자",
        required: true,
      },
      {
        label: "거주 요건",
        detail: "농지 소재 시·군·구, 연접 시·군·구, 또는 농지에서 직선거리 30km 이내 거주",
        required: true,
      },
      {
        label: "청년 우대",
        detail: "만 39세 이하 청년농(청년창업형후계농·2030세대)은 선임대후매도 1순위",
        required: false,
      },
      {
        label: "정착자 우대",
        detail: "정착 교육 이수 후 5년 이내 정착자는 우선 배정",
        required: false,
      },
    ],
    applicationPeriod: {
      typical: "연중 수시 (농지 물량에 따라)",
      frequency: "수시",
    },
    steps: [
      {
        order: 1,
        title: "농지은행 포털 회원가입",
        description:
          "한국농어촌공사 농지은행 통합포털(fbo.or.kr)에 회원가입하고, 희망 지역·면적·작물 조건을 설정해요.",
        duration: "당일",
        tips: [
          "농지 알림 서비스를 등록하면 신규 농지 등록 시 알림을 받을 수 있어요",
          "여러 지역을 관심 지역으로 등록해두세요",
        ],
      },
      {
        order: 2,
        title: "농지 탐색 및 현장 확인",
        description:
          "포털에서 임대·매매 가능 농지를 검색하고, 관심 농지가 있으면 현장을 직접 방문하여 토질, 수리 시설, 접근성 등을 확인해요.",
        duration: "1~4주",
        tips: [
          "토양 정보는 흙토람(soil.rda.go.kr)에서 미리 확인 가능",
          "수리 시설(저수지, 관정)과 도로 접근성은 반드시 현장 확인",
          "인근 농업인에게 해당 필지의 이력을 확인하는 것도 좋아요",
        ],
      },
      {
        order: 3,
        title: "임대·매매 신청",
        description:
          "원하는 농지를 선택하여 임대 또는 매매 신청서를 제출해요. 한국농어촌공사 지사를 방문하거나 온라인으로 신청 가능해요.",
        duration: "1~2주",
        documents: [
          "농지 임대(매매) 신청서",
          "농업경영체 등록 확인서",
          "영농계획서 (해당 농지 기준)",
          "주민등록등본",
          "신분증 사본",
          "소득금액증명원 (매매 시)",
          "농지원부 사본 (보유 농지가 있는 경우)",
        ],
      },
      {
        order: 4,
        title: "자격 심사 및 계약",
        description:
          "농어촌공사에서 신청자 자격과 영농 계획을 심사한 후, 임대차 또는 매매 계약을 체결해요.",
        duration: "2~4주",
        tips: [
          "임대 기간은 보통 5년 단위이며 갱신 가능해요",
          "계약 전 임대료·매매가 조건을 꼼꼼히 비교하세요",
          "계약서에 시설물 설치 조건을 확인하세요",
        ],
      },
      {
        order: 5,
        title: "영농 시작 및 관리",
        description:
          "계약 완료 후 해당 농지에서 영농을 시작해요. 임대 농지는 계약 조건에 따라 관리 의무가 있어요.",
        duration: "계약 기간",
        tips: [
          "임대 농지의 형질 변경(타 용도 전용)은 금지돼요",
          "임대료는 매년 물가 변동에 따라 조정될 수 있어요",
        ],
      },
    ],
    requiredDocuments: [
      "농지 임대(매매) 신청서",
      "농업경영체 등록 확인서",
      "영농계획서 (해당 농지 기준)",
      "주민등록등본",
      "신분증 사본",
      "소득금액증명원 (매매 시)",
      "농지원부 사본 (보유 농지가 있는 경우)",
    ],
    obligations: [
      "임대 농지는 직접 영농 종사 의무 (위탁 경영 불가)",
      "농지의 형질 변경·전용 금지",
      "임대료 기한 내 납부",
      "계약 해지 시 원상 복구 의무",
      "매년 영농 현황 보고 (농어촌공사 요청 시)",
    ],
    caution:
      "농지은행의 농지는 물량이 한정적이므로 원하는 지역·규모의 농지가 바로 나오지 않을 수 있어요. 알림 서비스 등록 후 꾸준히 확인하세요. 또한 임대 농지에 영구 시설물을 설치하면 계약 해지 시 문제가 될 수 있어요.",
    relatedLinks: [
      { label: "지역 비교하기", href: "/regions" },
      { label: "지원사업 검색", href: "/programs" },
      {
        label: "농지은행 포털",
        href: "https://www.fbo.or.kr",
        external: true,
      },
    ],
    subPrograms: [
      {
        name: "농지임대수탁사업",
        target: "직접 경작이 어려운 농지 소유자 → 경작 희망자에게 임대",
        support: "표준임차료 기준, 5~10년 임대 · 위탁 수수료는 연 임대료의 5% (위탁자가 농업인이면 면제, 10년 이상 위탁 시 25% 감면)",
        conditions: [
          "위탁자는 농업인·비농업인·농업법인 모두 가능 (수수료 면제는 농업인만)",
          "1996.1.1 이후 취득 농지는 3년 이상 소유 (그 이전 취득분은 기간 요건 없음)",
          "임차인은 직접 경작 의무",
        ],
      },
      {
        name: "선임대후매도사업",
        target: "39세 이하 청년 농업인 대상, 희망 농지를 공사가 매입 후 임대",
        support: "10~30년 임대, 원리금 상환 완료 시 소유권 이전 (보증금리 1% 고정)",
        conditions: [
          "39세 이하 청년농",
          "지원 한도는 농지매매사업 한도에 합산 (청년창업형후계농 1.5ha·2030세대 진입 1ha 등 유형별 상이)",
          "표준임차료 50~100%",
        ],
      },
      {
        name: "경영회생농지 매입사업",
        target: "경영 곤란 농가 농지를 공사가 매입 후 장기 임대",
        support: "감정평가액 기준 매입, 기본 7년 + 1회 3년 연장 최대 10년 임대 + 환매권 (2026.7.1부터 환매 고정요율 연 3.0% → 2.0%)",
        conditions: [
          "부채·재해로 경영 곤란 농업인",
          "임대 기간 중 언제든 환매 가능",
          "지원 한도 농업인 15억 원 · 농업법인 20억 원",
        ],
      },
      {
        name: "농지매매사업",
        target: "영농규모 확대 희망 농업인·농업법인에게 농지 매도",
        support: "매입자금 최장 30년 상환 (연리 1%), 2년 거치 가능",
        conditions: [
          "매수자: 농업경영체 등록 필수",
          "매도자: 이농인·은퇴농 등",
          "상환 기간은 연령에 따라 11~30년 (75세 − 지원 당시 연령)",
        ],
      },
    ],
    sources: [
      {
        label: "농지은행 통합포털",
        url: "https://www.fbo.or.kr",
        covers: ["subPrograms", "supportAmount", "eligibility"],
        mustContain: ["농지은행", "임대수탁", "경영회생"],
      },
      {
        label: "농지은행 사업안내 — 농지 빌려주기 (임대수탁)",
        url: "https://www.fbo.or.kr/contents/Contents.do?menuId=0500100020",
        covers: ["subPrograms", "obligations"],
        mustContain: ["연간 임대차료의 5%", "위탁자가 농업인일 경우", "5년이상 10년이하"],
      },
      {
        label: "농지은행 사업안내 — 농지 팔기 (경영회생·농지매매)",
        url: "https://www.fbo.or.kr/contents/Contents.do?menuId=0500100010",
        covers: ["subPrograms", "supportAmount"],
        mustContain: ["경영회생", "환매", "15억"],
      },
      {
        label: "농지은행 사업안내 — 농지 구매 (선임대후매도)",
        url: "https://www.fbo.or.kr/contents/Contents.do?menuId=0500100030",
        covers: ["subPrograms", "supportAmount", "eligibility"],
        mustContain: ["선임대후매도", "39세", "10년~30년"],
      },
      {
        label: "농지은행 공지 — 2026.7.1 개정 업무지침 (첨부 HWP)",
        url: "https://www.fbo.or.kr/info/bbs/NoticeView.do?menuId=080010&schNtceClsfCd=B01010100&ntceMngid=202600000433",
        covers: ["subPrograms"],
        mustContain: ["업무지침", "경영회생"],
      },
    ],
    lastVerified: "2026-08-29",
  },

  /* ═══════════════════════════════════════════
     4. 귀산촌 자금
     ═══════════════════════════════════════════ */
  {
    id: "forest-village",
    name: "귀산촌 창업 지원자금",
    shortName: "귀산촌",
    agency: "산림청 · 산림조합중앙회",
    icon: TreePine,
    summary:
      "산촌 지역으로 이주하여 산림 자원을 활용한 창업을 하려는 분에게 창업 자금과 주거 지원을 제공해요. 임산물 재배, 산촌 체험, 목재 가공 등이 대상이에요.",
    targetAudience: "산촌 이주 후 산림 자원 활용 창업 희망자",
    supportAmount: `창업자금 세대당 최대 ${formatManwon(FOREST_VILLAGE_LOAN.startupMaxManwon.value)} + 주택구입 세대당 최대 ${formatManwon(FOREST_VILLAGE_LOAN.housingMaxManwon.value)} (융자, ${FOREST_VILLAGE_LOAN.interestRate.value}, ${FOREST_VILLAGE_LOAN.repayment.value})`,
    supportType: "융자",
    eligibility: [
      {
        label: "산촌 전입",
        detail: "산림기본법상 산촌(전국 108개 시·군 468개 읍·면) 전입 후 만 5년 미경과",
        required: true,
      },
      {
        label: "전입 전 거주",
        detail: "산촌으로 이주하기 전 산촌 외 지역에서 1년 이상 거주",
        required: true,
      },
      {
        label: "귀산촌 교육 이수",
        detail: `귀산촌·귀농귀촌 등 인정 교육 5년 이내 ${FOREST_VILLAGE_LOAN.educationHours.value}시간 이상 이수 (주택구입·목조주택 신축 자금은 교육 불필요)`,
        required: true,
      },
      {
        label: "창업 계획서",
        detail: "사업계획서 제출 (신청 서류 — 자격 요건은 아님)",
        required: false,
      },
      {
        label: "임업경영체 등록",
        detail: "임업경영체 등록 또는 등록 예정 (권장 — 산림청 지원자격 3종에는 없음)",
        required: false,
      },
      {
        label: "산림 관련 자격",
        detail: "관련 자격증 보유 시 가산점 부여 (산림기사 등)",
        required: false,
      },
    ],
    applicationPeriod: {
      typical: "상반기 2~3월 · 하반기 6~7월",
      frequency: "연 2회",
    },
    steps: [
      {
        order: 1,
        title: "귀산촌 교육 이수",
        description:
          "산림청·농림축산식품부(농정원 포함)·농촌진흥청·지자체가 인정하는 귀산촌·귀농귀촌 교육을 5년 이내 60시간 이상 이수해요.",
        duration: "1~3개월",
        tips: [
          "한국임업진흥원 산림일자리발전소에서 교육 정보 확인",
          "산림복합경영, 임산물 가공 관련 교육 추천",
          "교육 이수증은 5년간 유효해요",
        ],
      },
      {
        order: 2,
        title: "산촌 지역 선정 및 전입",
        description:
          "산림기본법상 산촌으로 지정된 읍·면을 탐색하고 전입해요. 산림청 통합자료실 「전국 산촌 읍·면 현황」 PDF에서 해당 읍·면인지 확인할 수 있어요.",
        duration: "1~2개월",
        tips: [
          "산촌은 전국 108개 시·군 468개 읍·면이에요 (2024년 산촌기초조사 기준)",
          "지역 선택 시 임산물 생산 여건과 교통 접근성을 고려하세요",
          "지자체 귀산촌 추가 지원이 있는 지역을 우선 검토하세요",
        ],
      },
      {
        order: 3,
        title: "창업 계획 수립 및 신청",
        description:
          "사업계획서를 작성하고, 귀산촌 예정지 관할 지역 산림조합에 신청해요. 신청 전 산림조합에서 신용·담보 사전 조회를 받아 두면 좋아요.",
        duration: "공고 후 3~4주",
        documents: [
          "지원 신청서 (소정 양식)",
          "귀산촌 교육 이수 확인서 (60시간 이상)",
          "창업 사업 계획서 (산림 자원 활용)",
          "임업경영체 등록 확인서 (또는 등록 예정 확인서)",
          "주민등록등본 (산촌 읍·면 전입 확인)",
          "소득금액증명원",
          "산림(임야) 소유 또는 이용 계획 증빙",
          "관련 자격증 사본 (해당 시)",
        ],
      },
      {
        order: 4,
        title: "심사 및 선정",
        description:
          "지역 산림조합이 서류·현장 심사를 하고 융자 심의회를 거쳐 대상자를 확정 통지해요. 사업계획의 실현 가능성과 상환 능력이 핵심이에요.",
        duration: "1~2개월",
        tips: [
          "6차 산업화(생산+가공+체험)를 결합한 계획이 높은 점수를 받아요",
          "지역 주민과 협업 계획이 있으면 가산점",
        ],
      },
      {
        order: 5,
        title: "자금 지급 및 창업",
        description:
          "선정 후 융자금이 지급되며, 계획서에 따라 창업을 진행해요. 사후 관리로 정기 점검을 받아요.",
        duration: "최대 5년 (상환 기간)",
        tips: [
          "자금 용도: 시설비, 운영비, 장비 구입 등",
          "용도 외 사용 적발 시 즉시 회수 및 제재",
          `${FOREST_VILLAGE_LOAN.repayment.value}이에요 (${FOREST_VILLAGE_LOAN.interestRate.value})`,
        ],
      },
    ],
    requiredDocuments: [
      "지원 신청서 (소정 양식)",
      "귀산촌 교육 이수 확인서 (60시간 이상)",
      "창업 사업 계획서 (산림 자원 활용)",
      "임업경영체 등록 확인서 (또는 등록 예정 확인서)",
      "주민등록등본 (산촌 읍·면 전입 확인)",
      "소득금액증명원",
      "산림(임야) 소유 또는 이용 계획 증빙",
      "관련 자격증 사본 (해당 시)",
    ],
    obligations: [
      "선정 후 5년 이상 산촌 지역 거주 및 영농(임업) 의무",
      "창업 자금은 계획서 상 용도에만 사용",
      "연 1회 이상 경영 실적 보고",
            "5년 거치 후 10년간 융자금 분할 상환",
      "사업 중단 시 잔여 융자금 즉시 상환",
    ],
    caution:
      "귀산촌 자금은 융자(대출)이므로 반드시 상환해야 해요. 무상 지원금이 아님에 유의하세요. 또한 산림기본법상 산촌 읍·면이 아닌 곳으로 전입하면 대상이 아니니, 산림청 「전국 산촌 읍·면 현황」에서 먼저 확인하세요. (‘산촌진흥지역’은 시·도지사가 별도 지정하는 다른 개념이에요)",
    relatedLinks: [
      { label: "지역 비교하기", href: "/regions" },
      { label: "지원사업 검색", href: "/programs" },
      {
        label: "산림청 귀산촌 안내",
        href: "https://www.forest.go.kr/kfsweb/kfi/kfs/cms/cmsView.do?cmsId=FC_000434&mn=AR02_06_02_02",
        external: true,
      },
      {
        label: "한국임업진흥원",
        href: "https://www.kofpi.or.kr",
        external: true,
      },
    ],
    sources: [
      {
        label: "산림청 산촌/귀산촌 지원사업",
        url: "https://www.forest.go.kr/kfsweb/kfi/kfs/cms/cmsView.do?cmsId=FC_000434&mn=AR02_06_02_02",
        covers: ["eligibility", "supportAmount", "steps"],
        mustContain: ["귀산촌", "3억원 이내", "75백만원", "60시간", "5년 거치 10년"],
      },
      {
        label: "정부24 산림사업종합자금",
        url: "https://www.gov.kr/portal/service/serviceInfo/SD0000010823",
        covers: ["supportAmount", "obligations", "steps"],
        mustContain: ["산림사업종합자금", "2.0%", "산림조합"],
      },
      {
        label: "산림청 — 산촌이란? (산림기본법상 정의·현황)",
        url: "https://www.forest.go.kr/kfsweb/kfi/kfs/cms/cmsView.do?cmsId=FC_001180&mn=AR02_06_01_01",
        covers: ["eligibility"],
        mustContain: ["산림기본법", "468"],
      },
    ],
    lastVerified: "2026-08-29",
  },

  /* ═══════════════════════════════════════════
     5. 스마트팜 지원사업
     ═══════════════════════════════════════════ */
  {
    id: "smart-farm",
    name: "스마트팜 종합 지원사업",
    shortName: "스마트팜",
    agency: "농림축산식품부 · 한국농업기술진흥원(KOAT)",
    icon: Monitor,
    summary:
      `ICT 기술(센서, 자동제어, 데이터 분석)을 활용한 온실·축사 등 스마트 농업 창업을 지원해요. 청년창업보육센터(20개월 무료 과정), 스마트팜 종합자금(시설자금 ${SMARTFARM_FUND.facilityRate.value} 고정 융자, 청년 ${POLICY_TEXT.smartfarmYouthMax} 한도), 혁신밸리 임대형 스마트팜 입주 등 단계별 지원이 제공돼요.`,
    targetAudience: "스마트팜 창업 희망자 · 기존 농업인(시설 전환) · 청년 농업인",
    supportAmount: `종합자금 융자 시설 ${SMARTFARM_FUND.facilityRate.value}·운전 ${SMARTFARM_FUND.workingRate.value} 고정 (청년 ${POLICY_TEXT.smartfarmYouthMax} · 일반 ${POLICY_TEXT.smartfarmGeneralMax} 한도), 청년보육 20개월 무상 교육`,
    supportType: "혼합",
    eligibility: [
      {
        label: "농업경영체 등록",
        detail: "농업경영체 등록 완료 또는 등록 예정자",
        required: true,
      },
      {
        label: "스마트팜 교육 이수",
        detail: "스마트팜 관련 교육 이수 (청년보육센터 또는 농업기술센터)",
        required: true,
      },
      {
        label: "사업 계획서",
        detail: "스마트팜 도입·창업 사업 계획서 제출",
        required: true,
      },
      {
        label: "시설 기준 충족",
        detail: "ICT 설비 설치 가능한 온실·축사 보유 또는 확보 계획",
        required: true,
      },
      {
        label: "청년 우대 (보육센터)",
        detail: "만 18~39세 청년은 보육센터 20개월 무상 과정 지원 가능",
        required: false,
      },
      {
        label: "ICT 관련 역량",
        detail: "ICT·데이터 관련 자격증 또는 경력 보유 시 가산점",
        required: false,
      },
    ],
    applicationPeriod: {
      typical: "청년보육: 연 1회 (4~5월 모집, 9월 개강) · 종합자금: NH농협은행 상시 상담",
      frequency: "청년보육 연 1회",
    },
    steps: [
      {
        order: 1,
        title: "스마트팜 교육 이수",
        description:
          "농업기술센터, 스마트팜코리아 포털(smartfarmkorea.net) 등에서 스마트팜 기초·심화 교육을 이수해요. 청년(만 18~39세)은 청년창업보육센터 20개월 과정에 지원할 수 있어요.",
        duration: "기초 1~3개월 / 보육센터 20개월",
        tips: [
          "청년보육센터는 교육비 전액 국비 지원(무료) + 조건 충족 시 실습비 월 70만 원·재료비 연 360만 원 한도 지원",
          "입문(2개월) + 교육형 실습(6개월) + 경영형 실습(12개월)으로 구성",
          "smartfarmkorea.net에서 교육 일정과 신청 가능",
        ],
      },
      {
        order: 2,
        title: "창업 계획 수립",
        description:
          "재배 작물, 온실 규모, ICT 설비 구성, 투자 계획 등을 포함한 스마트팜 창업 계획서를 작성해요.",
        duration: "1~2개월",
        tips: [
          "데이터 기반 생산 관리 계획을 구체적으로 작성하세요",
          "에너지 절감, 생산성 향상 목표를 수치로 제시하면 유리",
          "혁신밸리 입주를 병행하면 멘토링과 시설 지원이 추가돼요",
        ],
      },
      {
        order: 3,
        title: "지원사업 신청",
        description:
          "스마트팜코리아(smartfarmkorea.net) 또는 관할 시·군·구 농업 부서에 사업 계획서와 서류를 제출해요.",
        duration: "공고 후 2~4주",
        documents: [
          "사업 신청서 (소정 양식)",
          "스마트팜 도입 사업 계획서",
          "농업경영체 등록 확인서",
          "주민등록등본",
          "온실·축사 소유 또는 임대차 계약서",
          "ICT 설비 견적서 (설치 업체 발행)",
          "소득금액증명원",
          "교육 이수 확인서",
        ],
        tips: [
          "ICT 설비 견적은 정부 인증 업체에서 받아야 해요",
          "기존 시설 전환도 지원 대상 — 신축이 아니어도 신청 가능",
        ],
      },
      {
        order: 4,
        title: "심사 및 선정",
        description:
          "서류 심사와 현장 확인을 거쳐 최종 선정돼요. ICT 도입 계획의 구체성, 생산성 향상 기대치, 사후 관리 역량이 핵심 평가 항목이에요.",
        duration: "1~2개월",
        tips: [
          "데이터 활용 계획(센서 모니터링, 자동 제어)이 구체적일수록 유리",
          "기존 영농 경험 + ICT 결합 계획이 높은 점수를 받아요",
        ],
      },
      {
        order: 5,
        title: "시설 설치 및 운영",
        description:
          "종합자금 대출이 실행되면 ICT 설비를 설치해요. 설치 완료 후 정기 점검과 성과 보고 의무가 있어요.",
        duration: "설치 3~6개월, 운영 지속",
        tips: [
          "설비 견적·설치 계획은 대출 심사 전에 준비해요",
          "설치 후 최소 5년간 목적 외 사용·매각 불가",
          "데이터 수집·분석 결과를 농업기술센터와 공유해야 해요",
        ],
      },
    ],
    requiredDocuments: [
      "사업 신청서 (소정 양식)",
      "스마트팜 도입 사업 계획서",
      "농업경영체 등록 확인서",
      "주민등록등본",
      "온실·축사 소유 또는 임대차 계약서",
      "ICT 설비 견적서 (정부 인증 업체)",
      "소득금액증명원",
      "교육 이수 확인서",
      "관련 자격증 사본 (해당 시)",
    ],
    obligations: [
      "ICT 설비 설치 후 최소 5년간 목적 외 사용·매각 금지",
      "연 1회 이상 운영 성과 보고 (생산량, 에너지 절감 등)",
      "데이터 수집·분석 결과 농업기술센터 공유",
      "정부 인증 설비 유지·관리 의무",
      "융자금 목적 외 사용 시 회수",
      // 10/16 2차 QA: 종전 '거치 기간(2~3년) 후 분할 상환'은 개보수자금 조건만이었다 — 시설자금은 5년 거치 20년
      `융자금 상환 — ${POLICY_TEXT.smartfarmRepayment}`,
    ],
    caution:
      `스마트팜 종합자금은 보조금이 아니라 100% 융자예요 (${POLICY_TEXT.smartfarmRates}, NH농협은행 취급). 지자체별 스마트팜 보조사업은 별도 공고로 운영되니 보조율·품목·신청 자격은 해당 연도 공고문을 확인하세요.`,
    relatedLinks: [
      { label: "지원사업 검색", href: "/programs" },
      { label: "작물 정보", href: "/crops" },
      {
        label: "스마트팜코리아",
        href: "https://www.smartfarmkorea.net",
        external: true,
      },
      {
        label: "한국농업기술진흥원 스마트농업",
        href: "https://www.koat.or.kr/business/digital.do",
        external: true,
      },
    ],
    subPrograms: [
      {
        name: "청년창업보육센터",
        target: "만 18~39세 스마트팜 창업 희망 청년",
        support: "20개월 무상 교육·실습 (입문 2개월 180시간 + 교육형 실습 6개월 480시간 + 경영형 실습 12개월 960시간), 교육비 전액 국비 지원",
        conditions: [
          "만 18~39세",
          "농업 경력 무관 (비전공자 가능)",
          "접수 → 적격심사 → 서류심사 → 면접심사 → 최종 발표",
          "이수시간·출석률·과제 등 교육 의무 위반 시 자격 박탈",
        ],
      },
      {
        name: "스마트팜 종합자금",
        target: "스마트팜 시설을 신규 설치하거나 기존 시설을 전환하려는 농업인",
        support: `100% 융자 — ${POLICY_TEXT.smartfarmRates}, 청년 ${POLICY_TEXT.smartfarmYouthMax}/일반 ${POLICY_TEXT.smartfarmGeneralMax} 한도 (NH농협은행)`,
        conditions: [
          "농업경영체 등록",
          "ICT 설비 정부 인증 업체 이용",
          "설치 후 5년 이상 유지 의무",
        ],
      },
      {
        name: "스마트팜 혁신밸리 입주",
        target: "보육센터 수료생 또는 스마트팜 창업 농업인",
        support: "보육센터 수료생에게 혁신밸리 내 임대형 스마트팜 입주 자격 (지자체별 공고, 매년 10명 내외) + 멘토링",
        conditions: [
          "전북 김제·경남 밀양·전남 고흥·경북 상주 4개소",
          "입주 공모 선발",
          "창업형·기업형 입주 구분",
        ],
      },
    ],
    sources: [
      {
        label: "스마트팜코리아 — 청년창업 보육센터 모집",
        url: "https://www.smartfarmkorea.net/edu/pnbsns/all.do?menuId=M11020201",
        covers: ["eligibility", "steps", "applicationPeriod", "subPrograms"],
        mustContain: ["청년창업", "보육센터", "모집기간"],
      },
      {
        label: "스마트팜코리아 — 스마트팜 종합자금",
        url: "https://www.smartfarmkorea.net/contents/view.do?menuId=M1102010103",
        covers: ["supportAmount", "subPrograms"],
        mustContain: ["스마트팜 종합자금", "30억원", "연 1.0%", "농협은행"],
      },
      {
        label: "스마트팜코리아 — 2026 스마트팜 보조사업 목록",
        url: "https://www.smartfarmkorea.net/charge/supBusinessList.do?menuId=M11020301",
        covers: ["subPrograms"],
        mustContain: ["임대형 스마트팜", "신청자격"],
      },
      {
        label: "한국농업기술진흥원 — 스마트농업 (보육센터 주관)",
        url: "https://www.koat.or.kr/business/digital.do",
        covers: ["subPrograms"],
        mustContain: ["스마트팜 청년창업 보육센터"],
      },
    ],
    lastVerified: "2026-08-29",
  },
];
