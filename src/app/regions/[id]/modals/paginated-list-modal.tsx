"use client";

import { useEffect, useLayoutEffect, useRef, useState, useMemo, useCallback, type ReactNode } from "react";
import { MapPin } from "lucide-react";
import { IrangSearch as Search } from "@/components/ui/irang-search";
import { Icon } from "@/components/ui/icon";
import { DataSource } from "@/components/ui/data-source";
import s from "./modals.module.css";

/** 필터 옵션 */
export interface FilterOption {
  label: string;
  value: string;
}

/** PaginatedListModal에 넘길 Props (제네릭) */
export interface PaginatedListModalProps<T> {
  /** 지역 요약 텍스트에 들어갈 이름 */
  provinceShortName: string;
  /** 같은 지역의 초기 건수. 목록을 받아야 알 수 있으면 null */
  totalCount: number | null;
  onTotalCount?: (count: number) => void;
  /** API endpoint (예: "/api/medical-list") */
  endpoint: string;
  /** API 쿼리 파라미터 (page 제외) */
  params: Record<string, string>;
  /** 유형별 필터 옵션 배열 (첫 번째는 "전체"여야 함) */
  filters: readonly FilterOption[];
  /** 검색 placeholder 텍스트 */
  searchPlaceholder: string;
  /** 로딩 배너에 표시할 항목 명칭 (예: "의료기관", "학교") */
  itemLabel: string;
  /** "데이터가 많아..." 안내가 뜨는 임계값 */
  loadingThreshold?: number;
  /** 아이템 렌더 함수 */
  renderItem: (item: T, index: number) => ReactNode;
  /** 아이템 고유 키 추출 함수 */
  itemKey: (item: T, index: number) => string;
  /** 필터 매칭 함수: typeCount에서 해당 필터 value의 카운트를 계산 */
  filterMatchCount?: (
    typeCount: Record<string, number>,
    filterValue: string
  ) => number;
  /**
   * 항목 유형이 필터에 속하는가 — 목록 거르기와 칩 숫자가 같은 규칙을 쓴다.
   * 기본은 포함 매칭(`type.includes(value)`). 의료기관처럼 "병원"이 "종합병원"까지 잡으면 안 되는 경우 넘긴다.
   */
  matchesFilter?: (itemType: string, filterValue: string) => boolean;
  /** DataSource 출처 */
  dataSource: string;
  /** DataSource 부가 안내 */
  dataSourceNote?: string;
}

/** 기본 필터 규칙 — 유형 이름에 필터 값이 들어 있으면 */
function includesFilter(itemType: string, filterValue: string) {
  return itemType.includes(filterValue);
}

/** 네이버 지도 검색 URL */
function naverMapUrl(name: string) {
  return `https://map.naver.com/v5/search/${encodeURIComponent(name)}`;
}

/**
 * 페이지네이션 + 검색 + 필터 기능이 있는 리스트 모달 공통 컴포넌트.
 * MedicalModal, SchoolModal 등에서 래핑하여 사용합니다.
 */
export function PaginatedListModal<
  T extends { name: string; type: string; address: string },
