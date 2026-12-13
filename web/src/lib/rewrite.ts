import type { CheckupIssue, Resume, RewriteKind } from "./types";
import { htmlToText } from "./richtext";
import {
  BUZZWORDS,
  OVER_ADJECTIVES,
  VAGUE_ACHIEVEMENTS,
  WEAK_VERBS,
} from "./checkup/lexicon";
import type { Provider } from "./settings";
import { callModelText, ModelError } from "./llm/provider";
import { collectResumeSensitiveValues, redactPiiText } from "./llm/pii";

/**
 * 「体检 → 修复」闭环的 AI 改写层。
 *
 * 两种模式（与首筛同口径，自动切换）：
 * - 演示兜底（未配任何 Key）：确定性模板把空泛描述改写成
 *   「动词 + 做了什么 + 量化结果」结构，离线可体验，UI 标「演示改写」。
 * - 真实模式（BYOK 或代理配了 Key）：prompt 让模型基于该条目原文输出改写文本。
 *
 * 输出为纯文本（写回时由调用方包成富文本段落，见 rewriteHtmlForItem）。
 */

export interface RewriteResult {
  /** 改写后的纯文本 */
  text: string;
  /** 是否演示兜底输出（UI 标演示角标） */
  isDemo: boolean;
  /** 需要用户人工确认的事实边界风险；有风险时 UI 禁止无确认写回 */
  warnings: string[];
}

export class RewriteError extends Error {
  readonly kind: "network" | "http" | "empty" | "unknown";
  constructor(kind: RewriteError["kind"], message: string) {
    super(message);
    this.name = "RewriteError";
    this.kind = kind;
  }
}

// ---------------------------------------------------------------------------
// 演示兜底：确定性改写（不依赖 LLM，离线/无 Key 也能体验闭环）
// ---------------------------------------------------------------------------

const REWRITE_OPENERS: Record<RewriteKind, string> = {
  buzz: "围绕",
  vague: "针对",
  weakVerb: "参与",
  adjective: "围绕",
};

/** 从原文里提取一个可保留的名词短语（去掉命中黑话/形容词后剩下的主干） */
function extractCore(text: string, kind: RewriteKind): string {
  let core = text.trim().replace(/^[•\-\*\s]+/, "");
  const drop =
    kind === "buzz" ? BUZZWORDS : kind === "adjective" ? OVER_ADJECTIVES : [];
  for (const w of drop) core = core.split(w).join("");
  for (const w of WEAK_VERBS) core = core.split(w).join("");
  for (const w of VAGUE_ACHIEVEMENTS) core = core.split(w).join("");
  // 去掉孤立标点/助词
  core = core.replace(/[，。；、的了呢]+$/g, "").replace(/^[，。；、的了呢]+/g, "").trim();
  // 太长就截到第一个逗号/句号
  const cut = core.search(/[，。；]/);
  if (cut > 0) core = core.slice(0, cut);
  return core || text.trim().slice(0, 20);
}

/**
 * 演示兜底改写：把空泛描述换成「动词 + 具体动作 + 量化结果」模板。
 * 量化数字为占位示例（明确标注【数字待补】），提示用户替换为真实数据。
 */
function demoRewrite(originalText: string, kind: RewriteKind): string {
  const core = extractCore(originalText, kind);
  const opener = REWRITE_OPENERS[kind];
  const templates: Record<RewriteKind, string> = {
    buzz: `${opener}${core}，补充【你具体做了什么】、【业务场景或规模】与【实际产出】。`,
    vague: `${opener}${core}，说明【采取的做法】和【实际结果】；如有数据，可补【修改前】到【修改后】的对比。`,
    weakVerb: `${opener}${core}，写明【你负责的具体部分】、【执行动作】与【最终产出】。`,
    adjective: `${opener}${core}，删去主观自评词，改用【具体做法】与【实际成果】说明效果。`,
  };
  return templates[kind];
}

// ---------------------------------------------------------------------------
// 真实模式：prompt 让模型基于条目原文输出改写后文本
// ---------------------------------------------------------------------------

