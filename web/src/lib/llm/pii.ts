import type { Resume } from "../types";
import { htmlToText } from "../richtext";

/**
 * 模型请求前置脱敏模块（全链路 PII 保护）。
 *
 * 1. 对所有发往模型的简历文本默认剥离联系方式（邮箱、手机号、座机、海外电话、
 *    生日、微信号、证件号）和被用户隐藏（visible === false）的字段/分区/条目；
 * 2. 对正文和导入原文中的敏感信息做可逆占位替换，调用方需要时（如导入解析、单条改写）
 *    可精确还原，绝不丢数据、也不把真实联系方式发给第三方模型。
 */

const EMAIL_RE = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const CN_MOBILE_RE = /(?<!\d)(?:\+?86[-\s]?)?1[3-9]\d(?:[-\s]?\d){8}(?!\d)/g;
const LANDLINE_RE = /(?<!\d)0\d{2,3}-\d{7,8}(?!\d)/g;
const INTL_PHONE_RE = /(?<!\d)\+\d{1,3}[-\s]?\d{2,4}[-\s]?\d{3,4}[-\s]?\d{3,4}(?!\d)/g;
const ID_CARD_RE = /(?<!\d)[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx](?![\dXx])/g;
const WECHAT_RE = /((?:微信|微信号|WeChat|wx)\s*[:：]?\s*)([A-Za-z][A-Za-z0-9_-]{4,19})/gi;

const CONTACT_FIELD_LABEL_RE =
  /微信|wechat|wx|qq|电话|手机|phone|tel|邮箱|email|mail|身份证|证件|住址|地址|户籍|籍贯|出生|生日|年龄|birth|age/i;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface RedactedPiiResult {
  redactedText: string;
  count: number;
  restore: (text: string) => string;
}

/**
 * 对任意文本执行可逆 PII 占位替换（邮箱 / 手机 / 座机 / 海外电话 / 身份证 / 微信号 + 指定敏感值）。
 */
export function redactPiiText(
  input: string,
  extraValues: readonly string[] = []
): RedactedPiiResult {
  if (!input) {
    return { redactedText: input, count: 0, restore: (t) => t };
  }

  const tokenToOriginal = new Map<string, string>();
  const originalToToken = new Map<string, string>();
  let seq = 0;

  const register = (prefix: string, original: string): string => {
    const existing = originalToToken.get(original);
    if (existing) return existing;
    seq += 1;
    const token = `[${prefix}_${seq}]`;
    originalToToken.set(original, token);
    tokenToOriginal.set(token, original);
    return token;
  };

  let text = input;

  // 先替换调用方显式传入的敏感值（按长度降序）
  const uniqueExtras = [...new Set(extraValues.map((v) => v.trim()).filter((v) => v.length >= 2))]
    .sort((a, b) => b.length - a.length);
  for (const secret of uniqueExtras) {
    const re = new RegExp(escapeRegExp(secret), "g");
    text = text.replace(re, (matched) => register("隐私信息", matched));
  }

  text = text.replace(EMAIL_RE, (m) => register("邮箱", m));
  text = text.replace(ID_CARD_RE, (m) => register("证件号", m));
  text = text.replace(CN_MOBILE_RE, (m) => register("电话", m));
  text = text.replace(LANDLINE_RE, (m) => register("电话", m));
  text = text.replace(INTL_PHONE_RE, (m) => register("电话", m));
  text = text.replace(WECHAT_RE, (_m, prefix: string, handle: string) => `${prefix}${register("微信号", handle)}`);

  const restore = (output: string): string => {
    if (!output || tokenToOriginal.size === 0) return output;
    let restored = output;
    for (const [token, original] of tokenToOriginal) {
      restored = restored.split(token).join(original);
    }
    return restored;
  };

  return { redactedText: text, count: tokenToOriginal.size, restore };
}

/** 递归还原 JSON 对象/数组中的所有占位符（供导入解析 LLM 增强后恢复原文联系方式） */
export function restorePiiInValue<T>(value: T, restore: (text: string) => string): T {
  if (typeof value === "string") return restore(value) as T;
  if (Array.isArray(value)) return value.map((item) => restorePiiInValue(item, restore)) as T;
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = restorePiiInValue(v, restore);
    }
    return out as T;
  }
  return value;
}

