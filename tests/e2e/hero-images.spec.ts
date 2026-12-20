import sharp from "sharp";
import { expect, test, type Page } from "./fixtures";
import { SETTLEMENT_SCENE_IMAGE, SETTLEMENT_SCENE_SIZES } from "../../src/lib/data/settlement-scenes";

async function regionNameContrast(page: Page) {
  const hero = page.locator("#region-hero");
  await hero.locator("img").evaluate((img: HTMLImageElement) => img.decode());
  await page.evaluate(() => document.fonts.ready);
  const name = hero.locator('[class$="_heroOverline"]');
  await expect(name).toBeVisible();
  await expect(name).toHaveCSS("color", "rgb(255, 255, 255)");

  // 글자 영역의 실제 그림과 두 그라데이션을 함께 측정한다. 캡처는 메모리에서만 읽는다.
  const clip = await name.evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const { x, y, width, height } = range.getBoundingClientRect();
    return { x, y, width, height };
  });
  const background = await page.screenshot({
    clip,
    style: '#region-hero [class$="_heroOverline"] { visibility: hidden !important }',
  });
  const pixels = await sharp(background).removeAlpha().raw().toBuffer();
  const linear = (v: number) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  let brightest = 0;
  for (let i = 0; i < pixels.length; i += 3) {
    const [r, g, b] = Array.from(pixels.subarray(i, i + 3), (v) => linear(v / 255));
    brightest = Math.max(brightest, 0.2126 * r + 0.7152 * g + 0.0722 * b);
  }
  return 1.05 / (brightest + 0.05);
}

// 사진의 같은 부분도 화면 높이와 설명 줄 수에 따라 지역명과 겹칠 수 있다.
for (const [region, width, height] of [
  ["gwangju", 375, 667],
  ["jeonnam", 320, 568],
  ["sejong", 320, 568],
] as const) {
  test(`/regions/${region} 지역명 대비가 ${width}×${height}에서 4.5:1 이상이다`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto(`/regions/${region}`, { waitUntil: "domcontentloaded" });
    expect(await regionNameContrast(page)).toBeGreaterThanOrEqual(4.5);
  });
}

const scenes = {
  guinong: SETTLEMENT_SCENE_IMAGE.farming,
  guichon: SETTLEMENT_SCENE_IMAGE.rural,
  forest: SETTLEMENT_SCENE_IMAGE.mountain,
  youth: SETTLEMENT_SCENE_IMAGE.youth,
  smartfarm: SETTLEMENT_SCENE_IMAGE.smartfarm,
};

for (const [lane, scene] of Object.entries(scenes)) {
  test(`/start/${lane} 배너에 홈의 같은 유형 배경을 표시한다`, async ({ page }) => {
    await page.goto(`/start/${lane}`, { waitUntil: "domcontentloaded" });
    const banner = page.locator('header:has(h1) img');
    await expect(banner).toHaveAttribute("sizes", SETTLEMENT_SCENE_SIZES);
    const src = await banner.evaluate(async (img: HTMLImageElement) => {
      await img.decode();
      const url = new URL(img.currentSrc);
      return url.searchParams.get("url") ?? url.pathname;
    });
    expect(src).toBe(scene);
  });
}

for (const [lane, label, action, href, trend, yearlyChange] of [
  ["guinong", "귀농", "귀농 비용 살펴보기", "/costs?type=farming", "귀농인", true],
  ["guichon", "귀촌", "내게 맞는 지역 찾기", "/regions/ranking?persona=commuter", "귀촌인", true],
  ["forest", "귀산촌", "귀산촌 자금 알아보기", "/costs?type=forestry", "귀산촌 가구", true],
  ["youth", "청년농", "청년농 지원사업 찾기", "/programs?persona=farmYouth", "귀농가구주 중 30대 이하", false],
  ["smartfarm", "스마트팜", "스마트팜 시설 지원 보기", "/costs?type=smartfarm", "스마트온실 면적", false],
] as const) {
  test(`${label} 시작 페이지에 전용 바로가기와 사진 아래 주요 지표가 표시된다`, async ({ page }) => {
    await page.goto(`/start/${lane}`, { waitUntil: "domcontentloaded" });
    const banner = page.locator("header:has(h1)");
    const art = banner.locator(`[data-settlement-art="${lane}"]`);
    await expect(art).toBeVisible();
    await expect(art).toHaveCSS("background-image", /settlement-miniatures\.webp/);
    await expect(art).toHaveAttribute("aria-hidden", "true");
    await expect(banner.getByRole("link", { name: action })).toHaveAttribute("href", href);
    const metrics = page.getByRole("list", { name: `${label} 주요 지표` });
    const items = metrics.getByRole("listitem");
    await expect(items).toHaveCount(4);
    await expect(items.filter({ hasText: trend })).toHaveCount(1);
    await expect(items.filter({ hasText: "전년 대비" })).toHaveCount(yearlyChange ? 1 : 0);
    if (yearlyChange) await expect(items.filter({ hasText: trend })).toContainText("전년 대비");
    const bannerBottom = await banner.evaluate((el) => el.getBoundingClientRect().bottom);
    expect(await metrics.evaluate((el) => el.getBoundingClientRect().top)).toBeGreaterThanOrEqual(bannerBottom);
  });
}

