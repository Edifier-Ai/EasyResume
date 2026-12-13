import { describe, expect, it } from "vitest";
import {
  formatIssuePenaltyLabel,
  isPositiveNote,
  runCheckup,
  toTotalScorePenalty,
} from "./engine";
import { createContentItem, createResume, createSampleResume, createSection } from "../schema";

describe("local checkup engine rules", () => {
  it("deduplicates buzzwords and avoids false positives on technical compound terms", () => {
    const sample = createSampleResume("classic");
    const report = runCheckup(sample);
    const aiIssues = report.dimensions.find((d) => d.dimension === "aiTaste")?.issues ?? [];
    // 官方示例简历含「核心交易链路」，不应误报为黑话
    expect(aiIssues.some((i) => i.message.includes("链路"))).toBe(false);

    const resume = createResume("classic");
    resume.basics.name = "林测试";
    resume.basics.email = "test@example.com";
    resume.sections = [
      createSection("work", {
        items: [
          createContentItem({
            heading: "某科技公司",
            subheading: "项目负责人",
            dates: { start: "2022-03", end: "" },
            text: "<p>作为模块负责人搭建数据中台并解决异常处理问题，用抓手提升转化率 18%。</p>",
          }),
        ],
      }),
    ];
    const r = runCheckup(resume);
    const buzzIssues = r.dimensions.find((d) => d.dimension === "aiTaste")?.issues ?? [];
    const zhuashou = buzzIssues.find((i) => i.message.includes("抓手"));
    expect(zhuashou).toBeDefined();
    // 抓手仅计 1 次，不应双倍输出「抓手、抓手」或直接升级为 error
    expect(zhuashou?.message).not.toContain("抓手、抓手");
    expect(zhuashou?.severity).toBe("warn");

    const quantIssues = r.dimensions.find((d) => d.dimension === "quantification")?.issues ?? [];
    // 「负责人」「异常处理」不应被弱动词「负责」「处理」误伤
    expect(quantIssues.some((i) => i.message.includes("负责"))).toBe(false);
    expect(quantIssues.some((i) => i.message.includes("处理"))).toBe(false);
  });

  it("ignores hidden sections and hidden items in scoring and page estimation", () => {
    const resume = createResume("classic");
    resume.basics.name = "林测试";
    resume.basics.email = "test@example.com";
    resume.sections = [
      createSection("work", {
        items: [
          createContentItem({
            heading: "公司 A",
            subheading: "工程师",
            dates: { start: "2022-01", end: "" },
            text: "<p>独立重构核心支付模块，将 P99 延迟从 480ms 降至 110ms。</p>",
          }),
          createContentItem({
            visible: false,
            heading: "隐藏草稿",
            dates: { start: "2099-01", end: "2098-01" },
            text: "<p>赋能抓手闭环生态链路拉齐颗粒度底层逻辑顶层设计方法论</p>",
          }),
        ],
      }),
      createSection("project", {
        visible: false,
        items: [
          createContentItem({
            heading: "隐藏项目",
            text: `<p>${"很长的隐藏文本".repeat(300)}</p>`,
          }),
        ],
      }),
    ];

    const report = runCheckup(resume);
    const aiIssues = report.dimensions.find((d) => d.dimension === "aiTaste")?.issues ?? [];
    const timelineIssues = report.dimensions.find((d) => d.dimension === "timeline")?.issues ?? [];
    const lengthIssues = report.dimensions.find((d) => d.dimension === "length")?.issues ?? [];
    expect(aiIssues.some((i) => i.message.includes("赋能"))).toBe(false);
    expect(timelineIssues.some((i) => i.severity === "error")).toBe(false);
    // 隐藏的超长项目不应触发篇幅过长警告
    expect(lengthIssues.some((i) => i.message.includes("页") && i.severity !== "info")).toBe(false);
  });

  it("handles student future graduation, inverted dates, overlapping work, and education-covered gaps", () => {
    const resume = createResume("classic");
    resume.basics.name = "张同学";
    resume.basics.email = "student@example.com";
    const nextYear = new Date().getFullYear() + 1;
    resume.sections = [
      createSection("education", {
        items: [
          createContentItem({
            heading: "某理工大学",
            subheading: "计算机硕士",
            dates: { start: "2022-09", end: `${nextYear}-06` },
            text: "<p>研究方向为分布式系统</p>",
          }),
        ],
      }),
      createSection("work", {
        items: [
          // 与主职重叠的短期兼职不应因未区间合并产生假空窗
          createContentItem({
            heading: "公司 A",
            subheading: "前端工程师",
            dates: { start: "2020-01", end: "2022-08" },
            text: "<p>主导前端性能优化，首屏提速 45%</p>",
          }),
          createContentItem({
            heading: "短期顾问",
            subheading: "兼职讲师",
            dates: { start: "2021-01", end: "2021-03" },
            text: "<p>讲授 TypeScript 课程 12 场</p>",
          }),
          // 读研结束后继续工作，2022-09 ~ 2024-06 由教育覆盖，不报职业空窗
          createContentItem({
            heading: "公司 B",
            subheading: "高级工程师",
            dates: { start: "2024-07", end: "" },
            text: "<p>主导微服务拆分，接口吞吐提升 2.3 倍</p>",
          }),
        ],
      }),
    ];

    const report = runCheckup(resume);
    const timelineIssues = report.dimensions.find((d) => d.dimension === "timeline")?.issues ?? [];
    expect(timelineIssues.some((i) => i.message.includes("未来"))).toBe(false);
    expect(timelineIssues.some((i) => i.message.includes("空窗"))).toBe(false);

    // 起止倒挂应报错
    resume.sections[1].items[0].dates = { start: "2023-06", end: "2022-01" };
    const invertedReport = runCheckup(resume);
    const invertedIssues =
      invertedReport.dimensions.find((d) => d.dimension === "timeline")?.issues ?? [];
    expect(invertedIssues.some((i) => i.severity === "error" && i.message.includes("早于"))).toBe(true);
  });

  it("scans basics.summary, quantifies experience-like custom sections, and supports singleSnippetMode", () => {
    const resume = createResume("classic");
    resume.basics.name = "李测试";
    resume.basics.email = "li@example.com";
    resume.basics.summary = "擅长通过赋能团队、拉齐颗粒度与打造抓手形成商业闭环。";
    resume.sections = [
      createSection("custom", {
        title: "科研与实习经历",
        items: [
          createContentItem({
            heading: "实验室项目",
            text: "<p>Responsible for maintaining test scripts and helping with daily reports.</p>",
          }),
        ],
      }),
    ];

    const full = runCheckup(resume);
    const aiIssues = full.dimensions.find((d) => d.dimension === "aiTaste")?.issues ?? [];
    expect(aiIssues.some((i) => i.targetSectionId === "basics")).toBe(true);

    const quantIssues = full.dimensions.find((d) => d.dimension === "quantification")?.issues ?? [];
    expect(quantIssues.length).toBeGreaterThan(0);

    // 单段模式只返回 3 个文本相关维度，避免缺失姓名/电话等误报
    const snippet = createResume("classic");
    snippet.sections = [
      createSection("work", {
        items: [createContentItem({ text: "<p>主导重构订单系统，转化率提升 18%</p>" })],
      }),
    ];
    const snippetReport = runCheckup(snippet, { singleSnippetMode: true });
    expect(snippetReport.dimensions.map((d) => d.dimension)).toEqual([
      "aiTaste",
      "quantification",
      "readability",
    ]);
  });

  it("never returns a dimension score below 100 without an actionable penalty reason and formats penalty labels as 总分 -N", () => {
    // 1) 经典单栏示例简历无图片/装饰符，ATS 应直接 100 分（不再无故扣 5 分却说未发现问题）
    const classicSample = createSampleResume("classic");
    const classicReport = runCheckup(classicSample);
    const classicAts = classicReport.dimensions.find((d) => d.dimension === "ats")!;
    expect(classicAts.score).toBe(100);

    // 2) 带装饰页眉的模板（95 分）必须返回明确的扣分条目与「总分 -N」标签
    const bannerSample = createSampleResume("banner-curve");
    const bannerReport = runCheckup(bannerSample);
    const bannerAts = bannerReport.dimensions.find((d) => d.dimension === "ats")!;
    expect(bannerAts.score).toBe(95);
    const bannerActionable = bannerAts.issues.filter((issue) => !isPositiveNote(issue));
    expect(bannerActionable.length).toBeGreaterThan(0);
    expect(bannerActionable[0].penaltyLabel).toBe("总分 -1");
    expect(bannerAts.summary).not.toContain("未发现问题");

    // 3) 单个形容词与 1.1 页篇幅均不应产生无解释的隐性扣分；缺失成果证据时必须给出明确条目
    const mixed = createResume("modern");
    mixed.basics.name = "周测试";
    mixed.basics.label = "后端工程师";
    mixed.basics.email = "zhou@example.com";
    mixed.basics.photo = "data:image/png;base64,abc";
    mixed.sections = [
      createSection("work", {
        items: [
          createContentItem({
            heading: "某公司",
            subheading: "工程师",
            dates: { start: "2023-01", end: "" },
            text: "<p>编写优秀代码并维护订单接口与日常需求迭代。</p>",
          }),
        ],
      }),
    ];
    const mixedReport = runCheckup(mixed);
    for (const dim of mixedReport.dimensions) {
      const actionable = dim.issues.filter((issue) => !isPositiveNote(issue));
      if (dim.score < 100) {
        expect(actionable.length).toBeGreaterThan(0);
        for (const issue of actionable) {
          expect(issue.penalty).toBeGreaterThan(0);
          expect(issue.penaltyLabel).toMatch(/^总分 -\d+$/);
          expect(formatIssuePenaltyLabel(issue)).toBe(issue.penaltyLabel);
        }
      }
    }
    expect(toTotalScorePenalty(30, 0.15)).toBe(5);
    expect(toTotalScorePenalty(5, 0.15)).toBe(1);
  });
});