function isBasicFieldVisible(resume: Resume, key: string): boolean {
  return resume.basics.fieldOrder.find((f) => f.key === key)?.visible ?? true;
}

export function collectResumeSensitiveValues(resume: Resume): string[] {
  const b = resume.basics;
  const values: string[] = [];
  if (b.email?.trim()) values.push(b.email.trim());
  if (b.phone?.trim()) values.push(b.phone.trim());
  if (b.birthDate?.trim()) values.push(b.birthDate.trim());
  for (const field of b.customFields ?? []) {
    if (CONTACT_FIELD_LABEL_RE.test(field.label) && field.value?.trim()) {
      values.push(field.value.trim());
    }
  }
  return values;
}

/**
 * 把简历序列化为适合发往模型的脱敏文本：
 * - 忽略所有 visible === false 的基础字段、自定义字段、分区和条目；
 * - 默认剥离邮箱、电话、生日与联系方式类自定义字段；
 * - 姓名以「候选人」占位（避免模型误报“缺少姓名”，同时不泄露真实姓名）；
 * - 对正文中的邮箱、电话、微信号、证件号自动做占位脱敏。
 */
export function resumeToSafePromptText(resume: Resume): string {
  const b = resume.basics;
  const secrets = collectResumeSensitiveValues(resume);
  const sanitize = (s: string) => redactPiiText(s, secrets).redactedText;
  const lines: string[] = [];

  lines.push("【基本信息】");
  const headerParts: string[] = [];
  if (b.name?.trim()) headerParts.push("姓名：候选人（已脱敏）");
  if (b.label?.trim() && isBasicFieldVisible(resume, "label")) {
    headerParts.push(`求职意向：${sanitize(b.label.trim())}`);
  }
  if (b.status?.trim() && isBasicFieldVisible(resume, "status")) {
    headerParts.push(`状态：${sanitize(b.status.trim())}`);
  }
  if (b.location?.trim() && isBasicFieldVisible(resume, "location")) {
    headerParts.push(`城市：${sanitize(b.location.trim())}`);
  }
  if (b.url?.trim() && isBasicFieldVisible(resume, "url")) {
    headerParts.push("主页：已填写（已脱敏）");
  }
  const hasVisibleContact =
    (isBasicFieldVisible(resume, "email") && Boolean(b.email?.trim())) ||
    (isBasicFieldVisible(resume, "phone") && Boolean(b.phone?.trim()));
  if (hasVisibleContact) {
    headerParts.push("联系方式：已填写（已脱敏）");
  }
  if (headerParts.length > 0) lines.push(headerParts.join("，"));

  const safeCustoms = (b.customFields ?? [])
    .filter(
      (c) =>
        (c.visible ?? true) &&
        c.label?.trim() &&
        c.value?.trim() &&
        !CONTACT_FIELD_LABEL_RE.test(c.label)
    )
    .map((c) => `${c.label.trim()}：${sanitize(c.value.trim())}`)
    .join("，");
  if (safeCustoms) lines.push(safeCustoms);

  if (b.summary?.trim() && isBasicFieldVisible(resume, "summary")) {
    lines.push(`简介：${sanitize(htmlToText(b.summary))}`);
  }

  for (const section of resume.sections.filter((s) => s.visible ?? true)) {
    lines.push(`\n【${section.title}｜sectionId:${section.id}】`);
    for (const item of section.items.filter((i) => i.visible ?? true)) {
      const edu =
        section.type === "education"
          ? [item.major, item.degree, item.gpa ? `GPA ${item.gpa}` : ""].filter(Boolean).join(" · ")
          : "";
      const head = [item.heading, section.type === "education" ? edu : item.subheading]
        .filter(Boolean)
        .join(" · ");
      const dates = item.dates?.start
        ? `（${item.dates.start} ~ ${item.dates.end || "至今"}）`
        : "";
      if (head) lines.push(`- [itemId:${item.id}] ${sanitize(head)}${dates}`);
      if (section.type === "project" && item.link) {
        lines.push(`  链接：${sanitize(item.linkLabel || "项目链接（已脱敏）")}`);
      }
      const text = htmlToText(item.text);
      if (text) lines.push(`  ${sanitize(text).replace(/\n/g, "\n  ")}`);
    }
  }
  return lines.join("\n");
}

