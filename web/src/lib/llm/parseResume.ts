import type {
  Basics,
  ContentItem,
  Resume,
  Section,
  SectionType,
} from "../types";
import {
  createContentItem,
  createResume,
  emptyBasics,
} from "../schema";
import { LlmError, toLlmError } from "./client";
import { useSettings } from "../settings";
import { callModelText, ModelError } from "./provider";

/**
 * 解析管道（导入冷启动核心）：原始简历文本（粘贴 / PDF 提取）→ 结构化 Resume。
 *
 * 两种模式同一出口（parseResumeText 统一处理）：
 * - 真实模式：用户配了 BYOK Key 后直连模型，让 LLM 输出严格 JSON。
 * - 本地模式（无 Key）：确定性规则解析器 parseResumeByRules——
 *   按中文简历常见关键词切段、正则提字段、日期识别、条目拆分。
 *
 * 出口统一为 { resume: Partial<Resume>, confidence, missing }，字段缺失不报错，
 * 能解析多少是多少。导入侧再走与 JSON 导入相同的 migrateResume 校验/迁移。
 */

export interface ParsedResume {
  /** 解析出的结构化简历（Partial：缺哪些字段由调用侧合入骨架） */
  resume: Partial<Resume>;
  /** 整体置信度 0-1（演示规则模式按识别到的关键字段数估算；LLM 模式按 JSON 完整度估算） */
  confidence: number;
  /** 缺失/低置信的关键字段（人类可读，供预览确认页标注） */
  missing: string[];
  /** 本次走的是哪条路径（rules 是真实的本地规则能力，不伪装成 AI） */
  mode: "llm" | "rules";
}

export interface ResumeEnhanceOptions {
  signal?: AbortSignal;
}

// ---------------------------------------------------------------------------
// 文本归一化（演示规则解析 + LLM 输入前共用）
// ---------------------------------------------------------------------------

function normalizeText(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/ /g, " ")
    .replace(/\t/g, " ")
    .replace(/[‐‑‒–—―]/g, "-") // 各类连字符统一
    .replace(/[ \f\v]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function toLines(text: string): string[] {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
}

// ---------------------------------------------------------------------------
// 日期识别（yyyy-MM；支持 2024.03 / 2024/3 / 2024年3月 / 至今 / 现在）
// ---------------------------------------------------------------------------

const MONTH_RANGE = /^\d{4}-(1[0-2]|0?[1-9])(?!\d)$/;

function toIsoMonth(year: string, month: string): string | null {
  const m = Number(month);
  if (!year || m < 1 || m > 12) return null;
  return `${year}-${String(m).padStart(2, "0")}`;
}

/** 从一段文本里抽取时间段：返回 {start,end}（end 空 = 至今）；识别不到返回 undefined */
export function extractDateRange(text: string): { start?: string; end?: string } | undefined {
  // 起止对：2022.03 - 至今 / 2022/3 ~ 2024/6 / 2022年3月—2024年6月
  const range = text.match(
    /(20\d{2}|19\d{2})\s*[年./-]\s*(1[0-2]|0?[1-9])(?!\d)\s*月?\s*[-~—–至到]+\s*(?:(20\d{2}|19\d{2})\s*[年./-]\s*(1[0-2]|0?[1-9])(?!\d)\s*月?|(至今|现在|今|present|now))/i
  );
  if (range) {
    const start = toIsoMonth(range[1], range[2]);
    const end = range[5] ? "" : toIsoMonth(range[3] ?? "", range[4] ?? "") ?? "";
    if (start) return { start, end };
  }
  // 单点日期（视为 start）
  const single = text.match(/(20\d{2}|19\d{2})\s*[年./-]\s*(1[0-2]|0?[1-9])(?!\d)\s*月?/);
  if (single) {
    const start = toIsoMonth(single[1], single[2]);
    if (start) return { start };
  }
  return undefined;
}

/** 仅当年月合法时才落库（schema 期望 yyyy-MM 或空） */
function validMonth(v: string | undefined): string | undefined {
  return v && MONTH_RANGE.test(v) ? v : undefined;
}

// ---------------------------------------------------------------------------
// 演示规则解析器（确定性，无 Key 时兜底）
// ---------------------------------------------------------------------------

/** 分区关键词 → SectionType。命中即切段。顺序即优先级（先长后短避免「项目」吃掉「项目经历」）。 */
const SECTION_KEYWORDS: { type: SectionType; title: string; patterns: RegExp[] }[] = [
  { type: "work", title: "工作经历", patterns: [/^(工作|职业|任职)(经历|经验|履历)/, /^(work|employment|experience)/i, /^实习(经历|经验)/] },
  { type: "project", title: "项目经历", patterns: [/^(项目|作品)(经历|经验|展示)?/, /^(projects?|portfolio)/i] },
  { type: "education", title: "教育经历", patterns: [/^(教育|学历|学业)(经历|背景)?/, /^(education|academic)/i] },
  { type: "skill", title: "专业技能", patterns: [/^(专业)?技能(特长|优势)?/, /^(skills?|tech(nical)?)/i, /^(能力|特长)(概述)?/] },
  { type: "selfEvaluation", title: "自我评价", patterns: [/^(自我评价|自我介绍|个人总结|个人评价|about)/i] },
  { type: "certificates", title: "证书作品", patterns: [/^(证书|荣誉|获奖|奖励)(作品|经历)?/, /^(certificates?|awards?|honors?)/i] },
];

/** 邮箱 / 电话 / URL 正则 */
const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const PHONE_RE = /(\+?\d{1,3}[-\s]?)?(1[3-9]\d{9}|\d{3,4}[-\s]\d{7,8})/;
const URL_RE = /https?:\/\/[^\s，。；）)】]+/i;

