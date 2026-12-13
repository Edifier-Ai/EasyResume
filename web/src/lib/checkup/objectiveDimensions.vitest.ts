import { describe, expect, it } from "vitest";
import config from "./config.json";
import {
  evaluateAts,
  evaluateCompleteness,
  evaluateReadability,
  type ObjectiveResumeFacts,
} from "./objectiveDimensions";

function completeFacts(): ObjectiveResumeFacts {
  return {
    basics: {
      name: "测试候选人",
      label: "前端工程师",
      email: "candidate@example.com",
      phone: "",
      emailVisible: true,
      phoneVisible: true,
    },
    layout: {
      fontSize: 12,
      lineHeight: 1.5,
      pageMargin: 40,
      headerSize: 16,
      subheaderSize: 13,
      sectionSpacing: 32,
      paragraphSpacing: 14,
    },
    sections: [
      {
        id: "work",
        type: "work",
        title: "工作经历",
        visibleItemCount: 1,
      },
    ],
    items: [
      {
        sectionId: "work",
        sectionType: "work",
        sectionTitle: "工作经历",
        itemId: "work-1",
        heading: "示例科技",
        subheading: "前端工程师",
        start: "2024-01",
        text: "优化首屏加载流程，交付性能监控看板。",
      },
    ],
  };
}

describe("seven-dimension methodology config", () => {
  it("keeps all seven dimension weights normalized and versions the new formula", () => {
    const weights = Object.values(config.weights);
    expect(weights).toHaveLength(7);
    expect(weights.reduce((sum, weight) => sum + weight, 0)).toBeCloseTo(1, 10);
    expect(config.methodologyVersion).toBe("2.0");
  });
});

describe("evaluateCompleteness", () => {
  it("scores only objective delivery fields and does not require sensitive profile data", () => {
    const result = evaluateCompleteness(completeFacts(), config.completeness);

    expect(result.score).toBe(100);
    expect(result.issues).toEqual([]);
    expect(result.facets.map((facet) => facet.id)).toEqual([
      "basics",
      "core-sections",
      "item-fields",
    ]);
    expect(result.summary).not.toMatch(/生日|性别|头像|婚育|年龄/);
  });

  it("requires only one visible contact channel", () => {
    const facts = completeFacts();
    facts.basics.email = "";
    facts.basics.phone = "13800000000";

    const result = evaluateCompleteness(facts, config.completeness);
    expect(result.score).toBe(100);
    expect(result.issues.some((issue) => issue.message.includes("邮箱或电话"))).toBe(false);
  });

  it("targets an incomplete item without inventing replacement content", () => {
    const facts = completeFacts();
    facts.items[0].subheading = "";

    const result = evaluateCompleteness(facts, config.completeness);
    const roleIssue = result.issues.find((issue) => issue.message.includes("职位/角色"));

    expect(result.score).toBe(92);
    expect(roleIssue).toMatchObject({
      targetSectionId: "work",
      targetItemId: "work-1",
      highlight: "优化首屏加载流程，交付性能监控看板。",
    });
    expect(roleIssue).not.toHaveProperty("suggested");
    expect(roleIssue).not.toHaveProperty("rewriteKind");
    expect(roleIssue).not.toHaveProperty("quickFix");
  });

  it("makes an empty resume fail the core and item facets without fabricating facts", () => {
    const facts = completeFacts();
    facts.sections = [];
    facts.items = [];

    const result = evaluateCompleteness(facts, config.completeness);
    expect(result.score).toBe(30);
    expect(result.facets.find((facet) => facet.id === "core-sections")?.score).toBe(0);
    expect(result.facets.find((facet) => facet.id === "item-fields")?.score).toBe(0);
    expect(result.issues).toContainEqual(
      expect.objectContaining({
        severity: "error",
        penalty: 70,
      })
    );
    expect(result.issues.every((issue) => !("suggested" in issue))).toBe(true);
    expect(result.issues.every((issue) => !("rewriteKind" in issue))).toBe(true);
    expect(result.issues.every((issue) => !("quickFix" in issue))).toBe(true);
  });
});

