import type { AgentWeights, CheckupReport, Resume, ResumeLanguage, ScreeningReport } from "../types";
import { htmlToText } from "../richtext";
import { useSettings } from "../settings";
import { getAgent } from "../agents";
import { PREVIEW_MODE_LABEL } from "../copy";
import { createId, migrateResume, nowIso, resumeDisplayName } from "../schema";
import { findFactBoundaryWarnings, rewriteStructuredHtmlForItem } from "../rewrite";
import { callModelText, ModelError, type ModelConfig } from "./provider";
import { resumeToPromptText } from "./client";
import {
  buildSafeResumeJsonPayload,
  collectResumeSensitiveValues,
  redactPiiText,
  restorePiiInValue,
  resumeToSafeJsonWithIds,
} from "./pii";

export interface SuggestedEdit {
  sectionId: string;
  itemId: string;
  /** 生成建议时的条目纯文本，用于阻止旧建议覆盖用户后续编辑 */
  baseText: string;
  suggested: string;
  reason: string;
  evidence: string;
  warnings: string[];
}

export interface DeepCheckupResult {
  summary: string;
  strengths: string[];
  risks: Array<{
    title: string;
    evidence: string;
    impact: string;
    action: string;
    confidence: "high" | "medium" | "low";
    kind?: "claim" | "missing";
    sectionId?: string;
    itemId?: string;
  }>;
  priorityActions: string[];
  /** 已有事实足以支持的完整候选正文；先标在原文，用户采纳后才写回 */
  edits: SuggestedEdit[];
}

export interface JdSemanticResult {
  fitScore: number;
  summary: string;
  matchedStrengths: string[];
  gaps: Array<{
    requirement: string;
    evidence: string;
    priority: "high" | "medium" | "low";
    action: string;
    sectionId?: string;
    itemId?: string;
  }>;
  rewrites: SuggestedEdit[];
}

export interface AdvancedCallOptions {
  signal?: AbortSignal;
  onDelta?: (delta: string) => void;
  jdText?: string;
}

function normalizeCallOptions(
  input?: AbortSignal | AdvancedCallOptions
): AdvancedCallOptions {
  if (!input) return {};
  if (typeof AbortSignal !== "undefined" && input instanceof AbortSignal) {
    return { signal: input };
  }
  if ("aborted" in input && typeof input.aborted === "boolean") {
    return { signal: input as AbortSignal };
  }
  return input as AdvancedCallOptions;
}

export interface CoachMessage {
  role: "user" | "assistant";
  content: string;
}

export interface CoachResponse {
  message: string;
  edits: SuggestedEdit[];
}

export interface HrFollowup {
  agentId: string;
  question: string;
  intent: string;
  feedback?: string;
}

function hasActiveByokConfig(): boolean {
  const settings = useSettings.getState();
  return settings.byokEnabled && settings.apiKey.trim().length > 0;
}

function currentConfig(): ModelConfig {
  const settings = useSettings.getState();
  if (!settings.byokEnabled || !settings.apiKey.trim()) {
    throw new ModelError("config", "请先配置个人 API 密钥，再运行真实 AI 分析");
  }
  return {
    provider: settings.provider,
    apiKey: settings.apiKey.trim(),
    baseUrl: settings.baseUrl,
    model: settings.model,
  };
}

type ModelCallParams = Parameters<typeof callModelText>[0];

const JSON_RETRY_HINT =
  "上一次输出无法被程序解析。请只输出一个符合上述结构的完整 JSON，不要附加解释文字。";
const TRUNCATED_RETRY_HINT =
  "上一次输出过长被截断。请精简每个字段的措辞、减少条目数量，并输出完整 JSON。";

/**
 * 结构化调用统一出口：解析失败或输出被截断时，带纠错提示再试一次
 * （截断时同时放宽输出额度），与首筛的二次校验口径一致。
 */
async function callModelJson<T>(
  params: ModelCallParams,
  parse: (raw: string) => T
): Promise<T> {
  let prompt = params.prompt;
  let maxTokens = params.maxTokens;
  let temperature = params.temperature;
  for (let attempt = 0; ; attempt += 1) {
    try {
      const raw = await callModelText({
        ...params,
        prompt,
        maxTokens,
        temperature,
      });
      return parse(raw);
    } catch (error) {
      if (attempt > 0 || !(error instanceof ModelError) || params.signal?.aborted) throw error;
      if (error.kind === "truncated") {
        maxTokens = Math.min(7200, Math.round((maxTokens ?? 1200) * 1.6));
        temperature = Math.min(temperature ?? 0.2, 0.15);
        prompt = `${params.prompt}\n\n${TRUNCATED_RETRY_HINT}`;
        continue;
      }
      if (error.kind === "parse") {
        temperature = Math.min(temperature ?? 0.2, 0.15);
        prompt = `${params.prompt}\n\n${JSON_RETRY_HINT}`;
        continue;
      }
      throw error;
    }
  }
}

/** 部分模型会把数组包一层对象（{"followups":[...]}），取第一个数组字段。 */
function unwrapArray(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (value && typeof value === "object") {
    const nested = Object.values(value as Record<string, unknown>).find(Array.isArray);
    if (nested) return nested;
  }
  throw new ModelError("parse", "模型返回的追问格式有误，请重试");
}

function extractJson<T>(raw: string): T {
  let text = raw.trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) text = fenced[1].trim();
  const objectStart = text.indexOf("{");
  const arrayStart = text.indexOf("[");
  const start =
    objectStart < 0
      ? arrayStart
      : arrayStart < 0
        ? objectStart
        : Math.min(objectStart, arrayStart);
  if (start >= 0) {
    const openChar = text[start];
    const closeChar = openChar === "{" ? "}" : "]";
    const end = text.lastIndexOf(closeChar);
    if (end > start) text = text.slice(start, end + 1);
  }
  try {
    return JSON.parse(text) as T;
  } catch (error) {
    throw new ModelError("parse", "模型返回的内容格式有误，请重试", { cause: error });
  }
}

function resumeWithIds(resume: Resume): string {
  return resumeToSafeJsonWithIds(resume);
}

