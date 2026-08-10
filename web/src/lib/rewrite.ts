import type { CheckupIssue, RewriteKind } from "./types";
import { htmlToText } from "./richtext";
import {
  BUZZWORDS,
  OVER_ADJECTIVES,
  VAGUE_ACHIEVEMENTS,
  WEAK_VERBS,
} from "./checkup/lexicon";
import type { Provider } from "./settings";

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
  buzz: "主导",
  vague: "推动",
  weakVerb: "负责并落地",
  adjective: "完成",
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
    buzz: `${opener}${core}，梳理流程并落地执行，覆盖【X 个】业务场景，整体效率提升【X%】（数字请替换为真实数据）。`,
    vague: `${opener}${core}，明确目标后拆解为可执行动作，最终带来可量化结果：【指标】从【基线】提升至【结果】（数字请替换为真实数据）。`,
    weakVerb: `${opener}${core}，规模约【X 人/X 次】，产出直接支撑业务指标，【指标】提升【X%】（数字请替换为真实数据）。`,
    adjective: `${opener}${core}，用结果说话：【指标】提升【X%】、覆盖【X】个场景，避免堆砌形容词（数字请替换为真实数据）。`,
  };
  return templates[kind];
}

// ---------------------------------------------------------------------------
// 真实模式：prompt 让模型基于条目原文输出改写后文本
// ---------------------------------------------------------------------------

const KIND_GUIDE: Record<RewriteKind, string> = {
  buzz: "把空泛的互联网黑话换成具体动作与事实，说明到底做了什么、怎么做的。",
  vague: "补上具体动作和量化结果，让成就可以被追问和验证（从多少到多少、怎么算的）。",
  weakVerb: "把「负责/参与」这类弱动词换成主导性动作，并补上规模、频次或结果数据。",
  adjective: "用事实和数据替代自夸的形容词，让结果自己说话。",
};

export function buildRewritePrompt(
  issue: CheckupIssue,
  itemText: string
): string {
  const kind = issue.rewriteKind ?? "buzz";
  return [
    "你是资深简历顾问。请改写下面这条简历正文，使其更符合「动词 + 做了什么 + 量化结果」的专业写法。",
    `问题定位：${issue.message}`,
    `改写要求：${KIND_GUIDE[kind]}`,
    "约束：",
    "- 只输出改写后的正文文本本身，不要任何解释、前缀、引号或 Markdown。",
    "- 保留原文的事实与专业信息，不要编造不存在的内容；如原文缺数据，可用【X】/【X%】占位，绝不杜撰具体数字。",
    "- 篇幅与原文相当或更精炼，一段连贯文字（不要分点、不要换行）。",
    "",
    "=== 原文 ===",
    itemText,
  ].join("\n");
}

// ---------------------------------------------------------------------------
// 调用通道（BYOK 直连 / 无状态代理 / 演示兜底），与首筛同一隐私架构
// ---------------------------------------------------------------------------

async function callAnthropicText(apiKey: string, prompt: string): Promise<string> {
  let res: Response;
  try {
    res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: "claude-sonnet-5",
        max_tokens: 400,
        temperature: 0.4,
        messages: [{ role: "user", content: prompt }],
      }),
    });
  } catch {
    throw new RewriteError("network", "网络请求未发出");
  }
  if (!res.ok) throw new RewriteError("http", `Anthropic 调用失败：${res.status}`);
  const data = (await res.json().catch(() => undefined)) as
    | { content?: { text?: string }[] }
    | undefined;
  return data?.content?.[0]?.text ?? "";
}

async function callDeepSeekText(apiKey: string, prompt: string): Promise<string> {
  let res: Response;
  try {
    res = await fetch("https://api.deepseek.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        temperature: 0.4,
        messages: [{ role: "user", content: prompt }],
      }),
    });
  } catch {
    throw new RewriteError("network", "网络请求未发出");
  }
  if (!res.ok) throw new RewriteError("http", `DeepSeek 调用失败：${res.status}`);
  const data = (await res.json().catch(() => undefined)) as
    | { choices?: { message?: { content?: string } }[] }
    | undefined;
  return data?.choices?.[0]?.message?.content ?? "";
}

