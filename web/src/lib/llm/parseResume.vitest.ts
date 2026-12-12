import { describe, expect, it } from "vitest";
import { extractDateRange, parseResumeByRules } from "./parseResume";

describe("resume import preserves source information", () => {
  it("preserves leading dates, organisation names and numeric achievements", () => {
    const parsed = parseResumeByRules("林知远\n前端工程师\nlin@example.com\n工作经历\n2022.03 - 至今 星河科技 前端工程师\n40% 的加载耗时下降，覆盖 12 个业务模块。\n教育经历\n2018.09 - 2022.06 江南大学 计算机科学与技术 本科");
    const work = parsed.resume.sections?.find(s => s.type === "work")?.items[0];
    expect(work?.heading).toBe("星河科技");
    expect(work?.dates).toEqual({ start: "2022-03", end: "" });
    expect(work?.text).toContain("40% 的加载耗时下降");
    const education = parsed.resume.sections?.find(s => s.type === "education")?.items[0];
    expect(education?.dates).toEqual({ start: "2018-09", end: "2022-06" });
    expect(education?.heading).toBe("江南大学");
  });

  it.each([
    ["2021.10 - 2024.12", { start: "2021-10", end: "2024-12" }],
    ["2023年11月 至 2025年10月", { start: "2023-11", end: "2025-10" }],
    ["2024/12", { start: "2024-12" }],
    ["2018-2022", { start: "2018-01", end: "2022-12" }],
    ["Jan 2021 - Present", { start: "2021-01", end: "" }],
    ["Sep 2019 – Jun 2023", { start: "2019-09", end: "2023-06" }],
  ])("keeps the complete month or year in %s", (source, expected) => {
    expect(extractDateRange(source)).toEqual(expected);
  });

  it("skips generic resume title headers, avoids splitting mid-sentence dates, and preserves text certificates", () => {
    const parsed = parseResumeByRules([
      "个人简历",
      "陈明",
      "后端工程师",
      "工作经历",
      "2021-2024 星辰科技 后端工程师",
      "2023年6月上线订单分库分表方案，峰值吞吐提升 3 倍。",
      "荣誉证书",
      "2022 全国大学生程序设计竞赛省级一等奖",
    ].join("\n"));

    expect(parsed.resume.basics?.name).toBe("陈明");
    const workItems = parsed.resume.sections?.find((s) => s.type === "work")?.items ?? [];
    expect(workItems).toHaveLength(1);
    expect(workItems[0].text).toContain("2023年6月上线订单分库分表方案");

    const certs = parsed.resume.sections?.find((s) => s.type === "certificates")?.items ?? [];
    expect(certs).toHaveLength(1);
    expect(certs[0].heading + certs[0].text).toContain("程序设计竞赛");
  });

  it("does not mistake lowercase sentence fragments for names while still matching English names", () => {
    const mixed = parseResumeByRules([
      "DIGITAL-ORIGINAL-MARKER. Original digital source text must be preserved",
      "exactly.",
      "林知远",
      "前端工程师",
      "lin@example.com",
    ].join("\n"));
    expect(mixed.resume.basics?.name).toBe("林知远");
    expect(mixed.resume.basics?.email).toBe("lin@example.com");

    const en = parseResumeByRules("Alex Chen\nSenior Frontend Engineer\nalex@example.com");
    expect(en.resume.basics?.name).toBe("Alex Chen");
  });
});
