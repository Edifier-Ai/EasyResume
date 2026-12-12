import { create } from "zustand";
import { toast } from "sonner";
import type { Resume, ScreeningReport, ScreeningResult } from "./types";
import { AGENTS } from "./agents";
import {
  callByok,
  resumeToPromptText,
  LlmError,
  type RoastLevel,
} from "./llm/client";
import { generateDemoResult } from "./llm/demo";
import { hashResumeContent, createId } from "./schema";
import { listReportsForResume, saveReport } from "./db";
import { useSettings, type Provider } from "./settings";
import { recordLastAiRequest } from "./privacy";
import {
  ScreeningRunCoordinator,
  screeningReportMatchesResume,
  type ScreeningRunToken,
} from "./screening-run";

export type AgentSlot =
  | { state: "pending" }
  | { state: "done"; result: ScreeningResult }
  | { state: "error"; message: string; needsSettings?: boolean };

/**
 * S4-2 逐个出场：当前结果 vs 上一次（同简历、不同一份报告）的趋势对比。
 * 全部为派生数据，不落库——历史报告本身已在 IndexedDB。
 */
export interface ScreeningTrend {
  /** 上一次报告的通过人数 */
  prevPassCount: number;
  /** 上一次报告的均分 */
  prevAvg: number;
  /** 本次通过人数 - 上次（可正可负） */
  passDelta: number;
  /** 本次均分 - 上次 */
  avgDelta: number;
  /** 上一次报告时间（展示用） */
  prevCreatedAt: string;
}

/** 从报告算通过数/均分（空结果安全） */
function summarizeReport(report: ScreeningReport): { pass: number; avg: number } {
  const n = report.results.length;
  if (n === 0) return { pass: 0, avg: 0 };
  const pass = report.results.filter((r) => r.passed).length;
  const avg = Math.round(
    report.results.reduce((a, r) => a + r.firstImpressionScore, 0) / n
  );
  return { pass, avg };
}

/** 本次报告 vs 历史上一份报告，得出趋势；无历史返回 null */
export function computeTrend(
  current: ScreeningReport,
  previous: ScreeningReport | null | undefined
): ScreeningTrend | null {
  if (!previous || previous.id === current.id) return null;
  const cur = summarizeReport(current);
  const prev = summarizeReport(previous);
  if (previous.results.length === 0) return null;
  return {
    prevPassCount: prev.pass,
    prevAvg: prev.avg,
    passDelta: cur.pass - prev.pass,
    avgDelta: cur.avg - prev.avg,
    prevCreatedAt: previous.createdAt,
  };
}

interface ScreeningState {
  status: "idle" | "running" | "done" | "error";
  slots: Record<string, AgentSlot>;
  report: ScreeningReport | null;
  isDemo: boolean;
  /** F2-1 缓存透明化：当前结果是否复用缓存、复用的是哪一份 */
  fromCache: boolean;
  cachedAt: string | null;
  error: string | null;
  /** F4-3：错误附带动作——settings = 引导去设置页检查 Key */
  errorAction: "settings" | null;
  activeResumeId: string | null;
  /** S4-2：同简历上一份报告（不含当前这份），用于结果页趋势对比 */
  previousReport: ScreeningReport | null;
  /** 单人重试并发锁：非空时禁用其他失败项的并发重试 */
  retryingAgentId: string | null;

  startScreening: (resume: Resume, opts?: { force?: boolean }) => Promise<void>;
  /** F4-2：单 Agent 重试，成功后合并更新已落库报告 */
  retryAgent: (agentId: string) => Promise<void>;
  loadHistory: (report: ScreeningReport, opts?: { fromCache?: boolean }) => void;
  reset: () => void;
}

/**
 * E3.2 完整性门槛：基本信息（姓名）+ 至少 1 条有内容的经历。
 * S4-3：文案带陪练语境，不做表单校验腔。
 */
export function isResumeReadyForScreening(resume: Resume): {
  ready: boolean;
  reason?: string;
} {
  if (!resume.basics.name?.trim()) {
    return { ready: false, reason: "HR 们连你名字都还没看到——先填上姓名" };
  }
  const hasExperience = resume.sections.some(
    (s) =>
      (s.type === "work" || s.type === "project" || s.type === "education") &&
      s.items.some((i) => i.text.trim().length > 0 || i.heading?.trim())
  );
  if (!hasExperience) {
    return {
      ready: false,
      reason: "再给一段经历（工作 / 项目 / 教育），他们就有得看了",
    };
  }
  return { ready: true };
}