>({
  provinceShortName,
  totalCount: initialTotal,
  onTotalCount,
  endpoint,
  params,
  filters,
  searchPlaceholder,
  itemLabel,
  loadingThreshold = 500,
  renderItem,
  itemKey,
  filterMatchCount,
  matchesFilter = includesFilter,
  dataSource,
  dataSourceNote = "항목을 누르면 네이버 지도에서 확인할 수 있어요",
}: PaginatedListModalProps<T>) {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [page, setPage] = useState(1);
  const [listTotal, setListTotal] = useState<number | null>(null);
  const [hasStalePage, setHasStalePage] = useState(false);
  const layoutRef = useRef("");
  const hadInitialTotal = useRef(initialTotal !== null);
  const totalCount = listTotal ?? initialTotal;
  const hasMore = listTotal !== null && items.length < listTotal;
  /** "다시 시도" 횟수 — 같은 page 를 다시 요청하는 트리거 (10/16 QA1 🟡-2) */
  const [retryCount, setRetryCount] = useState(0);

  // ── 검색 & 필터 상태 ──
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState("");

  const isInitialLoad = loading && page === 1;
  const isLoadingMore = loading && page > 1;

  // ── API 파라미터 직렬화 (의존성 안정화용) ──
  const paramString = useMemo(
    () =>
      Object.entries(params)
        .filter(([, v]) => v)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
        .join("&"),
    [params]
  );

  useEffect(() => {
    let cancelled = false;

    async function fetchList() {
      setLoading(true);
      try {
        const layout = page > 1 ? layoutRef.current : "";
        const url = `${endpoint}?${paramString}&page=${page}${layout}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error("Failed");
        const json = await res.json();
        if (!cancelled) {
          const count = typeof json.totalCount === "string" && /^\d+$/.test(json.totalCount)
            ? Number(json.totalCount)
            : json.totalCount;
          if (!Array.isArray(json.items) || !Number.isSafeInteger(count) || count < 0) {
            throw new Error("Invalid list response");
          }
          setItems((prev) => page === 1 ? json.items : [...prev, ...json.items]);
          setListTotal(count);
          setHasStalePage((prev) => (page > 1 && prev) || json.stale === true);
          if (page === 1) {
            layoutRef.current = json.layout === "districts" || json.layout === "province"
              ? `&layout=${json.layout}` : "";
            if (!hadInitialTotal.current || json.verified === true) onTotalCount?.(count);
          }
        }
      } catch {
        if (!cancelled) setError(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchList();
    return () => {
      cancelled = true;
    };
  }, [endpoint, paramString, page, retryCount, onTotalCount]);

  // 심평원·교육부 첫 호출이 끊기면(502) 창을 닫았다 다시 열어야만 재요청됐다 — 같은 쪽을 다시 받는다
  // ── 포커스 유지 (10/16 QA2) ──
  // "다시 시도"·"더 보기"는 누르는 순간 사라져(로딩 중 숨김) 포커스가 BODY(창 밖)로 떨어졌다.
  // 누를 때 "몇 번째 항목부터 새로 받는가"를 기억했다가, 받은 뒤 그 항목 링크로 포커스를 옮긴다.
  // 다시 실패하면 새로 나온 "다시 시도" 버튼으로.
  const listRef = useRef<HTMLDivElement>(null);
  const retryBtnRef = useRef<HTMLButtonElement>(null);
  const pendingFocusRef = useRef<number | null>(null);

  const handleRetry = useCallback(() => {
    pendingFocusRef.current = items.length;
    // 로딩 표시를 같은 렌더에서 켠다 — 아니면 요청 전 한 렌더(loading=false)에서 포커스 대기가 먼저 풀린다
    setLoading(true);
    setError(false);
    setRetryCount((n) => n + 1);
  }, [items.length]);

  const handleLoadMore = useCallback(() => {
    pendingFocusRef.current = items.length;
    setLoading(true);
    setPage((p) => p + 1);
  }, [items.length]);

  // 버튼이 보이기 전에 이전 응답의 포커스 처리를 끝낸다. 늦게 실행하면 빠른 클릭이 남긴 다음 요청의 위치까지 지워진다.
  useLayoutEffect(() => {
    if (loading || pendingFocusRef.current === null) return;
    const from = pendingFocusRef.current;
    pendingFocusRef.current = null;
    if (error) {
      retryBtnRef.current?.focus();
      return;
    }
    const links = listRef.current?.querySelectorAll<HTMLAnchorElement>("a[href]");
    if (!links || links.length === 0) return;
    // 검색·필터로 걸러진 상태면 번호가 어긋날 수 있어 마지막 항목으로 대신한다
    (links[from] ?? links[links.length - 1]).focus();
  }, [loading, error, items]);

  // ── 유형별 카운트 ──
  const typeCount = useMemo(
    () =>
      items.reduce<Record<string, number>>((acc, item) => {
        const type = item.type || "기타";
        acc[type] = (acc[type] || 0) + 1;
        return acc;
      }, {}),
    [items]
  );

  // ── 검색 + 필터 적용 ──
  const filteredItems = useMemo(() => {
    let result = items;
    if (activeFilter) {
      result = result.filter((item) => matchesFilter(item.type, activeFilter));
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.address.toLowerCase().includes(q)
      );
    }
    return result;
  }, [items, activeFilter, searchQuery, matchesFilter]);

  const handleFilterClick = useCallback((value: string) => {
    setActiveFilter((prev) => (prev === value ? "" : value));
  }, []);

  // ── 필터 매칭 카운트 기본 구현: 목록 거르기와 같은 matchesFilter 규칙 ──
  const defaultFilterMatchCount = useCallback(
    (tc: Record<string, number>, filterValue: string) =>
      Object.entries(tc)
        .filter(([type]) => matchesFilter(type, filterValue))
        .reduce((sum, [, c]) => sum + c, 0),
    [matchesFilter]
  );

  const getFilterMatchCount = filterMatchCount ?? defaultFilterMatchCount;

  return (
    <div className={s.modalContent}>
      {totalCount !== null && (
        <p className={s.summary}>
          {provinceShortName} 지역에 등록된 {itemLabel} 총{" "}
          <strong>{totalCount.toLocaleString("ko-KR")}개</strong>
          {hasStalePage && (
            <>
              <br />
              새 자료를 확인하는 동안 마지막으로 확인한 목록을 보여드려요.
            </>
          )}
          {listTotal !== null && initialTotal !== null && listTotal !== initialTotal && (
            <>
              <br />
              지역 통계는 {initialTotal.toLocaleString("ko-KR")}개예요. 집계 시점에 따라 목록과 차이가 날 수 있어요.
            </>
          )}
        </p>
      )}

      {/* ── 검색 ── */}
      {!isInitialLoad && items.length > 0 && (
        <div className={s.searchWrapper}>
          <Icon icon={Search} size="md" className={s.searchIcon} />
          <input
            type="text"
            className={s.searchInput}
            placeholder={searchPlaceholder}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          {searchQuery && (
            <button
              type="button"
              className={s.searchClear}
              onClick={() => setSearchQuery("")}
              aria-label="검색어 지우기"
            >
              ✕
            </button>
          )}
        </div>
      )}

      {/* 초기 로딩 — 안내 배너 + 스켈레톤 */}
      {isInitialLoad && (
        <>
          <div className={s.loadingBanner}>
            <div className={s.spinner} />
            <p className={s.loadingBannerTitle}>
              {itemLabel} {totalCount === null ? "목록" : `${totalCount.toLocaleString("ko-KR")}건`}을 불러오고 있어요
            </p>
            {totalCount !== null && totalCount > loadingThreshold && (
              <p className={s.loadingBannerDesc}>
                데이터가 많아 조회에 시간이 걸릴 수 있어요
              </p>
            )}
          </div>
          <div className={s.skeletonList}>
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className={s.skeletonItem}>
                <div className={s.skeletonLine} />
                <div className={s.skeletonLine} />
              </div>
            ))}
          </div>
        </>
      )}

      {/* ── 유형별 필터 (토글) ── */}
      {!isInitialLoad && Object.keys(typeCount).length > 0 && (
        <div className={s.filterGroup}>
          {filters.map(({ label, value }) => {
            const matchCount = value
              ? getFilterMatchCount(typeCount, value)
              : items.length;
            if (value && matchCount === 0) return null;
            const isActive = activeFilter === value;
            return (
              <button
                key={label}
                type="button"
                className={`${s.filterChip} ${isActive ? s.filterChipActive : ""}`}
                onClick={() => handleFilterClick(value)}
              >
                {label}
                {value && (
                  <span className={s.filterChipCount}>{matchCount}</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* 칩 숫자는 지금까지 불러온 항목 기준 — 다 불러오기 전엔 그렇다고 밝힌다.
          종전엔 "종합병원 24"가 더 보기 뒤 54로 바뀌어 전체 건수처럼 읽혔다 (10/6 QA1) */}
      {!isInitialLoad && hasMore && items.length > 0 && Object.keys(typeCount).length > 0 && (
        <p className={s.filterResult}>
          유형별 숫자는 지금까지 불러온 {items.length.toLocaleString()}건 기준이에요. 더 보면 늘어나요.
        </p>
      )}

      {/* ── 필터/검색 결과 카운트 ── */}
      {!isInitialLoad && (activeFilter || searchQuery) && (
        <p className={s.filterResult}>
          {filteredItems.length === 0
            ? "조건에 맞는 결과가 없어요"
            : `${filteredItems.length.toLocaleString()}건 표시 중`}
        </p>
      )}

      {/* ── 리스트 ── */}
      {!isInitialLoad && filteredItems.length > 0 && (
        <div className={s.list} ref={listRef}>
          {filteredItems.map((item, i) => (
            <a
              key={itemKey(item, i)}
              href={naverMapUrl(item.name)}
              target="_blank"
              rel="noopener" referrerPolicy="origin"
              className={s.listItemLink}
            >
              {renderItem(item, i)}
              <div className={s.listItemBottom}>
                <span className={s.listItemSub}>{item.address}</span>
                <span className={s.listItemMapHint}>
                  <Icon icon={MapPin} size="xs" />
                  지도
                </span>
              </div>
            </a>
          ))}
        </div>
      )}

      {/* 추가 페이지 로딩 */}
      {isLoadingMore && (
        <div className={s.inlineLoading}>
          <div className={s.inlineSpinner} />
          추가 데이터를 불러오는 중...
        </div>
      )}

      {error && !loading && (
        <div role="alert">
          <div className={s.loadingText}>목록을 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요.</div>
          <button type="button" ref={retryBtnRef} className={s.loadMoreBtn} onClick={handleRetry}>
            다시 시도
          </button>
        </div>
      )}

      {!loading && !error && hasMore && (
        <button
          type="button"
          className={s.loadMoreBtn}
          onClick={handleLoadMore}
        >
          더 보기
        </button>
      )}

      <DataSource source={dataSource} note={dataSourceNote} />
    </div>
  );
}
