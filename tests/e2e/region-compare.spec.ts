import { expect, test, type Page } from "./fixtures";

const trio = ["jeonnam:jangseong", "jeonnam:damyang", "jeonnam:suncheon"];
const ids = (page: Page) => new URL(page.url()).searchParams.get("regions")?.split(",");
const search = (page: Page) => page.getByRole("combobox", { name: "지역 검색" });

async function choose(page: Page, name: string) {
  const input = search(page);
  await input.fill(name);
  await expect(page.getByRole("option", { name: new RegExp(name) }).first()).toBeVisible();
  await input.press("Enter");
}

test("같은 도 세 곳을 유지하고 선택한 자리만 교체한다", async ({ page }) => {
  await page.goto("/regions/compare?tab=suitability&crop=rice");
  for (const [i, name] of ["장성군", "담양군", "순천시"].entries()) {
    await choose(page, name);
    await expect.poll(() => ids(page)).toEqual(trio.slice(0, i + 1));
  }

  await expect(search(page)).toBeEnabled();
  await page.getByRole("button", { name: "전남 담양군 교체" }).click();
  await expect(search(page)).toBeFocused();
  await search(page).press("Escape");
  expect(ids(page)).toEqual(trio);
  await page.getByRole("button", { name: "전남 담양군 교체" }).click();
  await choose(page, "춘천시");
  await expect.poll(() => ids(page)).toEqual([trio[0], "gangwon:chuncheon", trio[2]]);
  expect(new URL(page.url()).searchParams.get("crop")).toBe("rice");
  await expect(page.getByRole("tab", { name: "작물 적합성" })).toHaveAttribute("aria-selected", "true");

  await choose(page, "담양군");
  const prompt = page.getByRole("group", { name: "교체할 지역 선택" });
  await expect(prompt).toBeVisible();
  expect(ids(page)).toEqual([trio[0], "gangwon:chuncheon", trio[2]]);
  await prompt.getByRole("button", { name: "강원 춘천시" }).click();
  await expect.poll(() => ids(page)).toEqual(trio);

  await page.getByRole("tab", { name: "생활 인프라" }).click();
  await expect(page.getByRole("tab", { name: "생활 인프라" })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("link", { name: "전남 장성군 지역 상세" })).toHaveAttribute("href", "/regions/jeonnam/jangseong");
  await expect(page.getByRole("link", { name: "전남 담양군 지원사업" })).toHaveAttribute("href", "/regions/jeonnam/damyang#sigungu-programs");
  await expect(page.getByRole("link", { name: "정착 비용 계산하기" })).toHaveAttribute("href", "/costs#simulator");
  if ((page.viewportSize()?.width ?? 0) < 768) {
    const labels = page.getByRole("list", { name: "비교 중인 지역" });
    await expect(labels.getByRole("listitem")).toHaveCount(3);
    await page.locator("#next-regions").scrollIntoViewIfNeeded();
    await expect(labels).toBeInViewport({ ratio: 1 });
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
});

test("랭킹의 비교 담기는 상세 열기와 독립적이며 순서와 개수를 지킨다", async ({ page }) => {
  await page.goto("/regions/ranking?sido=전남");
  const picks = page.getByRole("button", { name: /전남 .+ 비교 담기$/ });
  await expect(picks.first()).toBeVisible();
  const selected = await page.getByRole("link", { name: /위 .+ 상세 정보 열기$/ }).evaluateAll(
    (links) => links.slice(0, 4).map((link) => link.getAttribute("href")!.split("/").slice(-2).join(":")),
  );
  for (let i = 0; i < 3; i++) await picks.nth(i).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(picks.nth(3)).toBeDisabled();
  await page.getByRole("button", { name: /비교에서 빼기$/ }).nth(1).click();
  await picks.nth(3).click();
  await page.getByRole("link", { name: "3곳 비교하기" }).click();
  await expect.poll(() => ids(page)).toEqual([selected[0], selected[2], selected[3]]);
  await expect(page.getByRole("button", { name: /전남 .+ 교체$/ })).toHaveCount(3);
});

test("비교 결과에서 지원사업과 비용 계산기의 제목까지 바로 이동한다", async ({ page }) => {
  for (const [name, hash] of [
    ["전남 담양군 지원사업", "sigungu-programs"],
    ["정착 비용 계산하기", "simulator"],
  ]) {
    await page.goto(`/regions/compare?regions=${trio.join(",")}&tab=infra`);
    await page.getByRole("link", { name }).click();
    await expect(page).toHaveURL(new RegExp(`#${hash}$`));
    const heading = page.locator(`#${hash} h2`).first();
    await expect(heading).toBeInViewport({ ratio: 1 });
    await expect.poll(() => heading.evaluate((el) => {
      const { left, top, height } = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(left + 4, top + height / 2));
    })).toBe(true);
    await page.reload();
    await expect(heading).toBeInViewport({ ratio: 1 });
  }
});
