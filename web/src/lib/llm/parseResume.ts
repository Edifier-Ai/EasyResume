import type {
  Basics,
  ContentItem,
  Resume,
  Section,
  SectionType,
  TemplateId,
} from "../types";
import {
  createContentItem,
  createResume,
  emptyBasics,
} from "../schema";
import { LlmError, toLlmError } from "./client";
import { useSettings } from "../settings";
import { callModelText, ModelError } from "./provider";
import { redactPiiText, restorePiiInValue } from "./pii";

/**
 * 解析管道（导入冷启动核心）：原始简历文本（粘贴 / PDF 提取）→ 结构化 Resume。
 *
 * 两种模式同一出口（parseResumeText 统一处理）：
 * - 真实模式：用户配了 API Key 后调用模型输出严格 JSON（发送前自动做可逆 PII 脱敏，返回后本地还原）。
 * - 本地模式（无 Key）：确定性规则解析器 parseResumeByRules——
 *   按中英文简历常见关键词切段、正则提字段、日期区间识别、条目拆分。
 */

export interface ParsedResume {
  /** 解析出的结构化简历（Partial：缺哪些字段由调用侧合入骨架） */
  resume: Partial<Resume>;
  /** 整体置信度 0-1 */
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
    .replace(/\u00a0/g, " ")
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
// 日期识别（yyyy-MM；支持中文年月、斜杠/点分、纯年份区间、英文月份）
// ---------------------------------------------------------------------------

const MONTH_RANGE = /^\d{4}-(1[0-2]|0?[1-9])(?!\d)$/;

const EN_MONTHS: Record<string, string> = {
  jan: "01", january: "01",
  feb: "02", february: "02",
  mar: "03", march: "03",
  apr: "04", april: "04",
  may: "05",
  jun: "06", june: "06",
  jul: "07", july: "07",
  aug: "08", august: "08",
  sep: "09", sept: "09", september: "09",
  oct: "10", october: "10",
  nov: "11", november: "11",
  dec: "12", december: "12",
};

const EN_MONTH_SRC =
  "(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)";

const NUMERIC_RANGE_RE =
  /(20\d{2}|19\d{2})\s*[年./-]\s*(1[0-2]|0?[1-9])(?!\d)\s*月?\s*[-~—–至到]+\s*(?:(20\d{2}|19\d{2})\s*[年./-]\s*(1[0-2]|0?[1-9])(?!\d)\s*月?|(至今|现在|今|present|now|current))/i;

const EN_RANGE_RE = new RegExp(
  `(${EN_MONTH_SRC})\\.?\\s+(20\\d{2}|19\\d{2})\\s*(?:[-~—–]|to|至|到)+\\s*(?:(${EN_MONTH_SRC})\\.?\\s+(20\\d{2}|19\\d{2})|(至今|现在|今|present|now|current))`,
  "i"
);

const YEAR_RANGE_RE =
  /(?<!\d)(20\d{2}|19\d{2})\s*年?\s*[-~—–至到]+\s*(?:(20\d{2}|19\d{2})\s*年?|(至今|现在|今|present|now|current))(?!\d)/i;

const NUMERIC_SINGLE_RE =
  /(20\d{2}|19\d{2})\s*[年./-]\s*(1[0-2]|0?[1-9])(?!\d)\s*月?/;

const EN_SINGLE_RE = new RegExp(`(${EN_MONTH_SRC})\\.?\\s+(20\\d{2}|19\\d{2})`, "i");

function toIsoMonth(year: string, month: string): string | null {
  const m = Number(month);
  if (!year || m < 1 || m > 12) return null;
  return `${year}-${String(m).padStart(2, "0")}`;
}

function enMonthToIso(monthName: string, year: string): string | null {
  const mm = EN_MONTHS[monthName.toLowerCase()];
  return mm ? `${year}-${mm}` : null;
}

interface MatchedDateInfo {
  start?: string;
  end?: string;
  isRange: boolean;
  matched: string;
  index: number;
}

function matchDateInfo(text: string): MatchedDateInfo | undefined {
  const numRange = text.match(NUMERIC_RANGE_RE);
  if (numRange) {
    const start = toIsoMonth(numRange[1], numRange[2]);
    const end = numRange[5] ? "" : toIsoMonth(numRange[3] ?? "", numRange[4] ?? "") ?? "";
    if (start) {
      return { start, end, isRange: true, matched: numRange[0], index: numRange.index ?? 0 };
    }
  }

  const enRange = text.match(EN_RANGE_RE);
  if (enRange) {
    const start = enMonthToIso(enRange[1], enRange[2]);
    const end = enRange[5] ? "" : enMonthToIso(enRange[3] ?? "", enRange[4] ?? "") ?? "";
    if (start) {
      return { start, end, isRange: true, matched: enRange[0], index: enRange.index ?? 0 };
    }
  }

  const yearRange = text.match(YEAR_RANGE_RE);
  if (yearRange) {
    const start = `${yearRange[1]}-01`;
    const end = yearRange[3] ? "" : yearRange[2] ? `${yearRange[2]}-12` : "";
    return { start, end, isRange: true, matched: yearRange[0], index: yearRange.index ?? 0 };
  }

  const single = text.match(NUMERIC_SINGLE_RE);
  if (single) {
    const start = toIsoMonth(single[1], single[2]);
    if (start) {
      return { start, isRange: false, matched: single[0], index: single.index ?? 0 };
    }
  }

  const enSingle = text.match(EN_SINGLE_RE);
  if (enSingle) {
    const start = enMonthToIso(enSingle[1], enSingle[2]);
    if (start) {
      return { start, isRange: false, matched: enSingle[0], index: enSingle.index ?? 0 };
    }
  }
  return undefined;
}

/** 从一段文本里抽取时间段：返回 {start,end}（end 空 = 至今）；识别不到返回 undefined */
export function extractDateRange(text: string): { start?: string; end?: string } | undefined {
  const info = matchDateInfo(text);
  if (!info) return undefined;
  return info.end !== undefined ? { start: info.start, end: info.end } : { start: info.start };
}

/** 仅当年月合法时才落库（schema 期望 yyyy-MM 或空） */
function validMonth(v: string | undefined): string | undefined {
  return v && MONTH_RANGE.test(v) ? v : undefined;
}

// ---------------------------------------------------------------------------
// 演示规则解析器（确定性，无 Key 时兜底）
// ---------------------------------------------------------------------------

const SECTION_KEYWORDS: { type: SectionType; title: string; patterns: RegExp[] }[] = [
  { type: "work", title: "工作经历", patterns: [/^(工作|职业|任职)(经历|经验|履历)/, /^(work|employment|experience)/i, /^实习(经历|经验)/] },
  { type: "project", title: "项目经历", patterns: [/^(项目|作品)(经历|经验|展示)?/, /^(projects?|portfolio)/i] },
  { type: "education", title: "教育经历", patterns: [/^(教育|学历|学业)(经历|背景)?/, /^(education|academic)/i] },
  { type: "skill", title: "专业技能", patterns: [/^(专业)?技能(特长|优势)?/, /^(skills?|tech(nical)?)/i, /^(能力|特长)(概述)?/] },
  { type: "selfEvaluation", title: "自我评价", patterns: [/^(自我评价|自我介绍|个人总结|个人评价|about|summary|profile)/i] },
  { type: "certificates", title: "证书与荣誉", patterns: [/^(证书|荣誉|获奖|奖励)(作品|经历|奖项)?/, /^(certificates?|awards?|honors?)/i] },
];

/** 常见文档抬头词，绝不当作候选人姓名 */
const DOCUMENT_TITLE_RE =
  /^(?:个人简历|中文简历|英文简历|求职简历|个人履历|简历|resume|curriculum\s*vitae|cv|基本信息|个人信息|个人资料)$/i;

const EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;
const PHONE_RE = /(\+?\d{1,3}[-\s]?)?(1[3-9]\d{9}|\d{3,4}[-\s]\d{7,8})/;
const URL_RE = /https?:\/\/[^\s，。；）)】]+/i;

