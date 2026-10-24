import { describe, expect, it } from "vitest";
import {
  anthropicRequestBody,
  claudeModelTraits,
  extractModelText,
  ModelError,
} from "./provider";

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
