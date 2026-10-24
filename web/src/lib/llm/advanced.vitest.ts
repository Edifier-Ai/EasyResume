import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ScreeningReport } from "../types";
import { createSampleResume } from "../schema";
import { useSettings } from "../settings";

const callModelText = vi.fn();

vi.mock("./provider", async (importOriginal) => {
  const original = await importOriginal<typeof import("./provider")>();
  return { ...original, callModelText: (...args: unknown[]) => callModelText(...args) };
});

const { chatResumeCoach, runHrFollowup, analyzeJdSemantic } = await import("./advanced");
const { ModelError } = await import("./provider");

const resume = createSampleResume();
const report: ScreeningReport = {
  id: "r1",
  resumeId: resume.id,
  resumeVersionHash: "h",
  createdAt: "2026-10-24T00:00:00.000Z",
  results: [
    {
      agentId: "universe-factory",
      rememberedKeywords: ["性能优化"],
      firstImpressionScore: 72,
      passed: true,
      roast: "证据「首屏加载时间从 3.2s 优化至 1.1s」→ 有结果",
      suggestion: { text: "证据「搭建组件库与设计系统」→ 补充使用范围" },
    },
  ],
};

beforeEach(() => {
  callModelText.mockReset();
  useSettings.setState({
    byokEnabled: true,
    provider: "anthropic",
    apiKey: "sk-ant-test",
    baseUrl: "https://api.anthropic.com/v1",
    model: "claude-opus-5-5",
  });
});

describe("structured AI calls", () => {
  it("retries once with a repair hint when the JSON cannot be parsed", async () => {
    callModelText
      .mockResolvedValueOnce("不是 JSON")
      .mockResolvedValueOnce('{"message":"先说说你在组件库里具体负责哪部分？","edits":[]}');
    const result = await chatResumeCoach(resume, [{ role: "user", content: "帮我看看工作经历" }]);
    expect(result.message).toContain("组件库");
    expect(callModelText).toHaveBeenCalledTimes(2);
    expect(callModelText.mock.calls[1][0].prompt).toContain("上一次输出无法被程序解析");
  });

  it("raises the output budget after a truncated reply", async () => {
    callModelText
      .mockRejectedValueOnce(new ModelError("truncated", "截断"))
      .mockResolvedValueOnce('{"fitScore":66,"summary":"基本匹配","matchedStrengths":[],"gaps":[],"rewrites":[]}');
    const result = await analyzeJdSemantic(resume, "熟悉 React 与性能优化", {});
    expect(result.fitScore).toBe(66);
    expect(callModelText.mock.calls[0][0].maxTokens).toBe(3000);
    expect(callModelText.mock.calls[1][0].maxTokens).toBe(4800);
  });

  it("does not retry configuration or HTTP errors", async () => {
    callModelText.mockRejectedValueOnce(new ModelError("http", "模型服务返回 401", { status: 401 }));
    await expect(chatResumeCoach(resume, [{ role: "user", content: "hi" }])).rejects.toMatchObject({
      kind: "http",
    });
    expect(callModelText).toHaveBeenCalledTimes(1);
  });

  it("rejects a JD analysis without a score instead of reporting 0", async () => {
    callModelText.mockResolvedValue('{"summary":"无分数"}');
    await expect(analyzeJdSemantic(resume, "React", {})).rejects.toMatchObject({ kind: "parse" });
    expect(callModelText).toHaveBeenCalledTimes(2);
  });

  it("accepts follow-ups wrapped in an object and drops unsupported questions", async () => {
    callModelText.mockResolvedValueOnce(
      JSON.stringify({
        followups: [
          { agentId: "universe-factory", question: "「首屏加载时间从 3.2s 优化至 1.1s」用了哪些手段？", intent: "验证方法" },
          { agentId: "unknown-agent", question: "「首屏加载时间」是谁做的？", intent: "x" },
        ],
      })
    );
    const followups = await runHrFollowup({ resume, report, round: 2 });
    expect(followups).toHaveLength(1);
    expect(followups[0].agentId).toBe("universe-factory");
  });

  it("retries when every follow-up lacks verifiable evidence", async () => {
    callModelText.mockResolvedValue(
      '[{"agentId":"universe-factory","question":"你为什么想跳槽？","intent":"动机"}]'
    );
    await expect(runHrFollowup({ resume, report, round: 2 })).rejects.toMatchObject({ kind: "parse" });
    expect(callModelText).toHaveBeenCalledTimes(2);
  });
});