interface Block {
  type: SectionType;
  title: string;
  lines: string[];
}

/** 把全文切成「头部（联系方式）+ 若干分区块」。无分区关键词时整体进 skill/兜底。 */
function splitBlocks(lines: string[]): { header: string[]; blocks: Block[] } {
  const header: string[] = [];
  const blocks: Block[] = [];
  let current: Block | null = null;
  for (const line of lines) {
    const kw = SECTION_KEYWORDS.find((k) =>
      k.patterns.some((p) => p.test(line)) && line.length <= 24
    );
    if (kw) {
      current = { type: kw.type, title: kw.title, lines: [] };
      blocks.push(current);
    } else if (current) {
      current.lines.push(line);
    } else {
      header.push(line);
    }
  }
  return { header, blocks };
}

/** 头部：第一行作姓名候选，正则扫联系方式，其余短行作意向/城市/简介 */
function parseHeader(lines: string[], basics: Basics, missing: string[]) {
  const rest: string[] = [];
  let nameFound = false;
  for (const line of lines) {
    const email = line.match(EMAIL_RE);
    if (email && !basics.email) basics.email = email[0];
    const phone = line.match(PHONE_RE);
    if (phone && !basics.phone) basics.phone = phone[0].replace(/\s/g, "");
    const url = line.match(URL_RE);
    if (url && !basics.url) basics.url = url[0];

    const stripped = line
      .replace(EMAIL_RE, "")
      .replace(PHONE_RE, "")
      .replace(URL_RE, "")
      .replace(/[|｜·,，;；\s]+/g, " ")
      .trim();

    if (!nameFound && stripped && stripped.length <= 12 && /^[一-龥A-Za-z·\s]{2,12}$/.test(stripped)) {
      basics.name = stripped.replace(/\s/g, "");
      nameFound = true;
      continue;
    }
    if (stripped) rest.push(stripped);
  }
  // 剩余短行：求职意向 / 城市 / 状态 / 简介
  for (const line of rest) {
    const intent = line.match(/求职意向[:：]?\s*(.+)/);
    if (intent) {
      if (!basics.label) basics.label = intent[1].trim();
      continue;
    }
    const loc = line.match(/(?:现居|所在)?城市[:：]?\s*(.+)/);
    if (loc && loc[1].length <= 12) {
      if (!basics.location) basics.location = loc[1].trim();
      continue;
    }
    if (!basics.label && line.length <= 20 && /(工程师|经理|专员|设计师|实习|总监|顾问|运营|开发|分析)/.test(line)) {
      basics.label = line;
      continue;
    }
    if (!basics.location && line.length <= 8 && /(市|区|县|省)$/.test(line)) {
      basics.location = line;
      continue;
    }
    if (!basics.summary) basics.summary = line;
    else basics.summary += "\n" + line;
  }
  if (!basics.name) missing.push("姓名");
  if (!basics.email && !basics.phone) missing.push("联系方式（邮箱/电话）");
  if (!basics.label) missing.push("求职意向");
}

