import { describe, expect, it } from "vitest";
import { analyzeJdMatch } from "./jdMatch";
import { createContentItem, createResume, createSection } from "../schema";

function makeResumeWithText(text: string) {
  const r = createResume("classic");
  r.basics.name = "测试";
  r.sections = [
    createSection("work", {
      items: [createContentItem({ heading: "公司", text: `<p>${text}</p>` })],
    }),
  ];
  return r;
}

describe("JD keyword matching accuracy", () => {
  it("respects ASCII word boundaries so Go/Java/ES/AI do not match substrings", () => {
    const resume = makeResumeWithText(
      "Used Google Analytics, MongoDB, JavaScript, REST APIs, TypeScript, Tailwind CSS and email workflows."
    );
    const jd =
      "岗位职责与任职要求：1. 精通 Go、Java 后端开发与高并发系统设计；2. 熟悉 ES 检索优化与 AI 算法工程落地，具备三年以上服务端开发经验。";
    const result = analyzeJdMatch(jd, resume);
    expect(result).not.toBeNull();

    expect(result!.matched).not.toContain("Go");
    expect(result!.matched).not.toContain("Java");
    expect(result!.matched).not.toContain("ES");
    expect(result!.matched).not.toContain("AI");
    expect(result!.missing).toEqual(expect.arrayContaining(["Go", "Java", "ES", "AI"]));
  });

  it("matches bidirectional synonyms like K8s/Kubernetes and TS/TypeScript", () => {
    const resume = makeResumeWithText(
      "熟练使用 TypeScript 与 Kubernetes 部署高可用服务，具备数据分析与用户增长经验。"
    );
    const jd =
      "Requirements: 3+ years of experience with TS and K8s in production environments, plus solid 数据分析 and 用户增长 capabilities.";
    const result = analyzeJdMatch(jd, resume);
    expect(result).not.toBeNull();

    expect(result!.matched.some((k) => /TS|TypeScript/i.test(k))).toBe(true);
    expect(result!.matched.some((k) => /K8s|Kubernetes/i.test(k))).toBe(true);
    expect(result!.score).toBeGreaterThanOrEqual(70);
  });
});
