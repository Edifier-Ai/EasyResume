import { describe, expect, it } from "vitest";
import {
  redactPiiText,
  restorePiiInValue,
  resumeToSafeJsonWithIds,
  resumeToSafePromptText,
} from "./pii";
import { createContentItem, createResume, createSection } from "../schema";

describe("PII redaction and safe model serialization", () => {
  it("redacts sensitive contact identifiers reversibly and restores placeholders", () => {
    const raw =
      "联系邮箱 alice@example.com，手机 13812345678，微信 wx_alice99，座机 010-88886666";
    const { redactedText, count, restore } = redactPiiText(raw);

    expect(count).toBeGreaterThanOrEqual(4);
    expect(redactedText).not.toContain("alice@example.com");
    expect(redactedText).not.toContain("13812345678");
    expect(redactedText).not.toContain("wx_alice99");
    expect(redactedText).not.toContain("010-88886666");

    const restored = restorePiiInValue(
      { suggestion: `请保留 ${redactedText}`, nested: [redactedText] },
      restore
    );
    expect(restored.suggestion).toBe(`请保留 ${raw}`);
    expect(restored.nested[0]).toBe(raw);
  });

  it("strips contacts, name, birthDate, and hidden sections/items before sending to models", () => {
    const resume = createResume("classic");
    resume.basics.name = "王敏感";
    resume.basics.email = "wang@secret.com";
    resume.basics.phone = "13987654321";
    resume.basics.birthDate = "1995-05-01";
    resume.basics.label = "前端工程师";
    resume.basics.customFields = [
      { id: "c1", label: "微信号", value: "wx_wang99", icon: "User", displayLabel: true, visible: true },
      { id: "c2", label: "状态", value: "在职看机会", icon: "User", displayLabel: true, visible: true },
      { id: "c3", label: "隐藏备注", value: "绝密信息", icon: "User", displayLabel: true, visible: false },
    ];
    resume.sections = [
      createSection("work", {
        items: [
          createContentItem({
            heading: "公开公司",
            text: "<p>主导性能优化 40%，联系邮箱 wang@secret.com</p>",
          }),
          createContentItem({
            visible: false,
            heading: "隐藏公司",
            text: "<p>不应发送的隐藏经历</p>",
          }),
        ],
      }),
      createSection("project", {
        visible: false,
        items: [createContentItem({ heading: "隐藏项目", text: "<p>绝密项目</p>" })],
      }),
    ];

    const promptText = resumeToSafePromptText(resume);
    expect(promptText).not.toContain("王敏感");
    expect(promptText).not.toContain("wang@secret.com");
    expect(promptText).not.toContain("13987654321");
    expect(promptText).not.toContain("1995-05-01");
    expect(promptText).not.toContain("wx_wang99");
    expect(promptText).not.toContain("绝密信息");
    expect(promptText).not.toContain("隐藏公司");
    expect(promptText).not.toContain("隐藏项目");
    expect(promptText).toContain("公开公司");
    expect(promptText).toContain("在职看机会");

    const safeJson = resumeToSafeJsonWithIds(resume);
    expect(safeJson).not.toContain("王敏感");
    expect(safeJson).not.toContain("wang@secret.com");
    expect(safeJson).not.toContain("13987654321");
    expect(safeJson).not.toContain("wx_wang99");
    expect(safeJson).not.toContain("隐藏公司");
    expect(safeJson).toContain("公开公司");
    expect(safeJson).toContain("在职看机会");
    expect(safeJson).toContain('"contactFilled": true');
  });
});
