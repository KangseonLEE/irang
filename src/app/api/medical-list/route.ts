/**
 * GET /api/medical-list?sidoCd=310000&sgguCd=310400
 *
 * 건강보험심사평가원 API에서 의료기관 리스트를 조회합니다.
 * - sidoCd (필수): 시도 코드
 * - sgguCd (선택): 시군구 코드 — 없으면 시도 전체
 * - page (선택): 페이지 번호 (기본 1)
 * - unit=gu (선택): 시 아래 구 상세 — 구 코드 하나만 (시 대표 코드와 같아도 시 전체로 넓히지 않음).
 *   구 신설 뒤 시 단위 코드로 남은 기관(화성 312500)은 법정 읍·면·동으로 그 구 목록 끝에 붙인다 — 상세 카드 수와 같게 (10/7)
 *
 * - Rate Limiting: IP 기반 분당 30건
 * 반환: { items, totalCount, verified, stale, layout? }. 다음 쪽은 첫 쪽의 layout을 유지한다.
 */

import { revalidateTag } from "next/cache";
import { after, NextRequest, NextResponse } from "next/server";
import { isDataGoKrProxied } from "@/lib/api/_datagokr";
import {
  changedHiraSnapshotTag, provinceGuCodes, HIRA_LIST_PAGE_SIZE as PAGE_SIZE,
  fetchGuResidualItems, fetchHiraPage, hiraDeadline, hiraListSnapshot, hiraListUnits,
  type HiraListItem, type HiraUnit,
} from "@/lib/api/hira";
import { GUS } from "@/lib/data/gus";
import { PROVINCES } from "@/lib/data/regions";
import { getClientIp } from "@/lib/client-ip";

// ── Rate Limiter (인메모리, Serverless 인스턴스 단위) ──

const rateLimit = new Map<string, { count: number; resetAt: number }>();
const WINDOW_MS = 60_000; // 1분
const MAX_REQUESTS = 30; // 분당 30건

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimit.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimit.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return false;
  }
  entry.count++;
  return entry.count > MAX_REQUESTS;
}

// 오래된 항목 주기적 정리 (메모리 누수 방지)
setInterval(() => {
  const now = Date.now();
  for (const [key, val] of rateLimit) {
    if (now > val.resetAt) rateLimit.delete(key);
  }
}, 60_000);

interface MedicalItem {
  name: string; // 의료기관명
  type: string; // 종별 (종합병원, 병원, 의원 등)
  address: string; // 주소
  tel: string; // 전화번호
}

/** 의료기관 종별 우선순위 (큰 병원 → 작은 의원) */
const TYPE_PRIORITY: Record<string, number> = {
  상급종합: 0,
  종합병원: 1,
  병원: 2,
  요양병원: 3,
  치과병원: 4,
  한방병원: 5,
  의원: 6,
  치과의원: 7,
  한의원: 8,
  보건소: 9,
  보건지소: 10,
  보건진료소: 11,
};

function getTypePriority(type: string): number {
  for (const [key, priority] of Object.entries(TYPE_PRIORITY)) {
    if (type.includes(key)) return priority;
  }
  return 99;
}

/**
 * 조회 단위 여럿을 한 목록처럼 이어 붙여 page 번째 30건을 돌려준다.
 * 10/7: 광주(전남광주 통합 코드 아래 5구)·전남(통합 코드 − 광주)·구가 있는 시(수원 = 4구)는
 * 코드 하나로 조회하면 다른 지역이 섞이거나 한 구만 나왔다.
 */
