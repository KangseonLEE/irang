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
          beforeHeading: bar.bottom <= heading.top,
          inside: parts.every(rect => rect.left >= 0 && rect.right <= innerWidth && rect.width > 0),
        };
      });
      expect(box).toEqual({ gap: 0, beforeHeading: true, inside: true });
    }
    await nav.getByRole("link").first().focus();
    await page.keyboard.press("Tab");
    await expect(nav.getByRole("link").nth(1)).toBeFocused();
  });
}
