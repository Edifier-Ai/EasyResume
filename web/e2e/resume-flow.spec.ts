import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { createResume, createSection, createContentItem } from "../src/lib/schema";
import type { Resume, TemplateId } from "../src/lib/types";

const SOURCE = `林知远
前端工程师
lin.zhiyuan@example.com
13800138000
工作经历
2022.03 - 至今 星河科技 前端工程师
40% 的加载耗时下降，覆盖 12 个业务模块。
项目经历
2023.01 - 2024.12 数据看板
搭建组件库，将首屏加载时间从 3.2 秒降至 1.1 秒。
教育经历
2018.09 - 2022.06 江南大学 计算机科学与技术 本科
专业技能
React、TypeScript、Node.js、Git`;

async function importText(page: Page) {
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "导入旧简历" }).click();
  await page.getByRole("textbox", { name: "旧简历全文" }).fill(SOURCE);
  await page.getByRole("button", { name: "开始解析" }).click();
  await expect(page.getByRole("dialog")).toContainText("星河科技");
  await page.getByRole("button", { name: "导入为新简历" }).click();
  await expect(page).toHaveURL(/\/editor\//);
  await expect(page.getByRole("button", { name: "导出", exact: true })).toBeVisible();
}

async function download(page: Page, format: string, info: TestInfo, name: string) {
  await page.getByRole("button", { name: "导出", exact: true }).click();
  const pending = page.waitForEvent("download", { timeout: 60_000 });
  await page.getByRole("menuitem", { name: new RegExp(`^导出 ${format}`) }).click();
  const file = await pending;
  const path = info.outputPath(name);
  await file.saveAs(path);
  expect(await file.failure()).toBeNull();
  return path;
}

async function readPdf(path: string) {
  const task = getDocument({ data: new Uint8Array(await readFile(path)) });
  const doc = await task.promise;
  try {
    const texts: string[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      texts.push(content.items.filter(i => "str" in i).map(i => "str" in i ? i.str : "").join(""));
    }
    return { pages: doc.numPages, text: texts.join("\n") };
  } finally { await task.destroy(); }
}

async function replaceJson(page: Page, resume: Resume) {
  const previousUrl = page.url();
  await page.getByRole("button", { name: "导入简历" }).click();
  await page.getByRole("tab", { name: "JSON 备份" }).click();
  await page
    .getByRole("dialog")
    .locator('input[type="file"][accept=".json,application/json"]')
    .setInputFiles({
      name: "acceptance.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({ resume })),
    });
  await expect(page.getByRole("dialog")).toBeHidden({ timeout: 15_000 });
  await expect(page).not.toHaveURL(previousUrl, { timeout: 15_000 });
  await expect(
    page.getByPlaceholder("请输入姓名").filter({ visible: true }).first()
  ).toHaveValue(resume.basics.name, { timeout: 15_000 });
  await expect(page.getByRole("button", { name: "导出", exact: true })).toBeVisible();
}

