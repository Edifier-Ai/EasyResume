/**
 * 将 Tiptap 富文本 HTML 转为：
 * 1) 纯文本行（供体检引擎、JD 匹配与搜索使用）
 * 2) 结构化富文本块 AST（供 @react-pdf/renderer 保真渲染加粗、斜体、下划线、字色、高亮、对齐、链接与有序/无序/嵌套列表）
 */

export type RichTextAlign = "left" | "center" | "right" | "justify";

export interface RichTextSpan {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  color?: string;
  backgroundColor?: string;
  href?: string;
}

export interface RichTextBlock {
  kind: "paragraph" | "listItem" | "break";
  spans: RichTextSpan[];
  align?: RichTextAlign;
  /** 仅 listItem 有效 */
  listType?: "ul" | "ol";
  /** 1-based，有序列表序号 */
  order?: number;
  /** 嵌套缩进深度，0 = 顶层列表 */
  depth?: number;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}

/** 从 style 属性里提取安全颜色/对齐值 */
function parseStyleProp(styleAttr: string | null | undefined, prop: string): string | undefined {
  if (!styleAttr) return undefined;
  const re = new RegExp(`(?:^|;)\\s*${prop}\\s*:\\s*([^;]+)`, "i");
  const match = styleAttr.match(re);
  return match ? match[1].trim() : undefined;
}

function normalizeAlign(value: string | undefined): RichTextAlign | undefined {
  const v = value?.toLowerCase().trim();
  if (v === "left" || v === "center" || v === "right" || v === "justify") return v;
  return undefined;
}

function safeHref(raw: string | null | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (/^(https?:|mailto:)/i.test(trimmed)) return trimmed;
  return undefined;
}

function normalizeColor(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const v = raw.trim();
  if (
    /^#[0-9a-f]{3,8}$/i.test(v) ||
    /^rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+(?:\s*,\s*[\d.]+)?\s*\)$/i.test(v)
  ) {
    return v;
  }
  return undefined;
}

/** 将常见 8 位十六进制 #RRGGBBAA 转为 rgba()，防止 PDFKit 忽略透明通道 */
export function normalizePdfColor(raw: string | undefined): string | undefined {
  const c = normalizeColor(raw);
  if (!c) return undefined;
  if (/^#[0-9a-f]{8}$/i.test(c)) {
    const r = Number.parseInt(c.slice(1, 3), 16);
    const g = Number.parseInt(c.slice(3, 5), 16);
    const b = Number.parseInt(c.slice(5, 7), 16);
    const a = Number.parseInt(c.slice(7, 9), 16) / 255;
    return `rgba(${r},${g},${b},${Number(a.toFixed(3))})`;
  }
  return c;
}

// ---------------------------------------------------------------------------
// 富文本 AST 解析（浏览器 DOM + 无 DOM 兜底双实现）
// ---------------------------------------------------------------------------

interface InlineMarks {
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  color?: string;
  backgroundColor?: string;
  href?: string;
}

function mergeAdjacentSpans(spans: RichTextSpan[]): RichTextSpan[] {
  const out: RichTextSpan[] = [];
  for (const span of spans) {
    if (!span.text) continue;
    const prev = out[out.length - 1];
    if (
      prev &&
      prev.bold === span.bold &&
      prev.italic === span.italic &&
      prev.underline === span.underline &&
      prev.color === span.color &&
      prev.backgroundColor === span.backgroundColor &&
      prev.href === span.href
    ) {
      prev.text += span.text;
    } else {
      out.push({ ...span });
    }
  }
  return out;
}

