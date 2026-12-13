import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  TextDiffView,
  computeTextDiff,
  isPreviewTemplateText,
  resolveTextDiffMode,
} from "./TextDiffView";

function stripHtml(html: string): string {
  return html.replace(/<[^>]+>/g, "");
}

describe("TextDiffView", () => {
  it("auto-switches to preview-template mode when rewrite contains placeholder template markers", () => {
    const before = "负责优化核心页面用户体验，提升业务转化";
    const after = "围绕核心页面用户体验，补充【本人具体动作】、【作用对象/范围】与【可核对产出】。";

    expect(isPreviewTemplateText(after, before)).toBe(true);
    expect(resolveTextDiffMode(after, before)).toBe("preview-template");

    const html = renderToStaticMarkup(createElement(TextDiffView, { before, after }));
    expect(html).toContain('data-diff-mode="preview-template"');
    expect(html).toContain("原文");
    expect(html).toContain("结构化改写模板");
    expect(html).toContain("效果预览（未调用模型）");
    expect(html).not.toContain("<del");
    expect(html).not.toContain("<ins");

    const plain = stripHtml(html);
    expect(plain).toContain(before);
    expect(plain).toContain(after);
    expect(plain).toContain("用户体验");
    expect(plain).not.toMatch(/具\s*体\s*验/);
  });

  it("supports explicit preview-template mode even without placeholder brackets", () => {
    const before = "负责前端日常开发";
    const after = "按「动作 + 范围 + 产出」重写该条目";

    const html = renderToStaticMarkup(
      createElement(TextDiffView, { before, after, mode: "preview-template" })
    );
    expect(html).toContain('data-diff-mode="preview-template"');
    expect(html).toContain("效果预览（未调用模型）");
    expect(html).not.toContain("<del");
    expect(html).not.toContain("<ins");
  });

  it("never shreds Chinese words like 用户体验 even in diff mode", () => {
    const before = "负责优化核心页面用户体验";
    const after = "围绕核心页面，补充【本人具体动作】、【作用对象/范围】与【可核对产出】。";

    const segments = computeTextDiff(before, after);
    // 重组删/保文本还原原文，重组增/保文本还原改写文
    const reconstructedBefore = segments
      .filter((s) => s.type !== "ins")
      .map((s) => s.text)
      .join("");
    const reconstructedAfter = segments
      .filter((s) => s.type !== "del")
      .map((s) => s.text)
      .join("");
    expect(reconstructedBefore).toBe(before);
    expect(reconstructedAfter).toBe(after);

    // 「体验」不应被拆进「具体动作」中产生单字穿插
    const singleCharEquals = segments.filter(
      (s) => s.type === "equal" && /^[\u4e00-\u9fff]$/.test(s.text.trim())
    );
    expect(singleCharEquals).toHaveLength(0);
    expect(segments.some((s) => s.text.includes("用户体验"))).toBe(true);
    expect(segments.some((s) => s.text.includes("【本人具体动作】"))).toBe(true);
  });

  it("produces clean phrase/word-level diff for real model rewrites", () => {
    const before = "负责前端页面开发，提升页面性能";
    const after = "主导前端页面架构重构，将首屏加载耗时从 3.2s 降至 1.1s";

    expect(isPreviewTemplateText(after, before)).toBe(false);
    expect(resolveTextDiffMode(after, before)).toBe("diff");

    const segments = computeTextDiff(before, after);
    expect(segments).toEqual([
      { type: "del", text: "负责" },
      { type: "ins", text: "主导" },
      { type: "equal", text: "前端页面" },
      { type: "del", text: "开发" },
      { type: "ins", text: "架构重构" },
      { type: "equal", text: "，" },
      { type: "del", text: "提升页面性能" },
      { type: "ins", text: "将首屏加载耗时从 3.2s 降至 1.1s" },
    ]);

    const html = renderToStaticMarkup(createElement(TextDiffView, { before, after }));
    expect(html).toContain('data-diff-mode="diff"');
    expect(html).toContain("<del");
    expect(html).toContain("<ins");
    expect(html).not.toContain("效果预览（未调用模型）");
  });

  it("collapses completely rewritten sentences into clean block replacement without scattered char matches", () => {
    const before = "深入赋能业务增长，打造行业领先的抓手";
    const after = "重构订单结算缓存策略，将接口 P99 延迟从 320ms 降至 85ms";

    const segments = computeTextDiff(before, after);
    expect(segments).toEqual([
      { type: "del", text: before },
      { type: "ins", text: after },
    ]);
  });

  it("keeps diff mode when original resume already contains the same heading bracket tag", () => {
    const before = "【核心项目】负责后台接口开发";
    const after = "【核心项目】主导后台接口重构，响应时间缩短 40%";

    expect(isPreviewTemplateText(after, before)).toBe(false);
    expect(resolveTextDiffMode(after, before)).toBe("diff");
  });
});
