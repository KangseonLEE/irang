/**
 * /api/population-trend — 못 받은 해는 한 번 더, 그래도 빠지면 짧게 캐시 (2026-10-07)
 *
 * 보호 대상: 10개 연도를 한꺼번에 물으면 몇 해가 일시 실패로 빠졌고, 그 빈 추이가 하루(s-maxage=86400) 동안
 * 캐시됐다(운영 실측: 부천 원미구 2016·2020 누락). 실패한 해는 다시 묻고, 그래도 빠지면 5분만 캐시한다.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

import { GET } from "@/app/api/population-trend/route";
import { SGIS_POPULATION_YEAR } from "@/lib/data/population-year";
import { splitGwangjuJeonnamRows } from "@/lib/data/sgis-population";

function stubSgis(failOnce: Set<number>, failAlways: Set<number>) {
  const calls = new Map<number, number>();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: string) => {
      const url = new URL(input);
      if (url.pathname.endsWith("/authentication.json")) {
        return new Response(JSON.stringify({ errCd: 0, result: { accessToken: "T" } }));
      }
      const year = Number(url.searchParams.get("year"));
      const n = (calls.get(year) ?? 0) + 1;
      calls.set(year, n);
      if (failAlways.has(year) || (failOnce.has(year) && n === 1)) return new Response("busy", { status: 503 });
      return new Response(
        JSON.stringify({
          errCd: 0,
          result: [{ tot_ppltn: String(400000 - year), tot_family: "160000", oldage_suprt_per: "25", juv_suprt_per: "15" }],
        }),
      );
    }),
  );
  return calls;
}

const req = (code = "31051") =>
  new NextRequest(`http://localhost/api/population-trend?sgisCode=${code}`, {
    headers: { "x-forwarded-for": `10.1.1.${Math.floor(Math.random() * 250)}` },
  });

beforeEach(() => {
  vi.stubEnv("SGIS_KEY", "K");
  vi.stubEnv("SGIS_SECRET", "S");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("인구 추이 API — 전남광주 통합 원표", () => {
  const names = "목포시 여수시 순천시 나주시 광양시 동구 서구 남구 북구 광산구 담양군 곡성군 구례군 고흥군 보성군 화순군 장흥군 강진군 해남군 영암군 무안군 함평군 영광군 장성군 완도군 진도군 신안군";
  const rows = names.split(" ").map((adm_nm, i) => ({
    adm_nm,
    adm_cd: String((i < 10 ? 12010 : 12410) + 10 * i),
    tot_ppltn: String(100 * (i + 1)),
    tot_family: String(10 * (i + 1)),
  }));

  it.each([
    ["24", 4000], // 6~10번째가 광주 5개 구
    ["36", 33800],
    ["24010", 600],
    ["36020", 200],
    ["36060", 500], // 광양시는 코드 뒷자리도 변경
  ])("%s는 응답 순서에 관계없이 해당 지역의 10년치만 반환한다", async (code, expected) => {
    const queries: string[] = [];
    vi.stubGlobal("fetch", async (input: string) => {
      const url = new URL(input);
      if (url.pathname.endsWith("/authentication.json")) {
        return Response.json({ errCd: 0, result: { accessToken: "T" } });
      }
      queries.push(`${url.searchParams.get("adm_cd")}/${url.searchParams.get("low_search")}`);
      return Response.json({ errCd: 0, result: [...rows].reverse() });
    });
    const res = await GET(req(code));
    const body = await res.json();
    expect(queries).toEqual(Array(10).fill("12/1"));
    expect(body.data).toHaveLength(10);
    body.data.forEach((row: unknown, i: number) => {
      expect(row).toMatchObject({ year: SGIS_POPULATION_YEAR - 9 + i, population: expected, householdCount: expected / 10 });
    });
  });

  it("누락·중복·비공개 값이 있으면 양쪽 모두 합산하지 않는다", () => {
    for (const code of ["24", "36"]) {
      expect(splitGwangjuJeonnamRows(rows.slice(1), code)).toBeNull();
      for (const bad of [{ adm_nm: "여수시" }, { adm_cd: "12020" }, { tot_ppltn: "X" }, { tot_family: "0" }]) {
        expect(splitGwangjuJeonnamRows([{ ...rows[0], ...bad }, ...rows.slice(1)], code)).toBeNull();
      }
    }
  });
});

describe("인구 추이 API — 일시 실패한 해", () => {
  it("검단구 첫 조회가 한 해만 성공하면 빠진 9개 연도를 신설 구 코드로 다시 조회한다", async () => {
    const latest = SGIS_POPULATION_YEAR;
    const calls = new Map<number, number>();
    const codes = new Set<string | null>();
    vi.stubGlobal("fetch", async (input: string) => {
      const url = new URL(input);
      if (url.pathname.endsWith("/authentication.json")) {
        return Response.json({ errCd: 0, result: { accessToken: "T" } });
      }
      const code = url.searchParams.get("adm_cd");
      codes.add(code);
      if (code !== "23130") return Response.json({ errCd: -100, result: [] });
      const year = Number(url.searchParams.get("year"));
      const n = (calls.get(year) ?? 0) + 1;
      calls.set(year, n);
      if (year !== latest && n === 1) return new Response("busy", { status: 503 });
      return Response.json({ errCd: 0, result: [{ adm_cd: code, adm_nm: "검단구", tot_ppltn: "240902", tot_family: "91444" }] });
    });

    const res = await GET(req("23130"));
    const { data } = await res.json();
    expect(data.map((p: { year: number }) => p.year)).toEqual(Array.from({ length: 10 }, (_, i) => latest - 9 + i));
    expect(codes).toEqual(new Set(["23130"]));
    expect(calls.get(latest)).toBe(1);
    expect(calls.get(latest - 9)).toBe(2);
    expect(res.headers.get("Cache-Control")).toContain("s-maxage=86400");
  });

  it("한 번 실패한 해는 다시 물어 10년을 다 채우고, 하루 캐시", async () => {
    const latest = SGIS_POPULATION_YEAR;
    const calls = stubSgis(new Set([latest - 8, latest - 4]), new Set());
    const res = await GET(req());
    const body = await res.json();
    expect(body.data).toHaveLength(10);
    expect(calls.get(latest - 8)).toBe(2);
    expect(res.headers.get("Cache-Control")).toContain("s-maxage=86400");
  });

  it("다시 물어도 빠진 해가 있으면 받은 해만 내고 5분만 캐시", async () => {
    const latest = SGIS_POPULATION_YEAR;
    stubSgis(new Set(), new Set([latest - 4]));
    const res = await GET(req());
    const body = await res.json();
    expect(body.data).toHaveLength(9);
    expect(body.data.map((d: { year: number }) => d.year)).not.toContain(latest - 4);
    expect(res.headers.get("Cache-Control")).toContain("s-maxage=300");
  });
});
