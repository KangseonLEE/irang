export const HIRA_LIST_PAGE_SIZE = 30;

/** 심평원 목록의 한 건 — 구를 정하는 데 쓰는 필드만 */
export interface HiraListItem {
  yadmNm?: string;
  clCdNm?: string;
  addr?: string;
  telno?: string;
  /** 읍·면·동 이름 */
  emdongNm?: string;
}

export interface HiraResponse {
  response?: {
    header?: { resultCode?: string | number };
    body?: { totalCount?: number | string; items?: { item?: HiraListItem | HiraListItem[] } | "" };
  };
}

/** 화성 구 신설 전 시 단위 잔여 코드만 모든 기관이 옮겨 가면 0건일 수 있다. */
export function isHiraCount(count: unknown, sgguCd?: string | null): count is number {
  return typeof count === "number" && Number.isSafeInteger(count) &&
    (count > 0 || (count === 0 && sgguCd === "312500"));
}

/** 앱·Worker 공통. 오류가 정상 값이나 마지막 정상 캐시를 덮지 않도록 저장 전에도 검사한다. */
export function parseHiraPage(json: HiraResponse, sgguCd: string | null | undefined, pageNo: number, rows: number) {
  const body = json?.response?.body;
  const total = body?.totalCount;
  if ((typeof total !== "string" && typeof total !== "number") || !/^\d+$/.test(String(total))) return null;
  const totalCount = Number(total);
  if (!isHiraCount(totalCount, sgguCd)) return null;
  const raw = body?.items && typeof body.items === "object" ? body.items.item : undefined;
  const items = Array.isArray(raw) ? raw : raw ? [raw] : [];
  // 1건 요청은 건수 전용. 마지막 쪽은 남은 개수만큼, 범위를 벗어난 쪽은 빈 배열이어야 한다.
  const expected = Math.max(0, Math.min(rows, totalCount - (pageNo - 1) * rows));
  if (rows > 1 && (items.length !== expected || items.some((it) =>
    typeof it?.yadmNm !== "string" || !it.yadmNm.trim()
  ))) return null;
  return { totalCount, items };
}