interface Block {
  type: SectionType;
  title: string;
  lines: string[];
}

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

    if (!stripped || DOCUMENT_TITLE_RE.test(stripped.replace(/\s+/g, "")) || DOCUMENT_TITLE_RE.test(stripped)) {
      continue;
    }

    const isChineseName = /^[一-龥·\s]{2,8}$/.test(stripped);
    const isEnglishName =
      /^[A-Z][a-zA-Z.'-]{1,14}(?:\s+[A-Z][a-zA-Z.'-]{1,14}){1,2}$/.test(stripped) &&
      !/[.!?]$/.test(stripped);

    if (!nameFound && stripped.length <= 24 && (isChineseName || isEnglishName)) {
      const compact = /^[\u3400-\u9fff·\s]+$/.test(stripped)
        ? stripped.replace(/\s/g, "")
        : stripped;
      if (!DOCUMENT_TITLE_RE.test(compact)) {
        basics.name = compact;
        nameFound = true;
        continue;
      }
    }
    rest.push(stripped);
  }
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
    if (!basics.label && line.length <= 28 && /(工程师|经理|专员|设计师|实习|总监|顾问|运营|开发|分析|engineer|developer|designer|manager)/i.test(line)) {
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

function shouldStartNewItemByDate(line: string, info: MatchedDateInfo | undefined): boolean {
  if (!info) return false;
  // 完整日期区间（2022.03 - 至今 / 2018-2022 / Jan 2022 - Present）直接视为条目头
  if (info.isRange) return true;
  // 单点日期：只有出现在短抬头行的行首或行尾，且不是正文叙述句（不含句号/逗号/动作叙述），才拆分条目
  if (line.length > 44) return false;
  if (/[。；;，,！!？?]/.test(line)) return false;
  const atStart = info.index <= 2;
  const atEnd = info.index + info.matched.length >= line.length - 2;
  if (!atStart && !atEnd) return false;
  const rest = (line.slice(0, info.index) + line.slice(info.index + info.matched.length)).trim();
  // 若其余部分像「上线了推荐系统 / 完成重构」这类动作句，不拆条目
  if (/^(?:上线|发布|完成|交付|主导|负责|参与|优化|重构|实现|推出|举办|获得)/.test(rest)) {
    return false;
  }
  return rest.length >= 2;
}

/** 把一块分区行拆成条目：日期区间或标准抬头行开启新条目，其余归入当前条目正文 */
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

  // 技能/自我评价分块一般以单条正文呈现更自然
  if (type === "skill" || type === "selfEvaluation") {
    const html = lines
      .map((raw) => raw.replace(/^\s*(?:[-*•▪◦·]\s*)/, "").trim())
      .filter(Boolean)
      .map((l) => `<p>${l.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")}</p>`)
      .join("");
    if (html) {
      items.push(createContentItem({ text: html }));
    }
    return items;
  }

  for (const raw of lines) {
    const line = raw.replace(/^\s*(?:[-*•▪◦·]\s*|\d+[.)、]\s+)/, "").trim();
    if (!line) continue;
    const dateInfo = matchDateInfo(line);
    const dateTriggersSplit = shouldStartNewItemByDate(line, dateInfo);
    const looksLikeHead =
      dateTriggersSplit ||
      (cur === null && line.length <= 44 && !/[。；;！!]$/.test(line));

    if (looksLikeHead && (cur === null || dateTriggersSplit)) {
      startItem();
      if (dateInfo && dateTriggersSplit) {
        cur!.dates = {
          start: validMonth(dateInfo.start),
          end: validMonth(dateInfo.end) ?? "",
        };
      }
      const cleaned =
        dateInfo && dateTriggersSplit
          ? (line.slice(0, dateInfo.index) + " " + line.slice(dateInfo.index + dateInfo.matched.length)).trim()
          : line;
      const segs = cleaned
        .split(/[·|｜,，;；\-—\s]{1,}/)
        .map((s) => s.trim())
        .filter(Boolean);
      if (type === "education") {
        cur!.heading = segs[0] ?? cleaned;
        const degreeKw = segs.find((s) => /(博士|硕士|研究生|本科|学士|大专|专科|MBA|高中|Bachelor|Master|PhD)/i.test(s));
        if (degreeKw) cur!.degree = degreeKw;
        const major = segs.find(
          (s) => s !== segs[0] && s !== degreeKw && /(专业|工程|科学|管理|学|Computer|Science|Engineering)$/i.test(s)
        );
        if (major) cur!.major = major.replace(/专业$/, "");
        const gpa = line.match(/GPA[:：]?\s*([\d.]+\s*\/\s*[\d.]+|[\d.]+)/i);
        if (gpa) cur!.gpa = gpa[1].trim();
      } else if (type === "certificates") {
        cur!.heading = cleaned || segs[0] || line;
      } else {
        cur!.heading = segs[0] ?? cleaned;
        if (segs[1]) cur!.subheading = segs.slice(1).join(" · ");
      }
      const link = line.match(URL_RE);
      if (type === "project" && link) cur!.link = link[0];
      continue;
    }

    if (cur === null) startItem();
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
  const { redactedText, restore } = redactPiiText(normalizeText(rawText));
  const prompt = buildParsePrompt(redactedText);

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
      purpose: "导入结构解析",
    });
  } catch (error) {
    if (error instanceof ModelError) throw toLlmError(error);
    throw error;
  }

  const obj = restorePiiInValue(extractJson(raw ?? ""), restore);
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
 */
export function mergeParsedResumeResults(
  fallback: ParsedResume,
  enhanced: ParsedResume
): ParsedResume {
  const fallbackBasics = fallback.resume.basics;
  const enhancedBasics = enhanced.resume.basics;
  const basics: Basics | undefined =
    fallbackBasics || enhancedBasics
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
  const sections =
    enhancedSections.length > 0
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
 * 把解析结果合入完整 Resume 骨架（可选保留用户已选模板与现有文档 ID）。
 */
export function buildResumeFromParsed(
  parsed: ParsedResume,
  options?: { templateId?: TemplateId; existingId?: string }
): Resume {
  const skeleton = createResume(options?.templateId ?? "classic");
  const merged: Resume = {
    ...skeleton,
    ...(options?.existingId ? { id: options.existingId } : {}),
    basics: { ...skeleton.basics, ...(parsed.resume.basics ?? {}) },
    sections:
      parsed.resume.sections && parsed.resume.sections.length > 0
        ? parsed.resume.sections
        : skeleton.sections,
  };
  return merged;
}