async function listAcrossUnits(units: HiraUnit[], page: number, signal: AbortSignal, snapshot: number[] | null) {
  if (units.length === 1) {
    const b = await fetchHiraPage(units[0], page, PAGE_SIZE, signal);
    return { totalCount: b.totalCount, raw: b.items, stale: b.stale, matched: snapshot?.[0] === b.totalCount };
  }
  // 평소에는 Worker의 일괄 집계 한 번으로 끝낸다. 직접 조회·이전 Worker에서만 개별 건수를 받는다.
  const counts = snapshot ?? [];
  if (!snapshot) {
    for (let i = 0; i < units.length; i += 4) {
      const batch = await Promise.all(units.slice(i, i + 4).map((u) => fetchHiraPage(u, 1, 1, signal)));
      counts.push(...batch.map((b) => b.totalCount));
    }
  }
  const totalCount = counts.reduce((a, b) => a + b, 0);
  const start = (page - 1) * PAGE_SIZE;
  const end = start + PAGE_SIZE;
  const slices: Promise<{ items: HiraListItem[]; stale: boolean; matched: boolean }>[] = [];
  let offset = 0;
  for (let i = 0; i < units.length; i++) {
    const unitStart = offset;
    const unitEnd = offset + counts[i];
    offset = unitEnd;
    if (counts[i] === 0 || unitEnd <= start || unitStart >= end) continue;
    const from = Math.max(start, unitStart) - unitStart;
    const to = Math.min(end, unitEnd) - unitStart;
    const firstPage = Math.floor(from / PAGE_SIZE) + 1;
    const lastPage = Math.floor((to - 1) / PAGE_SIZE) + 1;
    const base = (firstPage - 1) * PAGE_SIZE;
    // 페이지 경계에 두 지역이 걸려도 이전 지역의 응답까지 기다리지 않는다.
    slices.push(Promise.all(
      Array.from({ length: lastPage - firstPage + 1 }, (_, k) => fetchHiraPage(units[i], firstPage + k, PAGE_SIZE, signal))
    ).then((pages) => ({
      items: pages.flatMap((p) => p.items).slice(from - base, to - base),
      stale: pages.some((p) => p.stale),
      matched: pages.every((p) => p.totalCount === counts[i]),
    })));
  }
  const parts = await Promise.all(slices);
  const raw = parts.flatMap((part) => part.items);
  if (raw.length !== Math.max(0, Math.min(totalCount - start, PAGE_SIZE))) throw new Error("Incomplete medical list");
  return {
    totalCount, raw, stale: parts.some((part) => part.stale),
    matched: snapshot !== null && parts.every((part) => part.matched),
  };
}

async function loadList(
  sidoCd: string, sgguCd: string | null, single: boolean, page: number, layout: string | null, signal: AbortSignal,
) {
  const opts = { single, provinceGuCodes: sgguCd ? undefined : provinceGuCodes(sidoCd) };
  const legacy = hiraListUnits(sidoCd, sgguCd, opts);
  // 광주·전남은 통합 코드라 도 단위 응답으로 대체하면 다른 지역이 섞인다.
  const canSplit = !sgguCd && !legacy[0].sgguCd && !!opts.provinceGuCodes?.length;
  const districts = canSplit ? hiraListUnits(sidoCd, sgguCd, { ...opts, byDistrict: true }) : legacy;
  const pinned = page > 1 && canSplit ? layout : null;
  const snapshot = pinned === "province" ? null : await hiraListSnapshot(districts, signal);
  // 시·도 단일 목록과 지역별 목록은 순서가 다르다. '더 보기' 도중 전환하지 않는다.
  if (pinned === "districts" && !snapshot) throw new Error("Medical district snapshot unavailable");
  if (snapshot && canSplit) {
    try {
      const data = await listAcrossUnits(districts, page, signal, snapshot);
      return { ...data, units: districts, layout: "districts" };
    } catch (err) {
      // 구버전의 건수만 남고 실제 행은 빠진 경우에도 첫 쪽은 도 전체 저장분으로 복구할 수 있다.
      if (page !== 1 || signal.aborted) throw err;
    }
  }
  const data = await listAcrossUnits(legacy, page, signal, canSplit ? null : snapshot);
  return { ...data, units: legacy, layout: canSplit ? "province" : undefined };
}

/** 허용된 시도코드 (6자리 숫자) */
const VALID_SIDO_PATTERN = /^\d{6}$/;
const VALID_PAGE_PATTERN = /^\d{1,3}$/;