const KIND_GUIDE: Record<RewriteKind, string> = {
  buzz: "把空泛的互联网黑话换成具体动作与事实，说明到底做了什么、怎么做的。",
  vague: "补上具体动作和量化结果，让成就可以被追问和验证（从多少到多少、怎么算的）。",
  weakVerb: "把「负责/参与」后的真实动作与责任边界写清；只有原文明确表明主导时才能使用主导性动词。",
  adjective: "用事实和数据替代自夸的形容词，让结果自己说话。",
};

export interface RewriteContext {
  targetRole?: string;
  sectionTitle?: string;
  itemHeading?: string;
  itemSubheading?: string;
  jdKeywords?: readonly string[];
}

export function buildRewritePrompt(
  issue: CheckupIssue,
  itemText: string,
  preserveList = false,
  context?: RewriteContext
): string {
  const kind = issue.rewriteKind ?? "buzz";
  const contextLines: string[] = [];
  if (context?.targetRole?.trim()) {
    contextLines.push(`目标岗位：${context.targetRole.trim()}`);
  }
  const loc = [context?.sectionTitle, context?.itemHeading, context?.itemSubheading]
    .map((v) => v?.trim())
    .filter(Boolean)
    .join(" · ");
  if (loc) contextLines.push(`所在经历：${loc}`);
  const jdHints = (context?.jdKeywords ?? []).map((k) => k.trim()).filter(Boolean).slice(0, 8);
  if (jdHints.length > 0) {
    contextLines.push(
      `目标 JD 关注词（仅作措辞对齐参考，原文未提及的技能或事实严禁写入）：${jdHints.join("、")}`
    );
  }

  return [
    "你是资深简历顾问。请改写下面这条简历正文，使其更符合「动词 + 做了什么 + 可验证结果」的专业写法。",
    `问题定位：${issue.message}`,
    `改写要求：${KIND_GUIDE[kind]}`,
    ...(contextLines.length > 0 ? ["背景参考：", ...contextLines.map((l) => `- ${l}`)] : []),
    "约束：",
    "- 只输出改写后的正文文本本身，不要任何解释、前缀、引号或 Markdown 标题。",
    "- 保留原文的事实、参与程度与专业信息，不要编造不存在的内容；不得把参与/协助升级为主导/牵头。",
    "- 原文缺少结果或口径时，用【待确认：结果/范围/口径】占位；不要把 JD、个人简介或其他经历里的事实移植过来。",
    "- 数字不是唯一证据；可优先保留可核对的范围、频次、产出物、决策或协作边界。",
    preserveList
      ? "- 原文包含多条要点，请保留分点结构（每条以「• 」开头并换行），篇幅与原文相当或更精炼。"
      : "- 篇幅与原文相当或更精炼，保留原文换行结构或整理为一段连贯文字。",
    "",
    "=== 原文 ===",
    itemText,
  ].join("\n");
}

// ---------------------------------------------------------------------------
// 调用通道（BYOK 直连 / 无状态代理 / 演示兜底），与首筛同一隐私架构
// ---------------------------------------------------------------------------

/**
 * 改写一条正文文本。返回纯文本改写结果 + 演示标记。
 *
 * 模式调度（自动，无需调用方判断）：
 * 1. BYOK 开启且有 Key → 走统一真实模型通道。
 * 2. 无 Key → 只返回确定性的能力预览（isDemo=true，UI 禁止应用）。
 * 3. 已配置但调用失败 → 抛错，不拿预览冒充真实结果。
 */
