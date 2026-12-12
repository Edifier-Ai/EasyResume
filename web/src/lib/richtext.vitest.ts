import { describe, expect, it } from "vitest";
import { htmlToLines, htmlToText, parseRichTextBlocks } from "./richtext";

describe("htmlToLines without a DOM", () => {
  it("splits editor HTML into paragraphs and bullet lines", () => {
    expect(
      htmlToLines(
        '<p>负责<strong>核心</strong>交易链路 &amp; 架构</p><ul><li><p>组件库 40+</p></li><li>CI/CD</li></ul><h2>标题</h2>'
      )
    ).toEqual(["负责核心交易链路 & 架构", "• 组件库 40+", "• CI/CD", "标题"]);
  });

  it("keeps a single blank line for consecutive breaks", () => {
    expect(htmlToText("<p>a</p><br><br><p>b</p>")).toBe("a\n\nb");
  });

  it("returns nothing for empty input", () => {
    expect(htmlToLines("")).toEqual([]);
  });

  it("parses structured rich text blocks with inline styles, links, ordered lists, and no double entity decoding", () => {
    const blocks = parseRichTextBlocks(
      '<p style="text-align: center"><strong>加粗</strong>与<em>斜体</em>和<a href="https://example.com">链接</a> &amp;lt;tag&amp;gt;</p><ol><li>第一项</li><li>第二项</li></ol>'
    );
    expect(blocks).toHaveLength(3);
    expect(blocks[0].kind).toBe("paragraph");
    expect(blocks[0].align).toBe("center");
    expect(blocks[0].spans.some((r) => r.bold && r.text === "加粗")).toBe(true);
    expect(blocks[0].spans.some((r) => r.italic && r.text === "斜体")).toBe(true);
    expect(blocks[0].spans.some((r) => r.href === "https://example.com")).toBe(true);
    expect(blocks[0].spans.map((r) => r.text).join("")).toContain("&lt;tag&gt;");
    expect(blocks[1]).toMatchObject({ kind: "listItem", listType: "ol", order: 1 });
    expect(blocks[2]).toMatchObject({ kind: "listItem", listType: "ol", order: 2 });
  });
});
