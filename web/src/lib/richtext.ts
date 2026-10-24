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

/**
 * 无 DOM 环境（服务端渲染、node 测试、真实模型验收脚本）的等价实现：
 * 编辑器只产出 p/div/h1-4/ul/ol/li/br 与行内标签，按块级标签切行即可。
 */
function htmlToLinesWithoutDom(html: string): string[] {
  const lines: string[] = [];
  const blocks = html
    // Tiptap 的列表项内层还包一层 <p>，先并入 <li>，否则 bullet 标记会和正文被切开
    .replace(/<li([^>]*)>\s*<p[^>]*>/gi, "<li$1>")
    .replace(/<\/p>\s*<\/li>/gi, "</li>")
    .replace(/<br\s*\/?>/gi, "\n\u0000\n")
    .replace(/<li[^>]*>/gi, "\n\u0001")
    .replace(/<\/(p|div|h[1-4]|li|ul|ol)>|<(p|div|h[1-4]|ul|ol)(\s[^>]*)?>/gi, "\n")
    .split("\n");
  for (const block of blocks) {
    if (block === "\u0000") {
      lines.push("");
      continue;
    }
    const bullet = block.startsWith("\u0001");
    const text = decodeEntities(block.replace(/^\u0001/, "").replace(/<[^>]+>/g, "")).trim();
    if (text) lines.push(bullet ? `• ${text}` : text);
  }
  return lines;
}

export function htmlToLines(html: string): string[] {
  if (!html) return [];
  if (typeof document === "undefined") {
    const lines = htmlToLinesWithoutDom(html);
    return lines.filter((l, i) => !(l === "" && lines[i - 1] === ""));
  }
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
      } else if (tag === "ul" || tag === "ol") {
        // 递归进列表，让子级 <li> 命中上面的 bullet 分支
        walk(el);
      } else if (["p", "div", "h1", "h2", "h3", "h4"].includes(tag)) {
        const text = (el.textContent ?? "").trim();
        if (text) lines.push(decodeEntities(text));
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
