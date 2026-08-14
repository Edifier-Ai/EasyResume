import { expect, request as createRequestContext, test } from "@playwright/test";

test("public landing keeps the private app reachable under security headers", async ({ page }) => {
  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  expect(response?.headers()["content-security-policy"]).toContain("script-src-attr 'none'");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("免费在线简历制作");
  await expect(page.locator("head #baidu-analytics")).toHaveCount(1);
  const baiduAnalytics = page.locator('script[src^="https://hm.baidu.com/hm.js?"]');
  await expect(baiduAnalytics).toHaveCount(1);
  await expect(baiduAnalytics).toHaveAttribute(
    "referrerpolicy",
    "strict-origin-when-cross-origin"
  );

  const health = await page.request.get("/api/health");
  expect(health.status()).toBe(200);
  expect(await health.json()).toMatchObject({ status: "ok", shareStore: "ok" });
  const release = (await (await page.request.get("/release.json")).json()) as {
    sha: string;
    dirty: boolean;
  };
  const expectedSha = process.env.EXPECT_RELEASE_SHA;
  if (expectedSha) expect(release.sha).toBe(expectedSha);
  else expect(release.sha).toMatch(/^(unknown|[0-9a-f]{40})$/);
  if (process.env.EXPECT_RELEASE_DIRTY) {
    expect(release.dirty).toBe(process.env.EXPECT_RELEASE_DIRTY === "true");
  }

  await page.getByRole("link", { name: "免费制作简历" }).first().click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { level: 1, name: "写简历，本该这么简单" })).toBeVisible();
  await expect(page.getByRole("button", { name: "新建简历" }).first()).toBeEnabled();
});

test("SEO discovery surfaces stay canonical, crawlable and free of private routes", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /^https:\/\/resume\.esaylab\.com\/?$/,
  );
  await expect(page.getByRole("link", { name: "项目故事与作者" })).toHaveAttribute(
    "href",
    "https://summer2077.com/projects/easy-resume/",
  );

  const robots = await page.request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain("Sitemap:");

  const sitemap = await page.request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  expect(xml.match(/<loc>/g)).toHaveLength(34);
  expect(xml).not.toMatch(/\/(dashboard|editor|settings|r)(\/|<)/);
  expect(xml.match(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/g)).toHaveLength(34);

  await page.goto("/guides");
  await expect(page.getByRole("heading", { level: 1, name: "简历写作指南" })).toBeVisible();
  await page.getByRole("link", { name: /ATS 简历关键词怎么写/ }).click();
  await expect(page).toHaveURL(/\/guides\/ats-keywords$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("ATS 简历关键词");

  const trailingSlash = await page.request.get("/resume-builder/", { maxRedirects: 0 });
  expect(trailingSlash.status()).toBe(308);
  expect(trailingSlash.headers().location).toBe("/resume-builder");

  await page.goto("/dashboard");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("a new local resume opens the editor", async ({ page }) => {
  await page.goto("/dashboard");
  const createButton = page.getByRole("button", { name: "新建简历" }).first();
  await createButton.click();
  const dialog = page.getByRole("dialog", { name: "先挑个模板" });
  await expect(dialog).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(createButton).toBeFocused();
  await createButton.click();

  await dialog.getByRole("button", { name: /经典单栏/ }).click();

  await expect(page).toHaveURL(/\/editor\/[A-Za-z0-9_-]+$/);
  await expect(page.getByRole("button", { name: "导出" })).toBeVisible();
});

test("settings controls have usable accessible names", async ({ page }) => {
  await page.goto("/settings");
  await expect(page.getByRole("heading", { level: 1, name: "设置" })).toBeVisible();

  const byok = page.getByRole("switch", { name: "启用 BYOK" });
  await expect(byok).toBeVisible();
  await byok.click();
  await expect(page.getByRole("combobox", { name: "模型商" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "点评犀利度" })).toBeVisible();
});

test("share creation is readable but the public code is not a delete credential", async ({
  page,
}) => {
  const created = await page.request.post("/api/share", {
    data: {
      results: [
        {
          agentId: "universe-factory",
          rememberedKeywords: ["React"],
          firstImpressionScore: 82,
          passed: true,
          roast: "成果清晰，可以继续量化影响。",
          suggestion: { text: "补充项目规模和协作范围。" },
        },
      ],
    },
  });
  expect(created.status()).toBe(201);
  const { code } = (await created.json()) as { code: string };
  expect(code).toMatch(/^[A-Za-z0-9_-]{12}$/);
  const revokeCookie = created.headers()["set-cookie"]?.split(";", 1)[0];
  expect(revokeCookie).toMatch(/^easy_resume_revoke_[A-Za-z0-9_-]{12}=/);

  const anonymous = await createRequestContext.newContext({
    baseURL: process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3000",
  });
  try {
    const publicRead = await anonymous.get(`/api/share/${code}`);
    expect(publicRead.status()).toBe(200);
    const publicSnapshot = (await publicRead.json()) as {
      results: Array<Record<string, unknown>>;
    };
    expect(publicSnapshot.results[0]).not.toHaveProperty("suggestion");
    expect((await anonymous.delete(`/api/share/${code}`)).status()).toBe(403);
    expect(
      (await anonymous.post("/api/screening", { data: { prompt: "legacy" } })).status()
    ).toBe(410);
  } finally {
    await anonymous.dispose();
  }

  // Standalone E2E uses local HTTP, so the production-only Secure cookie cannot
  // be replayed automatically. Supply the captured HttpOnly capability exactly
  // as an HTTPS user agent would; never weaken the route's cookie attributes.
  expect(
    (
      await page.request.delete(`/api/share/${code}`, {
        headers: { cookie: revokeCookie ?? "" },
      })
    ).status()
  ).toBe(200);
  expect((await page.request.get(`/api/share/${code}`)).status()).toBe(404);
});

test("dashboard fits a narrow mobile viewport without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/dashboard");

  await expect(page.getByRole("heading", { level: 1, name: "写简历，本该这么简单" })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
  ).toBe(true);
});

test("public landing fits a narrow mobile viewport without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toContainText("免费在线简历制作");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBe(true);
});
