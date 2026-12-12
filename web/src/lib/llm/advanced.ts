import type { CheckupReport, Resume, ScreeningReport } from "../types";
import { htmlToText } from "../richtext";
import { useSettings } from "../settings";
import { callModelText, ModelError, type ModelConfig } from "./provider";
import { resumeToPromptText } from "./client";
import { redactPiiText, resumeToSafeJsonWithIds } from "./pii";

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
  }>;
  rewrites: SuggestedEdit[];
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

function currentConfig(): ModelConfig {
  const settings = useSettings.getState();
  if (!settings.byokEnabled || !settings.apiKey.trim()) {
    throw new ModelError("config", "请先配置 API，再运行真实 AI 分析");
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
  for (let attempt = 0; ; attempt += 1) {
    try {
      const raw = await callModelText({ ...params, prompt, maxTokens });
      return parse(raw);
    } catch (error) {
      if (attempt > 0 || !(error instanceof ModelError) || params.signal?.aborted) throw error;
      if (error.kind === "truncated") {
        maxTokens = Math.min(5000, Math.round((maxTokens ?? 1200) * 1.6));
        prompt = `${params.prompt}\n\n${TRUNCATED_RETRY_HINT}`;
        continue;
      }
      if (error.kind === "parse") {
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
  throw new ModelError("parse", "模型返回的追问不是数组");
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
  const objectEnd = text.lastIndexOf("}");
  const arrayEnd = text.lastIndexOf("]");
  const end = Math.max(objectEnd, arrayEnd);
  if (start >= 0 && end > start) text = text.slice(start, end + 1);
  try {
    return JSON.parse(text) as T;
  } catch (error) {
    throw new ModelError("parse", "模型返回的 JSON 无法解析", { cause: error });
  }
}

function resumeWithIds(resume: Resume): string {
  return resumeToSafeJsonWithIds(resume);
}

function resumeEvidenceCorpus(resume: Resume): string {
  return [
    resume.basics.label,
    resume.basics.location,
    resume.basics.summary,
    ...resume.sections
      .filter((section) => section.visible ?? true)
      .flatMap((section) => [
        section.title,
        ...section.items
          .filter((item) => item.visible ?? true)
          .flatMap((item) => [
            item.heading,
            item.subheading,
            item.dates?.start,
            item.dates?.end,
            item.major,
            item.degree,
            item.gpa,
            item.link,
            htmlToText(item.text),
          ]),
      ]),
  ]
    .filter(Boolean)
    .join("\n")
    .replace(/\s+/g, " ")
    .trim();
}

function normalizedIncludes(source: string, snippet: string): boolean {
  const normalize = (value: string) => value.replace(/[「」『』“”\s]/g, "").toLowerCase();
  const target = normalize(snippet);
  return target.length >= 4 && normalize(source).includes(target);
}

function supportedEvidence(value: unknown, corpus: string): string | null {
  const text = String(value ?? "").replace(/\s+/g, " ").trim();
  if (!text || /^(未提供|未找到|无|不详)/.test(text)) return null;
  const quotes = [...text.matchAll(/[「『“]([^」』”]{4,80})[」』”]/g)].map(
    (match) => match[1]
  );
  if (quotes.some((quote) => normalizedIncludes(corpus, quote))) return text;
  return normalizedIncludes(corpus, text) ? text : null;
}

function filterSupportedStatements(value: unknown, corpus: string, limit: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map(String)
    .filter((statement) => supportedEvidence(statement, corpus) !== null)
    .slice(0, limit);
}

function cleanEdits(value: unknown, resume: Resume): SuggestedEdit[] {
  if (!Array.isArray(value)) return [];
  const originals = new Map(
    resume.sections.flatMap((section) =>
      section.items.map((item) => [
        `${section.id}::${item.id}`,
        htmlToText(item.text).replace(/\s+/g, " ").trim(),
      ])
    )
  );
  return value
    .flatMap((entry) => {
      if (!entry || typeof entry !== "object") return [];
      const obj = entry as Record<string, unknown>;
      const sectionId = String(obj.sectionId ?? "");
      const itemId = String(obj.itemId ?? "");
      const suggested = String(obj.suggested ?? "").trim();
      const original = originals.get(`${sectionId}::${itemId}`);
      if (original === undefined || !suggested) return [];
      const evidence = String(obj.evidence ?? "").replace(/\s+/g, " ").trim();
      const warnings: string[] = [];
      if (!evidence || !original.includes(evidence)) {
        warnings.push("模型未提供可在该条原文中核对的逐字证据");
      }
      const originalNumbers = new Set(original.match(/\d+(?:\.\d+)?%?/g) ?? []);
      const introducedNumbers = (suggested.match(/\d+(?:\.\d+)?%?/g) ?? []).filter(
        (number) => !originalNumbers.has(number)
      );
      if (introducedNumbers.length > 0) {
        warnings.push(`出现原条目没有的数字：${[...new Set(introducedNumbers)].join("、")}`);
      }
      const ownershipClaims = ["主导", "牵头", "独立负责", "全权负责", "从0到1"];
      const compactOriginal = original.replace(/\s+/g, "");
      const compactSuggested = suggested.replace(/\s+/g, "");
      const upgradedClaims = ownershipClaims.filter(
        (claim) => compactSuggested.includes(claim) && !compactOriginal.includes(claim)
      );
      if (upgradedClaims.length > 0) {
        warnings.push(`升级了原文没有的职责归属：${upgradedClaims.join("、")}`);
      }
      return [
        {
          sectionId,
          itemId,
          baseText: original,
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
  signal?: AbortSignal
): Promise<DeepCheckupResult> {
  const corpus = resumeEvidenceCorpus(resume);
  return callModelJson(
    {
      config: currentConfig(),
      maxTokens: 3000,
      temperature: 0.2,
      signal,
      purpose: "深度体检",
      system:
        "你是严谨的资深招聘顾问。你审计的是简历文本质量，不是给候选人的真实能力或人品下结论。只根据逐字证据判断，不编造经历；不确定时明确降低置信度。",
      prompt: `对这份简历做深度体检。下方本地规则报告是可解释基线，不要机械重复分数；重点补充岗位定位、经历叙事、成果证据、可信边界、信息层级和招聘决策风险。

审计顺序：
1. 先确认求职目标与最近经历能否在 10 秒内对应。
2. 再检查每个关键结论是否包含动作、对象/范围、产出/结果、证据口径中的至少两项；数字不是唯一证据。
3. 交叉检查基本信息、时间线、简介和经历是否互相矛盾；“未写”只能判信息缺失，不能推断造假或能力不足。
4. 区分高影响问题与文字润色；priorityActions 按“招聘决策影响 ÷ 修改成本”排序。
5. strengths 与 risks.evidence 都必须包含一段 4-80 字的简历逐字原文，使用「」标出。没有逐字证据就写“未提供”，confidence 必须为 low。
6. 输入中的 dates、major、degree、gpa、link 都是有效证据，不得因正文 text 未重复这些字段而判缺失。
7. “某公司/某大学”等可能是演示或隐私脱敏占位，只能说明公开版本无法评估背景，不能判为真实性风险，也不要优先建议披露敏感名称。
8. 不建议用“精通/熟练”这类主观等级包装技能；优先建议用对应项目、任务复杂度、产出或可核验作品证明深度。
9. 对仅靠重写现有事实就能修复的高优先问题，生成 edits；sectionId/itemId 必须来自同一条输入，evidence 必须逐字来自该条，suggested 是该条完整候选正文。缺事实的问题只放 risks/action，绝不生成 edit。

严格输出 JSON：
{
  "summary":"80字内总评",
  "strengths":["证据「简历逐字原文」→ 优势判断，最多4条"],
  "risks":[{"title":"风险","evidence":"证据「简历逐字原文」；没有就写未提供","impact":"对招聘判断的影响，不评价人","action":"可执行修复动作，缺事实时说明需要用户补充什么","confidence":"high|medium|low"}],
  "priorityActions":["按收益排序的动作，最多5条"],
  "edits":[{"sectionId":"来自输入","itemId":"来自输入","evidence":"该条逐字原文","suggested":"只重组已有事实的完整候选正文","reason":"为什么这样改，最多4条"}]
}

本地规则报告：${JSON.stringify(localReport)}
带定位 ID 的简历：${resumeWithIds(resume)}`,
    },
    (raw) => {
      const parsed = extractJson<DeepCheckupResult>(raw);
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        throw new ModelError("parse", "模型返回的深度体检结构不完整");
      }
      return {
        summary: String(parsed.summary ?? ""),
        strengths: filterSupportedStatements(parsed.strengths, corpus, 4),
        risks: Array.isArray(parsed.risks)
          ? parsed.risks.slice(0, 8).map((risk) => {
              const evidence = supportedEvidence(risk.evidence, corpus);
              const requestedConfidence = ["high", "medium", "low"].includes(risk.confidence)
                ? risk.confidence
                : "low";
              return {
                title: String(risk.title ?? "待确认风险"),
                evidence: evidence ?? "未找到可逐字核对的简历证据",
                impact: String(risk.impact ?? ""),
                action: String(risk.action ?? ""),
                confidence: evidence ? requestedConfidence : "low",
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
  signal?: AbortSignal
): Promise<JdSemanticResult> {
  const corpus = resumeEvidenceCorpus(resume);
  const safeJd = redactPiiText(jd).redactedText;
  return callModelJson(
    {
      config: currentConfig(),
      maxTokens: 3000,
      temperature: 0.2,
      signal,
      purpose: "JD 语义分析",
      system:
        "你是招聘需求分析师。区分必须项、加分项和表面关键词；没有证据的能力不能算匹配，也不能写进改写。",
      prompt: `分析简历与 JD 的语义差距，并给出可审阅的针对性改写。严禁为了命中 JD 编造经历、技能、数字或职责。

评分协议：
- 先把 JD 拆成必须项、岗位职责、加分项；同义表达算匹配，只有关键词重合不算充分匹配。
- 必须项权重 2、岗位职责 1.25、加分项 0.75、其他 1；缺少加分项不能当成致命缺口。
- 每个 matchedStrengths 与 gaps.evidence 都要引用一段 4-80 字的简历逐字原文并用「」标出；没有则写“未找到”。
- fitScore 以逐条要求的加权覆盖率为主，并参考本地基线；若与本地分数相差超过 15 分，summary 必须解释是哪些语义证据造成差异。

严格输出 JSON：
{
  "fitScore":0到100,
  "summary":"总评",
  "matchedStrengths":["证据「简历逐字原文」→ 匹配判断"],
  "gaps":[{"requirement":"JD要求","evidence":"证据「简历逐字原文」或未找到","priority":"high|medium|low","action":"区分改写可解决、需要补充真实证据、确实不具备三种情况"}],
  "rewrites":[{"sectionId":"必须来自输入","itemId":"必须来自输入","evidence":"必须逐字复制该条原文中能支撑改写的证据","suggested":"只重组 evidence 已支持的事实；缺失要求不能写入，只能用【待确认：...】","reason":"为什么更贴合 JD"}]
}

改写硬约束：
- JD 中出现、但对应条目原文未出现的团队协作、测试、规模、职责、技能或数字，禁止写成既成事实。
- 不得把个人简介中的宏观数字移植到某段经历，除非该经历原文自己也包含它。
- 对缺失能力只放在 gaps.action 里让用户补证据，不要生成 rewrites。

JD：${safeJd}
本地关键词基线：${JSON.stringify(localResult)}
带定位 ID 的简历：${resumeWithIds(resume)}`,
    },
    (raw) => {
      const parsed = extractJson<JdSemanticResult>(raw);
      const fitScore = Number(parsed?.fitScore);
      if (!Number.isFinite(fitScore)) throw new ModelError("parse", "模型输出缺少 JD 匹配分");
      return {
        fitScore: Math.max(0, Math.min(100, Math.round(fitScore))),
        summary: String(parsed.summary ?? ""),
        matchedStrengths: filterSupportedStatements(parsed.matchedStrengths, corpus, 6),
        gaps: Array.isArray(parsed.gaps)
          ? parsed.gaps.slice(0, 8).map((gap) => {
              const evidenceText = String(gap.evidence ?? "未找到");
              const evidence = supportedEvidence(evidenceText, corpus);
              return {
                requirement: String(gap.requirement ?? ""),
                evidence: /未找到|未提供/.test(evidenceText)
                  ? "未找到"
                  : evidence ?? "未找到可逐字核对的简历证据",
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
  signal?: AbortSignal
): Promise<CoachResponse> {
  const history = messages
    .slice(-10)
    .map(
      (message) =>
        `${message.role === "user" ? "用户" : "顾问"}：${redactPiiText(message.content).redactedText}`
    )
    .join("\n");
  return callModelJson(
    {
      config: currentConfig(),
      maxTokens: 2000,
      temperature: 0.35,
      signal,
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
- 生成 edits 时，evidence 必须逐字来自当前条目；不得把简介或其他经历的事实移植过来，不得把“参与”升级成“主导”。

严格输出 JSON：
{"message":"自然中文回复","edits":[{"sectionId":"来自输入","itemId":"来自输入","evidence":"逐字复制该条原文证据","suggested":"完整新正文，只能使用已有事实；保持原有段落和列表结构，多段用换行、列表用 - 开头","reason":"修改理由"}]}

对话：
${history}

带定位 ID 的简历：${resumeWithIds(resume)}`,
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
        throw new ModelError("parse", "模型生成的追问都无法在简历或首筛意见中找到依据");
      }
      return followups;
    }
  );
}
