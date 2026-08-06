import { create } from "zustand";
import type { Resume, ScreeningReport, ScreeningResult } from "./types";
import { AGENTS } from "./agents";
import { callByok, callProxy, resumeToPromptText } from "./llm/client";
import { generateDemoResult } from "./llm/demo";
import { hashResumeContent, createId } from "./schema";
import { listReportsForResume, saveReport } from "./db";
import { useSettings } from "./settings";
import { recordLastAiRequest } from "./privacy";

export type AgentSlot =
  | { state: "pending" }
  | { state: "done"; result: ScreeningResult }
  | { state: "error"; message: string };

interface ScreeningState {
  status: "idle" | "running" | "done" | "error";
  slots: Record<string, AgentSlot>;
  report: ScreeningReport | null;
  isDemo: boolean;
  error: string | null;
  activeResumeId: string | null;

  startScreening: (resume: Resume) => Promise<void>;
  loadHistory: (report: ScreeningReport) => void;
  reset: () => void;
}

/** E3.2 完整性门槛：基本信息（姓名）+ 至少 1 条有内容的经历 */
export function isResumeReadyForScreening(resume: Resume): {
  ready: boolean;
  reason?: string;
} {
  if (!resume.basics.name?.trim()) {
    return { ready: false, reason: "请先填写姓名" };
  }
  const hasExperience = resume.sections.some(
    (s) =>
      (s.type === "work" || s.type === "project" || s.type === "education") &&
      s.items.some((i) => i.text.trim().length > 0 || i.heading?.trim())
  );
  if (!hasExperience) {
    return { ready: false, reason: "请至少填写一段经历（工作 / 项目 / 教育）" };
  }
  return { ready: true };
}

export const useScreening = create<ScreeningState>()((set, get) => ({
  status: "idle",
  slots: {},
  report: null,
  isDemo: false,
  error: null,
  activeResumeId: null,

  loadHistory: (report) => {
    const slots: Record<string, AgentSlot> = {};
    for (const r of report.results) slots[r.agentId] = { state: "done", result: r };
    set({ status: "done", slots, report, isDemo: false, error: null });
  },

  reset: () =>
    set({ status: "idle", slots: {}, report: null, isDemo: false, error: null }),

  startScreening: async (resume) => {
    const settings = useSettings.getState();
    const resumeHash = hashResumeContent(resume);

    // 完整性门槛
    const gate = isResumeReadyForScreening(resume);
    if (!gate.ready) {
      set({ status: "error", error: gate.reason ?? "简历不完整" });
      return;
    }

    // 首筛结果缓存：内容哈希一致时复用，防止同内容重复扣配额
    const prior = await listReportsForResume(resume.id);
    const cached = prior.find((p) => p.resumeVersionHash === resumeHash);
    if (cached && cached.results.length === AGENTS.length) {
      get().loadHistory(cached);
      return;
    }

    // 配额：BYOK 无限制；默认模式消耗每日配额
    const useByok = settings.byokEnabled && settings.apiKey.trim().length > 0;
    if (!useByok) {
      const ok = settings.consumeQuota();
      if (!ok) {
        set({ status: "error", error: "今日首筛次数已用完，明天再来（或在设置里开启 BYOK 不限次）" });
        return;
      }
    }

    // 初始化 slots
    const slots: Record<string, AgentSlot> = {};
    for (const agent of AGENTS) slots[agent.id] = { state: "pending" };
    set({ status: "running", slots, report: null, isDemo: false, error: null, activeResumeId: resume.id });

    const resumeText = resumeToPromptText(resume);
    let anyDemo = false;

    const runAgent = async (agentId: string): Promise<ScreeningResult | null> => {
      const agent = AGENTS.find((a) => a.id === agentId)!;
      try {
        let result: ScreeningResult;
        if (useByok) {
          result = await callByok(settings.provider, settings.apiKey.trim(), agent, resumeText);
        } else {
          try {
            result = await callProxy(agent, resumeText);
          } catch (proxyErr) {
            // 代理无服务端密钥（503）→ 演示模式兜底，让流程可体验
            const msg = proxyErr instanceof Error ? proxyErr.message : "";
            if (msg.includes("503")) {
              anyDemo = true;
              result = generateDemoResult(agent, resume);
            } else {
              throw proxyErr;
            }
          }
        }
        set((s) => ({ slots: { ...s.slots, [agentId]: { state: "done", result } } }));
        return result;
      } catch (err) {
        const message = err instanceof Error ? err.message : "调用失败";
        set((s) => ({ slots: { ...s.slots, [agentId]: { state: "error", message } } }));
        return null;
      }
    };

    // 5 个并行调用（总时长取决于最慢一个；先到先显）
    const results = await Promise.all(AGENTS.map((a) => runAgent(a.id)));
    const ok = results.filter((r): r is ScreeningResult => Boolean(r));

    // 可审计：记录本次实际发送的内容（E5.4）
    recordLastAiRequest({
      at: new Date().toISOString(),
      mode: useByok ? "byok" : anyDemo ? "demo" : "proxy",
      provider: useByok ? settings.provider : undefined,
      agentCount: AGENTS.length,
      sentContent: useByok || !anyDemo ? resumeText : "（演示模式：未向任何模型服务发送简历内容）",
    });

    if (ok.length === 0) {
      set({ status: "error", error: "所有 Agent 调用均失败，请检查网络或 BYOK 配置" });
      return;
    }

    const report: ScreeningReport = {
      id: createId(),
      resumeId: resume.id,
      resumeVersionHash: resumeHash,
      results: ok,
      createdAt: new Date().toISOString(),
    };
    await saveReport(report);
    set({ status: "done", report, isDemo: anyDemo });
  },
}));
