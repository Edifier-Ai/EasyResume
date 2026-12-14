import { expect, request as createRequestContext, test } from "@playwright/test";

test("public landing keeps the private app reachable under security headers", async ({ page }) => {
  const response = await page.goto("/");

  expect(response?.status()).toBe(200);
  expect(response?.headers()["content-security-policy"]).toContain("script-src-attr 'none'");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("免费在线简历制作");
  await expect(page.locator('[data-analytics-policy="public-production-only"]')).toHaveCount(1);
  const baiduAnalytics = page.locator('script[src^="https://hm.baidu.com/hm.js?"]');
  // Local builds and automated browsers must not pollute production analytics.
  await expect(baiduAnalytics).toHaveCount(0);

  const health = await page.request.get("/api/health");
  expect(health.status()).toBe(200);
  expect(await health.json()).toMatchObject({ status: "ok", shareStore: "ok" });
  const release = (await (await page.request.get("/release.json")).json()) as {
    version: string;
    sha: string;
    dirty: boolean;
  };
  expect(release.version).toMatch(/^\d+\.\d+\.\d+$/);
  const expectedSha = process.env.EXPECT_RELEASE_SHA;
  if (expectedSha) expect(release.sha).toBe(expectedSha);
  else expect(release.sha).toMatch(/^(unknown|[0-9a-f]{40})$/);
  if (process.env.EXPECT_RELEASE_DIRTY) {
    expect(release.dirty).toBe(process.env.EXPECT_RELEASE_DIRTY === "true");
  }

  await page.getByRole("link", { name: "免费制作简历" }).first().click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { level: 1, name: "我的简历" })).toBeVisible();
  await expect(page.getByRole("button", { name: "新建简历" }).first()).toBeEnabled();
});

test("SEO discovery surfaces stay canonical, crawlable and enforce 308 alias redirects", async ({
  page,
}) => {
  const response = await page.goto("/");
  expect(response?.status()).toBe(200);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /^https:\/\/resume\.esaylab\.com\/?$/
  );
  await expect(page.getByRole("link", { name: "项目故事与作者" })).toHaveAttribute(
    "href",
    "https://summer2077.com/projects/easy-resume/"
  );

  const robots = await page.request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain("Sitemap:");

  const sitemap = await page.request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  expect(xml.match(/<loc>/g)).toHaveLength(76);
  expect(xml).not.toMatch(/\/(dashboard|editor|settings|r)(\/|<)/);
  expect(xml.match(/<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/g)).toHaveLength(76);

  // GEO discovery files
  const llms = await page.request.get("/llms.txt");
  expect(llms.status()).toBe(200);
  expect(await llms.text()).toContain("/llms-full.txt");
  const llmsFull = await page.request.get("/llms-full.txt");
  expect(llmsFull.status()).toBe(200);
  expect(await llmsFull.text()).toContain("/tools/ats-pdf-checker");

  // 308 permanent redirects for common short aliases
  for (const [source, destination] of [
    ["/templates", "/resume-templates"],
    ["/template", "/resume-templates"],
    ["/examples", "/resume-examples"],
    ["/example", "/resume-examples"],
    ["/guide", "/guides"],
    ["/tool", "/tools"],
    ["/ats", "/tools/ats-pdf-checker"],
    ["/jd", "/tools/jd-keyword-match"],
    ["/photo", "/tools/resume-photo"],
    ["/word", "/tools/word-resume"],
    ["/score", "/tools/resume-score"],
    ["/compare", "/compare/free-resume-builders"],
  ] as const) {
    const redirect = await page.request.get(source, { maxRedirects: 0 });
    expect(redirect.status(), source).toBe(308);
    expect(redirect.headers().location, source).toBe(destination);
  }

  // Spot-check newly added SEO/GEO tool, guide and example pages
  for (const [path, heading] of [
    ["/tools", "免注册的免费简历与求职工具集合"],
    ["/tools/resume-score", "免费在线简历体检与打分工具"],
    ["/tools/ats-pdf-checker", "免费简历 ATS 解析与 PDF 文字层检测"],
    ["/tools/jd-keyword-match", "免费简历与岗位 JD 关键词匹配工具"],
    ["/tools/resume-photo", "免费简历证件照裁剪与一键换底"],
    ["/tools/word-resume", "免费无水印 Word（DOCX）简历模板与在线导出"],
    ["/compare/free-resume-builders", "真正免费的在线简历制作网站怎么选？"],
    ["/resume-examples/java-backend", "Java 后端工程师简历范文"],
    ["/guides/postgrad-to-spring-recruitment", "考研后转春招简历怎么写"],
  ] as const) {
    const res = await page.goto(path);
    expect(res?.status(), path).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toContainText(heading);
  }

  await page.goto("/guides");
  await expect(
    page.getByRole("heading", { level: 1, name: "简历怎么写：7 个高频难题实操拆解" })
  ).toBeVisible();
  await page.getByRole("link", { name: /简历关键词怎么匹配 JD/ }).click();
  await expect(page).toHaveURL(/\/guides\/ats-keywords$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("简历关键词怎么匹配 JD");

  const trailingSlash = await page.request.get("/resume-builder/", { maxRedirects: 0 });
  expect(trailingSlash.status()).toBe(308);
  expect(trailingSlash.headers().location).toBe("/resume-builder");

  await page.goto("/dashboard");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
});