function collectDomInlineSpans(
  node: Node,
  marks: InlineMarks,
  out: RichTextSpan[]
): void {
  if (node.nodeType === Node.TEXT_NODE) {
    const text = node.textContent ?? "";
    if (text) out.push({ text, ...marks });
    return;
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return;
  const el = node as HTMLElement;
  const tag = el.tagName.toLowerCase();
  if (tag === "ul" || tag === "ol") return; // 嵌套列表由外层块遍历处理
  if (tag === "br") {
    out.push({ text: "\n", ...marks });
    return;
  }
  const styleAttr = el.getAttribute("style");
  const nextMarks: InlineMarks = { ...marks };
  if (tag === "strong" || tag === "b") nextMarks.bold = true;
  if (tag === "em" || tag === "i") nextMarks.italic = true;
  if (tag === "u") nextMarks.underline = true;
  if (tag === "a") {
    const href = safeHref(el.getAttribute("href"));
    if (href) {
      nextMarks.href = href;
      nextMarks.underline = true;
    }
  }
  const color = normalizePdfColor(parseStyleProp(styleAttr, "color"));
  if (color) nextMarks.color = color;
  const bg = normalizePdfColor(
    parseStyleProp(styleAttr, "background-color") ||
      (tag === "mark" ? el.getAttribute("data-color") || "#fef08a" : undefined)
  );
  if (bg) nextMarks.backgroundColor = bg;

  el.childNodes.forEach((child) => collectDomInlineSpans(child, nextMarks, out));
}

function parseRichTextBlocksDom(html: string): RichTextBlock[] {
  const root = document.createElement("div");
  root.innerHTML = html;
  const blocks: RichTextBlock[] = [];

  const pushSpansAsBlock = (
    spans: RichTextSpan[],
    extra: Omit<RichTextBlock, "spans">
  ) => {
    const merged = mergeAdjacentSpans(spans);
    const fullText = merged.map((s) => s.text).join("").trim();
    if (!fullText) return;
    blocks.push({ ...extra, spans: merged });
  };

  const walkList = (listEl: HTMLElement, listType: "ul" | "ol", depth: number) => {
    let order = 0;
    listEl.childNodes.forEach((child) => {
      if (child.nodeType !== Node.ELEMENT_NODE) return;
      const el = child as HTMLElement;
      const tag = el.tagName.toLowerCase();
      if (tag !== "li") return;
      order += 1;

      const inlineSpans: RichTextSpan[] = [];
      let align: RichTextAlign | undefined = normalizeAlign(
        parseStyleProp(el.getAttribute("style"), "text-align")
      );
      const nestedLists: Array<{ el: HTMLElement; type: "ul" | "ol" }> = [];

      el.childNodes.forEach((liChild) => {
        if (liChild.nodeType === Node.ELEMENT_NODE) {
          const liEl = liChild as HTMLElement;
          const liTag = liEl.tagName.toLowerCase();
          if (liTag === "ul" || liTag === "ol") {
            nestedLists.push({ el: liEl, type: liTag });
            return;
          }
          if (liTag === "p" || liTag === "div") {
            if (!align) {
              align = normalizeAlign(
                parseStyleProp(liEl.getAttribute("style"), "text-align")
              );
            }
            if (inlineSpans.length > 0) inlineSpans.push({ text: "\n" });
            collectDomInlineSpans(liEl, {}, inlineSpans);
            return;
          }
        }
        collectDomInlineSpans(liChild, {}, inlineSpans);
      });

      pushSpansAsBlock(inlineSpans, {
        kind: "listItem",
        listType,
        order,
        depth,
        align,
      });

      for (const nested of nestedLists) {
        walkList(nested.el, nested.type, depth + 1);
      }
    });
  };

  const walkBlock = (node: Node) => {
    let looseSpans: RichTextSpan[] = [];
    const flushLoose = () => {
      if (looseSpans.length > 0) {
        pushSpansAsBlock(looseSpans, { kind: "paragraph" });
        looseSpans = [];
      }
    };

    node.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const text = child.textContent ?? "";
        if (text.trim()) looseSpans.push({ text });
        return;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) return;
      const el = child as HTMLElement;
      const tag = el.tagName.toLowerCase();
      if (tag === "ul" || tag === "ol") {
        flushLoose();
        walkList(el, tag, 0);
      } else if (tag === "br") {
        flushLoose();
        blocks.push({ kind: "break", spans: [] });
      } else if (["p", "div", "h1", "h2", "h3", "h4"].includes(tag)) {
        flushLoose();
        const align = normalizeAlign(parseStyleProp(el.getAttribute("style"), "text-align"));
        const spans: RichTextSpan[] = [];
        const baseMarks: InlineMarks = /^h[1-4]$/.test(tag) ? { bold: true } : {};
        collectDomInlineSpans(el, baseMarks, spans);
        pushSpansAsBlock(spans, { kind: "paragraph", align });
      } else {
        collectDomInlineSpans(el, {}, looseSpans);
      }
    });
    flushLoose();
  };

  walkBlock(root);
  return blocks.filter(
    (b, i) => !(b.kind === "break" && blocks[i - 1]?.kind === "break")
  );
}