test("어디서부터 시작할까요 세 카드의 일러스트가 각 카드 안에 표시된다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const cards = page.getByRole("list", { name: "시작하기 좋은 세 가지" }).getByRole("link");
  await expect(cards).toHaveCount(3);
  for (const card of await cards.all()) {
    const image = card.locator("img");
    await image.scrollIntoViewIfNeeded();
    const fits = await image.evaluate(async (img: HTMLImageElement) => {
      await img.decode();
      const art = img.parentElement!.getBoundingClientRect();
      const rect = img.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && rect.left >= art.left && rect.right <= art.right
        && rect.top >= art.top && rect.bottom <= art.bottom;
    });
    expect(fits).toBe(true);
  }
});

test("내 지역 찾기 다음 제목 앞에 빈 체험 섹션 간격이 쌓이지 않는다", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const banner = page.getByRole("region", { name: "내 지역 찾기" });
  await banner.scrollIntoViewIfNeeded();
  const gap = await banner.evaluate((el) => {
    const next = document.querySelector('section[aria-label="직접 가 보는 농촌"], section[aria-label="정착 유형별 트렌드와 비용"]');
    return next!.querySelector("h2")!.getBoundingClientRect().top - el.getBoundingClientRect().bottom;
  });
  expect(gap).toBeGreaterThanOrEqual(24);
  expect(gap).toBeLessThanOrEqual(page.viewportSize()!.width < 640 ? 40 : 64);
});

test("랜딩 정착 유형 여섯 장의 그림과 이동 경로가 구분된다", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const cards = page.locator("[data-hero-card]");
  await expect(cards).toHaveCount(6);
  const art = await cards.evaluateAll(async (els) => {
    const positions: string[] = [];
    const urls = new Set<string>();
    for (const el of els) {
      const image = el.querySelector(`[data-settlement-art="${el.getAttribute("data-hero-card")}"]`)!;
      const style = getComputedStyle(image);
      const url = style.backgroundImage.match(/url\("([^"]+)"\)/)?.[1];
      if (!url || !image.clientWidth) throw new Error("유형 그림이 없습니다");
      urls.add(url);
      positions.push(style.backgroundPosition);
    }
    const img = new Image();
    img.src = Array.from(urls)[0];
    await img.decode();
    return { count: urls.size, positions, ratio: img.naturalWidth / img.naturalHeight };
  });
  expect(art.count).toBe(1);
  expect(art.ratio).toBe(1.5);
  expect(new Set(art.positions).size).toBe(6);
  for (const id of [...Object.keys(scenes), "undecided"]) {
    await expect(page.locator(`[data-hero-card="${id}"]`)).toHaveAttribute(
      "href", id === "undecided" ? "/start" : `/start/${id}`,
    );
  }
});

test("가로로 넓은 모바일에서도 여섯 번째 위치 점이 마지막 카드를 선택한다", async ({ page }) => {
  await page.setViewportSize({ width: 767, height: 640 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const dots = page.getByRole("group", { name: "정착 유형 카드 위치" }).getByRole("button");
  await expect(page.locator('[data-hero-card="guinong"]')).toHaveAttribute("data-active", "");
  await expect(dots).toHaveCount(6);
  const last = dots.last();
  const bounds = await last.boundingBox();
  expect(bounds?.width).toBeGreaterThanOrEqual(44);
  expect(bounds?.height).toBeGreaterThanOrEqual(44);
  await last.click();
  await expect(last).toHaveAttribute("aria-current", "true");
  await expect(page.locator('[data-hero-card="undecided"]')).toHaveAttribute("data-active", "");
});
