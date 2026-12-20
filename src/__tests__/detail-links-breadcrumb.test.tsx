/**
 * 상세 페이지 링크·브레드크럼 회귀 (2026-10-03 QA)
 *
 *  1) 작물 비교 딥링크는 `?ids=` 만 — `?crops=` 는 normalize 화이트리스트 밖이라 308 로 지워져
 *     선택이 사라지고 기본 작물 비교가 떴다(작물 상세 "수익·난이도 자세히 비교하기").
 *  2) 화면 브레드크럼과 BreadcrumbJsonLd 가 같은 경로 — 작물 상세는 분류 단계("과수")가 화면에만,
 *     체험 상세는 "체험행사"(목록·메뉴 SSOT 는 "체험·행사")였다.
 *  3) /about h1 textContent 가 "서비스 소개이랑"처럼 붙지 않는다 · 기관 수는 목록에서 센다.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LIST_PAGE_NORMALIZE_OPTIONS, normalizeSearchParams } from "@/lib/search-params/normalize";
import { CROP_CATEGORY_NAMES } from "@/lib/data/crop-categories";
import AboutPage from "@/app/about/page";
import { DetailPage, DetailPageSkeleton } from "@/components/layout/detail-page";

const SRC = join(process.cwd(), "src");

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name === "__tests__" || name === "node_modules") continue;
      walk(p, out);
    } else if (/\.(ts|tsx)$/.test(name)) {
      out.push(p);
    }
  }
  return out;
}

function normalize(path: string, query: string) {
  const raw = new URLSearchParams(query);
  const { cleaned } = normalizeSearchParams(raw, LIST_PAGE_NORMALIZE_OPTIONS[path]);
  return { original: raw.toString(), cleaned: cleaned.toString() };
}

describe("작물 비교 딥링크 — ids 만 살아남는다", () => {
  it("ids=작물 4개(비교 화면 한도)는 normalize 를 그대로 통과", () => {
    const r = normalize("/crops/compare", "ids=strawberry,tomato,cherry-tomato,king-oyster-mushroom");
    expect(r.cleaned).toBe(r.original);
  });

  it("crops= 는 308 strip 대상 — 이 키로 링크를 만들면 선택이 사라진다", () => {
    expect(normalize("/crops/compare", "crops=strawberry").cleaned).toBe("");
  });

  it("src 안의 모든 /crops/compare?<키>= 링크는 ids 키만 쓴다", () => {
    const offenders: string[] = [];
    for (const file of walk(SRC)) {
      const text = readFileSync(file, "utf8");
      for (const m of text.matchAll(/\/crops\/compare\?([A-Za-z_]+)=/g)) {
        if (m[1] !== "ids") offenders.push(`${relative(SRC, file)} → ?${m[1]}=`);
      }
    }
    expect(offenders).toEqual([]);
  });
});

describe("브레드크럼 — 화면과 JSON-LD 가 같은 경로", () => {
  it("작물 분류 단계 링크(/crops?category=…)는 normalize 를 통과한다 — 분류 5종 전부", () => {
    for (const category of CROP_CATEGORY_NAMES) {
      const query = new URLSearchParams({ category }).toString();
      expect(normalize("/crops", query).cleaned).toBe(query);
    }
  });

  it.each([
    "crops/[id]", "education/[id]", "events/[id]", "interviews/[id]", "programs/[id]",
    "regions/[id]", "regions/[id]/[sigungu]", "regions/[id]/[sigungu]/[gu]", "start/[lane]",
  ])("%s 상세는 공통 경로를 한 번만 그린다", (route) => {
    const text = readFileSync(join(SRC, "app", route, "page.tsx"), "utf8");
    // 작물의 간략 화면 등 분기마다 공통 폭을 유지하고 유형별 스타일은 추가할 수 있다.
    const pages = [...text.matchAll(/<DetailPage\s+className=\{(.+?)\}\s+trail=/g)];
    expect(pages.length).toBeGreaterThan(0);
    expect(pages).toHaveLength(text.match(/<DetailPage\s/g)!.length);
    for (const [, pageClass] of pages) expect(pageClass).toMatch(/\bs\.page\b/);
    expect(text).not.toMatch(/<Breadcrumb(?:JsonLd)?\s/);
  });

  it("탑바 다음 첫 요소가 경로이며 화면과 JSON-LD의 이름과 주소가 일치한다", () => {
    const trail = [
      { name: "작물 목록", href: "/crops" },
      { name: "과수", href: "/crops?category=%EA%B3%BC%EC%88%98" },
      { name: "사과", href: "/crops/apple" },
    ];
    const html = renderToStaticMarkup(
      <main><DetailPage className="page" trail={trail}><h1>사과</h1></DetailPage></main>,
    );
    const doc = new DOMParser().parseFromString(html, "text/html");
    const nav = doc.querySelector('main > nav[aria-label="현재 위치"]:first-child');
    expect(nav).not.toBeNull();
    expect(doc.querySelectorAll("nav")).toHaveLength(1);
    expect(nav?.querySelector('[aria-current="page"]')?.textContent).toBe("사과");
    const all = [{ name: "이랑", href: "/" }, ...trail];
    expect(Array.from(nav!.querySelectorAll("a"), a => a.getAttribute("href"))).toEqual(all.slice(0, -1).map(t => t.href));
    const schema = JSON.parse(doc.querySelector('script[type="application/ld+json"]')!.textContent!);
    expect(schema.itemListElement).toEqual(all.map(({ name, href }, i) => ({
      "@type": "ListItem", name, item: "https://irangfarm.com" + href, position: i + 1,
    })));
    expect(Array.from(nav!.querySelectorAll("li"), li => li.textContent)).toEqual(all.map(t => t.name));
  });

  it("로딩 중에도 본문 위에 경로 자리를 남긴다", () => {
    const html = renderToStaticMarkup(
      <main><DetailPageSkeleton className="page">본문</DetailPageSkeleton></main>,
    );
    const doc = new DOMParser().parseFromString(html, "text/html");
    expect(doc.querySelector('main > [aria-hidden="true"]:first-child + .page')?.textContent).toBe("본문");
  });

  it("체험 상세 경로 이름은 목록·메뉴와 같은 '체험·행사'", () => {
    const detail = readFileSync(join(process.cwd(), "src/app/events/[id]/page.tsx"), "utf8");
    const list = readFileSync(join(process.cwd(), "src/app/events/page.tsx"), "utf8");
    expect(list).toContain('{ name: "체험·행사", href: "/events" }');
    expect(detail).toContain('{ name: "체험·행사", href: "/events" }');
    expect(detail).not.toMatch(/name: "체험행사"/);
  });
});

describe("/about — h1·기관 수", () => {
  const html = renderToStaticMarkup(<AboutPage />);
  const doc = new DOMParser().parseFromString(html, "text/html");

  it("h1 textContent 가 단어 사이 공백을 가진다 ('서비스 소개 이랑')", () => {
    const h1s = doc.querySelectorAll("h1");
    expect(h1s).toHaveLength(1);
    expect(h1s[0].textContent).toBe("서비스 소개 이랑");
  });

  it("'N개 공공기관' 문구의 N 은 출처 목록 항목 수와 같다", () => {
    const sourcesList = doc.querySelector('section[aria-labelledby="about-data-title"] ul');
    const n = sourcesList?.querySelectorAll("li").length ?? 0;
    expect(n).toBeGreaterThan(0);
    const text = doc.body.textContent ?? "";
    expect(text).toContain(`아래 ${n}개 공공기관 자료를 연동해요`);
  });
});
