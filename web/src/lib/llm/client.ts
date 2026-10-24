import type { AgentPersona, Resume, ScreeningResult } from "../types";
import { htmlToText } from "../richtext";
import type { Provider } from "../settings";
import { callModelText, ModelError, PROVIDER_PRESETS, type ModelConfig } from "./provider";

/**
 * LLM 客户端（Epic 5 隐私架构）。
 * - 默认模式：确定性演示结果，不伪装成真实模型输出；
 * - BYOK 模式：预设模型经无状态代理，自定义兼容接口浏览器直连；
 * - 旧 `/api/screening` 服务端付费代理已关闭，避免匿名滥用和成本放大。
 * 输出强约束为 ScreeningResult JSON（temperature 0.3-0.5 在调用侧控制）。
 */

/** 点评犀利度（持久化于 settings，Q5：演示文案与真实 prompt 双侧消费） */
export type RoastLevel = "mild" | "sharp";

export type LlmErrorKind = "network" | "http" | "parse" | "refusal" | "unknown";

/** provider 层错误 → 首筛/导入侧错误：截断按解析失败处理，配置错误归入 unknown */
export function toLlmError(error: ModelError): LlmError {
  const kind: LlmErrorKind =
    error.kind === "truncated"
      ? "parse"
      : error.kind === "config"
        ? "unknown"
        : error.kind;
  return new LlmError(kind, error.message, { status: error.status, cause: error.cause });
}

/**
 * 结构化 LLM 调用错误（F4-3 / G3）：
 * kind 区分失败原因，status 携带 HTTP 状态码，
 * 首筛侧据此把裸状态码翻译成人话，并决定是否引导去设置页。
 */
export class LlmError extends Error {
  readonly kind: LlmErrorKind;
  readonly status?: number;
  readonly cause?: unknown;

  constructor(
    kind: LlmErrorKind,
    message: string,
    options?: { status?: number; cause?: unknown }
  ) {
    super(message);
    this.name = "LlmError";
    this.kind = kind;
    this.status = options?.status;
    this.cause = options?.cause;
  }
}

export function resumeToPromptText(resume: Resume): string {
  const b = resume.basics;
  const lines: string[] = [];
  lines.push(`【基本信息】`);
  lines.push(
    [
      b.name && `姓名：${b.name}`,
      b.label && `求职意向：${b.label}`,
      b.status && `状态：${b.status}`,
      b.birthDate && `生日：${b.birthDate}`,
      b.email && `邮箱：${b.email}`,
      b.phone && `电话：${b.phone}`,
      b.location && `城市：${b.location}`,
      b.url && `主页：${b.url}`,
    ]
      .filter(Boolean)
      .join("，")
  );
  const customs = b.customFields
    .filter((c) => (c.visible ?? true) && c.label && c.value)
    .map((c) => `${c.label}：${c.value}`)
    .join("，");
  if (customs) lines.push(customs);
  if (b.summary) lines.push(`简介：${b.summary}`);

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
      if (head) lines.push(`- [itemId:${item.id}] ${head}${dates}`);
      if (section.type === "project" && item.link) lines.push(`  链接：${item.linkLabel || item.link}`);
      const text = htmlToText(item.text);
      if (text) lines.push(`  ${text.replace(/\n/g, "\n  ")}`);
    }
  }
  return lines.join("\n");
}

/**
 * Q5：犀利度接入真实调用——按档位在用户 prompt 内追加语气指令，
 * BYOK 与代理两条路径同时生效（代理收到的 prompt 已在客户端组装）。
 */
const TONE_INSTRUCTIONS: Record<RoastLevel, string> = {
  mild: "语气要求（温和模式）：措辞克制，先肯定再建议，不使用嘲讽、挖苦或攻击性表达；只指出简历写法与信息缺失层面的问题。输出 JSON 的字段与格式保持不变。",
  sharp: "语气要求（犀利模式）：犀利直接、一针见血，但只攻击简历写法，绝不攻击人。输出 JSON 的字段与格式保持不变。",
};