/** 把一块分区行拆成条目：含日期/「公司 职位」结构的行开启新条目，其余归入当前条目正文 */
function linesToItems(type: SectionType, lines: string[]): ContentItem[] {
  const items: ContentItem[] = [];
  let cur: ContentItem | null = null;
  const flush = () => {
    if (cur) items.push(cur);
    cur = null;
  };
  const startItem = () => {
    flush();
    cur = createContentItem();
  };

  for (const raw of lines) {
    // Strip list markers, never dates or result numbers at the start of a line.
    const line = raw.replace(/^\s*(?:[-*•▪◦·]\s*|\d+[.)、]\s+)/, "").trim();
    if (!line) continue;
    const dates = extractDateRange(line);
    const looksLikeHead =
      Boolean(dates) ||
      (cur === null && line.length <= 40) ||
      (line.length <= 30 && !/[。；;，,]$/.test(line) && items.length === 0 && cur === null);

    if (looksLikeHead && (cur === null || dates)) {
      startItem();
      if (dates) {
        cur!.dates = { start: validMonth(dates.start), end: validMonth(dates.end) ?? "" };
      }
      // 拆「公司 · 职位」「学校 · 专业 · 学历」
      const cleaned = line.replace(
        /(20\d{2}|19\d{2})\s*[年./-]\s*(1[0-2]|0?[1-9])(?!\d)\s*月?\s*[-~—–至到]+\s*(?:(20\d{2}|19\d{2})\s*[年./-]\s*(1[0-2]|0?[1-9])(?!\d)\s*月?|(至今|现在|今|present|now))/i,
        ""
      ).trim();
      const segs = cleaned.split(/[·|｜,，;；\-—\s]{1,}/).map((s) => s.trim()).filter(Boolean);
      if (type === "education") {
        cur!.heading = segs[0] ?? cleaned;
        const degreeKw = segs.find((s) => /(博士|硕士|研究生|本科|学士|大专|专科|MBA|高中)/i.test(s));
        if (degreeKw) cur!.degree = degreeKw;
        const major = segs.find((s) => s !== segs[0] && s !== degreeKw && /(专业|工程|科学|管理|学)$/.test(s));
        if (major) cur!.major = major.replace(/专业$/, "");
        const gpa = line.match(/GPA[:：]?\s*([\d.]+\s*\/\s*[\d.]+|[\d.]+)/i);
        if (gpa) cur!.gpa = gpa[1].trim();
      } else {
        cur!.heading = segs[0] ?? cleaned;
        if (segs[1]) cur!.subheading = segs.slice(1).join(" · ");
      }
      const link = line.match(URL_RE);
      if (type === "project" && link) cur!.link = link[0];
      continue;
    }

    if (cur === null) startItem();
    // 正文累积（HTML 段落化）
    const esc = line.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    cur!.text += `<p>${esc}</p>`;
  }
  flush();
  return items;
}

/**
 * 确定性规则解析。健壮性契约：任何字段识别不到都不抛错，
 * 只把缺项记进 missing，能解析多少是多少。
 */