test("paste, correct, undo, save, export and reimport preserve resume information", async ({ page }, info) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", e => errors.push(e.message));
  await importText(page);
  const firstUrl = page.url();
  const name = page.getByPlaceholder("请输入姓名").filter({ visible: true }).first();
  await name.fill("林知远验收");
  await page.getByRole("button", { name: /撤销/ }).click();
  await expect(name).toHaveValue("林知远");
  await page.getByRole("button", { name: /重做/ }).click();
  await expect(name).toHaveValue("林知远验收");
  await expect(page.getByText(/已保存到本地/)).toBeVisible();
  await expect(page.getByText("本地实时", { exact: true })).toBeVisible();
  const completeness = page.getByRole("progressbar", { name: "信息完整度得分", exact: true });
  if (!(await completeness.isVisible())) {
    await page.getByRole("button", { name: /^简历体检/ }).click();
  }
  await expect(completeness).toBeVisible();
  const originalScore = Number(await completeness.getAttribute("aria-valuenow"));
  const role = page.getByPlaceholder("请输入求职意向").filter({ visible: true }).first();
  await role.fill("");
  await expect.poll(async () => Number(await completeness.getAttribute("aria-valuenow"))).toBeLessThan(originalScore);
  await role.fill("前端工程师");
  await expect(completeness).toHaveAttribute("aria-valuenow", String(originalScore));
  await page.reload();
  await expect(name).toHaveValue("林知远验收");
  const jsonPath = await download(page, "JSON", info, "edited.json");
  const { resume } = JSON.parse(await readFile(jsonPath, "utf8")) as { resume: Resume };
  const work = resume.sections.find(s => s.type === "work")?.items[0];
  expect(work?.heading).toBe("星河科技");
  expect(work?.dates).toEqual({ start: "2022-03", end: "" });
  expect(work?.text).toContain("40%");
  expect(resume.sections.find(s => s.type === "project")?.items[0].dates?.end).toBe("2024-12");
  const markdown = await download(page, "Markdown", info, "edited.md");
  expect(await readFile(markdown, "utf8")).toContain("40%");
  const pdfPath = await download(page, "PDF", info, "edited.pdf");
  const pdf = await readPdf(pdfPath);
  expect(pdf.text).toContain("林知远验收");
  expect(pdf.text).toContain("星河科技");
  expect(pdf.text).toContain("40%");
  expect(pdf.text).toContain("2024.12");
  await page.screenshot({ path: info.outputPath("desktop-editor.png"), fullPage: false });
  await page.goto("/dashboard");
  await page.getByRole("button", { name: /导入旧简历/ }).click();
  await page.getByRole("tab", { name: "上传 PDF" }).click();
  await page.getByRole("dialog").locator('input[type="file"]').setInputFiles(pdfPath);
  await expect(page.getByRole("dialog")).toContainText("林知远验收", { timeout: 30_000 });
  await page.getByRole("button", { name: "导入为新简历" }).click();
  await expect(page).toHaveURL(/\/editor\//);
  expect(page.url()).not.toBe(firstUrl);
  await expect(page.getByPlaceholder("请输入姓名").filter({ visible: true }).first()).toHaveValue("林知远验收");
  expect(errors).toEqual([]);
});

const templates: TemplateId[] = ["classic", "modern", "minimal", "elegant", "banner-curve", "banner-flat", "header-dark", "sidebar-left", "sidebar-right", "timeline", "compact", "card"];

test("without a key the AI coach explains its preview and makes no model request", async ({ page }) => {
  const modelCalls: string[] = [];
  page.on("request", req => { if (req.url().includes("/api/llm")) modelCalls.push(req.url()); });
  await importText(page);
  await expect(page.getByText("本地实时", { exact: true })).toBeVisible();
  const coach = page.getByRole("button", { name: /AI 深度陪练/ });
  if (!(await coach.isVisible())) await page.getByRole("button", { name: /^简历体检/ }).click();
  await coach.click();
  await expect(page.getByRole("dialog")).toContainText("不会虚构分数或改写简历");
  await page.getByRole("button", { name: /快捷配置 API/ }).click();
  await expect(page.getByRole("dialog", { name: /快捷配置个人 AI 模型/ })).toBeVisible();
  expect(modelCalls).toEqual([]);
});

test("all twelve templates export real Chinese text without losing the final paragraph", async ({ page }, info) => {
  test.setTimeout(240_000);
  await importText(page);
  for (const template of templates) {
    const resume = createResume(template);
    resume.basics.name = "模板验收";
    resume.basics.label = "前端工程师";
    resume.basics.email = "acceptance@example.com";
    resume.sections = [createSection("work", { items: [createContentItem({ heading: "星河科技", text: "<p>40% 性能提升，使用 React 与 TypeScript。</p><p>最终段落验收标记。</p>", dates: { start: "2022-10", end: "2024-12" } })] })];
    await replaceJson(page, resume);
    const output = await readPdf(await download(page, "PDF", info, `${template}.pdf`));
    expect(output.text, template).toContain("模板验收");
    expect(output.text, template).toContain("最终段落验收标记");
    expect(output.text, template).toContain("40%");
  }
});