const SCREENING_PASS_SCORE = 70;

const SCREENING_PROTOCOL = `
统一评估协议（优先级高于人格口吻）：
1. 这是首屏快速筛选，不是完整面试。只评价简历当前呈现，不推断候选人的真实能力、性格、家庭或背景。
2. 每个判断必须能回到简历原文。roast 与 suggestion.text 各引用一段 4-24 字的逐字证据，格式为「原文」；找不到证据就明确写“简历未提供”，禁止补全常识。
3. 先按四项打分再汇总：岗位与经历相关性 35、成果/范围证据 30、信息清晰度 20、可信度与时间线风险 15；再按当前 HR 人格权重做不超过 10 分的侧重调整。
4. firstImpressionScore 必须是整数；passed 必须等于 firstImpressionScore >= ${SCREENING_PASS_SCORE}，不能与分数矛盾。
5. rememberedKeywords 只能填写简历原文实际出现的 2-3 个短词或短语，不能写模型概括词。
6. suggestion.targetSectionId / targetItemId 必须从输入中选择且属于同一条经历；evidence 必须逐字复制该条原文中 4-80 字。建议只改善表达或要求补证据，不得把“参与”升级为“主导”，不得新增技能、职责、团队规模或数字。
7. 同一事实不要重复扣分；缺数字不是原罪，可用规模、频次、范围、产出、前后对比或可核验案例中的任一种作为证据。
8. 同一简历、同一人格应基于相同核心证据稳定评分；不要为了“换角度”强行改变通过结论。
9. 必须通读简介、结构化日期与所有经历后再判断；已有时间、性能、业务结果时，不得声称“只有时间数字”或“没有任何指标”。
10. “某公司/某学校”可能是演示或隐私脱敏，只能提醒投递前恢复真实名称，不能据此推断造假、稳定性或能力风险。
11. sectionId/itemId 仅用于 suggestion 定位，绝不能出现在 roast、suggestion.text 或 suggested 的用户可见文案中；正文请使用模块标题。
12. 不得说“哪怕一个数字”“必须量化”；没有可靠数字时应建议补充交付物、影响范围、验证方式或可复现案例。“参与”也不等于 ownership 不足，只能追问实际职责边界。
13. 如果现有条目事实已经足够修复表达，suggested 给出该条目的完整候选正文；只能重组该条已有事实。若必须让用户补充事实，suggested 必须为空字符串，不能编造一个看似完整的版本。

严格输出一个 JSON 对象：
{"rememberedKeywords":["原文词"],"firstImpressionScore":0,"passed":false,"roast":"证据「原文」→ 判断","suggestion":{"text":"证据「原文」→ 可执行建议","targetSectionId":"输入中的 sectionId","targetItemId":"输入中的 itemId","evidence":"目标条目逐字原文","suggested":"完整候选正文；需补事实则为空"}}
`;

function buildUserPrompt(
  agent: AgentPersona,
  resumeText: string,
  roastLevel: RoastLevel
): string {
  const sourceSpecificGuard =
    !/[我俺]/.test(resumeText) && !/我们/.test(resumeText)
      ? "本份简历原文没有出现第一人称代词，不得声称‘我/我们比例失衡’或把不存在的人称当作证据；如需评估协作，只能明确写‘简历未提供协作证据’。"
      : "";
  return `${agent.promptTemplate.replace("{scanSeconds}", String(agent.scanSeconds))}\n\n当前人格权重（唯一有效版本）：${JSON.stringify(agent.weights)}\n人格口吻：${agent.toneGuide}\n\n${SCREENING_PROTOCOL}\n${sourceSpecificGuard}\n${TONE_INSTRUCTIONS[roastLevel]}\n\n=== 简历内容 ===\n${resumeText}`;
}

function normalizeKeyword(value: unknown): string {
  return String(value ?? "").replace(/^[「『\[【]|[」』\]】]$/g, "").trim().slice(0, 24);
}

