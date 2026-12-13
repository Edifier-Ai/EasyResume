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

  it("emits deterministic issue ids, spares technical compounds and absolute ratios, and checks English & bullet symmetry", () => {
    const cleanTech = createResume("classic");
    cleanTech.basics.name = "林工程";
    cleanTech.basics.label = "前端架构师";
    cleanTech.basics.email = "lin@example.com";
    cleanTech.sections = [
      createSection("work", {
        items: [
          createContentItem({
            heading: "示例科技",
            subheading: "资深工程师",
            dates: { start: "2022-01", end: "" },
            text: "<p>主导开源生态建设，规范文本对齐与样式对齐标准，完成技术方案落地，线上可用性 99.99%，测试覆盖率 92%，用户激活率提升至 68%。</p>",
          }),
        ],
      }),
    ];
    const r1 = runCheckup(cleanTech);
    const r2 = runCheckup(cleanTech);
    expect(r1.dimensions.flatMap((d) => d.issues.map((i) => i.id))).toEqual(
      r2.dimensions.flatMap((d) => d.issues.map((i) => i.id))
    );
    const techAiIssues = r1.dimensions.find((d) => d.dimension === "aiTaste")?.issues ?? [];
    expect(techAiIssues).toEqual([]);

    // 英文空话 + 单条目内连续 4 条等长 bullet 应被检出
    const enAndSym = createResume("classic");
    enAndSym.basics.name = "Alex";
    enAndSym.basics.label = "Frontend Engineer";
    enAndSym.basics.email = "alex@example.com";
    enAndSym.sections = [
      createSection("work", {
        items: [
          createContentItem({
            heading: "Acme",
            subheading: "Engineer",
            dates: { start: "2023.01", end: "" },
            text: [
              "<ul>",
              "<li>Passionate and results-driven engineer creating synergy and significantly improved product metrics across teams.</li>",
              "<li>Built modular checkout dashboard components and reduced rendering overhead for desktop shoppers today.</li>",
              "<li>Maintained shared design token library and unified button styling across internal admin consoles today.</li>",
              "<li>Implemented automated accessibility checks and verified keyboard focus outlines in core checkout forms.</li>",
              "</ul>",
            ].join(""),
          }),
        ],
      }),
    ];
    const enReport = runCheckup(enAndSym);
    const enAiIssues = enReport.dimensions.find((d) => d.dimension === "aiTaste")?.issues ?? [];
    expect(enAiIssues.some((i) => i.message.includes("synergy"))).toBe(true);
    expect(enAiIssues.some((i) => i.message.includes("passionate"))).toBe(true);
    expect(enAiIssues.some((i) => i.message.includes("significantly improved"))).toBe(true);
    expect(enAiIssues.some((i) => i.message.includes("连续多条要点"))).toBe(true);
    expect(enAiIssues.every((i) => i.severity !== "error")).toBe(true);
  });

  it("aligns quantification penalty attribution, flags trailing gaps/invalid months, adapts senior length, and scores snippet readability by paragraphs only", () => {
    const resume = createResume("sidebar-left");
    resume.basics.name = "";
    resume.basics.label = "后端架构师";
    resume.basics.fieldOrder = resume.basics.fieldOrder.map((f) =>
      f.key === "label" ? { ...f, visible: false } : f
    );
    resume.sections = [
      createSection("work", {
        items: [
          createContentItem({
            heading: "公司一",
            subheading: "架构师",
            dates: { start: "2018-01", end: "2023-06" },
            text: "<p>主导重构支付清结算系统，将 P99 延迟从 480ms 降至 110ms ★。</p>",
          }),
          createContentItem({
            heading: "公司二",
            subheading: "工程师",
            dates: { start: "2023-07", end: "2024-01" },
            text: "<p>负责日常需求上线与版本发布验收。</p>",
          }),
        ],
      }),
    ];

    const report = runCheckup(resume);

    // 量化：裸词“上线/发布/验收”不应放行弱动词流水账，且所有 issue 原始扣分之和覆盖全部扣分
    const quant = report.dimensions.find((d) => d.dimension === "quantification")!;
    expect(quant.score).toBeLessThan(100);
    const quantPenaltySum = quant.issues.reduce(
      (sum, issue) => sum + (issue.dimensionPenalty ?? 0),
      0
    );
    expect(quantPenaltySum).toBeGreaterThanOrEqual(100 - quant.score);

    // 完整度：缺失姓名与被隐藏的求职意向均应产出带 basics 定位目标的 issue
    const comp = report.dimensions.find((d) => d.dimension === "completeness")!;
    expect(comp.issues.some((i) => i.targetBasicField === "name")).toBe(true);
    expect(comp.issues.some((i) => i.targetBasicField === "label")).toBe(true);

    // ATS：双栏模板提供一键切 classic quickFix，装饰符提供条目定位
    const ats = report.dimensions.find((d) => d.dimension === "ats")!;
    expect(ats.issues.some((i) => i.quickFix?.kind === "template" && i.quickFix.templateId === "classic")).toBe(true);
    expect(ats.issues.some((i) => i.highlight === "★" && i.targetItemId === resume.sections[0].items[0].id)).toBe(true);

    // 时间线：2024-01 结束至今应检测出最近空窗期
    const timeline = report.dimensions.find((d) => d.dimension === "timeline")!;
    expect(timeline.issues.some((i) => i.message.includes("结束至今"))).toBe(true);

    // 篇幅：工作年限 >= 5 年，1.5 页不扣分
    const seniorLong = createResume("classic");
    seniorLong.basics.name = "资深候选人";
    seniorLong.basics.email = "s@example.com";
    seniorLong.sections = [
      createSection("work", {
        items: [
          createContentItem({
            heading: "大厂 A",
            subheading: "资深工程师",
            dates: { start: "2018-01", end: "" },
            text: `<p>${"负责核心交易平台高可用架构设计与性能优化，将接口延迟压降至三十毫秒。".repeat(38)}</p>`,
          }),
        ],
      }),
    ];
    const seniorReport = runCheckup(seniorLong);
    expect(seniorReport.dimensions.find((d) => d.dimension === "length")?.score).toBe(100);

    // 单段模式：超长单段在 readability 中不被默认字号/层级满分稀释；黑话“形成业务闭环”不误判为成果证据
    const snippet = createResume("classic");
    snippet.sections = [
      createSection("work", {
        items: [createContentItem({ text: `<p>${"优化核心接口吞吐并完善监控告警体系。".repeat(20)}</p>` })],
      }),
    ];
    const snippetReport = runCheckup(snippet, { singleSnippetMode: true });
    const snippetReadability = snippetReport.dimensions.find((d) => d.dimension === "readability")!;
    expect(snippetReadability.facets?.map((f) => f.id)).toEqual(["paragraphs"]);
    expect(snippetReadability.score).toBeLessThanOrEqual(70);

    const buzzOnlySnippet = createResume("classic");
    buzzOnlySnippet.sections = [
      createSection("work", {
        items: [
          createContentItem({
            text: "<p>参与校园二手交易平台开发，负责多个版本迭代需求，与团队拉齐颗粒度、形成业务闭环并落地抓手，显著提升了页面加载速度，获得好评。</p>",
          }),
        ],
      }),
    ];
    const buzzSnippetReport = runCheckup(buzzOnlySnippet, { singleSnippetMode: true });
    expect(
      buzzSnippetReport.dimensions.find((d) => d.dimension === "quantification")?.score
    ).toBeLessThan(100);
  });
});
