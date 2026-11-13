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
  ])("keeps the complete month in %s", (source, expected) => {
    expect(extractDateRange(source)).toEqual(expected);
  });
});