test("long resumes remain complete with and without one-page fitting", async ({ page }, info) => {
  test.setTimeout(180_000);
  await importText(page);
  const resume = createResume("classic");
  resume.basics.name = "多页验收";
  resume.sections = [createSection("work", { items: Array.from({ length: 16 }, (_, i) => createContentItem({
    heading: `项目验收第 ${i + 1} 项`,
    text: `<p>负责 React 和 TypeScript 平台建设，交付完整测试与文档。验收标记${String(i + 1).padStart(2, "0")}。</p>`.repeat(4),
  })) })];
  await replaceJson(page, resume);
  for (const fit of [false, true]) {
    if (fit) { resume.meta.layout.autoOnePage = true; await replaceJson(page, resume); }
    const output = await readPdf(await download(page, "PDF", info, fit ? "long-fitted.pdf" : "long.pdf"));
    expect(output.pages).toBeGreaterThan(1);
    for (let i = 1; i <= 16; i++) expect(output.text).toContain(`验收标记${String(i).padStart(2, "0")}`);
    if (fit) await expect(page.getByText(/内容在 60% 可读性下限仍无法压进一页/)).toBeVisible();
  }
  for (const template of templates.filter(t => t !== "classic")) {
    resume.meta.templateId = template;
    resume.meta.layout.autoOnePage = false;
    await replaceJson(page, resume);
    const output = await readPdf(await download(page, "PDF", info, `long-${template}.pdf`));
    expect(output.pages, template).toBeGreaterThan(1);
    for (let i = 1; i <= 16; i++) expect(output.text, template).toContain(`验收标记${String(i).padStart(2, "0")}`);
  }
});

