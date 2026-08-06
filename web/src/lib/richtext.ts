/**
 * 将 Tiptap 富文本 HTML 转为纯文本行，供 PDF 导出与体检引擎使用。
 * - <p> / <div> → 段落
 * - <li> → 以 "• " 前缀的列表行
 * - 其余标签剥离，仅保留文字
 */

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export function htmlToLines(html: string): string[] {
  if (!html) return [];
  const root = document.createElement("div");
  root.innerHTML = html;
  const lines: string[] = [];

  const walk = (node: Node) => {
    node.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const text = (child.textContent ?? "").trim();
        if (text) lines.push(decodeEntities(text));
        return;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) return;
      const el = child as HTMLElement;
      const tag = el.tagName.toLowerCase();
      if (tag === "li") {
        const text = (el.textContent ?? "").trim();
        if (text) lines.push(`• ${decodeEntities(text)}`);
      } else if (tag === "br") {
        lines.push("");
      } else if (["p", "div", "ul", "ol", "h1", "h2", "h3", "h4"].includes(tag)) {
        if (tag === "ul" || tag === "ol") {
          el.childNodes.forEach((li) => walk(li));
        } else {
          const text = (el.textContent ?? "").trim();
          if (text) lines.push(decodeEntities(text));
        }
      } else {
        walk(el);
      }
    });
  };

  walk(root);
  // 折叠连续空行
  return lines.filter((l, i) => !(l === "" && lines[i - 1] === ""));
}

export function htmlToText(html: string): string {
  return htmlToLines(html).join("\n");
}

/** 字符数估算（体检/页数估算用，中文按字符计） */
export function countChars(html: string): number {
  return htmlToText(html).replace(/\s+/g, "").length;
}
