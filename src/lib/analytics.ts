// ---------------------------------------------------------------------------
// GA4 Custom Event Tracking
// ---------------------------------------------------------------------------

type GtagEvent = {
  action: string;
  category: string;
  label?: string;
  value?: number;
};

/**
 * GA4 커스텀 이벤트 전송.
 * SSR 환경에서 안전하게 동작하도록 window / gtag 존재 여부를 확인한다.
 */
export function trackEvent({ action, category, label, value }: GtagEvent) {
  if (typeof window !== "undefined" && typeof window.gtag === "function") {
    window.gtag("event", action, {
      event_category: category,
      event_label: label,
      value: value,
    });
  }
}

// ---------------------------------------------------------------------------
// Pre-defined event helpers
// ---------------------------------------------------------------------------

export const analytics = {
  // -- Search --
  search: (query: string) =>
    trackEvent({ action: "search", category: "engagement", label: query }),
  /**
   * 검색 결과 카드 클릭 (2026-09-26, SearchResultTracker 위임) — label `<type>:<순위>`.
   *
   * 검색어는 싣지 않는다. 결과 화면 개편의 판정 축은 "어느 타입이 몇 번째에서 눌리는가"이고,
   * 검색어는 `search` 이벤트·search_logs 에 이미 있어서 label 을 길게 만들 이유가 없다.
   */
  searchResultClick: (typeAndRank: string) =>
    trackEvent({ action: "search_result_click", category: "search", label: typeAndRank }),
  /**
   * 지역 결과 페이지 이동 (2026-09-27) — label·value 는 이동한 페이지 번호(1-based).
   *
   * 지역 섹션만 한 페이지 5행 + 페이지네이션이다. 2페이지 이후로 넘어가는 비율이 낮으면
   * 페이지 크기를 키우거나 묶음 단위 접기로 되돌릴 근거가 된다.
   */
  searchSectionPage: (type: string, page: number) =>
    trackEvent({ action: "search_section_page", category: "search", label: `${type}:${page}`, value: page }),
  // 결과 0건 검색어를 실재 작물로 자동 대체해 보여준 경우 (2026-09-23) — label "원검색어>대체어".
  // 2주 뒤 이 이벤트 대비 대체 작물 상세 page_view 로 기능 실효를 판정한다.
  searchFallbackShown: (query: string, term: string) =>
    trackEvent({ action: "search_fallback_shown", category: "engagement", label: `${query}>${term}` }),

  // -- Assessment --
  assessStart: () =>
    trackEvent({ action: "assess_start", category: "assessment" }),
  assessComplete: (tier: string, score: number) =>
    trackEvent({
      action: "assess_complete",
      category: "assessment",
      label: tier,
      value: score,
    }),

  // -- Assessment step view --
  assessStepView: (stepNumber: number, questionId: string) =>
    trackEvent({
      action: "assess_step_view",
      category: "assessment",
      label: questionId,
      value: stepNumber,
    }),

  // -- Match wizard --
  matchStart: () =>
    trackEvent({ action: "match_start", category: "match" }),
  matchComplete: () =>
    trackEvent({ action: "match_complete", category: "match" }),
  matchStepView: (stepNumber: number, questionId: string) =>
    trackEvent({
      action: "match_step_view",
      category: "match",
      label: questionId,
      value: stepNumber,
    }),

  // -- Quick check (Phase 2c 2026-05-15) --
  quickCheckStart: () =>
    trackEvent({ action: "quick_check_start", category: "quick_check" }),
  quickCheckStepView: (stepNumber: number, questionId: string) =>
    trackEvent({
      action: "quick_check_step_view",
      category: "quick_check",
      label: questionId,
      value: stepNumber,
    }),
  quickCheckComplete: (personaId: string) =>
    trackEvent({
      action: "quick_check_complete",
      category: "quick_check",
      label: personaId,
    }),

  // -- Mode select (Phase 2c gateway 카드 3장 클릭) --
  modeSelectClicked: (mode: "quick" | "assess" | "match") =>
    trackEvent({
      action: "mode_select_clicked",
      category: "quick_check",
      label: mode,
    }),

  // -- Ranking wizard (/regions/ranking D2 2026-05-14, Sprint 2 2026-05-16 확장) --
  // Sprint 2: mode 3종(persona·dimension·custom) + sido step + 결과 상단 modeChip
  rankingWizardStart: () =>
    trackEvent({ action: "ranking_wizard_start", category: "ranking" }),
  rankingWizardStep: (mode: "persona" | "dimension" | "custom") =>
    trackEvent({
      action: "ranking_wizard_step",
      category: "ranking",
      label: mode,
    }),
  rankingWizardSido: (sido: string) =>
    trackEvent({
      action: "ranking_wizard_sido",
      category: "ranking",
      label: sido,
    }),
  rankingWizardComplete: (
    mode: "persona" | "dimension" | "custom",
    selection: string,
  ) =>
    trackEvent({
      action: "ranking_wizard_complete",
      category: "ranking",
      label: `${mode}:${selection}`,
    }),
  rankingModeChipClicked: (
    from: "persona" | "dimension" | "custom",
    to: "persona" | "dimension" | "custom" | "restart",
  ) =>
    trackEvent({
      action: "ranking_mode_chip_clicked",
      category: "ranking",
      label: `${from}->${to}`,
    }),

  // -- Share --
  share: (contentType: string, method: string) =>
    trackEvent({
      action: "share",
      category: "engagement",
      label: `${contentType}_${method}`,
    }),


  // -- External link (OutboundClickTracker 가 사이트 전역 a[href^=http] 외부 이동을 위임 수집, 2026-09-03) --
  // 상세 조회(region/crop/program_view)·cta_click 헬퍼는 호출처 0으로 9/3 삭제 — 조회는 page_view 가 대신한다.
  externalClick: (hostAndPath: string) =>
    trackEvent({ action: "external_click", category: "outbound", label: hostAndPath }),

  // -- Landing IA 계측 (2026-08-30, 회장 지시 "사용자 패턴 분석 후 랜딩 구조 변경") --
  // 하루 1~2건 규모의 검색·진단 로그로는 정보 구조를 판단할 수 없어, 섹션 단위 노출·클릭을 GA4에 쌓는다.
  // 4~8주 뒤 GA4 탐색(Explorations)에서 landing_section_view 도달률 → landing_cta_click 전환으로 순서 재편 근거를 만든다.
  /** 랜딩 섹션이 뷰포트 50% 이상 노출됐을 때 1회 (ScrollReveal trackId) */
  landingSectionView: (sectionId: string) =>
    trackEvent({ action: "landing_section_view", category: "landing", label: sectionId }),
  /** 랜딩 내 [data-track="section:target"] 클릭 (LandingClickTracker 위임) */
  landingCtaClick: (track: string) =>
    trackEvent({ action: "landing_cta_click", category: "landing", label: track }),
  /**
   * 랜딩 클릭 자리 (2026-10-19) — label `<data-track>#<섹션 안 자리>`, value 자리(1-based).
   *
   * 같은 문구라도 몇 번째 자리에서 눌렸는지를 남겨 섹션 안 배치를 판단한다(apple.com 홈의 위치 계측 차용).
   * `landing_cta_click` 라벨은 GA 추이 연속성 때문에 그대로 두고, 자리는 이 이벤트로만 싣는다.
   * 맞춤 측정기준 `event_label` 이 이미 있어 GA 콘솔 설정 없이 조회된다. 섹션 안 링크가 하나면 보내지 않는다.
   */
  landingClickSlot: (track: string, slot: number) =>
    trackEvent({ action: "landing_click_slot", category: "landing", label: `${track}#${slot}`, value: slot }),
  /**
   * 랜딩 "지금 열린 기회" 탭 전환 (programs | education | experience | festival) — 2026-09-30.
   *
   * 지원사업·교육·체험·행사를 한 섹션으로 묶으면서 `programs_tab_switch`(진행·예정 ↔ 상시·연중)를
   * 대체한다. 방문자가 어느 분야를 찾아보는지가 다음 섹션 순서·수집 우선순위의 근거가 된다.
   */
  discoverTabSwitch: (tab: string) =>
    trackEvent({ action: "landing_tab_switch", category: "landing", label: tab }),

  // -- 재배 캘린더 행 확장 (2026-08-30) — 어떤 작물을 펼쳐 보는지 = 인기 작물 신호 --
  // -- 진단 진입 (2026-09-16) --
  // 목록·상세 지면에서 /match 로 보내는 CTA. label 로 어느 지면이 도달을 만드는지 가른다.
  // 배경: 활성 622명 중 /match 도달 22명(3.5%)이 유일한 병목이고, 랜딩은 유입의 9.4%뿐이라
  // 랜딩 CTA만으로는 도달을 못 올린다. 지면별 기여를 재야 되돌릴지 넓힐지 판단할 수 있다.
  // 지면·진단 종류·행동만 기록한다. 경로·문항·응답이나 결과 ID는 보내지 않는다.
  diagnosisFlow: (
    from: string,
    mode: "quick" | "assess" | "match" | "all",
    stage: "view" | "click" | "first_answer" | "complete",
  ) => trackEvent({ action: "diagnosis_flow", category: "assessment", label: `${from}:${mode}:${stage}` }),
  assessEntryClick: (from: string) =>
    trackEvent({ action: "assess_entry_click", category: "conversion", label: from }),

  // -- 진단 결과 뒤 동선 (2026-10-20) --
  // 결과 화면(data-assess-result="<종류>") 안 링크 클릭. label "<종류>:<이동한 곳>" — region·crop·program·costs·next_assess·external.
  // 결과를 본 사람이 어디로 가는지 몰라 결과 화면 구성을 판단할 근거가 없었다.
  assessResultClick: (scope: string, target: string) =>
    trackEvent({ action: "assess_result_click", category: "assessment", label: `${scope}:${target}` }),
  // 이전 진단 목록에서 결과 다시 열기. label = 진단 종류
  assessResultReopen: (mode: string) =>
    trackEvent({ action: "assess_result_reopen", category: "assessment", label: mode }),

  // -- 커뮤니티 의견 (2026-09-17) --
  // 작성 UI 는 이미 항상 떠 있는데 45일간 1건뿐이었다. 실측해 보니 의견란이
  // 모바일에서 화면 7~9개 아래(문서 69~85% 지점)라 도달 자체가 거의 없다.
  // "안 쓴다"와 "못 본다"를 가르려면 노출과 진입을 따로 세야 한다.
  communityView: (targetType: string) =>
    trackEvent({ action: "community_view", category: "community", label: targetType }),
  communityJumpClick: (from: string) =>
    trackEvent({ action: "community_jump_click", category: "community", label: from }),

  // -- 지역 비교 (2026-09-16) --
  // /regions/compare 는 28일 60명으로 진단(22명)의 3배인데 계측이 0이었다.
  // M7 기준 재검토(진단 완료율 → 비교 완주율) 논의에 필요한 최소 신호.
  compareView: (tab: string, regionCount: number) =>
    trackEvent({ action: "compare_view", category: "compare", label: tab, value: regionCount }),
  compareRegionChange: (kind: "add" | "remove" | "change", regionCount: number) =>
    trackEvent({ action: "compare_region_change", category: "compare", label: kind, value: regionCount }),

  calendarRowExpand: (cropId: string) =>
    trackEvent({ action: "calendar_row_expand", category: "crops", label: cropId }),

  /**
   * 통합검색 오버레이·검색바 열림 (2026-09-29) — label = 열린 경로.
   * `shortcut`(⌘K/Ctrl+K) · `header_input`(768+ 작은 검색창) · `mobile_button`(<768 돋보기) · `search_page_bar`.
   * **닫힌 상태에서 열릴 때만** 1회 — 이미 열린 상태의 재입력·포커스 이동은 세지 않는다.
   * 단축키를 붙인 뒤 실제로 쓰이는지, 어느 입구가 주인지 가리는 것이 목적이다.
   */
  searchOverlayOpen: (method: string) =>
    trackEvent({ action: "search_overlay_open", category: "search", label: method }),

  programAlternativeClick: (kind: "category" | "supportType" | "region" | "all") =>
    trackEvent({ action: "program_alternative_click", category: "programs", label: kind }),

  // -- 지원사업 자격 셀프 체크 결과 (2026-09-27) --
  // label `pass` | `miss:<미확인 개수>`. 저장·전송이 없는 기능이라 여기 말고는 흔적이 남지 않는다.
  // "결과 보기"까지 가는 비율과 pass/miss 분포로, 자격 조건 파싱이 실제로 쓸 만한지 판정한다.
  programSelfCheckResult: (result: string) =>
    trackEvent({ action: "program_selfcheck_result", category: "programs", label: result }),
};