test("invalid, oversized and overlong PDFs recover to an editable import dialog", async ({ page, context }) => {
  test.setTimeout(90_000);
  const producer = await context.newPage();
  await producer.setContent('<html><body><div style="page-break-after:always">PDF acceptance</div>'.repeat(21) + "</body></html>");
  const tooManyPages = await producer.pdf();
  await producer.close();
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "导入旧简历" }).click();
  await page.getByRole("tab", { name: "上传 PDF" }).click();
  const fileInput = page.getByRole("dialog").locator('input[type="file"]');
  for (const [name, buffer, message] of [
    ["broken.pdf", Buffer.from("%PDF-broken"), "PDF 读取失败"],
    ["encrypted.pdf", Buffer.from("JVBERi0xLjMKJf////8KOCAwIG9iago8PAovVHlwZSAvUGFnZQovUGFyZW50IDEgMCBSCi9NZWRpYUJveCBbMCAwIDYxMiA3OTJdCi9Db250ZW50cyA2IDAgUgovUmVzb3VyY2VzIDcgMCBSCi9Vc2VyVW5pdCAxCj4+CmVuZG9iago3IDAgb2JqCjw8Ci9Qcm9jU2V0IFsvUERGIC9UZXh0IC9JbWFnZUIgL0ltYWdlQyAvSW1hZ2VJXQovQ29sb3JTcGFjZSA8PAo+Pgo+PgplbmRvYmoKMTAgMCBvYmoKKLx5npjUIykKZW5kb2JqCjExIDAgb2JqCigxV8d2ZVx0KQplbmRvYmoKMTIgMCBvYmoKKKHHQA53dzYPVrj4tUBaWBoSKQplbmRvYmoKOSAwIG9iago8PAovUHJvZHVjZXIgMTAgMCBSCi9DcmVhdG9yIDExIDAgUgovQ3JlYXRpb25EYXRlIDEyIDAgUgo+PgplbmRvYmoKNCAwIG9iago8PAo+PgplbmRvYmoKMyAwIG9iago8PAovVHlwZSAvQ2F0YWxvZwovUGFnZXMgMSAwIFIKL05hbWVzIDIgMCBSCj4+CmVuZG9iagoxIDAgb2JqCjw8Ci9UeXBlIC9QYWdlcwovQ291bnQgMQovS2lkcyBbOCAwIFJdCj4+CmVuZG9iagoyIDAgb2JqCjw8Ci9EZXN0cyA8PAogIC9OYW1lcyBbCl0KPj4KPj4KZW5kb2JqCjUgMCBvYmoKPDwKL0ZpbHRlciAvU3RhbmRhcmQKL1YgMQovUiAyCi9PIDwyYWJmZjMzYTVhZDFlY2E2NTc2NTI3MjRmM2EzN2M0MmNlMGM0NjljYmZjZjFjMTdjYzM0MTY5NjVjMDRlM2YyPgovVSA8ZTM3NjVjMDBkZWE0ZGY0ZDllYjY1ODdkNjc5YzIxOTYxYmIxYTIwYzA4N2M3NzkzMWQzOTAzMGEzZTZmZWJmZD4KL1AgLTY0Cj4+CmVuZG9iago2IDAgb2JqCjw8Ci9MZW5ndGggMzcKL0ZpbHRlciAvRmxhdGVEZWNvZGUKPj4Kc3RyZWFtClhO2LJWPkmPyEVOMEz+kVr+bAq+6RuoVUe7VUFrgci1thYgR+wKZW5kc3RyZWFtCmVuZG9iagp4cmVmCjAgMTMKMDAwMDAwMDAwMCA2NTUzNSBmIAowMDAwMDAwNDYxIDAwMDAwIG4gCjAwMDAwMDA1MTggMDAwMDAgbiAKMDAwMDAwMDM5OSAwMDAwMCBuIAowMDAwMDAwMzc4IDAwMDAwIG4gCjAwMDAwMDA1NjUgMDAwMDAgbiAKMDAwMDAwMDc2MSAwMDAwMCBuIAowMDAwMDAwMTMxIDAwMDAwIG4gCjAwMDAwMDAwMTUgMDAwMDAgbiAKMDAwMDAwMDMwMyAwMDAwMCBuIAowMDAwMDAwMjE2IDAwMDAwIG4gCjAwMDAwMDAyNDEgMDAwMDAgbiAKMDAwMDAwMDI2NyAwMDAwMCBuIAp0cmFpbGVyCjw8Ci9TaXplIDEzCi9Sb290IDMgMCBSCi9JbmZvIDkgMCBSCi9JRCBbPDBjZDYwODhkZTZhOTA5OGFlNzc4ZjZkODczMTk3YjFlPiA8MGNkNjA4OGRlNmE5MDk4YWU3NzhmNmQ4NzMxOTdiMWU+XQovRW5jcnlwdCA1IDAgUgo+PgpzdGFydHhyZWYKODY5CiUlRU9GCg==", "base64"), "PDF 读取失败"],
    ["large.pdf", Buffer.alloc(20 * 1024 * 1024 + 1), "PDF 超出处理范围"],
    ["pages.pdf", tooManyPages, "最多支持 20 页"],
  ] as const) {
    await fileInput.setInputFiles({ name, mimeType: "application/pdf", buffer });
    await expect(page.getByText(message, { exact: false }).first()).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("tab", { name: "粘贴文本" })).toBeEnabled();
  }
  await page.getByRole("tab", { name: "粘贴文本" }).click();
  await page.getByRole("textbox", { name: "旧简历全文" }).fill(SOURCE);
  await page.getByRole("button", { name: "开始解析" }).click();
  await expect(page.getByRole("button", { name: "导入为新简历" })).toBeEnabled();
});

test("mobile editor offers named export controls and completes a local edit", async ({ page }, info) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await importText(page);
  await page.getByPlaceholder("请输入姓名").filter({ visible: true }).first().fill("移动验收");
  await expect(page.getByText(/已保存到本地/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.locator("[data-sonner-toast]")).toHaveCount(0, { timeout: 10_000 });
  await page.screenshot({ path: info.outputPath("mobile-editor.png"), fullPage: false });
});

