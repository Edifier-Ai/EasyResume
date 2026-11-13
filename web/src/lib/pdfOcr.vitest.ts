import { describe, expect, it } from "vitest";
import { normalizeOcrText } from "./pdfOcr";
import { parseResumeByRules } from "./llm/parseResume";

describe("OCR line preservation", () => {
  it("removes spurious spaces inside a line while preserving Chinese line breaks", () => {
    const text = normalizeOcrText("林 知 远\n前端工程师\nlin@example.com\n工作 经历\n星河科技\n负责 React 开发。\n教育经历\n江南大学\n专业 技能\nReact, TypeScript");
    const parsed = parseResumeByRules(text);
    expect(parsed.resume.basics?.name).toBe("林知远");
    expect(parsed.resume.basics?.label).toBe("前端工程师");
    expect(parsed.resume.sections?.map(s => s.type)).toEqual(["work", "education", "skill"]);
    expect(parsed.resume.sections?.find(s => s.type === "education")?.items[0].heading).toBe("江南大学");
  });
});
