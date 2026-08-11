import assert from "node:assert/strict";
import test from "node:test";
import type { PublicShareResult, Resume, ScreeningResult } from "./types";

const safetyPath = "./share-safety.ts";
const {
  InvalidShareSnapshotError,
  parseShareCreationInput,
  sanitizeScreeningResultForShare,
} = (await import(safetyPath)) as typeof import("./share-safety");

function result(overrides: Partial<ScreeningResult> = {}): ScreeningResult {
  return {
    agentId: "universe-factory",
    rememberedKeywords: ["React", "增长"],
    firstImpressionScore: 82,
    passed: true,
    roast: "成果清晰，可以继续量化影响。",
    suggestion: { text: "补充项目规模和协作范围。" },
    ...overrides,
  };
}

function publicResult(
  overrides: Partial<PublicShareResult> = {}
): PublicShareResult {
  return {
    agentId: "universe-factory",
    rememberedKeywords: ["React", "增长"],
    firstImpressionScore: 82,
    passed: true,
    roast: "成果清晰，可以继续量化影响。",
    ...overrides,
  };
}

test("client sanitizer returns the minimized public DTO without suggestion or evidence", () => {
  const resume = {
    basics: {
      name: "张三",
      label: "前端工程师",
      location: "上海",
      email: "zhang@example.com",
      phone: "13800138000",
    },
    sections: [{ items: [{ heading: "示例科技" }] }],
  } as unknown as Resume;
  const sanitized = sanitizeScreeningResultForShare(
    result({
      rememberedKeywords: ["张三", "React"],
      roast: "<b>张三</b> 可联系 zhang@example.com 或 13800138000",
      suggestion: {
        text: "删除 https://example.com/u/zhang 并强化示例科技经历",
        targetSectionId: "work",
        evidence: "张三在示例科技任职",
        suggested: "张三负责前端",
      },
    }),
    resume
  );

  assert.deepEqual(sanitized.rememberedKeywords, ["React"]);
  assert.doesNotMatch(sanitized.roast, /张三|example\.com|13800138000|[<>]/);
  assert.deepEqual(Object.keys(sanitized).sort(), [
    "agentId",
    "firstImpressionScore",
    "passed",
    "rememberedKeywords",
    "roast",
  ]);
  assert.equal("suggestion" in sanitized, false);
});

test("client sanitizer treats birth date and visible custom-field values as identity", () => {
  const resume = {
    basics: {
      name: "张三",
      label: "前端工程师",
      location: "上海",
      email: "zhang@example.com",
      phone: "13800138000",
      birthDate: "1992-03-14",
      customFields: [
        { id: "wechat", label: "微信", value: "SummerWX2026", visible: true },
        { id: "hidden", label: "内部别名", value: "海棠计划", visible: false },
      ],
    },
    sections: [],
  } as unknown as Resume;
  const sanitized = sanitizeScreeningResultForShare(
    result({
      rememberedKeywords: ["1992-03-14", "SummerWX2026", "React"],
      roast: "生日 1992-03-14，微信 SummerWX2026",
      suggestion: { text: "不要在公开报告展示 SummerWX2026" },
    }),
    resume
  );

  assert.deepEqual(sanitized.rememberedKeywords, ["React"]);
  assert.doesNotMatch(sanitized.roast, /1992-03-14|SummerWX2026/);
  assert.equal("suggestion" in sanitized, false);
});

test("server parser accepts the legitimate DTO and recomputes a safe public result", () => {
  const parsed = parseShareCreationInput({
    code: "legacy",
    passCount: 1,
    total: 1,
    createdAt: new Date(0).toISOString(),
    expiresAt: new Date(1).toISOString(),
    results: [publicResult()],
    isDemo: true,
  });

  assert.equal(parsed.results.length, 1);
  assert.equal(parsed.results[0].roast, "成果清晰，可以继续量化影响。");
  assert.equal(parsed.isDemo, true);
  assert.equal(parsed.sanitized, false);
});

test("server parser redacts common PII and drops unused verbatim fields", () => {
  const parsed = parseShareCreationInput({
    results: [
      result({
        roast: "<img src=x> 联系 139-1234-5678，编号 123456789",
        suggestion: {
          text: "邮箱 foo@example.com",
          evidence: "完整简历原文",
          suggested: "候选全文",
        },
      }),
    ],
  });

  const stored = parsed.results[0];
  assert.doesNotMatch(stored.roast, /img|139|123456789|[<>]/);
  assert.equal("suggestion" in stored, false);
  assert.deepEqual(Object.keys(stored).sort(), [
    "agentId",
    "firstImpressionScore",
    "passed",
    "rememberedKeywords",
    "roast",
  ]);
  assert.equal(parsed.sanitized, true);
});

test("server parser rejects unknown fields, duplicate agents and oversized text", () => {
  assert.throws(
    () => parseShareCreationInput({ results: [publicResult()], unexpected: true }),
    InvalidShareSnapshotError
  );
  assert.throws(
    () => parseShareCreationInput({ results: [publicResult(), publicResult()] }),
    InvalidShareSnapshotError
  );
  assert.throws(
    () => parseShareCreationInput({ results: [publicResult({ roast: "x".repeat(1_201) })] }),
    InvalidShareSnapshotError
  );
});