/** F1-2 / F2-2：报告不属于当前简历，或内容哈希不一致 = 已过期（改完再战） */
export function isReportStale(
  report: ScreeningReport | null | undefined,
  resume: Resume
): boolean {
  if (!report) return false;
  return !screeningReportMatchesResume(
    report,
    resume.id,
    hashResumeContent(resume)
  );
}

/** S3-4：首筛入口小字预告当前模式（BYOK 真实评估 / 可能演示） */
export function describeScreeningMode(): string {
  const s = useSettings.getState();
  const byok = s.byokEnabled && s.apiKey.trim().length > 0;
  return byok
    ? `真实模型评估 · ${s.model}`
    : "未配置 API · 仅展示功能效果，不分析当前简历";
}

// ---------------------------------------------------------------------------
// 单次运行上下文（retryAgent 复用）
// ---------------------------------------------------------------------------

interface RunCtx {
  token: ScreeningRunToken;
  resume: Resume;
  resumeText: string;
  resumeHash: string;
  useByok: boolean;
  provider: Provider;
  apiKey: string;
  baseUrl: string;
  model: string;
  roastLevel: RoastLevel;
  /** 是否有 Agent 走过演示兜底（决定 report.isDemo） */
  demoUsed: boolean;
}

const runCoordinator = new ScreeningRunCoordinator();
let runCtx: RunCtx | null = null;

function isCurrentRun(ctx: RunCtx): boolean {
  return runCtx === ctx && runCoordinator.isCurrent(ctx.token);
}

function abortCurrentRun(): RunCtx | null {
  const ctx = runCtx;
  if (!ctx) return null;
  runCoordinator.cancel(ctx.token);
  runCtx = null;
  return ctx;
}

/** F8-6 / F4-3：错误先判 navigator.onLine，再按 kind/status 翻译成人话 */
function humanizeError(
  err: unknown,
  useByok: boolean
): { message: string; needsSettings: boolean } {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return {
      message: "网络好像断了——编辑和体检照常，首筛需要联网，连上后再试",
      needsSettings: false,
    };
  }
  if (err instanceof LlmError) {
    if (err.kind === "network") {
      return { message: "网络不通，请求没发出去，检查连接后重试", needsSettings: false };
    }
    if (err.kind === "parse") {
      return { message: "模型输出没通过校验（格式或引用对不上原文），请重试", needsSettings: false };
    }
    if (err.kind === "refusal") {
      return { message: "模型拒绝回答这次请求，可换个模型再试", needsSettings: false };
    }
    if (err.kind === "http") {
      const s = err.status ?? 0;
      if ((s === 401 || s === 403) && useByok) {
        return { message: "Key 无效或已过期，请到设置检查一下", needsSettings: true };
      }
      if ((s === 400 || s === 404) && useByok) {
        return {
          message: `模型服务拒绝了请求（HTTP ${s}），多半是模型名称写错或该 Key 无权使用此模型，请到设置检查`,
          needsSettings: true,
        };
      }
      if (s === 429) {
        return { message: "触发限流了，稍等一会儿再试", needsSettings: false };
      }
      if (s >= 500) {
        return { message: "服务暂时不可用，稍后再试", needsSettings: false };
      }
      return { message: `请求被拒绝（HTTP ${s}），稍后再试`, needsSettings: false };
    }
  }
  return { message: "这次调用失败了，请重试", needsSettings: false };
}

/**
 * S4-2 逐个出场：给每位 Agent 一个「最早亮相时刻」。
 * 真实调用慢于此时刻 → 一 resolve 立刻显示（先到先显）；
 * 演示/快速代理瞬间返回 → 也按节奏逐个 reveal，保证等待体验。
 * 节拍：首位 1.2s 起，之后每位间隔 ~1.1s + 人格抖动（<0.5s），
 * 5 位全部亮相约 5.5s，不会拖慢真实 10-30s 的 LLM 调用。
 */
const REVEAL_BASE_MS = 1200;
const REVEAL_STEP_MS = 1100;

function earliestRevealAt(agentId: string): number {
  const idx = Math.max(0, AGENTS.findIndex((a) => a.id === agentId));
  const jitter = (agentId.charCodeAt(0) + agentId.length) % 500;
  return REVEAL_BASE_MS + idx * REVEAL_STEP_MS + jitter;
}