async function callProxyText(prompt: string): Promise<string> {
  let res: Response;
  try {
    res = await fetch("/api/screening", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ prompt }),
    });
  } catch {
    throw new RewriteError("network", "网络请求未发出");
  }
  if (!res.ok) {
    if (res.status === 503) throw new RewriteError("empty", "no-server-key");
    throw new RewriteError("http", `代理调用失败：${res.status}`);
  }
  const data = (await res.json().catch(() => undefined)) as
    | { text?: string }
    | undefined;
  return data?.text ?? "";
}

/**
 * 改写一条正文文本。返回纯文本改写结果 + 演示标记。
 *
 * 模式调度（自动，无需调用方判断）：
 * 1. BYOK 开启且有 Key → 直连模型商。
 * 2. 否则试代理（服务端配了 Key 才通；503 说明没配 → 落演示兜底）。
 * 3. 任一通道失败/无 Key → 演示兜底确定性改写（isDemo=true）。
 */
export async function rewriteItemText(params: {
  issue: CheckupIssue;
  itemHtml: string;
  byok: { enabled: boolean; provider: Provider; apiKey: string };
}): Promise<RewriteResult> {
  const { issue, itemHtml, byok } = params;
  const itemText = htmlToText(itemHtml).replace(/\s+/g, " ").trim();
  const kind = issue.rewriteKind ?? "buzz";

  // 原文为空时无意义，直接演示兜底
  if (!itemText) {
    return { text: demoRewrite(issue.highlight ?? "该经历", kind), isDemo: true };
  }

  const prompt = buildRewritePrompt(issue, itemText);

  // 1) BYOK 直连
  if (byok.enabled && byok.apiKey.trim().length > 0) {
    try {
      const raw =
        byok.provider === "anthropic"
          ? await callAnthropicText(byok.apiKey.trim(), prompt)
          : await callDeepSeekText(byok.apiKey.trim(), prompt);
      const cleaned = cleanModelOutput(raw);
      if (cleaned) return { text: cleaned, isDemo: false };
    } catch {
      // BYOK 失败 → 落演示兜底（不中断用户）
    }
  } else {
    // 2) 代理（服务端有 Key 才通）
    try {
      const raw = await callProxyText(prompt);
      const cleaned = cleanModelOutput(raw);
      if (cleaned) return { text: cleaned, isDemo: false };
    } catch (err) {
      if (err instanceof RewriteError && err.kind === "empty") {
        // 服务端未配 Key → 预期内的演示兜底
      }
      // 其余失败同样落演示兜底
    }
  }

  // 3) 演示兜底
  return { text: demoRewrite(itemText, kind), isDemo: true };
}

/** 清理模型输出：去引号/前后缀/多余空白，取首行非空文本 */
function cleanModelOutput(raw: string): string {
  let t = raw.trim();
  const fence = t.match(/```(?:text)?\s*([\s\S]*?)```/);
  if (fence) t = fence[1].trim();
  t = t.replace(/^[「"']+|[」"']+$/g, "").trim();
  // 只取第一段（避免模型追加解释）
  const first = t.split(/\n{2,}/)[0]?.replace(/\n/g, " ").trim() ?? "";
  return first.replace(/\s+/g, " ");
}

/**
 * 把改写后的纯文本包成条目正文的富文本 HTML。
 * 原文若是列表/多段，这里统一成单段落（改写产出本就是一段连贯描述）；
 * 特殊字符转义，避免破坏 Tiptap 解析。
 */
export function rewriteHtmlForItem(text: string): string {
  const esc = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
  return `<p>${esc}</p>`;
}