/** 无 DOM 环境（Node 测试 / SSR）的轻量富文本块解析，支持嵌套列表与常见行内格式 */
function parseInlineNoDom(fragment: string): RichTextSpan[] {
  const spans: RichTextSpan[] = [];
  const stack: InlineMarks[] = [{}];
  const tokenRe = /<(\/?)([a-z0-9]+)([^>]*)>|([^<]+)/gi;
  for (const m of fragment.matchAll(tokenRe)) {
    const [, closing, rawTag, attrs, text] = m;
    if (text !== undefined) {
      const decoded = decodeEntities(text);
      if (decoded) spans.push({ text: decoded, ...stack[stack.length - 1] });
      continue;
    }
    const tag = rawTag.toLowerCase();
    if (tag === "br") {
      spans.push({ text: "\n", ...stack[stack.length - 1] });
      continue;
    }
    if (closing) {
      if (stack.length > 1) stack.pop();
      continue;
    }
    const next: InlineMarks = { ...stack[stack.length - 1] };
    if (tag === "strong" || tag === "b") next.bold = true;
    if (tag === "em" || tag === "i") next.italic = true;
    if (tag === "u") next.underline = true;
    const styleMatch = attrs.match(/style\s*=\s*"([^"]*)"/i) || attrs.match(/style\s*=\s*'([^']*)'/i);
    const styleAttr = styleMatch?.[1];
    const color = normalizePdfColor(parseStyleProp(styleAttr, "color"));
    if (color) next.color = color;
    const bg = normalizePdfColor(
      parseStyleProp(styleAttr, "background-color") ||
        (tag === "mark" ? "#fef08a" : undefined)
    );
    if (bg) next.backgroundColor = bg;
    if (tag === "a") {
      const hrefMatch = attrs.match(/href\s*=\s*"([^"]*)"/i) || attrs.match(/href\s*=\s*'([^']*)'/i);
      const href = safeHref(hrefMatch ? decodeEntities(hrefMatch[1]) : undefined);
      if (href) {
        next.href = href;
        next.underline = true;
      }
    }
    stack.push(next);
  }
  return mergeAdjacentSpans(spans);
}