export async function rewriteItemText(params: {
  issue: CheckupIssue;
  itemHtml: string;
  resume?: Resume;
  context?: RewriteContext;
  signal?: AbortSignal;
  onDelta?: (delta: string) => void;
  byok: {
    enabled: boolean;
    provider: Provider;
    apiKey: string;
    baseUrl: string;
    model: string;
  };
}): Promise<RewriteResult> {
  const { issue, itemHtml, resume, context, byok, signal, onDelta } = params;
  const hasList = /<(ul|ol|li)\b/i.test(itemHtml);
  const itemText = htmlToText(itemHtml).trim();
  const kind = issue.rewriteKind ?? "buzz";

  // 原文为空时无意义，直接演示兜底
  if (!itemText) {
    return { text: demoRewrite(issue.highlight ?? "该经历", kind), isDemo: true, warnings: [] };
  }

  const secrets = resume ? collectResumeSensitiveValues(resume) : [];
  const { redactedText, restore } = redactPiiText(itemText, secrets);
  const safeContext: RewriteContext | undefined = context
    ? {
        targetRole: context.targetRole
          ? redactPiiText(context.targetRole, secrets).redactedText
          : undefined,
        sectionTitle: context.sectionTitle
          ? redactPiiText(context.sectionTitle, secrets).redactedText
          : undefined,
        itemHeading: context.itemHeading
          ? redactPiiText(context.itemHeading, secrets).redactedText
          : undefined,
        itemSubheading: context.itemSubheading
          ? redactPiiText(context.itemSubheading, secrets).redactedText
          : undefined,
        jdKeywords: context.jdKeywords?.map((kw) => redactPiiText(kw, secrets).redactedText),
      }
    : undefined;
  const prompt = buildRewritePrompt(issue, redactedText, hasList, safeContext);

  // 1) BYOK 直连
  if (byok.enabled && byok.apiKey.trim().length > 0) {
    try {
      const raw = await callModelText({
        config: {
          provider: byok.provider,
          apiKey: byok.apiKey.trim(),
          baseUrl: byok.baseUrl,
          model: byok.model,
        },
        prompt,
        maxTokens: 700,
        temperature: 0.35,
        signal,
        onDelta,
        purpose: "单条改写",
      });
      const cleaned = restore(cleanModelOutput(raw, hasList));
      if (cleaned) {
        return {
          text: cleaned,
          isDemo: false,
          warnings: findFactBoundaryWarnings(itemText, cleaned),
        };
      }
      throw new RewriteError("empty", "模型没有返回可用改写");
    } catch (error) {
      if (signal?.aborted) throw error;
      if (error instanceof RewriteError) throw error;
      if (error instanceof ModelError) {
        throw new RewriteError(
          error.kind === "network" ? "network" : "http",
          error.message
        );
      }
      throw new RewriteError("unknown", "改写失败，请检查模型配置后重试");
    }
  }

  // 3) 演示兜底
  return { text: demoRewrite(itemText, kind), isDemo: true, warnings: [] };
}

const PLACEHOLDER_RE = /【\s*待(?:确认|补充)[^】]*】/;
const NUMBER_WITH_UNIT_RE = /\d+(?:\.\d+)?(?:\s*(?:%|万|亿|[kKmM](?![A-Za-z])))?/g;
const ZH_OWNERSHIP_CLAIMS = ["主导", "牵头", "独立负责", "全权负责", "从0到1"] as const;
const EN_OWNERSHIP_CLAIMS = [
  "led",
  "spearheaded",
  "architected",
  "owned",
  "single-handedly",
] as const;

function extractNumericSignatures(text: string): {
  rawSet: Set<string>;
  valueSet: Set<number>;
} {
  const rawSet = new Set<string>();
  const valueSet = new Set<number>();
  for (const match of text.match(NUMBER_WITH_UNIT_RE) ?? []) {
    const compact = match.replace(/\s+/g, "").toLowerCase();
    const numericPart = compact.match(/^\d+(?:\.\d+)?/)?.[0];
    if (!numericPart) continue;
    rawSet.add(compact);
    rawSet.add(numericPart);
    const base = Number(numericPart);
    if (!Number.isFinite(base)) continue;
    valueSet.add(base);
    if (compact.endsWith("万")) valueSet.add(base * 10_000);
    else if (compact.endsWith("亿")) valueSet.add(base * 100_000_000);
    else if (compact.endsWith("k")) valueSet.add(base * 1_000);
    else if (compact.endsWith("m")) valueSet.add(base * 1_000_000);
  }
  return { rawSet, valueSet };
}

