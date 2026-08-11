/**
 * Resume item rich text is stored as HTML. Keep the small formatting subset the
 * editor supports, but rebuild every tag/attribute so imported backups cannot
 * smuggle executable markup into preview's `dangerouslySetInnerHTML` sink.
 *
 * This sanitizer intentionally has no DOM dependency: migration also runs while
 * loading persisted data, and preview can render during SSR.
 */

const ALLOWED_TAGS = new Set([
  "a",
  "b",
  "br",
  "code",
  "em",
  "i",
  "li",
  "mark",
  "ol",
  "p",
  "s",
  "span",
  "strong",
  "u",
  "ul",
]);

const VOID_TAGS = new Set(["br"]);
const SAFE_LINK_SCHEMES = new Set(["http", "https", "mailto", "tel"]);
const SAFE_TEXT_ALIGN = new Set(["left", "center", "right", "justify"]);

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function decodeAttributeEntities(value: string): string {
  const named: Record<string, string> = {
    amp: "&",
    apos: "'",
    colon: ":",
    newline: "\n",
    quot: '"',
    tab: "\t",
  };

  return value
    .replace(/&#x([0-9a-f]{1,6});?/gi, (_match, digits: string) => {
      const codePoint = Number.parseInt(digits, 16);
      return codePoint <= 0x10ffff && !(codePoint >= 0xd800 && codePoint <= 0xdfff)
        ? String.fromCodePoint(codePoint)
        : "\ufffd";
    })
    .replace(/&#([0-9]{1,7});?/g, (_match, digits: string) => {
      const codePoint = Number.parseInt(digits, 10);
      return codePoint <= 0x10ffff && !(codePoint >= 0xd800 && codePoint <= 0xdfff)
        ? String.fromCodePoint(codePoint)
        : "\ufffd";
    })
    .replace(/&(amp|apos|colon|newline|quot|tab);/gi, (_match, name: string) => named[name.toLowerCase()]);
}

function sanitizeHref(rawValue: string): string | null {
  const value = decodeAttributeEntities(rawValue).trim();
  if (!value || /[\u0000-\u001f\u007f]/.test(value)) return null;

  const colonIndex = value.indexOf(":");
  const separatorMatch = /[/?#]/.exec(value);
  const separatorIndex = separatorMatch?.index ?? -1;

  // A colon before a path/query/hash separator denotes a URL scheme. Only the
  // schemes used by resume links are allowed; data:, javascript:, blob:, etc.
  // are rejected even when their characters were numeric/entity encoded.
  if (colonIndex >= 0 && (separatorIndex < 0 || colonIndex < separatorIndex)) {
    const scheme = value
      .slice(0, colonIndex)
      .replace(/[\u0000-\u0020\u007f]/g, "")
      .toLowerCase();
    if (!SAFE_LINK_SCHEMES.has(scheme)) return null;
  }

  return value;
}

function isSafeColor(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  if (normalized === "transparent") return true;
  if (/^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(normalized)) return true;

  const match = normalized.match(
    /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(0|1|0?\.\d+))?\s*\)$/
  );
  if (!match) return false;

  const channels = match.slice(1, 4).map(Number);
  const alpha = match[4] === undefined ? 1 : Number(match[4]);
  return channels.every((channel) => channel >= 0 && channel <= 255) && alpha >= 0 && alpha <= 1;
}

function sanitizeStyle(tag: string, rawValue: string): string | null {
  const safeDeclarations: string[] = [];

  for (const declaration of rawValue.split(";")) {
    const colonIndex = declaration.indexOf(":");
    if (colonIndex < 0) continue;

    const property = declaration.slice(0, colonIndex).trim().toLowerCase();
    const value = declaration.slice(colonIndex + 1).trim().toLowerCase();

    if (property === "text-align" && tag === "p" && SAFE_TEXT_ALIGN.has(value)) {
      safeDeclarations.push(`text-align: ${value}`);
      continue;
    }

    if (
      (tag === "span" || tag === "mark") &&
      (property === "color" || property === "background-color") &&
      isSafeColor(value)
    ) {
      safeDeclarations.push(`${property}: ${value}`);
    }
  }

  return safeDeclarations.length > 0 ? safeDeclarations.join("; ") : null;
}