for (const mixed of [false, true]) {
test(`${mixed ? "mixed text and scan" : "image-only"} PDF is recognised locally with no external OCR requests`, async ({ page, context, baseURL }, info) => {
  test.setTimeout(120_000);
  const producer = await context.newPage();
  await producer.setViewportSize({ width: 800, height: 1050 });
  await producer.goto("/robots.txt");
  await producer.setContent(`<html><head><style>
    @font-face { font-family: Acceptance; src: url('${baseURL}/fonts/NotoSansSC-Regular.woff2'); }
    body { margin:0; padding:35px; font:24px Acceptance, sans-serif; line-height:1.7; }
    p { margin:10px 0; }
    </style></head><body><p>林知远</p><p>前端工程师</p><p>lin@example.com</p>
    <p>工作经历</p><p>2022.03 - 2024.12 星河科技</p><p>React and TypeScript</p>
    <p>Improved performance by 40 percent.</p><p>教育经历</p>
    <p>2018.09 - 2022.06 江南大学</p><p>专业技能</p><p>React, TypeScript, Node.js</p></body></html>`);
  await producer.evaluate(() => document.fonts.ready);
  const image = await producer.screenshot();
  const digital = mixed ? '<div style="height:1050px;box-sizing:border-box;break-after:page">DIGITAL-ORIGINAL-MARKER. ' + 'Original digital source text must be preserved exactly. '.repeat(4) + '</div>' : '';
  await producer.setContent(`<html><body style="margin:0">${digital}<img style="display:block;width:800px;height:1050px" src="data:image/png;base64,${image.toString("base64")}"></body></html>`);
  const pdf = await producer.pdf({ width: "800px", height: "1050px", margin: { top: 0, left: 0, right: 0, bottom: 0 } });
  await producer.close();
  const task = getDocument({ data: new Uint8Array(pdf) });
  const pdfDocument = await task.promise;
  expect(pdfDocument.numPages).toBe(mixed ? 2 : 1);
  expect((await (await pdfDocument.getPage(pdfDocument.numPages)).getTextContent()).items).toHaveLength(0);
  await task.destroy();
  // A fresh browser context has no cached language data. Any CDN dependency fails this test.
  const external: string[] = [];
  const errors: string[] = [];
  context.on("request", req => { if (!req.url().startsWith(baseURL!) && /^https?:/.test(req.url())) external.push(req.url()); });
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/dashboard");
  await page.getByRole("button", { name: "导入旧简历" }).click();
  await page.getByRole("tab", { name: "上传 PDF" }).click();
  await page.getByRole("dialog").locator('input[type="file"]').setInputFiles({ name: "scan.pdf", mimeType: "application/pdf", buffer: pdf });
  await expect(page.getByRole("button", { name: "导入为新简历" })).toBeEnabled({ timeout: 90_000 });
  await expect(page.getByRole("dialog")).toContainText("浏览器本地 OCR");
  await expect(page.getByRole("dialog")).toContainText("林知远");
  await expect(page.getByRole("dialog")).toContainText("lin@example.com");
  await page.screenshot({ path: info.outputPath("ocr-preview.png") });
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
  await page.getByRole("button", { name: "导入为新简历" }).click();
  await expect(page).toHaveURL(/\/editor\//);
  const json = await download(page, "JSON", info, "ocr-import.json");
  const output = await readFile(json, "utf8");
  const { resume } = JSON.parse(output) as { resume: Resume };
  expect(resume.basics.name).toBe("林知远");
  expect(resume.basics.label).toBe("前端工程师");
  expect(resume.sections.some(s => s.type === "skill")).toBe(true);
  if (mixed) expect(output).toContain("DIGITAL-ORIGINAL-MARKER");
});
}