function sleep(ms: number, signal: AbortSignal): Promise<void> {
  if (signal.aborted) return Promise.reject(signal.reason);
  return new Promise((resolve, reject) => {
    const timer = globalThis.setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      globalThis.clearTimeout(timer);
      reject(signal.reason);
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

/** 单 Agent 执行：有 Key 真实调用；无 Key 只生成明确标注的功能预览。 */
async function runAgentAt(
  ctx: RunCtx,
  agentId: string,
  runStartedAt: number,
  options?: { skipRevealDelay?: boolean }
): Promise<ScreeningResult | null> {
  const agent = AGENTS.find((a) => a.id === agentId);
  if (!agent || !isCurrentRun(ctx)) return null;
  try {
    let result: ScreeningResult;
    if (ctx.useByok) {
      result = await callByok(
        ctx.provider,
        ctx.apiKey,
        agent,
        ctx.resumeText,
        ctx.roastLevel,
        { baseUrl: ctx.baseUrl, model: ctx.model },
        ctx.token.controller.signal
      );
    } else {
      ctx.demoUsed = true;
      result = generateDemoResult(agent, ctx.resume, ctx.roastLevel);
    }
    if (!options?.skipRevealDelay) {
      const wait = runStartedAt + earliestRevealAt(agentId) - Date.now();
      if (wait > 0) await sleep(wait, ctx.token.controller.signal);
    }
    if (!isCurrentRun(ctx)) return null;
    useScreening.setState((s) => ({
      slots: { ...s.slots, [agentId]: { state: "done", result } },
    }));
    return result;
  } catch (err) {
    if (!isCurrentRun(ctx) || ctx.token.controller.signal.aborted) return null;
    const human = humanizeError(err, ctx.useByok);
    useScreening.setState((s) => ({
      slots: {
        ...s.slots,
        [agentId]: {
          state: "error",
          message: human.message,
          needsSettings: human.needsSettings || undefined,
        },
      },
    }));
    return null;
  }
}

/** 可审计：真实调用已由 provider.ts 逐次写入检查器，这里仅补记离线演示模式 */
function recordDemoAuditIfNeeded(ctx: RunCtx, agentCount: number) {
  if (ctx.useByok) return;
  recordLastAiRequest({
    at: new Date().toISOString(),
    mode: "demo",
    purpose: "首筛效果预览（本地演示）",
    agentCount,
    sentContent: "（演示模式：未向任何模型服务发送简历内容）",
  });
}

/** 受控并发执行器：真实首筛限制为 2 路并发，避免低配额 API Key 瞬间 5 路并发触发 429 限流 */
async function runWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const runWorker = async () => {
    while (true) {
      const idx = cursor;
      cursor += 1;
      if (idx >= items.length) return;
      results[idx] = await worker(items[idx]);
    }
  };
  const workers = Array.from({ length: Math.min(limit, items.length) }, () => runWorker());
  await Promise.all(workers);
  return results;
}

/** 从当前 slots 收集所有已完成结果（按 AGENTS 顺序） */
function collectDoneResults(slots: Record<string, AgentSlot>): ScreeningResult[] {
  return AGENTS.flatMap((a) => {
    const slot = slots[a.id];
    return slot?.state === "done" ? [slot.result] : [];
  });
}

function anySlotNeedsSettings(slots: Record<string, AgentSlot>): boolean {
  return AGENTS.some((a) => {
    const slot = slots[a.id];
    return slot?.state === "error" && slot.needsSettings;
  });
}

/**
 * 落库（新建或合并更新）：重试成功后沿用原 report.id/createdAt 覆盖写，
 * 保证历史与分享口径一致（F4-2）。存储失败不阻塞结果展示。
 */
async function persistReport(
  ctx: RunCtx,
  results: ScreeningResult[],
  previous: ScreeningReport | null
): Promise<ScreeningReport | null> {
  if (!isCurrentRun(ctx)) return null;
  const prev = previous?.resumeId === ctx.resume.id ? previous : null;
  const report: ScreeningReport = {
    id: prev?.id ?? createId(),
    resumeId: ctx.resume.id,
    resumeVersionHash: ctx.resumeHash,
    results,
    createdAt: prev?.createdAt ?? new Date().toISOString(),
    isDemo: ctx.demoUsed || (prev?.isDemo ?? false),
    roastLevel: ctx.roastLevel,
    model: ctx.useByok ? ctx.model : undefined,
  };
  if (!ctx.demoUsed) {
    if (!isCurrentRun(ctx)) return null;
    try {
      const committed = await saveReport(report, () => isCurrentRun(ctx));
      if (!committed) return null;
    } catch (err) {
      if (!isCurrentRun(ctx)) return null;
      console.warn("[screening] 报告本地保存失败", err);
      toast.error("评估已生成，但本地存储失败——本次结果不会进入历史记录");
    }
  }
  return isCurrentRun(ctx) ? report : null;
}

export const useScreening = create<ScreeningState>()((set, get) => ({
  status: "idle",
  slots: {},
  report: null,
  isDemo: false,
  fromCache: false,
  cachedAt: null,
  error: null,
  errorAction: null,
  activeResumeId: null,
  previousReport: null,
  retryingAgentId: null,

  loadHistory: (report, opts) => {
    abortCurrentRun();
    const slots: Record<string, AgentSlot> = {};
    for (const r of report.results) slots[r.agentId] = { state: "done", result: r };
    set({
      status: "done",
      slots,
      report,
      isDemo: report.isDemo ?? false,
      fromCache: opts?.fromCache ?? false,
      cachedAt: opts?.fromCache ? report.createdAt : null,
      error: null,
      errorAction: null,
      activeResumeId: report.resumeId,
      previousReport: null,
      retryingAgentId: null,
    });
    void refreshPreviousReport(report);
  },

  reset: () => {
    abortCurrentRun();
    set({
      status: "idle",
      slots: {},
      report: null,
      isDemo: false,
      fromCache: false,
      cachedAt: null,
      error: null,
      errorAction: null,
      activeResumeId: null,
      previousReport: null,
      retryingAgentId: null,
    });
  },

  startScreening: async (resume, opts) => {
    if (runCoordinator.hasInFlightFor(resume.id)) return;

    const settings = useSettings.getState();
    const resumeHash = hashResumeContent(resume);

    const gate = isResumeReadyForScreening(resume);
    if (!gate.ready) {
      abortCurrentRun();
      set({
        status: "error",
        slots: {},
        report: null,
        error: gate.reason ?? "简历不完整",
        errorAction: null,
        activeResumeId: resume.id,
        previousReport: null,
        retryingAgentId: null,
      });
      return;
    }

    const useByok = settings.byokEnabled && settings.apiKey.trim().length > 0;
    abortCurrentRun();
    const token = runCoordinator.begin(resume.id, createId());
    const ctx: RunCtx = {
      token,
      resume,
      resumeText: resumeToPromptText(resume),
      resumeHash,
      useByok,
      provider: settings.provider,
      apiKey: settings.apiKey.trim(),
      baseUrl: settings.baseUrl,
      model: settings.model,
      roastLevel: settings.roastLevel,
      demoUsed: !useByok,
    };
    runCtx = ctx;

    const slots: Record<string, AgentSlot> = {};
    for (const agent of AGENTS) slots[agent.id] = { state: "pending" };
    set({
      status: "running",
      slots,
      report: null,
      isDemo: false,
      fromCache: false,
      cachedAt: null,
      error: null,
      errorAction: null,
      activeResumeId: resume.id,
      previousReport: null,
      retryingAgentId: null,
    });

    let priorReports: ScreeningReport[] = [];
    try {
      priorReports = await listReportsForResume(resume.id);
    } catch {
      // 存储暂不可用（DbError）：放弃历史/缓存继续跑，不阻塞首筛
    }
    if (!isCurrentRun(ctx)) return;

    // 首筛结果缓存：必须同时匹配简历哈希、犀利度与模型名（切换参数不复用旧结果）
    if (!opts?.force && useByok) {
      const cached = priorReports.find(
        (p) =>
          !p.isDemo &&
          screeningReportMatchesResume(p, resume.id, resumeHash) &&
          p.roastLevel === ctx.roastLevel &&
          p.model === ctx.model
      );
      if (cached && cached.results.length === AGENTS.length) {
        get().loadHistory(cached, { fromCache: true });
        return;
      }
    }
    const previous = priorReports[0] ?? null;
    if (!isCurrentRun(ctx)) return;
    set({ previousReport: previous });

    // 真实模式受控 2 路并发，演示模式全量按节拍逐个出场
    const runStartedAt = Date.now();
    const concurrency = useByok ? 2 : AGENTS.length;
    const results = await runWithConcurrency(AGENTS, concurrency, (a) =>
      runAgentAt(ctx, a.id, runStartedAt)
    );
    if (!isCurrentRun(ctx)) return;
    recordDemoAuditIfNeeded(ctx, AGENTS.length);

    const okResults = results.filter((r): r is ScreeningResult => Boolean(r));

    if (okResults.length === 0) {
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      const currentSlots = get().slots;
      const firstError = AGENTS.flatMap((a) => {
        const slot = currentSlots[a.id];
        return slot?.state === "error" ? [slot.message] : [];
      })[0];
      if (!isCurrentRun(ctx)) return;
      runCoordinator.finish(ctx.token);
      set({
        status: "error",
        error: offline
          ? "网络好像断了——编辑和体检照常，首筛需要联网，连上后再试"
          : `5 位招聘视角都没连上。${firstError ?? "请检查网络或 API 配置后重试"}`,
        errorAction: anySlotNeedsSettings(currentSlots) ? "settings" : null,
      });
      return;
    }

    const report = await persistReport(ctx, okResults, null);
    if (!report || !isCurrentRun(ctx)) return;
    runCoordinator.finish(ctx.token);
    set({ status: "done", report, isDemo: ctx.demoUsed });
  },

  retryAgent: async (agentId) => {
    const previousCtx = runCtx;
    const st = get();
    if (!previousCtx || previousCtx.token.inFlight || st.retryingAgentId) return;
    const slot = st.slots[agentId];
    if (!slot || slot.state !== "error") return;
    if (st.activeResumeId !== previousCtx.resume.id) return;

    const settings = useSettings.getState();
    const useByok = settings.byokEnabled && settings.apiKey.trim().length > 0;
    const token = runCoordinator.begin(previousCtx.resume.id, createId());
    const ctx: RunCtx = {
      ...previousCtx,
      token,
      useByok,
      provider: settings.provider,
      apiKey: settings.apiKey.trim(),
      baseUrl: settings.baseUrl,
      model: settings.model,
      roastLevel: settings.roastLevel,
      demoUsed: previousCtx.demoUsed || !useByok,
    };
    runCtx = ctx;

    set((s) => ({
      slots: { ...s.slots, [agentId]: { state: "pending" } },
      status: s.status === "error" ? "running" : s.status,
      error: s.status === "error" ? null : s.error,
      errorAction: s.status === "error" ? null : s.errorAction,
      retryingAgentId: agentId,
    }));

    // 单人重试直接返回结果，不再附加最长 6 秒的人为等待
    const result = await runAgentAt(ctx, agentId, Date.now(), { skipRevealDelay: true });
    if (!isCurrentRun(ctx)) return;
    recordDemoAuditIfNeeded(ctx, 1);

    const currentState = get();
    const doneResults = collectDoneResults(currentState.slots);
    if (result && doneResults.length > 0) {
      const report = await persistReport(ctx, doneResults, currentState.report);
      if (!report || !isCurrentRun(ctx)) return;
      runCoordinator.finish(ctx.token);
      set({
        status: "done",
        report,
        isDemo: ctx.demoUsed,
        error: null,
        errorAction: null,
        retryingAgentId: null,
      });
    } else if (currentState.report) {
      runCoordinator.finish(ctx.token);
      set({ status: "done", retryingAgentId: null });
    } else {
      runCoordinator.finish(ctx.token);
      set({
        status: "error",
        error: "重试也没连上——检查下网络或 API Key，再来一次",
        errorAction: anySlotNeedsSettings(currentState.slots) ? "settings" : null,
        retryingAgentId: null,
      });
    }
  },
}));

/**
 * 中止当前首筛/单人重试。
 */
export function cancelScreening(): void {
  const ctx = abortCurrentRun();
  if (!ctx) return;

  const state = useScreening.getState();
  if (state.activeResumeId !== ctx.resume.id) return;

  if (state.report?.resumeId === ctx.resume.id) {
    const slots = { ...state.slots };
    for (const agent of AGENTS) {
      if (slots[agent.id]?.state !== "pending") continue;
      const saved = state.report.results.find((result) => result.agentId === agent.id);
      slots[agent.id] = saved
        ? { state: "done", result: saved }
        : { state: "error", message: "已取消，可再次重试" };
    }
    useScreening.setState({
      status: "done",
      slots,
      error: null,
      errorAction: null,
      retryingAgentId: null,
    });
    return;
  }

  useScreening.setState({
    status: "idle",
    slots: {},
    report: null,
    isDemo: false,
    fromCache: false,
    cachedAt: null,
    error: null,
    errorAction: null,
    activeResumeId: null,
    previousReport: null,
    retryingAgentId: null,
  });
}

/**
 * S4-2：拉取同简历历史里「当前报告之外最新的一份」写入 previousReport。
 * 仅在 store 还没填好或对应不同简历时覆盖；存储失败静默降级为无趋势。
 */
async function refreshPreviousReport(current: ScreeningReport): Promise<void> {
  try {
    const list = await listReportsForResume(current.resumeId);
    const prev = list.find((r) => r.id !== current.id) ?? null;
    // 防止过期写入覆盖更新的状态
    const st = useScreening.getState();
    if (st.report?.id === current.id) {
      useScreening.setState({ previousReport: prev });
    }
  } catch {
    // 存储不可用：无趋势，不影响结果展示
  }
}