export function parseResumeByRules(rawText: string): ParsedResume {
  const text = normalizeText(rawText);
  const lines = toLines(text);
  const missing: string[] = [];
  const basics = emptyBasics();

  if (lines.length === 0) {
    return {
      resume: { basics },
      confidence: 0,
      missing: ["姓名", "联系方式（邮箱/电话）", "求职意向", "工作/项目/教育经历"],
      mode: "rules",
    };
  }

  const { header, blocks } = splitBlocks(lines);
  parseHeader(header, basics, missing);

  const sections: Section[] = [];
  const foundTypes = new Set<SectionType>();
  for (const block of blocks) {
    foundTypes.add(block.type);
    const items = linesToItems(block.type, block.lines);
    if (items.length === 0) continue;
    sections.push({
      id: `imported-${block.type}-${sections.length}`,
      type: block.type,
      title: block.title,
      items,
      visible: true,
    });
  }
  if (!foundTypes.has("work") && !foundTypes.has("project")) missing.push("工作/项目经历");
  if (!foundTypes.has("education")) missing.push("教育经历");

  // 置信度：基础三要素 + 分区覆盖，加权估算（0-1）
  let score = 0.15; // 有文本底子
  if (basics.name) score += 0.2;
  if (basics.email || basics.phone) score += 0.2;
  if (basics.label) score += 0.1;
  score += Math.min(0.35, sections.length * 0.12);
  const confidence = Math.round(Math.min(1, score) * 100) / 100;

  const partial: Partial<Resume> = { basics, sections };
  return { resume: partial, confidence, missing, mode: "rules" };
}

// ---------------------------------------------------------------------------
// 真实模式（LLM 严格 JSON）
// ---------------------------------------------------------------------------

const PARSE_JSON_SPEC = `{
  "name": "姓名",
  "label": "求职意向/头衔",
  "email": "邮箱",
  "phone": "电话",
  "location": "城市",
  "url": "个人主页/作品链接",
  "summary": "个人简介",
  "sections": [
    {
      "type": "work|project|education|skill|selfEvaluation|certificates",
      "title": "分区标题",
      "items": [
        {
          "heading": "公司/学校/项目名",
          "subheading": "职位/角色",
          "start": "yyyy-MM 或空",
          "end": "yyyy-MM 或空(至今)",
          "major": "专业(仅教育)",
          "degree": "学历(仅教育)",
          "gpa": "GPA(仅教育)",
          "link": "项目链接(仅项目)",
          "text": "正文要点(纯文本,多行用\\n分隔)"
        }
      ]
    }
  ]
}`;

function buildParsePrompt(resumeText: string): string {
  return `你是简历解析器。把下面的原始简历文本解析成严格 JSON。

要求：
- 只输出一个 JSON 对象，不要任何解释、前缀或 markdown 代码块。
- 严格遵循这个结构（字段没有就给空字符串 ""，items 没有就给 []）：
${PARSE_JSON_SPEC}
- sections[].type 只能是 work / project / education / skill / selfEvaluation / certificates。
- 日期一律转成 yyyy-MM；「至今」的 end 给空字符串。
- 姓名、电话、邮箱、URL 和日期必须逐字来自原文；不要根据格式或常识补全。
- 保持分区、条目和要点的原始顺序；不要把双栏中相邻但无证据关联的内容合并到同一条目。
- text 保留原文要点和换行，不润色、不总结；项目、公司、学校、职位与正文之间无法确认归属时宁可拆开或留空。
- 同一字段在原文出现冲突时保留最明确的一处，不自行判断哪个“应该正确”。
- 识别不出的字段留空，不要瞎猜；输出前检查所有非空值都能在原文找到依据。

=== 原始简历文本 ===
${resumeText}`;
}

/** 从 LLM 输出稳健抽 JSON（与 parseScreeningResult 同源的容错思路） */
function extractJson(raw: string): Record<string, unknown> {
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) text = fence[1].trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) text = text.slice(start, end + 1);
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch (err) {
    throw new LlmError("parse", "模型返回的内容无法解析", { cause: err });
  }
}

