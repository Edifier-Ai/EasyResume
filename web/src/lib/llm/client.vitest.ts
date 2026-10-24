import { beforeEach, describe, expect, it, vi } from "vitest";

const callModelText = vi.fn();

vi.mock("./provider", async (importOriginal) => {
  const original = await importOriginal<typeof import("./provider")>();
  return { ...original, callModelText: (...args: unknown[]) => callModelText(...args) };
});

const { callByok, parseScreeningResult, LlmError } = await import("./client");
const { ModelError, PROVIDER_PRESETS } = await import("./provider");
const { AGENTS } = await import("../agents");

const agent = AGENTS[0];
const resumeText = [
  "【基本信息】",
  "姓名：王晓明，求职意向：前端工程师",
  "",
  "【工作经历｜sectionId:work-1】",
  "- [itemId:item-1] 某互联网公司 · 高级前端工程师（2022-03 ~ 至今）",
  "  负责核心交易链路的前端架构升级，将首屏加载时间从 3.2s 优化至 1.1s。",
].join("\n");

const validJson = JSON.stringify({
  rememberedKeywords: ["首屏加载时间"],
  firstImpressionScore: 74,
  passed: true,
  roast: "证据「首屏加载时间从 3.2s 优化至 1.1s」→ 结果清楚",
  suggestion: {
    text: "证据「负责核心交易链路的前端架构升级」→ 补充你负责的边界",
    targetSectionId: "work-1",
    targetItemId: "item-1",
    evidence: "负责核心交易链路的前端架构升级",
    suggested: "",
  },
});

beforeEach(() => callModelText.mockReset());

describe("parseScreeningResult", () => {
  it("rejects output without a first-impression score instead of scoring 0", () => {
    const withoutScore = JSON.parse(validJson);
    delete withoutScore.firstImpressionScore;
    expect(() => parseScreeningResult(JSON.stringify(withoutScore), agent.id, resumeText)).toThrow(LlmError);
  });

  it("derives passed from the score", () => {
    const result = parseScreeningResult(validJson.replace('"passed":true', '"passed":false'), agent.id, resumeText);
    expect(result.passed).toBe(true);
    expect(result.suggestion.targetItemId).toBe("item-1");
  });
});

describe("callByok", () => {
  it("uses the provider preset when no override is given", async () => {
    callModelText.mockResolvedValueOnce(validJson);
    await callByok("coding-plan", "key", agent, resumeText, "mild");
    const config = callModelText.mock.calls[0][0].config;
    expect(config.baseUrl).toBe(PROVIDER_PRESETS["coding-plan"].baseUrl);
    expect(config.model).toBe(PROVIDER_PRESETS["coding-plan"].model);
  });

  it("retries a truncated reply with a larger budget", async () => {
    callModelText
      .mockRejectedValueOnce(new ModelError("truncated", "截断"))
      .mockResolvedValueOnce(validJson);
    const result = await callByok("anthropic", "key", agent, resumeText, "sharp");
    expect(result.firstImpressionScore).toBe(74);
    expect(callModelText.mock.calls[0][0].maxTokens).toBe(1500);
    expect(callModelText.mock.calls[1][0].maxTokens).toBe(2400);
  });

  it("surfaces refusals as their own error kind", async () => {
    callModelText.mockRejectedValueOnce(new ModelError("refusal", "拒绝"));
    await expect(callByok("anthropic", "key", agent, resumeText, "sharp")).rejects.toMatchObject({
      name: "LlmError",
      kind: "refusal",
    });
    expect(callModelText).toHaveBeenCalledTimes(1);
  });
});