export interface SafeResumeJsonPayload {
  meta?: {
    targetRole?: string;
    targetCompany?: string;
    language?: Resume["language"];
  };
  basics: {
    name: string;
    label: string;
    status?: string;
    location?: string;
    contactFilled: boolean;
    urlFilled?: boolean;
    customFields?: Array<{ label: string; value: string }>;
    summary: string;
  };
  sections: Array<{
    sectionId: string;
    title: string;
    type: Resume["sections"][number]["type"];
    items: Array<{
      itemId: string;
      heading: string;
      subheading: string;
      dates?: Resume["sections"][number]["items"][number]["dates"];
      major?: string;
      degree?: string;
      gpa?: string;
      link?: string;
      text: string;
    }>;
  }>;
}

export function buildSafeResumeJsonPayload(resume: Resume): SafeResumeJsonPayload {
  const b = resume.basics;
  const secrets = collectResumeSensitiveValues(resume);
  const sanitize = (s: string | undefined) => (s ? redactPiiText(s, secrets).redactedText : "");

  const hasVisibleContact =
    (isBasicFieldVisible(resume, "email") && Boolean(b.email?.trim())) ||
    (isBasicFieldVisible(resume, "phone") && Boolean(b.phone?.trim()));

  const safeCustoms = (b.customFields ?? [])
    .filter(
      (c) =>
        (c.visible ?? true) &&
        c.label?.trim() &&
        c.value?.trim() &&
        !CONTACT_FIELD_LABEL_RE.test(c.label)
    )
    .map((c) => ({
      label: c.label.trim(),
      value: sanitize(c.value.trim()),
    }));

  const targetRole = resume.targetRole?.trim() ? sanitize(resume.targetRole.trim()) : undefined;
  const targetCompany = resume.targetCompany?.trim()
    ? sanitize(resume.targetCompany.trim())
    : undefined;
  const meta =
    targetRole || targetCompany || resume.language
      ? {
          ...(targetRole ? { targetRole } : {}),
          ...(targetCompany ? { targetCompany } : {}),
          ...(resume.language ? { language: resume.language } : {}),
        }
      : undefined;

  const status = isBasicFieldVisible(resume, "status") && b.status?.trim()
    ? sanitize(b.status.trim())
    : undefined;
  const location = isBasicFieldVisible(resume, "location") && b.location?.trim()
    ? sanitize(b.location.trim())
    : undefined;
  const urlFilled = isBasicFieldVisible(resume, "url") && Boolean(b.url?.trim());

  return {
    ...(meta ? { meta } : {}),
    basics: {
      name: b.name?.trim() ? "候选人（已脱敏）" : "",
      label: isBasicFieldVisible(resume, "label") ? sanitize(b.label) : "",
      ...(status ? { status } : {}),
      ...(location ? { location } : {}),
      contactFilled: hasVisibleContact,
      ...(urlFilled ? { urlFilled: true } : {}),
      ...(safeCustoms.length > 0 ? { customFields: safeCustoms } : {}),
      summary: isBasicFieldVisible(resume, "summary") ? sanitize(htmlToText(b.summary || "")) : "",
    },
    sections: resume.sections
      .filter((section) => section.visible ?? true)
      .map((section) => ({
        sectionId: section.id,
        title: section.title,
        type: section.type,
        items: section.items
          .filter((item) => item.visible ?? true)
          .map((item) => ({
            itemId: item.id,
            heading: sanitize(item.heading),
            subheading: sanitize(item.subheading),
            dates: item.dates,
            major: item.major,
            degree: item.degree,
            gpa: item.gpa,
            link: item.link ? item.linkLabel || "已填写链接（已脱敏）" : undefined,
            text: sanitize(htmlToText(item.text)),
          })),
      })),
  };
}

/**
 * 把简历序列化为带定位 ID 的脱敏 JSON（供深度体检、JD 语义分析、对话陪练使用）。
 */
export function resumeToSafeJsonWithIds(resume: Resume): string {
  return JSON.stringify(buildSafeResumeJsonPayload(resume), null, 2);
}
