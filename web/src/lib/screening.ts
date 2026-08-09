import { create } from "zustand";
import { toast } from "sonner";
import type { Resume, ScreeningReport, ScreeningResult } from "./types";
import { AGENTS } from "./agents";
import {
  callByok,
  callProxy,
  resumeToPromptText,
  LlmError,
  type RoastLevel,
} from "./llm/client";
import { generateDemoResult } from "./llm/demo";
import { hashResumeContent, createId } from "./schema";
import { listReportsForResume, saveReport } from "./db";
import { useSettings, type Provider } from "./settings";
import { recordLastAiRequest } from "./privacy";

export type AgentSlot =
  | { state: "pending" }
  | { state: "done"; result: ScreeningResult }
  | { state: "error"; message: string; needsSettings?: boolean };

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

  startScreening: (resume: Resume, opts?: { force?: boolean }) => Promise<void>;
  /** F4-2：单 Agent 重试（不重复消耗配额，成功后合并更新已落库报告） */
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

/** F1-2 / F2-2：报告哈希与当前简历内容不一致 = 已过期（改完再战） */
export function isReportStale(
  report: ScreeningReport | null | undefined,
  resume: Resume
): boolean {
  if (!report) return false;
  return report.resumeVersionHash !== hashResumeContent(resume);
}

/** S3-4：首筛入口小字预告当前模式（BYOK 真实评估 / 可能演示） */
export function describeScreeningMode(): string {
  const s = useSettings.getState();
  const byok = s.byokEnabled && s.apiKey.trim().length > 0;
  return byok ? "BYOK 已连 · 本次为真实模型评估" : "未配置 Key · 本次可能返回演示结果";
}

// ---------------------------------------------------------------------------
// 单次运行上下文（retryAgent 复用，不重复扣配额）
// ---------------------------------------------------------------------------

interface RunCtx {
  resume: Resume;
  resumeText: string;
  resumeHash: string;
  useByok: boolean;
  provider: Provider;
  apiKey: string;
  roastLevel: RoastLevel;
  /** 是否有 Agent 走过演示兜底（决定 report.isDemo） */
  demoUsed: boolean;
  /** 本次是否消耗了本地配额（全失败时退还，G1-1） */
  quotaConsumed: boolean;
}

