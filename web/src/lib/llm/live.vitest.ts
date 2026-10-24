/**
 * 真实模型端到端验收（会产生少量费用，默认跳过）。
 *
 *   LLM_E2E_PROVIDER=deepseek LLM_E2E_API_KEY=sk-... pnpm test:llm
 *
 * 可选：LLM_E2E_MODEL / LLM_E2E_BASE_URL（openai-compatible 必填 base URL）。
 * 在 node 里直连模型商，与线上走 /api/llm 代理时使用同一套 prompt、解析与校验。
 */
import { beforeAll, describe, expect, it } from "vitest";
import type { ScreeningResult } from "../types";
import { useSettings, type Provider } from "../settings";
import { AGENTS } from "../agents";
import { createSampleResume } from "../schema";
import { runCheckup } from "../checkup/engine";
import { PROVIDER_PRESETS } from "./provider";
import { callByok, resumeToPromptText } from "./client";
import { analyzeJdSemantic, chatResumeCoach, runDeepCheckup, runHrFollowup } from "./advanced";

const apiKey = process.env.LLM_E2E_API_KEY?.trim() ?? "";
const provider = (process.env.LLM_E2E_PROVIDER?.trim() || "deepseek") as Provider;
const preset = PROVIDER_PRESETS[provider];
const model = process.env.LLM_E2E_MODEL?.trim() || preset?.model || "";
const baseUrl = process.env.LLM_E2E_BASE_URL?.trim() || preset?.baseUrl || "";

const resume = createSampleResume();
const timings: Record<string, number> = {};

async function timed<T>(name: string, fn: () => Promise<T>): Promise<T> {
  const startedAt = Date.now();
  try {
    return await fn();
  } finally {
    timings[name] = Date.now() - startedAt;
    console.info(`[llm-e2e] ${name}: ${timings[name]}ms`);
  }
}

describe.skipIf(!apiKey)(`live model acceptance (${provider} · ${model})`, () => {
  let results: ScreeningResult[] = [];

  beforeAll(async () => {
    useSettings.setState({ byokEnabled: true, provider, apiKey, baseUrl, model });
    const resumeText = resumeToPromptText(resume);
    results = await timed("screening x5 (parallel)", () =>
      Promise.all(
        AGENTS.map((agent) => callByok(provider, apiKey, agent, resumeText, "sharp", { baseUrl, model }))
      )
    );
  }, 180_000);

  it("runs all five HR screenings with valid, evidence-backed results", () => {
    expect(results).toHaveLength(AGENTS.length);
    for (const result of results) {
      expect(result.firstImpressionScore).toBeGreaterThanOrEqual(0);
      expect(result.firstImpressionScore).toBeLessThanOrEqual(100);
      expect(result.passed).toBe(result.firstImpressionScore >= 70);
      expect(result.roast.length).toBeGreaterThan(0);
      expect(result.roast).not.toMatch(/sectionId|itemId/);
    }
    // PRD M1 验收：5 路并发首筛总响应 < 20s。超时只告警，不让验收因网络抖动失败。
    if (timings["screening x5 (parallel)"] > 20_000) {
      console.warn("[llm-e2e] 首筛总耗时超过 PRD 的 20 秒目标");
    }
  });

  it("runs the deep checkup", async () => {
    const report = runCheckup(resume);
    const deep = await timed("deep checkup", () => runDeepCheckup(resume, report));
    expect(deep.summary.length).toBeGreaterThan(0);
    expect(deep.priorityActions.length).toBeGreaterThan(0);
  }, 180_000);

  it("runs the JD semantic analysis", async () => {
    const jd = "高级前端工程师：精通 React 与 TypeScript，有性能优化和组件库建设经验，熟悉 CI/CD，加分项：开源经历。";
    const semantic = await timed("jd semantic", () => analyzeJdSemantic(resume, jd, {}));
    expect(semantic.fitScore).toBeGreaterThanOrEqual(0);
    expect(semantic.fitScore).toBeLessThanOrEqual(100);
    expect(semantic.summary.length).toBeGreaterThan(0);
  }, 180_000);

  it("runs a coach conversation turn", async () => {
    const reply = await timed("coach chat", () =>
      chatResumeCoach(resume, [{ role: "user", content: "我的工作经历哪里最需要改？先别直接改写。" }])
    );
    expect(reply.message.length).toBeGreaterThan(0);
  }, 180_000);

  it("runs HR follow-up rounds two and three", async () => {
    const report = {
      id: "live",
      resumeId: resume.id,
      resumeVersionHash: "live",
      createdAt: new Date().toISOString(),
      results,
    };
    const round2 = await timed("hr follow-up round 2", () => runHrFollowup({ resume, report, round: 2 }));
    expect(round2.length).toBeGreaterThan(0);
    const answers = Object.fromEntries(
      round2.map((item) => [item.agentId, "主要通过路由级代码拆分和图片懒加载，我负责方案和落地，指标来自线上监控。"])
    );
    const round3 = await timed("hr follow-up round 3", () => runHrFollowup({ resume, report, round: 3, answers }));
    expect(round3.length).toBeGreaterThan(0);
  }, 180_000);
});