function hasEnglishClaim(text: string, claim: string): boolean {
  const escaped = claim.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?<![a-z0-9])${escaped}(?![a-z0-9])`, "i").test(text);
}

/** 统一事实边界风险检测（供单条改写、深度体检、JD 语义改写与对话陪练共用） */
export function findFactBoundaryWarnings(
  original: string,
  suggested: string,
  options?: { ignoreNumbers?: ReadonlySet<string> }
): string[] {
  const warnings: string[] = [];

  if (PLACEHOLDER_RE.test(suggested)) {
    warnings.push("包含未填写的【待确认/待补充】占位项，请确认后补齐真实内容");
  }

  const origNums = extractNumericSignatures(original);
  const introducedNumbers: string[] = [];
  for (const match of suggested.match(NUMBER_WITH_UNIT_RE) ?? []) {
    const compact = match.replace(/\s+/g, "");
    const lower = compact.toLowerCase();
    const numericPart = lower.match(/^\d+(?:\.\d+)?/)?.[0];
    if (!numericPart) continue;
    if (options?.ignoreNumbers?.has(numericPart) || options?.ignoreNumbers?.has(lower)) {
      continue;
    }
    const base = Number(numericPart);
    let scaled = base;
    if (lower.endsWith("万")) scaled = base * 10_000;
    else if (lower.endsWith("亿")) scaled = base * 100_000_000;
    else if (lower.endsWith("k")) scaled = base * 1_000;
    else if (lower.endsWith("m")) scaled = base * 1_000_000;

    const matched =
      origNums.rawSet.has(lower) ||
      origNums.rawSet.has(numericPart) ||
      origNums.valueSet.has(scaled) ||
      origNums.valueSet.has(base);
    if (!matched) introducedNumbers.push(compact);
  }
  if (introducedNumbers.length > 0) {
    warnings.push(`包含原文未写明的数字：${[...new Set(introducedNumbers)].join("、")}`);
  }

  const compactOriginal = original.replace(/\s+/g, "");
  const compactSuggested = suggested.replace(/\s+/g, "");
  const upgradedZh = ZH_OWNERSHIP_CLAIMS.filter(
    (claim) => compactSuggested.includes(claim) && !compactOriginal.includes(claim)
  );
  const upgradedEn = EN_OWNERSHIP_CLAIMS.filter(
    (claim) => hasEnglishClaim(suggested, claim) && !hasEnglishClaim(original, claim)
  );
  const upgrades = [...upgradedZh, ...upgradedEn];
  if (upgrades.length > 0) {
    warnings.push(`出现了原文未写明的职责表述：${upgrades.join("、")}`);
  }
  return warnings;
}

/** 清理模型输出：去引号/代码块围栏，保留合法的多行与列表分点 */
function cleanModelOutput(raw: string, preserveLines = false): string {
  let t = raw.trim();
  const fence = t.match(/```(?:text|markdown)?\s*([\s\S]*?)```/);
  if (fence) t = fence[1].trim();
  t = t.replace(/^[「"']+|[」"']+$/g, "").trim();
  if (preserveLines || /\n\s*(?:[-*•▪●]|\d+[.)、])\s*/.test(t)) {
    return t
      .split(/\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
      .join("\n");
  }
  const first = t.split(/\n{2,}/)[0]?.replace(/\n/g, " ").trim() ?? "";
  return first.replace(/\s+/g, " ");
}

/**
 * 把改写后的纯文本包成条目正文的富文本 HTML。
 * 原文若是列表/多段，这里统一成单段落（改写产出本就是一段连贯描述）；
 * 特殊字符转义，避免破坏 Tiptap 解析。
 */
export function rewriteHtmlForItem(text: string): string {
  const esc = escapeHtml(text);
  return `<p>${esc}</p>`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** 多轮/JD 改写可返回完整条目；保留段落和项目符号，避免写回时压成一段。 */
export function rewriteStructuredHtmlForItem(text: string): string {
  const lines = text
    .replace(/\s+[•▪●]\s*/g, "\n• ")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) return "<p></p>";

  const html: string[] = [];
  let listItems: string[] = [];
  const flushList = () => {
    if (listItems.length === 0) return;
    html.push(`<ul>${listItems.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`);
    listItems = [];
  };
  for (const line of lines) {
    const bullet = line.match(/^(?:[-*•▪●])\s*(.+)$/);
    if (bullet) {
      listItems.push(bullet[1]);
      continue;
    }
    flushList();
    html.push(`<p>${escapeHtml(line)}</p>`);
  }
  flushList();
  return html.join("");
}