function keywordExistsInResume(keyword: string, resumeText?: string): boolean {
  if (!resumeText) return true;
  const compactKeyword = keyword.replace(/\s+/g, "").toLowerCase();
  const compactResume = resumeText.replace(/\s+/g, "").toLowerCase();
  return compactKeyword.length >= 2 && compactResume.includes(compactKeyword);
}

function validSectionIds(resumeText?: string): Set<string> {
  if (!resumeText) return new Set();
  return new Set(
    [...resumeText.matchAll(/sectionId:([^】\n]+)/g)].map((match) => match[1].trim())
  );
}

function validItemTargets(resumeText?: string): Map<string, string> {
  const targets = new Map<string, string>();
  if (!resumeText) return targets;
  let sectionId = "";
  for (const line of resumeText.split("\n")) {
    const section = line.match(/sectionId:([^】\n]+)/);
    if (section) sectionId = section[1].trim();
    const item = line.match(/\[itemId:([^\]\n]+)\]/);
    if (sectionId && item) targets.set(item[1].trim(), sectionId);
  }
  return targets;
}

function itemSourceText(resumeText: string | undefined, itemId: string): string {
  if (!resumeText || !itemId) return "";
  const marker = `[itemId:${itemId}]`;
  const start = resumeText.indexOf(marker);
  if (start < 0) return "";
  const after = resumeText.slice(start + marker.length);
  const boundaries = [after.indexOf("\n- [itemId:"), after.indexOf("\n【sectionId:")]
    .filter((index) => index >= 0);
  const end = boundaries.length > 0 ? Math.min(...boundaries) : after.length;
  return after.slice(0, end).replace(/\s+/g, " ").trim();
}

function hasVerifiableEvidence(text: string, resumeText?: string): boolean {
  if (!resumeText) return true;
  const quotes = [...text.matchAll(/[「『“]([^」』”]+)[」』”]/g)].map((match) => match[1]);
  if (quotes.length === 0) return /(简历未提供|简历没有写|未说明|未找到)/.test(text);
  const normalize = (value: string) => value.replace(/[\s“”"'‘’]/g, "").toLowerCase();
  const corpus = normalize(resumeText);
  return quotes.every((quote) => {
    const evidence = normalize(quote);
    return evidence.length > 0 && corpus.includes(evidence);
  });
}

/** 从 LLM 输出里稳健地抽出 JSON（容忍 markdown 代码块/前后缀） */
export function parseScreeningResult(
  raw: string,
  agentId: string,
  resumeText?: string
): ScreeningResult {
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) text = fence[1].trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) text = text.slice(start, end + 1);

  let obj: Partial<ScreeningResult>;
  try {
    obj = JSON.parse(text) as Partial<ScreeningResult>;
  } catch (err) {
    throw new LlmError("parse", "模型返回的内容无法解析", { cause: err });
  }
  const rawScore = Number(obj.firstImpressionScore);
  if (obj.firstImpressionScore === undefined || obj.firstImpressionScore === null || !Number.isFinite(rawScore)) {
    // 缺分数时不能默默记成 0 分“未通过”，交给上层带纠错提示重试。
    throw new LlmError("parse", "模型输出缺少第一印象分");
  }
  const score = Math.max(0, Math.min(100, Math.round(rawScore)));
  const sections = validSectionIds(resumeText);
  const itemTargets = validItemTargets(resumeText);
  const requestedSectionId = String(obj.suggestion?.targetSectionId ?? "").trim();
  let targetSectionId =
    requestedSectionId && (sections.size === 0 || sections.has(requestedSectionId))
      ? requestedSectionId
      : undefined;
  const requestedItemId = String(obj.suggestion?.targetItemId ?? "").trim();
  const itemSectionId = itemTargets.get(requestedItemId);
  const targetItemId =
    requestedItemId &&
    (itemTargets.size === 0 || (itemSectionId && (!targetSectionId || itemSectionId === targetSectionId)))
      ? requestedItemId
      : undefined;
  if (!targetSectionId && targetItemId) targetSectionId = itemSectionId;
  const seenKeywords = new Set<string>();
  const rememberedKeywords = Array.isArray(obj.rememberedKeywords)
    ? obj.rememberedKeywords
        .map(normalizeKeyword)
        .filter((keyword) => {
          const key = keyword.toLowerCase();
          if (!keywordExistsInResume(keyword, resumeText) || seenKeywords.has(key)) return false;
          seenKeywords.add(key);
          return true;
        })
        .slice(0, 3)
    : [];
  const roast = String(obj.roast ?? "").slice(0, 120);
  const suggestionText = String(obj.suggestion?.text ?? "").slice(0, 240);
  const targetSource = itemSourceText(resumeText, targetItemId ?? "");
  const requestedEvidence = String(obj.suggestion?.evidence ?? "").replace(/\s+/g, " ").trim().slice(0, 100);
  const evidence =
    requestedEvidence &&
    targetSource &&
    targetSource.replace(/\s+/g, "").includes(requestedEvidence.replace(/\s+/g, ""))
      ? requestedEvidence
      : undefined;
  const requestedSuggested = String(obj.suggestion?.suggested ?? "").trim().slice(0, 1600);
  // 没有精确条目与逐字证据时，建议仍可展示，但绝不提供一键写回候选。
  const suggested = targetItemId && evidence && requestedSuggested ? requestedSuggested : undefined;
  if (
    resumeText &&
    (!hasVerifiableEvidence(roast, resumeText) ||
      !hasVerifiableEvidence(suggestionText, resumeText))
  ) {
    throw new LlmError("parse", "模型点评包含无法在简历中核对的引用");
  }

  return {
    agentId,
    rememberedKeywords,
    firstImpressionScore: score,
    passed: score >= SCREENING_PASS_SCORE,
    roast,
    suggestion: {
      text: suggestionText,
      targetSectionId,
      targetItemId,
      evidence,
      suggested,
    },
  };
}