test("POST /api/events counts allowlisted events, skips audit header, and rejects extra payloads", async ({
  page,
}) => {
  const beforeRes = await page.request.get("/api/events?days=7");
  expect(beforeRes.status()).toBe(200);
  const before = (await beforeRes.json()) as {
    totals: Record<string, number>;
    events: string[];
  };
  expect(before.events).toHaveLength(38);
  const prevDocx = before.totals.export_docx ?? 0;

  // Audit header must skip counting
  const auditRes = await page.request.post("/api/events", {
    headers: { "X-Easy-Resume-Audit": "1" },
    data: { event: "export_docx" },
  });
  expect(auditRes.status()).toBe(200);
  expect(await auditRes.json()).toMatchObject({ ok: true, counted: false, event: "export_docx" });

  // Extra fields and unknown event names must be rejected
  expect(
    (
      await page.request.post("/api/events", {
        data: { event: "export_docx", resumeName: "should-reject" },
      })
    ).status()
  ).toBe(400);
  expect(
    (
      await page.request.post("/api/events", {
        data: { event: "unknown_event_name" },
      })
    ).status()
  ).toBe(400);

  // Valid allowlisted event increments atomically
  const countedRes = await page.request.post("/api/events", {
    data: { event: "export_docx" },
  });
  expect(countedRes.status()).toBe(200);
  expect(await countedRes.json()).toMatchObject({ ok: true, counted: true, event: "export_docx" });

  const afterRes = await page.request.get("/api/events?days=7");
  expect(afterRes.status()).toBe(200);
  const after = (await afterRes.json()) as { totals: Record<string, number> };
  expect(after.totals.export_docx).toBe(prevDocx + 1);
});

test("dashboard shows template/guide links, real-time checkup score badge, create dialog defaults, and application tracker tab", async ({
  page,
}) => {
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { level: 1, name: "我的简历" })).toBeVisible();
  await expect(page.getByRole("link", { name: "模板库" }).first()).toHaveAttribute(
    "href",
    "/resume-templates"
  );
  await expect(page.getByRole("link", { name: "写作指南" }).first()).toHaveAttribute(
    "href",
    "/guides"
  );

  // Create dialog: Escape restores focus, default highlights classic with 点击即创建
  const createButton = page.getByRole("button", { name: "新建简历" }).first();
  await createButton.click();
  const dialog = page.getByRole("dialog", { name: "新建简历" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("推荐 · 应届生/网申首选");
  await expect(dialog).toContainText("点击即创建");

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(createButton).toBeFocused();

  // Create a sample resume so dashboard card displays a live checkup score
  await createButton.click();
  await dialog.getByRole("radio", { name: "套用范文示例" }).click();
  await dialog.getByRole("button", { name: /经典单栏/ }).click();
  await expect(page).toHaveURL(/\/editor\/[A-Za-z0-9_-]+$/);
  await expect(page.getByRole("button", { name: "导出" })).toBeVisible();

  await page.goto("/dashboard");
  await expect(page.getByText(/体检 \d+/).first()).toBeVisible();

  // Switch to Application Tracker tab
  const appTab = page.getByRole("tab", { name: /投递看板/ });
  await appTab.click();
  await expect(appTab).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("button", { name: /新增投递记录/ })).toBeVisible();
});

test("settings and privacy disclose 11 anonymous events, toggle controls, and all 10 providers including 火山方舟", async ({
  page,
}) => {
  await page.goto("/settings");
  await expect(page.getByRole("heading", { level: 1, name: "设置" })).toBeVisible();

  // All 10 providers including 火山方舟
  await expect(page.getByText(/10 家服务商/).first()).toBeVisible();
  await expect(page.getByText(/火山方舟/).first()).toBeVisible();

  const byok = page.getByRole("switch", { name: "启用个人 API 密钥" });
  await expect(byok).toBeVisible();
  await byok.click();
  await expect(page.getByRole("combobox", { name: "模型服务商" })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "点评犀利度" })).toBeVisible();

  // Anonymous counter switch on settings
  const settingsAnalyticsSwitch = page.getByRole("switch", {
    name: "允许匿名统计功能使用次数",
  });
  await expect(settingsAnalyticsSwitch).toBeVisible();
  await expect(settingsAnalyticsSwitch).toHaveAttribute("aria-checked", "true");
  await settingsAnalyticsSwitch.click();
  await expect(settingsAnalyticsSwitch).toHaveAttribute("aria-checked", "false");

  // Privacy page discloses all allowlisted events, reflects toggle state, and states 20-record cap
  await page.goto("/privacy");
  await expect(page.getByText("匿名功能使用次数统计（共 38 项）")).toBeVisible();
  await expect(page.getByText("editor_first_edit")).toBeVisible();
  await expect(page.getByText("export_docx")).toBeVisible();
  await expect(page.getByText("returning_day_active")).toBeVisible();
  await expect(page.getByText(/保留最近 20 条/).first()).toBeVisible();

  const privacySwitch = page.locator("#privacy-analytics-switch");
  await expect(privacySwitch).toHaveAttribute("aria-checked", "false");
  await privacySwitch.click();
  await expect(privacySwitch).toHaveAttribute("aria-checked", "true");
});

test("share creation is readable with viewCount while public code cannot revoke and password shares require unlock", async ({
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
      viewCount?: number;
    };
    expect(publicSnapshot.results[0]).not.toHaveProperty("suggestion");
    expect(publicSnapshot.viewCount).toBe(1);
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

  await expect(page.getByRole("heading", { level: 1, name: "我的简历" })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
  ).toBe(true);
});

test("public landing fits a narrow mobile viewport without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");

  await expect(page.getByRole("heading", { level: 1 })).toContainText("免费在线简历制作");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
  ).toBe(true);
});
