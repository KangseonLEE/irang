import { expect, test } from "./fixtures";

for (const { path, from, mode, count } of [
  { path: "/crops/rice", from: "crop_detail_top", mode: "quick", count: 4 },
  { path: "/programs/SP-045", from: "program_detail_top", mode: "assess", count: 15 },
]) {
  test(`${path}에서 ${mode} 완료 후 상세로 돌아가거나 결과를 다시 볼 수 있다`, async ({ page }) => {
    test.setTimeout(60_000);
    const saves: { entry_from: string; entry_path: string }[] = [];
    await page.route("**/api/assess", async (route) => {
      saves.push(route.request().postDataJSON());
      await route.fulfill({ json: { success: true } });
    });
    await page.addInitScript(() => {
      localStorage.setItem("irang-internal", "1");
      window.gtag = (type, action, params) => {
        if (type === "event" && params && typeof params === "object" && "event_label" in params) {
          const key = "test-" + action;
          const labels = JSON.parse(sessionStorage.getItem(key) ?? "[]");
          sessionStorage.setItem(key, JSON.stringify([...labels, params.event_label]));
        }
      };
    });
    const labels = (event: string) =>
      page.evaluate((name) => JSON.parse(sessionStorage.getItem("test-" + name) ?? "[]"), event);

    await page.goto(path, { waitUntil: "domcontentloaded" });
    const entry = page.locator(`a[data-assess-entry="${from}"]`);
    await expect(entry).toHaveCount(2);
    await expect(entry.first()).toHaveText(/빠른 점검.*4문항 · 약 1분/);
    await expect(entry.last()).toHaveText(/적합도 진단.*15문항 · 약 4분/);
    await entry.first().scrollIntoViewIfNeeded();
    await expect.poll(() => labels("diagnosis_flow")).toEqual([`${from}:all:view`]);
    await page.locator(`a[data-assess-entry="${from}"][data-assess-mode="${mode}"]`).click();
    await page.waitForURL(`**/match?mode=${mode}`);
    const first = page.locator("main button[aria-pressed]").first();
    for (let i = 0; i < count; i++) {
      await expect(page.getByRole("progressbar")).toHaveAttribute("aria-valuenow", String(i + 1));
      await first.click();
    }
    const result = page.locator(`[data-assess-result="${mode}"]`);
    await expect(result.getByRole("link", { name: /보던 (작물로|지원사업으로) 돌아가기/ })).toHaveAttribute("href", path);
    await expect.poll(() => saves).toMatchObject([{ entry_from: from, entry_path: path }]);
    const title = await result.locator("h1").innerText();
    const expected = [`${from}:all:view`, `${from}:${mode}:click`, `${from}:${mode}:first_answer`, `${from}:${mode}:complete`];
    await expect.poll(() => labels("diagnosis_flow")).toEqual(expected);

    await result.getByRole("link", { name: /이전 진단 결과/ }).click();
    await expect(page.locator("#gateway-history-title")).toBeVisible();
    await page.locator(`[data-assess-reopen="${mode}"]`).click();
    await expect(result.locator("h1")).toHaveText(title);
    await expect(result.getByText(/보던 .*돌아가기/)).toHaveCount(0);
    await expect.poll(() => labels("assess_result_reopen")).toEqual([mode]);
    expect((await labels("diagnosis_flow")).filter((v: string) => v.endsWith(":complete"))).toHaveLength(1);
    expect(saves).toHaveLength(1);
  });
}

test("더보기에서 최근 결과와 예전 기록을 열고, 확인 후 전체 삭제할 수 있다", async ({ page }) => {
  await page.goto("/more", { waitUntil: "domcontentloaded" });
  const shortcut = page.getByRole("link", { name: /이전 진단 결과/ });
  await expect(shortcut).toHaveCount(0);
  await page.evaluate(() => {
    localStorage.setItem("irang_assess_history", JSON.stringify([
      {
        kind: "quick", resultId: "quick0000001", savedAt: "2026-12-15T01:00:00Z",
        answers: { ageGroup: "40s", family: "alone", farming: "side", capital: "low" },
      },
      {
        resultId: "match0000001", savedAt: "2026-12-13T10:00:00Z",
        farmTypeId: "guichon", farmTypeLabel: "귀촌형", topRegions: ["경기"],
      },
    ]));
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(shortcut).toContainText("2건");
  await shortcut.click();
  const history = page.getByRole("region", { name: "이전 진단 결과" });
  await expect(history.locator("li")).toHaveCount(1);
  await expect(history.locator("li")).toContainText("빠른 점검");
  await history.getByRole("button", { name: "전체 2건 보기" }).click();
  await expect(history.locator("li")).toHaveCount(2);
  await history.locator('[data-assess-reopen="match"]').click();
  await expect(page.locator('[data-assess-result="match"] h1')).toBeVisible();
  await page.getByRole("button", { name: "이전 진단 목록" }).click();
  await expect(history.locator("li")).toHaveCount(2);
  await history.getByRole("button", { name: "접기" }).click();
  await expect(history.locator("li")).toHaveCount(1);
  await history.getByRole("button", { name: "전체 삭제" }).click();
  await page.getByRole("button", { name: "취소", exact: true }).click();
  await expect(history).toBeVisible();
  await history.getByRole("button", { name: "전체 삭제" }).click();
  await page.getByRole("button", { name: "모두 지우기" }).click();
  await expect(history).toHaveCount(0);
  await page.goto("/more", { waitUntil: "domcontentloaded" });
  await expect(shortcut).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("irang_assess_history"))).toBeNull();
});