const SECTION_TYPE_SET: ReadonlySet<string> = new Set([
  "work",
  "project",
  "education",
  "skill",
  "selfEvaluation",
  "certificates",
]);

const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** 把 LLM JSON 映射到 Partial<Resume>（逐字段验型，坏结构容错） */
function mapLlmJsonToResume(obj: Record<string, unknown>): { partial: Partial<Resume>; filledCount: number } {
  const basics = emptyBasics();
  basics.name = str(obj.name);
  basics.label = str(obj.label);
  basics.email = str(obj.email);
  basics.phone = str(obj.phone);
  basics.location = str(obj.location);
  basics.summary = str(obj.summary);
  const url = str(obj.url);
  if (url && URL_RE.test(url)) basics.url = url;

  let filledCount = [basics.name, basics.label, basics.email, basics.phone].filter(Boolean).length;

  const rawSections = Array.isArray(obj.sections) ? obj.sections : [];
  const sections: Section[] = [];
  for (const rs of rawSections) {
    if (!rs || typeof rs !== "object") continue;
    const so = rs as Record<string, unknown>;
    const typeStr = str(so.type);
    const type: SectionType = SECTION_TYPE_SET.has(typeStr) ? (typeStr as SectionType) : "custom";
    const rawItems = Array.isArray(so.items) ? so.items : [];
    const items: ContentItem[] = [];
    for (const ri of rawItems) {
      if (!ri || typeof ri !== "object") continue;
      const io = ri as Record<string, unknown>;
      const textBody = str(io.text)
        .split(/\n+/)
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => `<p>${l.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>`)
        .join("");
      const item = createContentItem({
        heading: str(io.heading),
        subheading: str(io.subheading),
        major: str(io.major) || undefined,
        degree: str(io.degree) || undefined,
        gpa: str(io.gpa) || undefined,
        link: str(io.link) && URL_RE.test(str(io.link)) ? str(io.link) : undefined,
        text: textBody,
      });
      const start = validMonth(str(io.start) || undefined);
      const end = str(io.end);
      if (start || end) {
        item.dates = { start, end: validMonth(end || undefined) ?? "" };
      }
      if (item.heading || item.text || item.subheading) items.push(item);
    }
    if (items.length > 0) {
      filledCount += 1;
      sections.push({
        id: `imported-${type}-${sections.length}`,
        type,
        title: str(so.title) || type,
        items,
        visible: true,
      });
    }
  }
  return { partial: { basics, sections }, filledCount };
}

/**
 * LLM 解析路径。返回 null 表示「该走本地规则解析」（未配置 Key），
 * 抛出 LlmError 表示「调用了但失败」（网络/HTTP/解析），由调用侧提示。
 */
export function isResumeLlmEnabled(): boolean {
  const s = useSettings.getState();
  return s.byokEnabled && s.apiKey.trim().length > 0;
}

/**
 * 可取消的模型结构增强。导入 UI 会先同步展示 parseResumeByRules 的结果，
 * 再在后台调用这里；null 仅表示当前没有启用可用的 BYOK 配置。
 */
export async function enhanceResumeWithLlm(
  rawText: string,
  options: ResumeEnhanceOptions = {}
): Promise<ParsedResume | null> {
  const s = useSettings.getState();
  const useByok = s.byokEnabled && s.apiKey.trim().length > 0;
  if (!useByok) return null;
  const prompt = buildParsePrompt(normalizeText(rawText));

  let raw: string;
  try {
    raw = await callModelText({
      config: {
        provider: s.provider,
        apiKey: s.apiKey.trim(),
        baseUrl: s.baseUrl,
        model: s.model,
      },
      prompt,
      maxTokens: 4000,
      temperature: 0.2,
      signal: options.signal,
    });
  } catch (error) {
    if (error instanceof ModelError) throw toLlmError(error);
    throw error;
  }

  const obj = extractJson(raw ?? "");
  const { partial, filledCount } = mapLlmJsonToResume(obj);
  const b = partial.basics!;
  const missing: string[] = [];
  if (!b.name) missing.push("姓名");
  if (!b.email && !b.phone) missing.push("联系方式（邮箱/电话）");
  if (!b.label) missing.push("求职意向");
  const sectionCount = (partial.sections ?? []).length;
  if (sectionCount === 0) missing.push("工作/项目/教育经历");

  const confidence = Math.round(Math.min(1, 0.3 + filledCount * 0.12) * 100) / 100;
  return { resume: partial, confidence, missing, mode: "llm" };
}