let runCtx: RunCtx | null = null;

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
      return { message: "收到了意料之外的响应格式，请重试", needsSettings: false };
    }
    if (err.kind === "http") {
      const s = err.status ?? 0;
      if ((s === 401 || s === 403) && useByok) {
        return { message: "Key 无效或已过期，请到设置检查一下", needsSettings: true };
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
 * G1-1：所有 Agent 均因非配额原因失败 → 退还本次消耗的配额。
 * 集成阶段已收编进 settings.ts 的 refundQuota()（UTC 切日口径统一在设置侧）。
 */
function refundQuotaOnce() {
  useSettings.getState().refundQuota();
}

/** 单 Agent 执行：BYOK / 代理 / 503 演示兜底，结果写入 slots */
async function runAgentAt(agentId: string): Promise<ScreeningResult | null> {
  const ctx = runCtx;
  const agent = AGENTS.find((a) => a.id === agentId);
  if (!ctx || !agent) return null;
  try {
    let result: ScreeningResult;
    if (ctx.useByok) {
      result = await callByok(ctx.provider, ctx.apiKey, agent, ctx.resumeText, ctx.roastLevel);
    } else {
      try {
        result = await callProxy(agent, ctx.resumeText, ctx.roastLevel);
      } catch (proxyErr) {
        // 代理无服务端密钥（503）→ 演示模式兜底（Q5：兜底文案同样遵循犀利度）
        if (proxyErr instanceof LlmError && proxyErr.status === 503) {
          ctx.demoUsed = true;
          result = generateDemoResult(agent, ctx.resume, ctx.roastLevel);
        } else {
          throw proxyErr;
        }
      }
    }
    useScreening.setState((s) => ({
      slots: { ...s.slots, [agentId]: { state: "done", result } },
    }));
    return result;
  } catch (err) {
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

/** 可审计：记录本次实际发送的内容（E5.4） */
function recordRequest(ctx: RunCtx, agentCount: number) {
  recordLastAiRequest({
    at: new Date().toISOString(),
    mode: ctx.useByok ? "byok" : ctx.demoUsed ? "demo" : "proxy",
    provider: ctx.useByok ? ctx.provider : undefined,
    agentCount,
    sentContent:
      ctx.useByok || !ctx.demoUsed
        ? ctx.resumeText
        : "（演示模式：未向任何模型服务发送简历内容）",
  });
}

/** 从当前 slots 收集所有已完成结果（按 AGENTS 顺序） */
function collectDoneResults(): ScreeningResult[] {
  const slots = useScreening.getState().slots;
  return AGENTS.flatMap((a) => {
    const slot = slots[a.id];
    return slot?.state === "done" ? [slot.result] : [];
  });
}

function anySlotNeedsSettings(): boolean {
  const slots = useScreening.getState().slots;
  return AGENTS.some((a) => {
    const slot = slots[a.id];
    return slot?.state === "error" && slot.needsSettings;
  });
}

/**
 * 落库（新建或合并更新）：重试成功后沿用原 report.id/createdAt 覆盖写，
 * 保证历史与分享口径一致（F4-2）。存储失败不阻塞结果展示。
 */
async function persistReport(results: ScreeningResult[]): Promise<ScreeningReport> {
  const ctx = runCtx;
  if (!ctx) throw new Error("persistReport: 缺少运行上下文");
  const prev = useScreening.getState().report;
  const report: ScreeningReport = {
    id: prev?.id ?? createId(),
    resumeId: ctx.resume.id,
    resumeVersionHash: ctx.resumeHash,
    results,
    createdAt: prev?.createdAt ?? new Date().toISOString(),
    // S3-1：演示标记持久化（旧报告无字段视为 false）
    isDemo: ctx.demoUsed || (prev?.isDemo ?? false),
  };
  try {
    await saveReport(report);
  } catch (err) {
    console.warn("[screening] 报告本地保存失败", err);
    toast.error("评估已生成，但本地存储失败——本次结果不会进入历史记录");
  }
  return report;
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

  loadHistory: (report, opts) => {
    const slots: Record<string, AgentSlot> = {};
    for (const r of report.results) slots[r.agentId] = { state: "done", result: r };
    set({
      status: "done",
      slots,
      report,
      // S3-1：不再硬编码 false，读报告自身标记（旧数据缺字段视为 false）
      isDemo: report.isDemo ?? false,
      fromCache: opts?.fromCache ?? false,
      cachedAt: opts?.fromCache ? report.createdAt : null,
      error: null,
      errorAction: null,
      activeResumeId: report.resumeId,
    });
  },

  reset: () => {
    runCtx = null;
    set({
      status: "idle",
      slots: {},
      report: null,
      isDemo: false,
      fromCache: false,
      cachedAt: null,
      error: null,
      errorAction: null,
    });
  },

  startScreening: async (resume, opts) => {
    const settings = useSettings.getState();
    const resumeHash = hashResumeContent(resume);

    // 完整性门槛
    const gate = isResumeReadyForScreening(resume);
    if (!gate.ready) {
      set({ status: "error", slots: {}, report: null, error: gate.reason ?? "简历不完整", errorAction: null });
      return;
    }

    // 首筛结果缓存：内容哈希一致时复用，防止同内容重复扣配额；force 跳过（F2-1 强制重跑）
    if (!opts?.force) {
      try {
        const prior = await listReportsForResume(resume.id);
        const cached = prior.find((p) => p.resumeVersionHash === resumeHash);
        if (cached && cached.results.length === AGENTS.length) {
          get().loadHistory(cached, { fromCache: true });
          return;
        }
      } catch {
        // 存储暂不可用（DbError）：放弃缓存继续跑，不阻塞首筛
      }
    }

    // 配额：BYOK 无限制；默认模式消耗每日配额
    const useByok = settings.byokEnabled && settings.apiKey.trim().length > 0;
    let quotaConsumed = false;
    if (!useByok) {
      const ok = settings.consumeQuota();
      if (!ok) {
        // F4-6：配额按 UTC 切日，东八区实际北京时间 08:00 重置——文案写明
        set({
          status: "error",
          slots: {},
          report: null,
          error:
            "今日首筛次数已用完。配额每天 08:00（北京时间）重置，明天再来，或在设置里开启 BYOK 不限次",
          errorAction: null,
        });
        return;
      }
      quotaConsumed = true;
    }

    runCtx = {
      resume,
      resumeText: resumeToPromptText(resume),
      resumeHash,
      useByok,
      provider: settings.provider,
      apiKey: settings.apiKey.trim(),
      roastLevel: settings.roastLevel,
      demoUsed: false,
      quotaConsumed,
    };

    // 初始化 slots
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
    });

    // 5 个并行调用（总时长取决于最慢一个；先到先显）
    const results = await Promise.all(AGENTS.map((a) => runAgentAt(a.id)));
    const ctx = runCtx;
    recordRequest(ctx, AGENTS.length);

    const okResults = results.filter((r): r is ScreeningResult => Boolean(r));

    if (okResults.length === 0) {
      // G1-1：所有 Agent 均失败（非配额原因）→ 退还本次已消耗的配额，失败不计次
      if (ctx.quotaConsumed) refundQuotaOnce();
      const offline = typeof navigator !== "undefined" && !navigator.onLine;
      const firstError = AGENTS.flatMap((a) => {
        const slot = get().slots[a.id];
        return slot?.state === "error" ? [slot.message] : [];
      })[0];
      set({
        status: "error",
        error: offline
          ? "网络好像断了——编辑和体检照常，首筛需要联网，连上后再试"
          : `5 位 HR 都没连上。${firstError ?? "请检查网络或 BYOK 配置后重试"}`,
        errorAction: anySlotNeedsSettings() ? "settings" : null,
      });
      return;
    }

    const report = await persistReport(okResults);
    set({ status: "done", report, isDemo: ctx.demoUsed });
  },

  retryAgent: async (agentId) => {
    const ctx = runCtx;
    const st = get();
    if (!ctx || st.status === "running") return;
    const slot = st.slots[agentId];
    if (!slot || slot.state === "pending") return;
    if (st.activeResumeId !== ctx.resume.id) return; // 换简历后旧上下文失效

    set((s) => ({
      slots: { ...s.slots, [agentId]: { state: "pending" } },
      // 有残缺报告时保持 done；全失败态（error）切回 running 隐藏全局错误条
      status: s.status === "error" ? "running" : s.status,
      error: s.status === "error" ? null : s.error,
      errorAction: s.status === "error" ? null : s.errorAction,
    }));

    // 复用 runAgentAt：不重复消耗配额（配额只按次消耗于 startScreening 入口）
    await runAgentAt(agentId);
    recordRequest(ctx, 1);

    const doneResults = collectDoneResults();
    if (doneResults.length > 0) {
      // 残缺报告已落库时合并更新；全失败态下首次成功则新建
      const report = await persistReport(doneResults);
      set({ status: "done", report, isDemo: ctx.demoUsed, error: null, errorAction: null });
    } else {
      set({
        status: "error",
        error: "重试也没连上——检查下网络或 Key，再来一次",
        errorAction: anySlotNeedsSettings() ? "settings" : null,
      });
    }
  },
}));