function parseRichTextBlocksWithoutDom(html: string): RichTextBlock[] {
  const blocks: RichTextBlock[] = [];
  const normalized = html
    .replace(/<li([^>]*)>\s*<p([^>]*)>/gi, "<li$1>")
    .replace(/<\/p>\s*<\/li>/gi, "</li>");

  const listStack: Array<{ type: "ul" | "ol"; order: number }> = [];
  const blockRe =
    /<(ul|ol)\b[^>]*>|<\/(ul|ol)>|<br\s*\/?>|<(p|div|h[1-4]|li)\b([^>]*)>([\s\S]*?)<\/\3>/gi;
  let cursor = 0;

  for (const m of normalized.matchAll(blockRe)) {
    const idx = m.index ?? 0;
    if (idx > cursor) {
      const loose = normalized.slice(cursor, idx).trim();
      if (loose) {
        const spans = parseInlineNoDom(loose);
        if (spans.map((s) => s.text).join("").trim()) {
          blocks.push({ kind: "paragraph", spans });
        }
      }
    }
    cursor = idx + m[0].length;

    if (m[1]) {
      listStack.push({ type: m[1].toLowerCase() as "ul" | "ol", order: 0 });
      continue;
    }
    if (m[2]) {
      listStack.pop();
      continue;
    }
    if (/^<br/i.test(m[0])) {
      blocks.push({ kind: "break", spans: [] });
      continue;
    }
    const tag = m[3].toLowerCase();
    const attrs = m[4] ?? "";
    const inner = m[5] ?? "";
    const styleMatch = attrs.match(/style\s*=\s*"([^"]*)"/i) || attrs.match(/style\s*=\s*'([^']*)'/i);
    const align = normalizeAlign(parseStyleProp(styleMatch?.[1], "text-align"));
    const spans = parseInlineNoDom(inner);
    if (!spans.map((s) => s.text).join("").trim()) continue;

    if (tag === "li") {
      const currentList = listStack[listStack.length - 1] ?? { type: "ul" as const, order: 0 };
      currentList.order += 1;
      blocks.push({
        kind: "listItem",
        listType: currentList.type,
        order: currentList.order,
        depth: Math.max(0, listStack.length - 1),
        align,
        spans,
      });
    } else {
      blocks.push({
        kind: "paragraph",
        align,
        spans: /^h[1-4]$/.test(tag) ? spans.map((s) => ({ ...s, bold: true })) : spans,
      });
    }
  }

  if (cursor < normalized.length) {
    const tail = normalized.slice(cursor).trim();
    if (tail) {
      const spans = parseInlineNoDom(tail);
      if (spans.map((s) => s.text).join("").trim()) {
        blocks.push({ kind: "paragraph", spans });
      }
    }
  }

  return blocks.filter(
    (b, i) => !(b.kind === "break" && blocks[i - 1]?.kind === "break")
  );
}

export function parseRichTextBlocks(html: string): RichTextBlock[] {
  if (!html) return [];
  if (typeof document !== "undefined") {
    return parseRichTextBlocksDom(html);
  }
  return parseRichTextBlocksWithoutDom(html);
}

// ---------------------------------------------------------------------------
// 纯文本提取（修复 DOM 分支二次解码实体字符问题）
// ---------------------------------------------------------------------------

function htmlToLinesWithoutDom(html: string): string[] {
  const lines: string[] = [];
  const blocks = html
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

  // 注意：DOM 的 textContent 已完成 HTML 实体解码，不可再调 decodeEntities（否则会二次解码 &amp;lt; 等字面文本）
  const walk = (node: Node) => {
    node.childNodes.forEach((child) => {
      if (child.nodeType === Node.TEXT_NODE) {
        const text = (child.textContent ?? "").trim();
        if (text) lines.push(text);
        return;
      }
      if (child.nodeType !== Node.ELEMENT_NODE) return;
      const el = child as HTMLElement;
      const tag = el.tagName.toLowerCase();
      if (tag === "li") {
        // 避免嵌套 <ul>/<ol> 的文本被外层 <li> 重复吞并
        const ownParts: string[] = [];
        const nested: HTMLElement[] = [];
        el.childNodes.forEach((c) => {
          if (c.nodeType === Node.ELEMENT_NODE) {
            const subTag = (c as HTMLElement).tagName.toLowerCase();
            if (subTag === "ul" || subTag === "ol") {
              nested.push(c as HTMLElement);
              return;
            }
          }
          ownParts.push(c.textContent ?? "");
        });
        const text = ownParts.join("").trim();
        if (text) lines.push(`• ${text}`);
        nested.forEach((n) => walk(n));
      } else if (tag === "br") {
        lines.push("");
      } else if (tag === "ul" || tag === "ol") {
        walk(el);
      } else if (["p", "div", "h1", "h2", "h3", "h4"].includes(tag)) {
        const text = (el.textContent ?? "").trim();
        if (text) lines.push(text);
      } else {
        walk(el);
      }
    });
  };

  walk(root);
  return lines.filter((l, i) => !(l === "" && lines[i - 1] === ""));
}

export function htmlToText(html: string): string {
  return htmlToLines(html).join("\n");
}

/** 字符数估算（体检/页数估算用，中文按字符计） */
export function countChars(html: string): number {
  return htmlToText(html).replace(/\s+/g, "").length;
}
