import { expect, test, type Page } from "./fixtures";

interface Save {
  age_group?: string;
  answers: Record<string, unknown>;
  top_regions: string[];
  top_crops: string[];
  recommended_programs: string[];
}

const options = (page: Page) => page.locator("main button[aria-pressed]");
const selected = (page: Page) => page.locator("main button[aria-pressed=true]");
const step = (page: Page, n: number) =>
  expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", String(n));

async function pick(page: Page, n: number, index = 0) {
  await step(page, n);
  await options(page).nth(index).click();
}

async function startQuick(page: Page, choices: number[]) {
  const saves: Save[] = [];
  await page.route("**/api/assess", async (route) => {
    saves.push(route.request().postDataJSON());
    await route.fulfill({ json: { success: true } });
  });
  await page.goto("/match?mode=quick");
  for (const [index, choice] of choices.entries()) await pick(page, index + 1, choice);
  await expect(page.locator('[data-assess-result="quick"]')).toBeVisible();
  await expect(page.locator("main h1")).toBeFocused();
  await expect.poll(() => saves.length).toBe(1);
  return saves;
}

async function continueTo(page: Page, mode: "assess" | "match") {
  await page.locator(`[data-assess-result] a[href="/match?mode=${mode}"]`).click();
  await expect(page).toHaveURL(`/match?mode=${mode}`);
  await step(page, 1);
}

const programIds = (page: Page) => page.locator('main a[href^="/programs/SP-"]')
  .evaluateAll((links) => links.map((link) => link.getAttribute("href")!.split("/").at(-1)));

test("빠른 점검 → 적합도 → 정착 유형에서 수정한 연령, 자금, 가족을 반영하고 비교와 이전 기록을 연결한다", async ({ page }) => {
  test.setTimeout(70_000);
  if (page.viewportSize()!.width < 768) await page.setViewportSize({ width: 320, height: 568 });
  const saves = await startQuick(page, [1, 2, 1, 1]);
  await continueTo(page, "assess");
  await expect(selected(page)).toContainText("만 39세 이하");
  await pick(page, 1, 3);
  for (let n = 2; n <= 5; n++) await pick(page, n);
  await step(page, 6);
  await expect(selected(page)).toContainText("1억 원 이상 3억 원 미만");
  await page.getByRole("button", { name: "이대로 넘어가기" }).click();
  for (let n = 7; n <= 13; n++) await pick(page, n);
  await pick(page, 14, 2);
  await pick(page, 15, 2);
  await expect(page.getByText("총점 12점", { exact: true })).toBeVisible();
  await expect(page.locator("main h1")).toBeFocused();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect.poll(() => saves.length).toBe(2);
  expect(saves[1]).toMatchObject({ age_group: "60plus", answers: { q3: 3, __assess_total_score: 12 } });
  expect(await programIds(page)).toEqual(saves[1].recommended_programs);
  await page.locator("main details summary").first().click();
  await expect(page.locator("main details[open] a").first()).toBeVisible();

  await continueTo(page, "match");
  await expect(page.locator("main select")).toHaveValue("60plus");
  const carried = new Map([[5, "경험 없음"], [7, "자녀 동반 가족"], [9, "임산물·산림 활동"], [10, "산간 마을"]]);
  for (let n = 1; n <= 10; n++) {
    await step(page, n);
    if (carried.has(n)) {
      await expect(selected(page)).toContainText(carried.get(n)!);
      await page.getByRole("button", { name: /이대로 넘어가기|결과 보기/ }).click();
    } else {
      await expect(selected(page)).toHaveCount(0);
      await options(page).first().click();
      if (n === 2 || n === 3) await page.getByRole("button", { name: "다음", exact: true }).click();
    }
  }
  await expect(page.locator("main h1")).toHaveText("귀산촌형");
  await expect(page.locator("main h1")).toBeFocused();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await expect.poll(() => saves.length).toBe(3);
  expect(saves[2]).toMatchObject({ age_group: "60plus", answers: { household: ["family-kids"], budget: ["under-30m"] } });
  expect(await programIds(page)).toEqual(saves[2].recommended_programs);
  const compare = page.getByRole("link", { name: "추천 지역 3곳 비교하기" });
  const url = `/regions/compare?regions=${saves[2].top_regions.join(",")}`;
  await expect(compare).toHaveAttribute("href", url);
  const reasons = page.getByRole("group", { name: "추천 이유" });
  const original = await reasons.allTextContents();
  expect(original.length).toBeGreaterThan(0);
  const crops = page.locator('main a[href^="/crops/"]');
  const originalCrops = await crops.allTextContents();
  expect(originalCrops.length).toBe(saves[2].top_crops.length);
  await page.getByRole("link", { name: /이전 진단 결과/ }).click();
  await page.locator('[data-assess-reopen="match"]').click();
  await expect(reasons).toHaveText(original);
  await expect(crops).toHaveText(originalCrops);
  await expect(compare).toHaveAttribute("href", url);
  expect(saves).toHaveLength(3);
  await compare.click();
  await expect(page).toHaveURL(url);
  await expect(page.locator("#compare-content")).toBeAttached();
});

test("1억 미만은 세부 답을 추정하지 않고 새로고침으로 이어받은 응답이 사라진다", async ({ page }) => {
  await startQuick(page, [0, 1, 2, 0]);
  await continueTo(page, "assess");
  await page.getByRole("button", { name: "이대로 넘어가기" }).click();
  for (let n = 2; n <= 5; n++) await pick(page, n);
  await step(page, 6);
  await expect(page.getByText(/빠른 점검에서 1억 미만/)).toBeVisible();
  await expect(selected(page)).toHaveCount(0);
  await page.reload();
  await step(page, 1);
  await expect(selected(page)).toHaveCount(0);
});

test("이전 빠른 점검에서 바로 유형 진단으로 넘어가도 새 진단에는 값이 남지 않는다", async ({ page }) => {
  await startQuick(page, [3, 0, 0, 2]);
  await page.getByRole("link", { name: /이전 진단 결과/ }).click();
  await page.locator('[data-assess-reopen="quick"]').click();
  await continueTo(page, "match");
  await expect(page.locator("main select")).toHaveValue("50s");
  await page.getByRole("button", { name: "처음으로", exact: true }).click();
  await expect(page.locator("#gateway-history-title")).toBeVisible();
  await page.locator('main a[href="/match?mode=match"]').click();
  await expect(page.locator("main select")).toHaveValue("");
});
