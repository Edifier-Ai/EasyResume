import { describe, expect, it } from "vitest";
import {
  anthropicRequestBody,
  claudeModelTraits,
  extractModelText,
  ModelError,
  openAiChatRequestBody,
  openAiReasoningTraits,
  PROVIDER_ORDER,
  PROVIDER_PRESETS,
} from "./provider";
import {
  AUTHENTICITY_CONFIRM_LABEL,
  BYOK_FREE_QUOTA_GUIDES,
  KEY_REQUIRED_FEATURES,
  PREVIEW_MODE_LABEL,
  SPONSOR_INFO,
} from "../copy";

function expectModelError(fn: () => unknown, kind: ModelError["kind"]) {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(ModelError);
    expect((error as ModelError).kind).toBe(kind);
    return;
  }
  throw new Error("expected a ModelError");
}

describe("claudeModelTraits", () => {
  it.each([
    ["claude-opus-5-5", false, true],
    ["claude-sonnet-5-5", false, true],
    ["claude-sonnet-5", false, true],
    ["claude-haiku-5-5", false, true],
    ["claude-fable-5-1", false, true],
    ["claude-opus-4-8", false, false],
    ["claude-opus-4-7", false, false],
    ["claude-opus-4-6", true, false],
    ["claude-sonnet-4-5", true, false],
    ["claude-sonnet-4-5-20250929", true, false],
    ["claude-haiku-4-5", true, false],
    ["deepseek-chat", true, false],
  ])("%s → temperature %s, thinking %s", (model, acceptsTemperature, thinksByDefault) => {
    expect(claudeModelTraits(model)).toEqual({ acceptsTemperature, thinksByDefault });
  });
});

describe("anthropicRequestBody", () => {
  it("drops temperature and reserves thinking headroom on current models", () => {
    const body = anthropicRequestBody({
      model: "claude-opus-5-5",
      prompt: "hi",
      system: "sys",
      maxTokens: 1500,
      temperature: 0.4,
    });
    expect(body).not.toHaveProperty("temperature");
    expect(body.output_config).toEqual({ effort: "low" });
    expect(body.max_tokens).toBe(1500 + 4096);
    expect(body.system).toBe("sys");
  });

  it("keeps the legacy request shape for older models", () => {
    const body = anthropicRequestBody({ model: "claude-sonnet-4-5", prompt: "hi", maxTokens: 700 });
    expect(body).toMatchObject({ max_tokens: 700, temperature: 0.3 });
    expect(body).not.toHaveProperty("output_config");
    expect(body).not.toHaveProperty("system");
  });
});

describe("openAiReasoningTraits and openAiChatRequestBody", () => {
  it("reserves thinking headroom and omits temperature for reasoning models", () => {
    expect(openAiReasoningTraits("deepseek-reasoner")).toEqual({
      acceptsTemperature: false,
      thinksByDefault: true,
    });
    expect(openAiReasoningTraits("deepseek-ai/DeepSeek-R1")).toEqual({
      acceptsTemperature: false,
      thinksByDefault: true,
    });
    expect(openAiReasoningTraits("deepseek-chat")).toEqual({
      acceptsTemperature: true,
      thinksByDefault: false,
    });

    const reasonerBody = openAiChatRequestBody({
      model: "deepseek-reasoner",
      prompt: "hi",
      maxTokens: 1500,
      temperature: 0.3,
    });
    expect(reasonerBody.max_tokens).toBe(1500 + 4096);
    expect(reasonerBody).not.toHaveProperty("temperature");

    const standardBody = openAiChatRequestBody({
      model: "deepseek-chat",
      prompt: "hi",
      maxTokens: 1500,
      temperature: 0.3,
    });
    expect(standardBody.max_tokens).toBe(1500);
    expect(standardBody.temperature).toBe(0.3);
  });
});

describe("extractModelText", () => {
  it("skips thinking blocks and joins every text block", () => {
    const text = extractModelText("anthropic", {
      stop_reason: "end_turn",
      content: [
        { type: "thinking", thinking: "" },
        { type: "text", text: '{"a":' },
        { type: "text", text: "1}" },
      ],
    });
    expect(text).toBe('{"a":1}');
  });

  it("reports truncation and refusal explicitly", () => {
    expectModelError(
      () => extractModelText("anthropic", { stop_reason: "max_tokens", content: [{ type: "text", text: '{"a"' }] }),
      "truncated"
    );
    expectModelError(
      () => extractModelText("anthropic", { stop_reason: "refusal", content: [] }),
      "refusal"
    );
    expectModelError(
      () => extractModelText("deepseek", { choices: [{ message: { content: "{" }, finish_reason: "length" }] }),
      "truncated"
    );
    expectModelError(
      () => extractModelText("deepseek", { choices: [{ message: { content: "" }, finish_reason: "content_filter" }] }),
      "refusal"
    );
  });

  it("lets connection checks accept a truncated reply", () => {
    expect(
      extractModelText(
        "anthropic",
        { stop_reason: "max_tokens", content: [{ type: "text", text: "O" }] },
        { allowTruncated: true }
      )
    ).toBe("O");
  });

  it("reads OpenAI-compatible string and part-array content", () => {
    expect(
      extractModelText("openai-compatible", { choices: [{ message: { content: "ok" }, finish_reason: "stop" }] })
    ).toBe("ok");
    expect(
      extractModelText("openai-compatible", {
        choices: [{ message: { content: [{ type: "text", text: "o" }, { type: "text", text: "k" }] }, finish_reason: "stop" }],
      })
    ).toBe("ok");
    expectModelError(() => extractModelText("deepseek", { choices: [] }), "parse");
  });
});

describe("provider catalog and copy SSOT", () => {
  it("exposes all 10 providers including Volcengine Ark with Chinese names and free quota links", () => {
    expect(PROVIDER_ORDER).toHaveLength(10);
    expect(PROVIDER_ORDER).toContain("coding-plan");
    expect(PROVIDER_ORDER).toContain("openai-compatible");

    for (const id of PROVIDER_ORDER) {
      const preset = PROVIDER_PRESETS[id];
      expect(preset.label.length).toBeGreaterThan(0);
      expect(preset.freeQuotaSummary.length).toBeGreaterThan(0);
      expect(preset.freeQuotaUrl).toMatch(/^https:\/\//);
    }
    expect(PROVIDER_PRESETS["coding-plan"].label).toContain("火山方舟");
    expect(PROVIDER_PRESETS["coding-plan"].docsUrl).toMatch(/^https:\/\//);

    // copy.ts 中的免费额度指南与 10 家服务商严格对齐
    expect(BYOK_FREE_QUOTA_GUIDES).toHaveLength(10);
    expect(BYOK_FREE_QUOTA_GUIDES.map((g) => g.provider)).toEqual([...PROVIDER_ORDER]);
    expect(PREVIEW_MODE_LABEL).toBe("效果预览（未调用模型）");
    expect(AUTHENTICITY_CONFIRM_LABEL.length).toBeGreaterThan(0);
    expect(KEY_REQUIRED_FEATURES).toHaveLength(5);
    expect(SPONSOR_INFO.freeCapabilities.length).toBeGreaterThan(0);
  });
});