/**
 * 用模型结果增强本地规则结果，同时保留模型漏掉的基础字段和分区类型。
 * 这样后台增强成功后可以直接替换预览，不会把已经识别出的内容清空。
 */
export function mergeParsedResumeResults(
  fallback: ParsedResume,
  enhanced: ParsedResume
): ParsedResume {
  const fallbackBasics = fallback.resume.basics;
  const enhancedBasics = enhanced.resume.basics;
  const basics: Basics | undefined = fallbackBasics || enhancedBasics
    ? ({ ...fallbackBasics, ...enhancedBasics } as Basics)
    : undefined;

  if (basics) {
    const stringKeys = [
      "name",
      "label",
      "email",
      "phone",
      "location",
      "url",
      "summary",
    ] as const;
    for (const key of stringKeys) {
      if (!enhancedBasics?.[key]?.trim() && fallbackBasics?.[key]?.trim()) {
        basics[key] = fallbackBasics[key];
      }
    }
  }

  const fallbackSections = fallback.resume.sections ?? [];
  const enhancedSections = enhanced.resume.sections ?? [];
  const enhancedTypes = new Set(enhancedSections.map((section) => section.type));
  const sections = enhancedSections.length > 0
    ? [
        ...enhancedSections,
        ...fallbackSections.filter((section) => !enhancedTypes.has(section.type)),
      ]
    : fallbackSections;

  const missing = new Set(enhanced.missing);
  if (basics?.name) missing.delete("姓名");
  if (basics?.email || basics?.phone) missing.delete("联系方式（邮箱/电话）");
  if (basics?.label) missing.delete("求职意向");
  if (sections.some((section) => section.type === "work" || section.type === "project")) {
    missing.delete("工作/项目经历");
  }
  if (sections.some((section) => section.type === "education")) {
    missing.delete("教育经历");
  }

  return {
    ...enhanced,
    resume: {
      ...fallback.resume,
      ...enhanced.resume,
      ...(basics ? { basics } : {}),
      sections,
    },
    confidence: Math.max(fallback.confidence, enhanced.confidence),
    missing: Array.from(missing),
  };
}

// ---------------------------------------------------------------------------
// 统一出口
// ---------------------------------------------------------------------------

/**
 * 解析入口：有 Key 走真实 LLM，没 Key 走本地规则解析。
 * LLM 调用失败会抛出 LlmError，由调用侧提示用户重试或检查 Key；
 * 规则解析永不抛错。
 */
export async function parseResumeText(rawText: string): Promise<ParsedResume> {
  if (!rawText || !rawText.trim()) {
    return {
      resume: { basics: emptyBasics() },
      confidence: 0,
      missing: ["姓名", "联系方式（邮箱/电话）", "求职意向", "工作/项目/教育经历"],
      mode: "rules",
    };
  }
  const llm = await enhanceResumeWithLlm(rawText);
  if (llm) return llm;
  return parseResumeByRules(rawText);
}

/**
 * 把解析结果合入完整 Resume 骨架并交给 migrateResume 兜底校验/迁移。
 * 导入侧统一走这里，保证与 JSON 导入同一套校验入口。
 */
export function buildResumeFromParsed(parsed: ParsedResume): Resume {
  const skeleton = createResume("classic");
  const merged: Resume = {
    ...skeleton,
    basics: { ...skeleton.basics, ...(parsed.resume.basics ?? {}) },
    sections:
      parsed.resume.sections && parsed.resume.sections.length > 0
        ? parsed.resume.sections
        : skeleton.sections,
  };
  return merged;
}
