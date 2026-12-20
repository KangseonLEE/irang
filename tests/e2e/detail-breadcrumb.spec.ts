import { expect, test } from "./fixtures";

for (const route of ["/programs/SP-045", "/regions/gyeonggi/hwaseong/manse-gu", "/start/guinong"]) {
  test(`${route} 경로가 탑바와 본문 사이에 있고 작은 화면에서 넘치지 않는다`, async ({ page }) => {
    await page.goto(route, { waitUntil: "domcontentloaded" });
    const nav = page.getByRole("navigation", { name: "현재 위치" });
    await expect(nav).toHaveCount(1);
    await expect(nav.locator('[aria-current="page"]')).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    for (const width of [1280, 320]) {
      await page.setViewportSize({ width, height: 844 });
      const box = await nav.evaluate(el => {
        const header = document.querySelector("header")!.getBoundingClientRect();
        const heading = document.querySelector("main h1")!.getBoundingClientRect();
        const bar = el.getBoundingClientRect();
        const parts = Array.from(el.querySelectorAll("a, [aria-current]"), node => node.getBoundingClientRect());
        return {
          gap: bar.top - header.bottom,
          leftGap: el.querySelector("ol")!.getBoundingClientRect().left - heading.left,
          beforeHeading: bar.bottom <= heading.top,
          inside: parts.every(rect => rect.left >= 0 && rect.right <= innerWidth && rect.width > 0),
        };
      });
      expect(box).toEqual({ gap: 0, leftGap: 0, beforeHeading: true, inside: true });
    }
    await nav.getByRole("link").first().focus();
    await page.keyboard.press("Tab");
    await expect(nav.getByRole("link").nth(1)).toBeFocused();
  });
}

test("상세 경로와 본문 시작선이 일치하고 모바일에서만 제목이 스크롤을 따라온다", async ({ page }) => {
  await page.goto("/programs/SP-045", { waitUntil: "domcontentloaded" });
  const nav = page.getByRole("navigation", { name: "현재 위치" });
  const title = page.locator("main h1");
  const bar = page.locator("[data-mobile-detail-title]");
  await expect(nav).toBeVisible();
  await expect(bar).toHaveCount(1);
  await expect(bar).toBeHidden();
  const x = await nav.locator("ol").evaluate((el) => el.getBoundingClientRect().x);
  expect(await title.evaluate((el) => el.getBoundingClientRect().x)).toBeCloseTo(x);
  await expect(bar).toHaveText(await title.innerText());
  await page.evaluate(() => window.scrollTo({ top: 960, behavior: "instant" }));
  await expect(title).not.toBeInViewport();

  if (page.viewportSize()!.width < 768) {
    await expect(bar).toBeVisible();
    await expect.poll(() => bar.evaluate((el) => el.getBoundingClientRect().top)).toBeCloseTo(0);
    await page.evaluate(() => window.scrollBy({ top: -160, behavior: "instant" }));
    await expect.poll(() => bar.evaluate((el) => {
      const header = document.querySelector("header")!.getBoundingClientRect();
      return header.bottom > 0 && Math.abs(el.getBoundingClientRect().top - header.bottom) <= 1;
    })).toBe(true);
    await expect(bar).toBeVisible();
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
    await expect(bar).toBeHidden();
  } else {
    await expect(bar).toBeHidden();
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test("첫 화면에서 스크립트가 늦게 도착해도 사용자가 내린 위치와 상세 제목을 유지한다", async ({ page }) => {
  let release!: () => void;
  const ready = new Promise<void>((resolve) => { release = resolve; });
  await page.route(/\/_next\/static\/.*\.js(?:\?|$)/, async (route) => {
    await ready;
    await route.continue();
  });
  const bar = page.locator("[data-mobile-detail-title]");
  try {
    await page.goto("/programs/SP-045", { waitUntil: "commit" });
    await expect(page.locator("main h1")).toBeVisible();
    await expect(bar).toHaveAttribute("data-mobile-detail-title", "false");
    await page.evaluate(() => window.scrollTo({ top: 960, behavior: "instant" }));
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(700);
  } finally {
    release();
  }
  await page.waitForLoadState("load");
  await expect(page.locator("main h1")).not.toBeInViewport();
  if (page.viewportSize()!.width < 768) {
    await expect(bar).toBeVisible();
    await expect.poll(() => bar.evaluate((el) => el.getBoundingClientRect().top)).toBeCloseTo(0);
    await page.evaluate(() => window.scrollBy({ top: -120, behavior: "instant" }));
    await expect.poll(() => bar.evaluate((el) => {
      const bottom = document.querySelector("header")!.getBoundingClientRect().bottom;
      return bottom > 0 && Math.abs(el.getBoundingClientRect().top - bottom) <= 1;
    })).toBe(true);
  }
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(600);
});

test("작물과 지역 전용 고정 메뉴에는 별도 제목 줄이 추가되지 않는다", async ({ page }) => {
  for (const path of ["/crops/rice", "/regions/gyeonggi", "/regions/gyeonggi/hwaseong"]) {
    await page.goto(path, { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("navigation", { name: "현재 위치" })).toBeVisible();
    await expect(page.locator("[data-mobile-detail-title]")).toHaveCount(0);
  }
});
