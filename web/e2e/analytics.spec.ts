import { expect, test } from "@playwright/test";

test("local and automated checks do not send production analytics", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (
      request.url().includes("hm.baidu.com") ||
      request.url().includes("posthog.com") ||
      request.url().includes("/_ph/") ||
      request.url().includes("/api/page-view/") ||
      request.url().includes("/api/events")
    ) {
      requests.push(request.url());
    }
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "免费制作简历" }).first().click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(requests).toEqual([]);
});

test("entering the private app unloads a previously running analytics document", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  // Emulate state left by a third-party vendor. Deleting a script tag alone
  // would leave this global alive; a separate root document must remove it.
  await page.evaluate(() => { window._hmt = [["_trackPageview", "/"]] as Array<[string, ...unknown[]]>; });
  await page.getByRole("link", { name: "免费制作简历" }).first().click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => Boolean(window._hmt))).toBe(false);
  await page.goBack();
  await expect(page).toHaveURL("/");
  await page.goForward();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  expect(await page.evaluate(() => Boolean(window._hmt))).toBe(false);
});

test("private direct entries never include a Baidu loader", async ({ page }) => {
  for (const path of ["/settings", "/privacy", "/r/invalid-share-code"]) {
    await page.goto(path);
    await expect(page.locator("body")).toBeVisible();
    await expect(page.locator('[data-analytics-policy="public-production-only"]')).toHaveCount(0);
    await expect(page.locator('script[src*="hm.baidu.com"]')).toHaveCount(0);
    expect(await page.evaluate(() => Boolean(window._hmt))).toBe(false);
  }
});

test("the score explanation lists all seven weights totalling 100 percent", async ({ page }) => {
  await page.goto("/ai-resume-review");
  const weights = await page.getByText(/^权重 \d+%$/).allTextContents();
  expect(weights).toHaveLength(7);
  expect(weights.reduce((total, text) => total + Number(text.match(/\d+/)?.[0]), 0)).toBe(100);
});