export async function GET(request: NextRequest) {
  // Rate Limit 체크
  const ip = getClientIp(request); // lib/client-ip 단일 출처 (보안 2차 QA A6)
  if (isRateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429, headers: { "Retry-After": "60" } },
    );
  }

  const { searchParams } = request.nextUrl;
  const sidoCd = searchParams.get("sidoCd");
  const sgguCd = searchParams.get("sgguCd");
  const page = searchParams.get("page") || "1";

  if (!sidoCd || !VALID_SIDO_PATTERN.test(sidoCd)) {
    return NextResponse.json(
      { error: "sidoCd is required and must be a 6-digit code" },
      { status: 400 }
    );
  }

  if (sgguCd && !VALID_SIDO_PATTERN.test(sgguCd)) {
    return NextResponse.json(
      { error: "sgguCd must be a 6-digit code" },
      { status: 400 }
    );
  }

  if (!VALID_PAGE_PATTERN.test(page) || Number(page) < 1) {
    return NextResponse.json(
      { error: "page must be a number" },
      { status: 400 }
    );
  }

  const isGu = searchParams.get("unit") === "gu";
  try {
    const pageNum = parseInt(page, 10);
    const signal = hiraDeadline("list");
    // 시 아래 구: 시 단위 코드로 남은 기관 중 이 구에 놓인 것을 목록 끝에 (fetchGuMedicalFacilities 와 같은 판정)
    const province = PROVINCES.find((p) => p.hiraSidoCd === sidoCd);
    const gu = isGu && sgguCd && province ? GUS.find((g) => g.sidoId === province.id && g.hiraSgguCd === sgguCd) : undefined;
    const [{ totalCount: baseTotal, raw: baseItems, matched, stale, units, layout }, extra] = await Promise.all([
      loadList(sidoCd, sgguCd, isGu, pageNum, searchParams.get("layout"), signal),
      gu ? fetchGuResidualItems(sidoCd, gu, signal) : [],
    ]);
    if (!extra) throw new Error("residual list failed");
    const start = (pageNum - 1) * PAGE_SIZE;
    const rawItems = [
      ...baseItems,
      ...extra.slice(Math.max(0, start - baseTotal), Math.max(0, start + PAGE_SIZE - baseTotal)),
    ];
    const totalCount = baseTotal + extra.length;
    // 심평원이 일시적으로 정상 코드와 0건을 함께 보내기도 한다. 지역 합계는 보건소를 포함한다.
    if (!Number.isSafeInteger(totalCount) || totalCount <= 0) {
      throw new Error("Invalid medical facility count");
    }

    const items: MedicalItem[] = rawItems
      .map((item) => ({
        name: item.yadmNm || "",
        type: item.clCdNm || "",
        address: item.addr || "",
        tel: item.telno || "",
      }))
      .sort((a, b) => getTypePriority(a.type) - getTypePriority(b.type));

    // 첫 목록으로 KV가 갱신돼도 기존 카드가 남을 수 있다. 목록 응답 뒤 해당 묶음만 만료한다.
    // 화성 잔여 기관(extra)은 별도 코드이므로 여기서는 조회 단위의 합계끼리만 대조한다.
    if (pageNum === 1 && isDataGoKrProxied()) {
      after(async () => {
        try {
          const tag = await changedHiraSnapshotTag(units, baseTotal);
          if (tag) revalidateTag(tag, { expire: 0 });
        } catch {
          console.warn("의료기관 집계 대조 실패 — 기존 카드 유지");
        }
      });
    }
    // 전체 집계와 실제 목록이 일치할 때만 이미 표시된 카드 값을 갱신할 수 있다.
    const verified = matched && !stale && extra.length === 0;
    return NextResponse.json(
      { items, totalCount, verified, stale, layout },
      {
        headers: {
          "Cache-Control": verified ? "public, s-maxage=300, stale-while-revalidate=60" : "no-store",
        },
      }
    );
  } catch (error) {
    console.error("Medical list API error:", error);
    // 실패 응답은 어디에도 캐시되지 않게 — 다음 요청(안내 창 "다시 시도")이 원천을 다시 부른다
    return NextResponse.json(
      { error: "Failed to fetch medical facilities" },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
