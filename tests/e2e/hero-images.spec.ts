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