// ---------------------------------------------------------------------------
// BYOK 直连（E5.3）
// ---------------------------------------------------------------------------

export async function callByok(
  provider: Provider,
  apiKey: string,
  agent: AgentPersona,
  resumeText: string,
  roastLevel: RoastLevel,
  override?: Pick<ModelConfig, "baseUrl" | "model">,
  signal?: AbortSignal
): Promise<ScreeningResult> {
  const prompt = buildUserPrompt(agent, resumeText, roastLevel);
  try {
    const preset = PROVIDER_PRESETS[provider];
    const defaults = { baseUrl: preset.baseUrl, model: preset.model };
    let attemptPrompt = prompt;
    // suggested 允许约 1600 字的完整候选正文，额度过小会把 JSON 截断在半路。
    let maxTokens = 1500;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const raw = await callModelText({
          config: { provider, apiKey, ...(override ?? defaults) },
          prompt: attemptPrompt,
          maxTokens,
          temperature: attempt === 0 ? 0.4 : 0.2,
          signal,
          timeoutMs: 90_000,
        });
        return parseScreeningResult(raw, agent.id, resumeText);
      } catch (error) {
        if (attempt > 0) throw error;
        if (error instanceof ModelError && error.kind === "truncated") {
          maxTokens = 2400;
          attemptPrompt = `${prompt}\n\n上一次输出过长被截断。请压缩 roast 与 suggestion.text，suggested 只写目标条目的正文，并重新输出完整 JSON。`;
          continue;
        }
        if (
          (error instanceof LlmError && error.kind === "parse") ||
          (error instanceof ModelError && error.kind === "parse")
        ) {
          attemptPrompt = `${prompt}\n\n上一次输出未通过程序校验：JSON 格式、逐字证据、sectionId 或 itemId 至少有一项不合格。请重新阅读目标条目，evidence 只复制该条逐字原文，不要在可见文案中写任何 ID，并重新输出完整 JSON。`;
          continue;
        }
        throw error;
      }
    }
    throw new LlmError("parse", "模型输出连续两次未通过校验");
  } catch (error) {
    if (error instanceof ModelError) throw toLlmError(error);
    throw error;
  }
}