function parseAttributes(source: string): Map<string, string> {
  const attributes = new Map<string, string>();
  let index = 0;

  while (index < source.length) {
    while (/\s/.test(source[index] ?? "")) index += 1;
    if (index >= source.length) break;

    const nameStart = index;
    while (index < source.length && !/[\s=/>]/.test(source[index])) index += 1;
    if (nameStart === index) return new Map();

    const name = source.slice(nameStart, index).toLowerCase();
    while (/\s/.test(source[index] ?? "")) index += 1;

    let value = "";
    if (source[index] === "=") {
      index += 1;
      while (/\s/.test(source[index] ?? "")) index += 1;
      if (index >= source.length) return new Map();

      const quote = source[index] === '"' || source[index] === "'" ? source[index] : null;
      if (quote) {
        index += 1;
        const valueStart = index;
        while (index < source.length && source[index] !== quote) index += 1;
        if (index >= source.length) return new Map();
        value = source.slice(valueStart, index);
        index += 1;
      } else {
        const valueStart = index;
        while (index < source.length && !/[\s>]/.test(source[index])) index += 1;
        value = source.slice(valueStart, index);
      }
    }

    if (!attributes.has(name)) attributes.set(name, value);
  }

  return attributes;
}

function findTagEnd(html: string, start: number): number {
  let quote: '"' | "'" | null = null;
  for (let index = start; index < html.length; index += 1) {
    const char = html[index];
    if (quote) {
      if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      continue;
    }
    if (char === ">") return index;
  }
  return -1;
}

function sanitizeTag(rawTag: string): string | null {
  const trimmed = rawTag.trim();
  const closing = trimmed.startsWith("/");
  const body = closing ? trimmed.slice(1).trim() : trimmed;
  const nameMatch = /^([a-z][a-z0-9-]*)/i.exec(body);
  if (!nameMatch) return null;

  const tag = nameMatch[1].toLowerCase();
  if (!ALLOWED_TAGS.has(tag)) return "";

  let remainder = body.slice(nameMatch[0].length).trim();
  if (closing) {
    return remainder === "" && !VOID_TAGS.has(tag) ? `</${tag}>` : "";
  }

  if (remainder.endsWith("/")) remainder = remainder.slice(0, -1).trim();
  if (VOID_TAGS.has(tag)) return `<${tag}>`;

  const attributes = parseAttributes(remainder);
  const outputAttributes: string[] = [];

  if (tag === "a") {
    const href = sanitizeHref(attributes.get("href") ?? "");
    if (href) outputAttributes.push(`href="${escapeAttribute(href)}"`);
    if (href && attributes.get("target")?.toLowerCase() === "_blank") {
      outputAttributes.push('target="_blank"', 'rel="noopener noreferrer nofollow"');
    }
  }

  if (tag === "ol") {
    const start = attributes.get("start")?.trim();
    if (start && /^-?\d{1,4}$/.test(start)) outputAttributes.push(`start="${start}"`);
  }

  const style = sanitizeStyle(tag, attributes.get("style") ?? "");
  if (style) outputAttributes.push(`style="${escapeAttribute(style)}"`);

  return outputAttributes.length > 0
    ? `<${tag} ${outputAttributes.join(" ")}>`
    : `<${tag}>`;
}

/** Return HTML containing only the resume editor's non-executable rich-text subset. */
export function sanitizeRichTextHtml(html: string): string {
  if (!html) return "";

  let output = "";
  let index = 0;

  while (index < html.length) {
    const tagStart = html.indexOf("<", index);
    if (tagStart < 0) {
      output += html.slice(index);
      break;
    }

    output += html.slice(index, tagStart);

    if (html.startsWith("<!--", tagStart)) {
      const commentEnd = html.indexOf("-->", tagStart + 4);
      if (commentEnd < 0) break;
      index = commentEnd + 3;
      continue;
    }

    const tagEnd = findTagEnd(html, tagStart + 1);
    if (tagEnd < 0) {
      output += html.slice(tagStart).replace(/</g, "&lt;");
      break;
    }

    const sanitizedTag = sanitizeTag(html.slice(tagStart + 1, tagEnd));
    if (sanitizedTag === null) {
      output += "&lt;";
      index = tagStart + 1;
      continue;
    }

    output += sanitizedTag;
    index = tagEnd + 1;
  }

  return output;
}