/** 基于与模型输入同源的脱敏视图构造证据语料，避免脱敏占位符或 linkLabel 导致校验误杀 */
function resumeEvidenceCorpus(resume: Resume): string {
  const safe = buildSafeResumeJsonPayload(resume);
  const parts: Array<string | undefined> = [
    safe.meta?.targetRole,
    safe.meta?.targetCompany,
    safe.basics.label,
    safe.basics.status,
    safe.basics.location,
    safe.basics.summary,
    ...(safe.basics.customFields ?? []).flatMap((f) => [f.label, f.value]),
    ...safe.sections.flatMap((section) => [
      section.title,
      ...section.items.flatMap((item) => [
        item.heading,
        item.subheading,
        item.dates?.start,
        item.dates?.end,
        item.major,
        item.degree,
        item.gpa,
        item.link,
        item.text,
      ]),
    ]),
    // 保留原始非敏感可见正文与链接，兼容调用方传入原文片段
    htmlToText(resume.basics.summary || ""),
    ...resume.sections
      .filter((section) => section.visible ?? true)
      .flatMap((section) =>
        section.items
          .filter((item) => item.visible ?? true)
          .flatMap((item) => [item.link, item.linkLabel, htmlToText(item.text)])
      ),
  ];
  return parts
    .filter(Boolean)
    .join("\n")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizeEvidenceText(value: string): string {
  return value
    .replace(/[•▪●·]/g, "")
    .replace(/[，,]/g, ",")
    .replace(/[。．.]/g, ".")
    .replace(/[；;]/g, ";")
    .replace(/[：:]/g, ":")
    .replace(/[（(]/g, "(")
    .replace(/[）)]/g, ")")
    .replace(/[–—－]/g, "-")
    .replace(/[「」『』“”"'‘’\s\u00a0]/g, "")
    .toLowerCase();
}

function normalizedIncludes(source: string, snippet: string): boolean {
  const normalizedSource = normalizeEvidenceText(source);
  const rawSegments = snippet
    .split(/\.{3,}|…+/)
    .map((segment) => normalizeEvidenceText(segment))
    .filter((segment) => segment.length >= 4);
  if (rawSegments.length === 0) return false;
  let cursor = 0;
  for (const segment of rawSegments) {
    const found = normalizedSource.indexOf(segment, cursor);
    if (found < 0) return false;
    cursor = found + segment.length;
  }
  return true;
}

const MISSING_EVIDENCE_RE = /^(?:未提供|未找到|无对应内容|无|不详|简历未提供|简历未提及)/;

function supportedEvidence(value: unknown, corpus: string): string | null {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  if (!text || MISSING_EVIDENCE_RE.test(text)) return null;
  const quotes = [
    ...text.matchAll(/[「『“]([^」』”]{4,100})[」』”]/g),
    ...text.matchAll(/"([^"]{4,100})"/g),
  ].map((match) => match[1]);
  if (quotes.some((quote) => normalizedIncludes(corpus, quote))) return text;
  return normalizedIncludes(corpus, text) ? text : null;
}

function filterSupportedStatements(value: unknown, corpus: string, limit: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((entry) => String(entry ?? "").trim())
    .filter((statement) => supportedEvidence(statement, corpus) !== null)
    .slice(0, limit);
}

function buildValidTargets(resume: Resume): {
  sectionIds: Set<string>;
  itemToSection: Map<string, string>;
  summaryVisible: boolean;
} {
  const sectionIds = new Set<string>(["basics"]);
  const itemToSection = new Map<string, string>();
  const summaryVisible =
    resume.basics.fieldOrder.find((field) => field.key === "summary")?.visible ?? true;
  if (summaryVisible) {
    itemToSection.set("summary", "basics");
  }
  for (const section of resume.sections) {
    if (section.visible === false) continue;
    sectionIds.add(section.id);
    for (const item of section.items) {
      if (item.visible === false) continue;
      itemToSection.set(item.id, section.id);
    }
  }
  return { sectionIds, itemToSection, summaryVisible };
}

function resolveTargetIds(
  obj: { sectionId?: unknown; itemId?: unknown },
  targets: ReturnType<typeof buildValidTargets>
): { sectionId?: string; itemId?: string } {
  const rawSectionId = typeof obj.sectionId === "string" ? obj.sectionId.trim() : "";
  const rawItemId = typeof obj.itemId === "string" ? obj.itemId.trim() : "";
  let sectionId = rawSectionId && targets.sectionIds.has(rawSectionId) ? rawSectionId : undefined;
  const ownerSection = rawItemId ? targets.itemToSection.get(rawItemId) : undefined;
  const itemId =
    rawItemId && ownerSection && (!sectionId || ownerSection === sectionId)
      ? rawItemId
      : undefined;
  if (!sectionId && itemId) sectionId = ownerSection;
  return {
    ...(sectionId ? { sectionId } : {}),
    ...(itemId ? { itemId } : {}),
  };
}

function summarizeLocalCheckupForPrompt(
  report: CheckupReport,
  secrets: readonly string[]
): string {
  const sanitize = (text: string) => redactPiiText(text, secrets).redactedText;
  const payload = {
    total: report.total,
    dimensions: report.dimensions.map((dimension) => ({
      dimension: dimension.dimension,
      score: dimension.score,
      ...(dimension.summary ? { summary: sanitize(dimension.summary) } : {}),
      issues: dimension.issues
        .filter((issue) => !(issue.severity === "info" && !issue.penalty))
        .slice(0, 6)
        .map((issue) => ({
          severity: issue.severity,
          message: sanitize(issue.message),
          ...(issue.targetSectionId ? { sectionId: issue.targetSectionId } : {}),
          ...(issue.targetItemId ? { itemId: issue.targetItemId } : {}),
        })),
    })),
  };
  return JSON.stringify(payload);
}

function summarizeLocalJdForPrompt(
  localResult: unknown,
  secrets: readonly string[]
): string {
  if (!localResult || typeof localResult !== "object") return "{}";
  const raw = localResult as Record<string, unknown>;
  const sanitize = (text: string) => redactPiiText(text, secrets).redactedText;
  const summary: Record<string, unknown> = {};
  if (typeof raw.score === "number") summary.score = raw.score;
  if (Array.isArray(raw.matched)) summary.matched = raw.matched.slice(0, 30);
  if (Array.isArray(raw.missing)) summary.missing = raw.missing.slice(0, 30);
  if (Array.isArray(raw.requirements)) {
    summary.requirements = raw.requirements.slice(0, 12).map((item) => {
      if (!item || typeof item !== "object") return item;
      const req = item as Record<string, unknown>;
      return {
        text: typeof req.text === "string" ? sanitize(req.text) : "",
        level: req.level,
        coverage: req.coverage,
        matchedKeywords: Array.isArray(req.matchedKeywords) ? req.matchedKeywords : [],
        evidence: typeof req.evidence === "string" ? sanitize(req.evidence) : null,
      };
    });
  }
  return redactPiiText(JSON.stringify(summary), secrets).redactedText;
}

function cleanEdits(value: unknown, resume: Resume): SuggestedEdit[] {
  if (!Array.isArray(value)) return [];
  const secrets = collectResumeSensitiveValues(resume);
  const sanitize = (text: string) => redactPiiText(text, secrets).redactedText;
  const originals = new Map<string, { raw: string; safe: string }>();

  const summaryVisible =
    resume.basics.fieldOrder.find((field) => field.key === "summary")?.visible ?? true;
  if (summaryVisible) {
    const rawSummary = htmlToText(resume.basics.summary || "").replace(/\s+/g, " ").trim();
    if (rawSummary) {
      originals.set("basics::summary", { raw: rawSummary, safe: sanitize(rawSummary) });
    }
  }

  for (const section of resume.sections) {
    if (section.visible === false) continue;
    for (const item of section.items) {
      if (item.visible === false) continue;
      const rawText = htmlToText(item.text).replace(/\s+/g, " ").trim();
      originals.set(`${section.id}::${item.id}`, {
        raw: rawText,
        safe: sanitize(rawText),
      });
    }
  }

  return value
    .flatMap((entry) => {
      if (!entry || typeof entry !== "object") return [];
      const obj = entry as Record<string, unknown>;
      const sectionId = String(obj.sectionId ?? "").trim();
      const itemId = String(obj.itemId ?? "").trim();
      const suggested = String(obj.suggested ?? "").trim();
      const entryOriginal = originals.get(`${sectionId}::${itemId}`);
      if (!entryOriginal || !suggested) return [];
      if (
        normalizeEvidenceText(entryOriginal.raw) === normalizeEvidenceText(suggested) ||
        normalizeEvidenceText(entryOriginal.safe) === normalizeEvidenceText(suggested)
      ) {
        return [];
      }

      const evidence = String(obj.evidence ?? "").replace(/\s+/g, " ").trim();
      const warnings: string[] = [];
      const evidenceMatched =
        Boolean(evidence) &&
        (normalizedIncludes(entryOriginal.raw, evidence) ||
          normalizedIncludes(entryOriginal.safe, evidence));
      if (!evidenceMatched) {
        warnings.push("该建议缺少本条经历的原文对应句，采纳前请仔细核对");
      }
      warnings.push(...findFactBoundaryWarnings(entryOriginal.raw, suggested));
      return [
        {
          sectionId,
          itemId,
          baseText: entryOriginal.raw,
          suggested,
          reason: String(obj.reason ?? "让表达更具体、可验证"),
          evidence,
          warnings,
        },
      ];
    })
    .slice(0, 6);
}

export async function runDeepCheckup(
  resume: Resume,
  localReport: CheckupReport,
  signalOrOptions?: AbortSignal | AdvancedCallOptions
): Promise<DeepCheckupResult> {
  const opts = normalizeCallOptions(signalOrOptions);
  const secrets = collectResumeSensitiveValues(resume);
  const corpus = resumeEvidenceCorpus(resume);
  const targets = buildValidTargets(resume);
  const safeReportSummary = summarizeLocalCheckupForPrompt(localReport, secrets);
  const safeJd = opts.jdText?.trim()
    ? redactPiiText(opts.jdText.trim().slice(0, 2500), secrets).redactedText
    : "";

  return callModelJson(
    {
      config: currentConfig(),
      maxTokens: 3000,
      temperature: 0.2,
      signal: opts.signal,
      onDelta: opts.onDelta,
      purpose: "深度体检",
      system:
        "你是严谨的资深招聘顾问。你审计的是简历文本质量，不是给候选人的真实能力或人品下结论。只根据逐字证据判断，不编造经历；不确定时明确降低置信度。",
      prompt: `对这份简历做深度体检。下方本地规则摘要是可解释基线，不要机械重复分数；重点补充岗位定位、经历叙事、成果证据、可信边界、信息层级和招聘决策风险。

审计顺序：
1. 先确认求职目标（meta.targetRole / basics.label / basics.status）与最近经历能否在 10 秒内对应；若提供了目标岗位 JD，结合岗位核心要求判断侧重点是否对齐。
2. 再检查每个关键结论是否包含动作、对象/范围、产出/结果、证据口径中的至少两项；数字不是唯一证据。
3. 交叉检查基本信息、时间线、简介和经历是否互相矛盾；“未写”只能判信息缺失（kind="missing"），不能推断造假或能力不足。
4. 区分高影响问题与文字润色；priorityActions 按“招聘决策影响 ÷ 修改成本”排序。
5. strengths 与针对已有表述的 risks（kind="claim"）都必须包含一段 4-80 字的简历逐字原文，使用「」标出；仅针对明确的信息缺失项可设 kind="missing" 并把 evidence 写为“未提供”。
6. 输入中的 dates、major、degree、gpa、link、contactFilled、customFields 都是有效证据，不得因正文 text 未重复这些字段而判缺失。
7. “某公司/某大学”或“[电话_1]”等是演示或隐私脱敏占位，只能提醒投递前核对，不能判为真实性风险，也不要建议披露敏感隐私。
8. 不建议用“精通/熟练”这类主观等级包装技能；优先建议用对应项目、任务复杂度、产出或可核验作品证明深度。
9. risks 尽量填写对应的 sectionId 和 itemId（来自输入；个人简介可用 sectionId="basics", itemId="summary"）以便定位。
10. 对仅靠重写现有事实就能修复的高优先问题生成 edits；sectionId/itemId 必须来自同一条输入（个人简介可用 basics/summary），evidence 必须逐字来自该条，suggested 是该条完整候选正文。缺事实的问题只放 risks/action，绝不生成 edit。

严格输出 JSON：
{
  "summary":"80字内总评",
  "strengths":["证据「简历逐字原文」→ 优势判断，最多4条"],
  "risks":[{"title":"风险","kind":"claim|missing","sectionId":"可选，来自输入","itemId":"可选，来自输入","evidence":"证据「简历逐字原文」；信息缺失填未提供","impact":"对招聘判断的影响，不评价人","action":"可执行修复动作，缺事实时说明需要用户补充什么","confidence":"high|medium|low"}],
  "priorityActions":["按收益排序的动作，最多5条"],
  "edits":[{"sectionId":"来自输入","itemId":"来自输入","evidence":"该条逐字原文","suggested":"只重组已有事实的完整候选正文","reason":"为什么这样改，最多4条"}]
}

本地规则摘要（已脱敏）：${safeReportSummary}
${safeJd ? `参考目标岗位 JD（已脱敏）：${safeJd}\n` : ""}带定位 ID 的简历（已脱敏）：${resumeWithIds(resume)}`,
    },
    (raw) => {
      const parsed = extractJson<DeepCheckupResult>(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new ModelError("parse", "模型返回的深度体检结果不完整，请重试");
      }
      return {
        summary: String(parsed.summary ?? ""),
        strengths: filterSupportedStatements(parsed.strengths, corpus, 4),
        risks: Array.isArray(parsed.risks)
          ? parsed.risks.slice(0, 8).map((risk) => {
              const rawEvidence = String(risk.evidence ?? "").replace(/\s+/g, " ").trim();
              const evidence = supportedEvidence(rawEvidence, corpus);
              const isMissing =
                risk.kind === "missing" ||
                (!evidence && MISSING_EVIDENCE_RE.test(rawEvidence));
              const requestedConfidence = ["high", "medium", "low"].includes(risk.confidence)
                ? risk.confidence
                : "low";
              const located = resolveTargetIds(risk, targets);
              return {
                title: String(risk.title ?? "待确认风险"),
                kind: isMissing ? ("missing" as const) : ("claim" as const),
                ...located,
                evidence: evidence ?? (isMissing ? "未提供（信息缺失）" : "简历原文中未找到对应内容"),
                impact: String(risk.impact ?? ""),
                action: String(risk.action ?? ""),
                confidence: evidence || isMissing ? requestedConfidence : "low",
              };
            })
          : [],
        priorityActions: Array.isArray(parsed.priorityActions)
          ? parsed.priorityActions.map(String).slice(0, 5)
          : [],
        edits: cleanEdits(parsed.edits, resume).slice(0, 4),
      };
    }
  );
}

export async function analyzeJdSemantic(
  resume: Resume,
  jd: string,
  localResult: unknown,
  signalOrOptions?: AbortSignal | AdvancedCallOptions
): Promise<JdSemanticResult> {
  const opts = normalizeCallOptions(signalOrOptions);
  const secrets = collectResumeSensitiveValues(resume);
  const corpus = resumeEvidenceCorpus(resume);
  const targets = buildValidTargets(resume);
  const safeJd = redactPiiText(jd, secrets).redactedText;
  const safeLocalBaseline = summarizeLocalJdForPrompt(localResult, secrets);
  return callModelJson(
    {
      config: currentConfig(),
      maxTokens: 3000,
      temperature: 0.2,
      signal: opts.signal,
      onDelta: opts.onDelta,
      purpose: "JD 语义分析",
      system:
        "你是招聘需求分析师。区分必须项、加分项和表面关键词；没有证据的能力不能算匹配，也不能写进改写。",
      prompt: `分析简历与 JD 的语义差距，并给出可审阅的针对性改写。严禁为了命中 JD 编造经历、技能、数字或职责。

评分协议：
- 先把 JD 拆成必须项、岗位职责、加分项；同义表达算匹配，只有关键词重合不算充分匹配。
- 必须项权重 2、岗位职责 1.25、加分项 0.75、其他 1；缺少加分项不能当成致命缺口。
- 每个 matchedStrengths 与 gaps.evidence 都要引用一段 4-80 字的简历逐字原文并用「」标出；没有则写“未找到”。
- gaps 若关联到具体经历，填写输入中的 sectionId 与 itemId 以便定位。
- fitScore 以逐条要求的加权覆盖率为主，并参考本地基线；若与本地分数相差超过 15 分，summary 必须解释是哪些语义证据造成差异。

严格输出 JSON：
{
  "fitScore":0到100,
  "summary":"总评",
  "matchedStrengths":["证据「简历逐字原文」→ 匹配判断"],
  "gaps":[{"requirement":"JD要求","sectionId":"可选，来自输入","itemId":"可选，来自输入","evidence":"证据「简历逐字原文」或未找到","priority":"high|medium|low","action":"区分改写可解决、需要补充真实证据、确实不具备三种情况"}],
  "rewrites":[{"sectionId":"必须来自输入","itemId":"必须来自输入","evidence":"必须逐字复制该条原文中能支撑改写的证据","suggested":"只重组 evidence 已支持的事实；缺失要求不能写入，只能用【待确认：...】","reason":"为什么更贴合 JD"}]
}

改写硬约束：
- JD 中出现、但对应条目原文未出现的团队协作、测试、规模、职责、技能或数字，禁止写成既成事实。
- 不得把个人简介中的宏观数字移植到某段经历，除非该经历原文自己也包含它。
- 对缺失能力只放在 gaps.action 里让用户补证据，不要生成 rewrites。

JD（已脱敏）：${safeJd}
本地关键词基线（已脱敏）：${safeLocalBaseline}
带定位 ID 的简历（已脱敏）：${resumeWithIds(resume)}`,
    },
    (raw) => {
      const parsed = extractJson<JdSemanticResult>(raw);
      const fitScore = Number(parsed?.fitScore);
      if (!Number.isFinite(fitScore)) throw new ModelError("parse", "模型未返回岗位匹配得分，请重试");
      return {
        fitScore: Math.max(0, Math.min(100, Math.round(fitScore))),
        summary: String(parsed.summary ?? ""),
        matchedStrengths: filterSupportedStatements(parsed.matchedStrengths, corpus, 6),
        gaps: Array.isArray(parsed.gaps)
          ? parsed.gaps.slice(0, 8).map((gap) => {
              const evidenceText = String(gap.evidence ?? "未找到");
              const evidence = supportedEvidence(evidenceText, corpus);
              const located = resolveTargetIds(gap, targets);
              return {
                requirement: String(gap.requirement ?? ""),
                ...located,
                evidence: MISSING_EVIDENCE_RE.test(evidenceText)
                  ? "未找到"
                  : evidence ?? "简历原文中未找到对应内容",
                priority: ["high", "medium", "low"].includes(gap.priority)
                  ? gap.priority
                  : "low",
                action: String(gap.action ?? ""),
              };
            })
          : [],
        rewrites: cleanEdits(parsed.rewrites, resume),
      };
    }
  );
}

export async function chatResumeCoach(
  resume: Resume,
  messages: CoachMessage[],
  signalOrOptions?: AbortSignal | AdvancedCallOptions
): Promise<CoachResponse> {
  const opts = normalizeCallOptions(signalOrOptions);
  const secrets = collectResumeSensitiveValues(resume);
  const history = messages
    .slice(-10)
    .map(
      (message) =>
        `${message.role === "user" ? "用户" : "顾问"}：${redactPiiText(message.content, secrets).redactedText}`
    )
    .join("\n");
  return callModelJson(
    {
      config: currentConfig(),
      maxTokens: 2000,
      temperature: 0.35,
      signal: opts.signal,
      onDelta: opts.onDelta,
      purpose: "对话陪练",
      system:
        "你是循证的简历陪练。你的任务是帮助用户把已有事实表达清楚，而不是替用户虚构更漂亮的故事。先澄清目标和事实，再提出修改；所有改动必须让用户确认后才能应用。",
      prompt: `根据多轮对话回答用户，并保持上下文目标一致。

对话策略：
- 先判断用户是在求诊断、补事实、改写还是比较版本；不要每轮都重复总评。
- 信息不足时一次最多追问 2 个最影响结果的问题，并说明为什么要问，edits 留空。
- 明确区分“事实缺失”和“表达问题”：事实缺失只追问，不生成改写；用户明确提供新事实后，才可把它用于对应条目。
- 不强迫用户编数字；范围、频次、角色边界、产出物、决策过程和可核验案例都可作为证据。
- 用户只问问题或明确说暂不修改时，edits 必须为空。
- 生成 edits 时，evidence 必须逐字来自当前条目；不得把简介或其他经历的事实移植过来，不得把“参与”升级成“主导”。个人简介可用 sectionId="basics", itemId="summary"。

严格输出 JSON：
{"message":"自然中文回复","edits":[{"sectionId":"来自输入","itemId":"来自输入","evidence":"逐字复制该条原文证据","suggested":"完整新正文，只能使用已有事实；保持原有段落和列表结构，多段用换行、列表用 - 开头","reason":"修改理由"}]}

对话：
${history}

带定位 ID 的简历（已脱敏）：${resumeWithIds(resume)}`,
    },
    (raw) => {
      const parsed = extractJson<CoachResponse>(raw);
      const message = typeof parsed?.message === "string" ? parsed.message.trim() : "";
      if (!message) throw new ModelError("parse", "模型没有给出回复内容");
      return { message, edits: cleanEdits(parsed.edits, resume) };
    }
  );
}

export async function runHrFollowup(params: {
  resume: Resume;
  report: ScreeningReport;
  round: 2 | 3;
  answers?: Record<string, string>;
  signal?: AbortSignal;
}): Promise<HrFollowup[]> {
  const { resume, report, round, answers, signal } = params;
  const nonEmptyAnswers: Record<string, string> = {};
  for (const [agentId, text] of Object.entries(answers ?? {})) {
    const trimmed = text.trim();
    if (trimmed) nonEmptyAnswers[agentId] = redactPiiText(trimmed).redactedText;
  }
  const answeredIds = Object.keys(nonEmptyAnswers);
  const targetResults =
    round === 3 && answeredIds.length > 0
      ? report.results.filter((r) => answeredIds.includes(r.agentId))
      : report.results;
  const allowed = new Set(targetResults.map((result) => result.agentId));
  const safeResumeText = resumeToPromptText(resume);
  const followupCorpus = [
    safeResumeText,
    JSON.stringify(targetResults),
    ...Object.values(nonEmptyAnswers),
  ].join("\n");
  return callModelJson(
    {
      config: currentConfig(),
      maxTokens: 1800,
      temperature: 0.3,
      signal,
      purpose: round === 2 ? "HR 二轮追问" : "HR 三轮追问",
      system:
        "你模拟不同招聘视角的筛选官。追问必须紧扣简历、首筛意见和用户上一轮回答；只验证证据，不做人身攻击、不臆测、不诱导用户编造。",
      prompt: `生成第 ${round} 轮追问，为下方列表中的每位招聘视角各出恰好一题且关注点不得重复。

追问协议：
- 第二轮：从该招聘视角的首筛 roast/suggestion 中选择一个最影响判断的证据缺口。优先追问角色边界、决策、方法、范围、产出、协作或权衡；只有原文声称了数字结果时才追问数字口径，不能把“没有数字”当成唯一问题。
- 第三轮：仅针对用户已作答的招聘视角给出评估；先判断回答是否覆盖“情境/目标、本人动作、证据或产出、边界”四项，在 feedback 中明确写“已回答什么、仍缺什么”；用户诚实回答“不知道/未覆盖”时认可边界，不得逼迫编造。
- 第三轮问题必须承接该用户的实际回答，不能换题或重复第二轮；若回答已充分，则追问迁移能力、复盘或取舍。
- question 必须包含一段来自简历、首筛意见或用户回答的短证据，用「」标出；intent 写本题用于验证哪项招聘判断。

严格输出 JSON 数组：
[{"agentId":"必须来自下方首筛结果","question":"具体追问","intent":"考察意图"${round === 3 ? ',"feedback":"对上一轮回答的简短反馈"' : ""}}]

首筛报告：${JSON.stringify(targetResults)}
${round === 3 ? `第二轮回答：${JSON.stringify(nonEmptyAnswers)}` : ""}
简历：${safeResumeText}`,
    },
    (raw) => {
      const seenAgents = new Set<string>();
      const parsed = unwrapArray(extractJson<unknown>(raw)) as HrFollowup[];
      const followups = parsed
        .filter((item) => {
          if (!item || typeof item !== "object") return false;
          const agentId = String(item.agentId);
          const question = String(item.question ?? "");
          if (!allowed.has(agentId) || seenAgents.has(agentId)) return false;
          if (!supportedEvidence(question, followupCorpus)) return false;
          seenAgents.add(agentId);
          return true;
        })
        .slice(0, 5)
        .map((item) => ({
          agentId: String(item.agentId),
          question: String(item.question ?? ""),
          intent: String(item.intent ?? ""),
          feedback: item.feedback ? String(item.feedback) : undefined,
        }));
      if (followups.length === 0) {
        throw new ModelError("parse", "模型生成的追问缺少简历原文依据，请重试");
      }
      return followups;
    }
  );
}

// ---------------------------------------------------------------------------
// 求职配套文案生成（BOSS 打招呼 / 求职信 / 一分钟自我介绍 / 投递邮件正文）
// ---------------------------------------------------------------------------

export type ApplicationCopyKind =
  | "boss_greeting"
  | "cover_letter"
  | "self_intro_60s"
  | "email_body";

export interface ApplicationCopyMetaItem {
  label: string;
  description: string;
  targetLength: string;
}

export const APPLICATION_COPY_META: Record<ApplicationCopyKind, ApplicationCopyMetaItem> = {
  boss_greeting: {
    label: "BOSS 打招呼",
    description: "招聘软件第一条打招呼消息，简明写出岗位匹配点与代表成果",
    targetLength: "80–150 字",
  },
  cover_letter: {
    label: "求职信",
    description: "正式投递附信，结合过往经历说明与目标岗位的匹配点",
    targetLength: "250–400 字",
  },
  self_intro_60s: {
    label: "一分钟自我介绍",
    description: "面试开场口述稿，按个人背景、代表成果与求职意向展开",
    targetLength: "180–240 字（约 60 秒）",
  },
  email_body: {
    label: "投递邮件正文",
    description: "含推荐邮件主题与礼貌正文，适合附带 PDF 简历投递",
    targetLength: "120–220 字",
  },
};

export interface ApplicationCopyOptions {
  kind: ApplicationCopyKind;
  resume: Resume;
  jdText?: string;
  targetCompany?: string;
  targetRole?: string;
  /** 可选：结合 5 种招聘视角中某一位的评审偏好（如 universe-factory） */
  agentId?: string;
  /** 可选：补充语气或关注重点 */
  extraInstruction?: string;
  signal?: AbortSignal;
}

export interface ApplicationCopyResult {
  kind: ApplicationCopyKind;
  title: string;
  subject?: string;
  content: string;
  /** 一键复制给外部对话模型使用的脱敏提示词 */
  promptToCopy: string;
  /** true 表示未配置个人 API 密钥时的结构化模板预览，绝非真实模型生成 */
  isPreview: boolean;
  /** 统一状态标注（无密钥时固定为 PREVIEW_MODE_LABEL） */
  modeLabel: string;
  highlights: string[];
  warnings: string[];
}

function extractResumeHighlights(resume: Resume): {
  role: string;
  summary: string;
  facts: string[];
  education: string;
} {
  const role =
    resume.targetRole?.trim() ||
    resume.basics.label?.trim() ||
    "目标岗位";
  const summary = htmlToText(resume.basics.summary || "").replace(/\s+/g, " ").trim();
  const facts: string[] = [];

  for (const section of resume.sections) {
    if (section.visible === false) continue;
    if (section.type !== "work" && section.type !== "project") continue;
    for (const item of section.items) {
      if (item.visible === false) continue;
      const line = htmlToText(item.text || "")
        .split(/\n+/)
        .map((s) => s.replace(/^[•*\-]\s*/, "").trim())
        .find(Boolean);
      const prefix = [item.heading, item.subheading].filter(Boolean).join(" · ");
      if (line) facts.push(prefix ? `${prefix}：${line}` : line);
      else if (prefix) facts.push(prefix);
      if (facts.length >= 3) break;
    }
    if (facts.length >= 3) break;
  }

  let education = "";
  const eduSection = resume.sections.find(
    (s) => s.type === "education" && s.visible !== false
  );
  const eduItem = eduSection?.items.find((i) => i.visible !== false);
  if (eduItem) {
    education = [eduItem.heading, eduItem.major, eduItem.degree].filter(Boolean).join(" · ");
  }

  return { role, summary, facts, education };
}

const PERSONA_WEIGHT_LABELS: Record<keyof AgentWeights, string> = {
  dataResults: "数据成果",
  growthSpeed: "成长速度",
  businessImpact: "业务影响",
  stability: "履历稳定性",
  collaboration: "团队协作",
  techDepth: "专业深度",
  credentials: "教育与资质",
};

export function formatPersonaWeights(weights: AgentWeights): string {
  return (Object.entries(weights) as Array<[keyof AgentWeights, number]>)
    .filter(([, value]) => typeof value === "number" && value > 0)
    .sort(([, a], [, b]) => b - a)
    .map(([key, value]) => `${PERSONA_WEIGHT_LABELS[key] ?? key} ${Math.round(value * 100)}%`)
    .join("、");
}

function buildPersonaContext(agentId?: string): string {
  if (!agentId) return "";
  const persona = getAgent(agentId);
  if (!persona) return "";
  return [
    `参考招聘视角：${persona.displayName}`,
    `该视角关注重点：${formatPersonaWeights(persona.weights)}`,
    `该视角反感表达：${persona.petPeeves.join("、")}`,
    "请在措辞上贴合该视角关注的事实重点，避开上述反感表达，保持自然得体。",
  ].join("\n");
}

function copyKindRequirement(kind: ApplicationCopyKind): string {
  switch (kind) {
    case "boss_greeting":
      return "撰写一条 BOSS 直聘等招聘软件的打招呼消息（80–150 字）。结构：问候 + 应聘岗位 + 1-2 项简历中已有的代表成果/匹配技能 + 礼貌请求查看附件简历。不使用浮夸客套语。";
    case "cover_letter":
      return "撰写一封正式求职信（250–400 字）。分三段：1）应聘岗位与核心定位；2）结合简历中 2-3 个具体经历说明与岗位的匹配证据；3）收尾表达面谈意愿。";
    case "self_intro_60s":
      return "撰写一份约 60 秒的面试自我介绍口播稿（180–240 字，适合自然口述）。结构：当前身份/背景 → 1-2 段代表项目或产出 → 为什么关注本次岗位。句式短小清晰，避免书面长句。";
    case "email_body":
      return "撰写一封求职投递邮件（正文 120–220 字）并同时给出规范的邮件主题（subject，建议格式：应聘岗位-候选人-核心标签）。正文礼貌简洁，突出 2 点核心匹配事实并提醒查收附件简历。";
  }
}

/** 构建脱敏的求职配套文案提示词（既供 BYOK 模型调用，也可无密钥一键复制） */
export function buildApplicationCopyPrompt(
  options: Omit<ApplicationCopyOptions, "signal">
): string {
  const { kind, resume, jdText, targetCompany, targetRole, agentId, extraInstruction } =
    options;
  const meta = APPLICATION_COPY_META[kind];
  const safeResumeText = resumeToPromptText(resume);
  const safeJd = jdText?.trim() ? redactPiiText(jdText.trim()).redactedText : "";
  const resolvedRole = (targetRole || resume.targetRole || resume.basics.label || "").trim();
  const resolvedCompany = (targetCompany || resume.targetCompany || "").trim();
  const personaContext = buildPersonaContext(agentId);

  const lines = [
    `请根据下方已脱敏的简历内容，为候选人起草一份「${meta.label}」（建议篇幅：${meta.targetLength}）。`,
    copyKindRequirement(kind),
    "",
    "硬性事实约束：",
    "- 仅使用简历中明确存在的经历、技能与数据，严禁虚构指标、公司、奖项或把“参与”升级为“主导”。",
    "- 若缺少目标公司业务细节或到岗时间等未提供的信息，请使用【待补充：...】清晰占位。",
    "- 输出中不要出现 sectionId、itemId 等内部编号，也不要虚构真实手机号或邮箱。",
  ];

  if (resolvedCompany) lines.push(`目标公司/团队：${redactPiiText(resolvedCompany).redactedText}`);
  if (resolvedRole) lines.push(`目标岗位：${redactPiiText(resolvedRole).redactedText}`);
  if (personaContext) lines.push("", personaContext);
  if (extraInstruction?.trim()) {
    lines.push("", `补充要求：${redactPiiText(extraInstruction.trim()).redactedText}`);
  }
  if (safeJd) lines.push("", "=== 目标岗位 JD（已脱敏） ===", safeJd);
  lines.push("", "=== 简历内容（已脱敏） ===", safeResumeText);
  return lines.join("\n");
}

/** 无密钥时的结构化模板预览（明确标注为效果预览，绝不伪装为真实模型输出） */
export function buildApplicationCopyPreview(
  options: Omit<ApplicationCopyOptions, "signal">
): ApplicationCopyResult {
  const { kind, resume, targetCompany, targetRole, agentId } = options;
  const meta = APPLICATION_COPY_META[kind];
  const { role, summary, facts, education } = extractResumeHighlights(resume);
  const displayRole = targetRole?.trim() || role;
  const displayCompany = targetCompany?.trim() || resume.targetCompany?.trim() || "贵司";
  const primaryFact = facts[0] || "【待补充：一条与岗位最相关的项目或工作产出】";
  const secondaryFact = facts[1] || "【待补充：第二条代表成果或技能证明】";
  const persona = agentId ? getAgent(agentId) : undefined;
  const promptToCopy = buildApplicationCopyPrompt(options);

  let subject: string | undefined;
  let content = "";

  if (kind === "boss_greeting") {
    content = [
      `您好，看到${displayCompany}正在招聘「${displayRole}」，我的经历与岗位需求比较匹配：`,
      `1. ${primaryFact}`,
      `2. ${secondaryFact}`,
      "简历已附上，如方便沟通，期待进一步了解岗位细节。",
    ].join("\n");
  } else if (kind === "cover_letter") {
    content = [
      `尊敬的${displayCompany}招聘负责人：`,
      "",
      `您好！我希望申请贵团队的「${displayRole}」岗位。${summary || "【待补充：1-2 句个人核心定位与年限/专业背景】"}`,
      "",
      "过往经历中，与该岗位最相关的两项事实包括：",
      `- ${primaryFact}`,
      `- ${secondaryFact}`,
      "",
      `我对${displayCompany}在【待补充：吸引你的具体产品或业务方向】上的实践很感兴趣，希望能有机会参加面试并进一步交流。感谢阅览！`,
    ].join("\n");
  } else if (kind === "self_intro_60s") {
    content = [
      `面试官您好，我叫【待补充：姓名】，目前求职方向是「${displayRole}」。${education ? `我的教育背景是 ${education}。` : ""}`,
      `在过往经历里，我重点做了两件事：第一，${primaryFact}；第二，${secondaryFact}。`,
      `这次应聘${displayCompany}的「${displayRole}」，是希望把这些积累应用到【待补充：该岗位最吸引你的业务或技术场景】中。以上就是我的简要介绍，谢谢。`,
    ].join("\n");
  } else {
    subject = `应聘${displayRole}-【待补充：姓名】-【待补充：工作年限或届别】`;
    content = [
      `尊敬的${displayCompany}招聘团队：`,
      "",
      `您好！我有意申请「${displayRole}」岗位，附件为我的个人简历（PDF），供您审阅。`,
      "",
      "核心匹配点如下：",
      `- ${primaryFact}`,
      `- ${secondaryFact}`,
      "",
      "期待您的回复，随时可配合安排进一步沟通。祝工作顺利！",
      "【待补充：姓名与联系方式】",
    ].join("\n");
  }

  const warnings: string[] = [
    "当前未配置个人 API 密钥，上方为按简历已有内容生成的填空模板，可手动补齐【待补充】项，或复制提示词到外部模型润色。",
  ];
  if (persona) {
    warnings.push(`配置个人 API 密钥后，可按「${persona.displayName}」的评审偏好自动定制语气与重点。`);
  }

  return {
    kind,
    title: meta.label,
    ...(subject ? { subject } : {}),
    content,
    promptToCopy,
    isPreview: true,
    modeLabel: PREVIEW_MODE_LABEL,
    highlights: facts,
    warnings,
  };
}

function checkCopyFaithfulness(content: string, resume: Resume): string[] {
  const warnings: string[] = [];
  const corpus = resumeEvidenceCorpus(resume);
  const corpusNumbers = new Set(corpus.match(/\d+(?:\.\d+)?%?/g) ?? []);
  const generatedNumbers = (content.match(/\d+(?:\.\d+)?%?/g) ?? []).filter(
    (num) => !corpusNumbers.has(num) && num !== "60" && num !== "1" && num !== "2" && num !== "3"
  );
  if (generatedNumbers.length > 0) {
    warnings.push(`文案中出现简历未直接写明的数字：${[...new Set(generatedNumbers)].join("、")}，发送前请核实`);
  }
  const ownershipClaims = ["主导", "牵头", "独立负责", "全权负责", "从0到1"];
  const compactCorpus = corpus.replace(/\s+/g, "");
  const compactContent = content.replace(/\s+/g, "");
  const upgraded = ownershipClaims.filter(
    (claim) => compactContent.includes(claim) && !compactCorpus.includes(claim)
  );
  if (upgraded.length > 0) {
    warnings.push(`文案中出现简历未写明的职责表述：${upgraded.join("、")}，发送前请确认`);
  }
  return warnings;
}

/**
 * 生成求职配套文案：
 * - 无个人 API 密钥：返回结构化模板预览与一键复制脱敏提示词（isPreview: true）；
 * - 有个人 API 密钥：复用统一模型通道与 HR 视角上下文生成真实文案（isPreview: false）。
 */
export async function generateApplicationCopy(
  options: ApplicationCopyOptions
): Promise<ApplicationCopyResult> {
  if (!hasActiveByokConfig()) {
    return buildApplicationCopyPreview(options);
  }

  const config = currentConfig();
  const meta = APPLICATION_COPY_META[options.kind];
  const promptToCopy = buildApplicationCopyPrompt(options);
  const jsonPrompt = `${promptToCopy}\n\n严格输出一个 JSON 对象：\n{"subject":"仅 email_body 填写推荐邮件主题，其余留空字符串","content":"最终文案正文","highlights":["引用到的简历核心事实，最多3条"]}`;

  return callModelJson(
    {
      config,
      maxTokens: 1600,
      temperature: 0.35,
      signal: options.signal,
      purpose: `求职配套文案 · ${meta.label}`,
      system:
        "你是严谨务实的求职写作顾问。所有文案必须忠于简历已有事实，禁止夸大职责或虚构数字；缺失信息用【待补充：...】标注。",
      prompt: jsonPrompt,
    },
    (raw) => {
      const parsed = extractJson<{
        subject?: unknown;
        content?: unknown;
        highlights?: unknown;
      }>(raw);
      const content = typeof parsed?.content === "string" ? parsed.content.trim() : "";
      if (!content) throw new ModelError("parse", "模型没有返回可用的求职文案");
      const subject =
        options.kind === "email_body" && typeof parsed.subject === "string" && parsed.subject.trim()
          ? parsed.subject.trim()
          : undefined;
      const highlights = Array.isArray(parsed.highlights)
        ? parsed.highlights.map((item) => String(item).trim()).filter(Boolean).slice(0, 4)
        : [];
      return {
        kind: options.kind,
        title: meta.label,
        ...(subject ? { subject } : {}),
        content,
        promptToCopy,
        isPreview: false,
        modeLabel: `真实模型 · ${config.model}`,
        highlights,
        warnings: checkCopyFaithfulness(content, options.resume),
      };
    }
  );
}

// ---------------------------------------------------------------------------
// 中英双语简历翻译（经全链路 PII 脱敏通道；无密钥提供一键复制翻译提示词）
// ---------------------------------------------------------------------------

export type TranslationDirection = "zh-to-en" | "en-to-zh";

export interface TranslateResumeOptions {
  resume: Resume;
  direction: TranslationDirection;
  /** 可选：目标岗位名称，辅助行业术语对齐 */
  targetRole?: string;
  /** 输出语言形态：默认 zh-to-en 输出 "en"，en-to-zh 输出 "zh"，也可选择 "bilingual" 双语对照 */
  outputLanguage?: ResumeLanguage;
  signal?: AbortSignal;
}

export interface TranslatedResumeDraft {
  direction: TranslationDirection;
  targetLanguage: ResumeLanguage;
  /** 有密钥时返回可直接保存/切换的新 Resume 副本；无密钥时为 null */
  translatedResume: Resume | null;
  previewText: string;
  /** 一键复制到外部对话模型使用的脱敏翻译提示词 */
  promptToCopy: string;
  isPreview: boolean;
  modeLabel: string;
  /** 发送前被自动脱敏保护并在本地原样还原的隐私项数量 */
  redactedCount: number;
  warnings: string[];
}

interface TranslatablePayload {
  basics: {
    label: string;
    location: string;
    status: string;
    summary: string;
  };
  sections: Array<{
    sectionId: string;
    title: string;
    items: Array<{
      itemId: string;
      heading: string;
      subheading: string;
      major: string;
      degree: string;
      text: string;
    }>;
  }>;
}

function collectSensitiveValuesForTranslation(resume: Resume): string[] {
  const b = resume.basics;
  const values: string[] = [];
  if (b.name?.trim()) values.push(b.name.trim());
  if (b.email?.trim()) values.push(b.email.trim());
  if (b.phone?.trim()) values.push(b.phone.trim());
  if (b.birthDate?.trim()) values.push(b.birthDate.trim());
  if (b.url?.trim()) values.push(b.url.trim());
  for (const field of b.customFields ?? []) {
    if (/微信|wechat|wx|qq|电话|手机|phone|tel|邮箱|email|mail|身份证|证件|住址|地址|生日|birth/i.test(field.label) && field.value?.trim()) {
      values.push(field.value.trim());
    }
  }
  return values;
}

function buildTranslatablePayload(resume: Resume): TranslatablePayload {
  return {
    basics: {
      label: resume.basics.label || "",
      location: resume.basics.location || "",
      status: resume.basics.status || "",
      summary: htmlToText(resume.basics.summary || ""),
    },
    sections: resume.sections
      .filter((section) => section.visible ?? true)
      .map((section) => ({
        sectionId: section.id,
        title: section.title,
        items: section.items
          .filter((item) => item.visible ?? true)
          .map((item) => ({
            itemId: item.id,
            heading: item.heading ?? "",
            subheading: item.subheading ?? "",
            major: item.major ?? "",
            degree: item.degree ?? "",
            text: htmlToText(item.text || ""),
          })),
      })),
  };
}

/** 构建经 PII 脱敏的简历中英翻译提示词（可无密钥一键复制） */
export function buildResumeTranslationPrompt(
  options: Omit<TranslateResumeOptions, "signal">
): {
  prompt: string;
  redactedCount: number;
  restore: (text: string) => string;
} {
  const { resume, direction, targetRole } = options;
  const payload = buildTranslatablePayload(resume);
  const secrets = collectSensitiveValuesForTranslation(resume);
  const { redactedText, count, restore } = redactPiiText(
    JSON.stringify(payload, null, 2),
    secrets
  );
  const directionText =
    direction === "zh-to-en"
      ? "将下方中文简历内容翻译为地道、专业、适合简历自动筛选系统（ATS）与外企招聘方阅读的英文简历"
      : "将下方英文简历内容翻译为简洁、专业、符合中文招聘阅读习惯的中文简历";
  const styleRule =
    direction === "zh-to-en"
      ? "- 经历正文使用具体动作动词过去式（在职经历用现在式）和标准英文简历分点（每行以 - 开头），避免中式直译。"
      : "- 经历正文采用专业简洁的中文动宾表达，保留通用英文技术专有名词（如 React、TypeScript、Kubernetes）。";

  const roleHint = targetRole?.trim()
    ? `目标岗位术语参考：${redactPiiText(targetRole.trim(), secrets).redactedText}`
    : "";

  const prompt = [
    `${directionText}。`,
    roleHint,
    "",
    "翻译硬约束：",
    styleRule,
    "- 严禁新增或篡改数字、时间、比例、职责范围或未出现的技能。",
    "- 保留原文中的所有 sectionId、itemId 以及 [隐私信息_N] / [电话_N] / [邮箱_N] 等脱敏占位符，不可删除或改写占位符。",
    "- 保持与输入完全一致的 JSON 结构返回，不要附加额外解释。",
    "",
    "=== 待翻译简历 JSON（姓名与联系方式已在本地隔离） ===",
    redactedText,
  ]
    .filter((line) => line !== undefined)
    .join("\n");

  return { prompt, redactedCount: count, restore };
}

function mergeBilingualField(original: string, translated: string): string {
  const a = original.trim();
  const b = translated.trim();
  if (!b) return a;
  if (!a || a.toLowerCase() === b.toLowerCase()) return b;
  return `${a} / ${b}`;
}

function applyTranslationToResume(
  source: Resume,
  translated: Partial<TranslatablePayload>,
  direction: TranslationDirection,
  targetLanguage: ResumeLanguage
): { resume: Resume; previewLines: string[] } {
  const normalized = migrateResume(source);
  const cloned: Resume =
    typeof structuredClone === "function"
      ? structuredClone(normalized)
      : (JSON.parse(JSON.stringify(normalized)) as Resume);

  const bilingual = targetLanguage === "bilingual";
  const previewLines: string[] = [];

  const tb = translated.basics;
  if (tb && typeof tb === "object") {
    if (typeof tb.label === "string" && tb.label.trim()) {
      cloned.basics.label = bilingual
        ? mergeBilingualField(cloned.basics.label, tb.label)
        : tb.label.trim();
      previewLines.push(`求职意向：${cloned.basics.label}`);
    }
    if (typeof tb.location === "string" && tb.location.trim()) {
      cloned.basics.location = bilingual
        ? mergeBilingualField(cloned.basics.location, tb.location)
        : tb.location.trim();
    }
    if (typeof tb.status === "string" && tb.status.trim()) {
      cloned.basics.status = bilingual
        ? mergeBilingualField(cloned.basics.status, tb.status)
        : tb.status.trim();
    }
    if (typeof tb.summary === "string" && tb.summary.trim()) {
      const origSummary = htmlToText(cloned.basics.summary || "").trim();
      cloned.basics.summary = bilingual && origSummary
        ? `${origSummary}\n${tb.summary.trim()}`
        : tb.summary.trim();
      previewLines.push(`个人简介：${tb.summary.trim()}`);
    }
  }

  const sectionMap = new Map(
    (Array.isArray(translated.sections) ? translated.sections : [])
      .filter((s) => s && typeof s === "object" && typeof s.sectionId === "string")
      .map((s) => [s.sectionId, s])
  );

  cloned.sections = cloned.sections.map((section) => {
    const ts = sectionMap.get(section.id);
    if (!ts) return section;
    const nextTitle =
      typeof ts.title === "string" && ts.title.trim()
        ? bilingual
          ? mergeBilingualField(section.title, ts.title)
          : ts.title.trim()
        : section.title;
    previewLines.push(`\n【${nextTitle}】`);

    const itemMap = new Map(
      (Array.isArray(ts.items) ? ts.items : [])
        .filter((it) => it && typeof it === "object" && typeof it.itemId === "string")
        .map((it) => [it.itemId, it])
    );

    const nextItems = section.items.map((item) => {
      const ti = itemMap.get(item.id);
      if (!ti) return item;
      const pick = (orig: string | undefined, next: unknown): string | undefined => {
        if (typeof next !== "string" || !next.trim()) return orig;
        return bilingual ? mergeBilingualField(orig ?? "", next) : next.trim();
      };
      const nextHeading = pick(item.heading, ti.heading);
      const nextSubheading = pick(item.subheading, ti.subheading);
      const nextMajor = pick(item.major, ti.major);
      const nextDegree = pick(item.degree, ti.degree);
      let nextText = item.text;
      if (typeof ti.text === "string" && ti.text.trim()) {
        const translatedHtml = rewriteStructuredHtmlForItem(ti.text.trim());
        nextText = bilingual && item.text.trim() ? `${item.text}${translatedHtml}` : translatedHtml;
        previewLines.push(`- ${nextHeading || nextSubheading || "条目"}：${ti.text.trim()}`);
      }
      return {
        ...item,
        heading: nextHeading,
        subheading: nextSubheading,
        major: nextMajor,
        degree: nextDegree,
        text: nextText,
      };
    });

    return {
      ...section,
      title: nextTitle,
      items: nextItems,
    };
  });

  const tsNow = nowIso();
  const langSuffix =
    targetLanguage === "bilingual"
      ? "中英双语版"
      : direction === "zh-to-en"
        ? "英文版"
        : "中文版";
  const nextMeta = {
    ...cloned.meta,
    title: `${resumeDisplayName(normalized)}（${langSuffix}）`,
    createdAt: tsNow,
    updatedAt: tsNow,
    version: 1,
  };
  delete nextMeta.isSample;

  const translatedResume: Resume = {
    ...cloned,
    id: createId(),
    parentId: normalized.id,
    language: targetLanguage,
    meta: nextMeta,
  };

  return { resume: translatedResume, previewLines };
}

/**
 * 中英双语简历翻译：
 * - 无个人 API 密钥：不调用模型、不伪造译文，返回一键复制的脱敏翻译提示词；
 * - 有个人 API 密钥：经 PII 脱敏通道调用模型，在本地还原隐私信息并产出独立 Resume 副本。
 */
export async function translateResumeBilingual(
  options: TranslateResumeOptions
): Promise<TranslatedResumeDraft> {
  const targetLanguage: ResumeLanguage =
    options.outputLanguage ?? (options.direction === "zh-to-en" ? "en" : "zh");
  const { prompt, redactedCount, restore } = buildResumeTranslationPrompt(options);

  if (!hasActiveByokConfig()) {
    return {
      direction: options.direction,
      targetLanguage,
      translatedResume: null,
      previewText:
        "当前未配置个人 API 密钥，未调用模型翻译。你可以复制下方已脱敏的翻译提示词到外部对话模型使用，或配置个人 API 密钥后直接生成双语简历副本。",
      promptToCopy: prompt,
      isPreview: true,
      modeLabel: PREVIEW_MODE_LABEL,
      redactedCount,
      warnings: [],
    };
  }

  const config = currentConfig();
  const purpose =
    options.direction === "zh-to-en" ? "中英双语翻译（中译英）" : "中英双语翻译（英译中）";

  return callModelJson(
    {
      config,
      maxTokens: 4000,
      temperature: 0.2,
      signal: options.signal,
      purpose,
      system:
        "你是专业双语简历译者。严格保持原文事实、数据与 JSON ID 结构，不得虚构内容，不得修改脱敏占位符。",
      prompt,
    },
    (raw) => {
      const parsed = extractJson<Partial<TranslatablePayload>>(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new ModelError("parse", "模型返回的翻译结果不完整，请重试");
      }
      const restored = restorePiiInValue(parsed, restore);
      const { resume: translatedResume, previewLines } = applyTranslationToResume(
        options.resume,
        restored,
        options.direction,
        targetLanguage
      );
      const previewText = previewLines.join("\n").trim();
      const warnings = checkCopyFaithfulness(previewText, options.resume);
      if (
        options.direction === "zh-to-en" &&
        /[\u4e00-\u9fff]/.test(options.resume.basics.name || "")
      ) {
        warnings.push("姓名与联系方式已在本机隔离未发往模型，投递英文岗位前可按需在基本信息中补充英文名或拼音。");
      }
      return {
        direction: options.direction,
        targetLanguage,
        translatedResume,
        previewText,
        promptToCopy: prompt,
        isPreview: false,
        modeLabel: `真实模型 · ${config.model}`,
        redactedCount,
        warnings,
      };
    }
  );
}