describe("evaluateReadability", () => {
  it("returns full marks for readable layout and concise structured text", () => {
    const result = evaluateReadability(completeFacts(), config.readability);
    expect(result.score).toBe(100);
    expect(result.issues).toEqual([]);
    expect(result.facets.map((facet) => facet.score)).toEqual([100, 100, 100]);
  });

  it("flags objective typography and long-paragraph risks with an exact item target", () => {
    const facts = completeFacts();
    facts.layout = {
      fontSize: 9,
      lineHeight: 1.1,
      pageMargin: 8,
      headerSize: 8,
      subheaderSize: 8,
      sectionSpacing: 4,
      paragraphSpacing: 10,
    };
    facts.items[0].text = `负责${"性能优化".repeat(70)}`;

    const result = evaluateReadability(facts, config.readability);
    const longParagraph = result.issues.find((issue) => issue.message.includes("超长单段"));

    expect(result.issues.find((issue) => issue.message.includes("正文字号"))?.quickFix).toEqual({
      kind: "layout",
      label: "调大正文字号至 12px",
      patch: { fontSize: 12 },
    });
    expect(result.issues.find((issue) => issue.message.includes("行高为"))?.quickFix).toEqual({
      kind: "layout",
      label: "放宽行高至 1.30",
      patch: { lineHeight: 1.3 },
    });
    expect(result.issues.find((issue) => issue.message.includes("页边距"))?.quickFix).toEqual({
      kind: "layout",
      label: "增大页边距至 16px",
      patch: { pageMargin: 16 },
    });
    expect(result.issues.find((issue) => issue.message.includes("模块标题"))?.quickFix).toEqual({
      kind: "layout",
      label: "调整模块标题字号至 12px",
      patch: { headerSize: 12 },
    });
    expect(result.issues.find((issue) => issue.message.includes("条目标题"))?.quickFix).toEqual({
      kind: "layout",
      label: "调整条目标题字号至 12px",
      patch: { subheaderSize: 12 },
    });
    expect(result.issues.find((issue) => issue.message.includes("模块间距"))?.quickFix).toEqual({
      kind: "layout",
      label: "增大模块间距至 24px",
      patch: { sectionSpacing: 24 },
    });

    expect(result.score).toBeLessThan(50);
    expect(longParagraph).toMatchObject({
      severity: "error",
      targetSectionId: "work",
      targetItemId: "work-1",
    });
    expect(longParagraph?.highlight).toBe(facts.items[0].text.slice(0, 60));
    expect(longParagraph).not.toHaveProperty("quickFix");
    expect(result.summary).not.toMatch(/性格|能力差|可靠性|人格/);
  });
});

describe("evaluateAts", () => {
  it("scores 100 for a clean linear single-column resume without non-text hazards", () => {
    const result = evaluateAts({
      templateId: "classic",
      hasVisiblePhoto: false,
      imageOnlyCertificateCount: 0,
      decorativeSymbolSamples: [],
    });
    expect(result.score).toBe(100);
    expect(result.issues.filter((issue) => (issue.penalty ?? 0) > 0)).toEqual([]);
    expect(result.facets.map((f) => f.score)).toEqual([100, 100]);
  });

  it("always explains deductions whenever ATS score is below 100", () => {
    const decorative = evaluateAts({
      templateId: "banner-curve",
      hasVisiblePhoto: false,
      imageOnlyCertificateCount: 0,
      decorativeSymbolSamples: [],
    });
    expect(decorative.score).toBe(95);
    expect(decorative.issues.some((i) => (i.penalty ?? 0) === 5)).toBe(true);
    expect(decorative.summary).not.toContain("未发现");

    const withHazards = evaluateAts({
      templateId: "classic",
      hasVisiblePhoto: true,
      imageOnlyCertificateCount: 1,
      decorativeSymbolSamples: ["★"],
    });
    expect(withHazards.score).toBe(84);
    expect(withHazards.issues.filter((i) => (i.penalty ?? 0) > 0)).toHaveLength(3);

    const twoCol = evaluateAts({
      templateId: "sidebar-left",
      hasVisiblePhoto: false,
      imageOnlyCertificateCount: 0,
      decorativeSymbolSamples: [],
    });
    expect(twoCol.score).toBe(62);
    expect(twoCol.issues.reduce((sum, item) => sum + (item.penalty ?? 0), 0)).toBe(38);
  });
});
