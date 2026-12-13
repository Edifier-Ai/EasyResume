import { describe, expect, it } from "vitest";
import { analyzeJdMatch, corpusHas } from "./jdMatch";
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

  it("prevents short Chinese substring false positives such as 工程 matching 软件工程 or 工程师", () => {
    expect(corpusHas("本科 专业：软件工程", "工程")).toBe(false);
    expect(corpusHas("担任高级前端工程师，参与特征工程研发", "工程")).toBe(false);
    expect(corpusHas("负责前端工程化建设与计算机科学与工程研究", "工程")).toBe(false);

    // 独立语义词或具备合法中文词边界时仍应准确命中
    expect(corpusHas("具备良好的工程能力与工程实践", "工程")).toBe(true);
    expect(corpusHas("擅长工程、架构与性能优化", "工程")).toBe(true);
    expect(corpusHas("熟悉敏捷开发与看板协作", "敏捷")).toBe(true);

    const resume = createResume("classic");
    resume.basics.name = "林同学";
    resume.sections = [
      createSection("education", {
        title: "教育经历",
        items: [
          createContentItem({
            heading: "某理工大学",
            major: "软件工程",
            degree: "本科",
            text: "<p>主修数据结构与操作系统</p>",
          }),
        ],
      }),
      createSection("work", {
        title: "工作经历",
        items: [
          createContentItem({
            heading: "某科技公司",
            subheading: "前端工程师",
            text: "<p>使用 React 与 TypeScript 搭建后台页面，推进前端工程化。</p>",
          }),
        ],
      }),
    ];

    const jd =
      "任职要求：1. 具备扎实的工程能力与工程实践，注重工程规范；2. 熟练掌握 React、TypeScript 与性能优化；3. 熟悉自动化测试。";
    const result = analyzeJdMatch(jd, resume);
    expect(result).not.toBeNull();
    expect(result!.matched).not.toContain("工程");
    expect(result!.matched).toEqual(expect.arrayContaining(["React", "TypeScript"]));
  });

  it("annotates every matched keyword and requirement evidence with sourceLabel", () => {
    const resume = createResume("classic");
    resume.basics.name = "陈测试";
    resume.sections = [
      createSection("education", {
        title: "教育经历",
        items: [
          createContentItem({
            heading: "某大学",
            major: "计算机科学与技术",
            degree: "硕士",
            text: "<p>研究方向为自然语言处理与 PyTorch 模型训练。</p>",
          }),
        ],
      }),
      createSection("work", {
        title: "工作经历",
        items: [
          createContentItem({
            heading: "某互联网公司",
            subheading: "全栈工程师",
            text: "<p>负责 TypeScript 前端架构升级与 Redis 缓存优化，接口响应提升 40%。</p>",
          }),
        ],
      }),
    ];

    const jd = [
      "岗位职责：负责核心前端架构升级，熟练使用 TypeScript 与 Redis 优化系统性能。",
      "任职要求：熟悉自然语言处理与 PyTorch，具备良好的性能优化经验。",
    ].join("\n");

    const result = analyzeJdMatch(jd, resume);
    expect(result).not.toBeNull();
    expect(result!.matchedDetails).toHaveLength(result!.matched.length);

    const tsDetail = result!.matchedDetails.find((d) => d.keyword === "TypeScript");
    const redisDetail = result!.matchedDetails.find((d) => d.keyword === "Redis");
    const pytorchDetail = result!.matchedDetails.find((d) => d.keyword === "PyTorch");

    expect(tsDetail?.sourceLabel).toBe("来源：工作经历");
    expect(redisDetail?.sourceLabel).toBe("来源：工作经历");
    expect(pytorchDetail?.sourceLabel).toBe("来源：教育经历");
    expect(pytorchDetail?.sources).toContain("教育经历");

    const workReq = result!.requirements.find((req) =>
      req.matchedKeywords.includes("TypeScript")
    );
    expect(workReq?.sourceLabel).toBe("来源：工作经历");
    const eduReq = result!.requirements.find((req) =>
      req.matchedKeywords.includes("PyTorch")
    );
    expect(eduReq?.sourceLabel).toBe("来源：教育经历");
  });

  it("reuses document-level Chinese n-gram keywords inside per-requirement analysis for non-tech JDs", () => {
    const resume = makeResumeWithText(
      "负责医疗器械注册申报与临床合规审查，熟悉质量管理体系与私域裂变活动运营。"
    );
    const jd = [
      "岗位职责：",
      "1. 推进医疗器械全周期合规审查与注册文档归档。",
      "2. 协同业务团队策划医疗器械渠道推广与私域裂变活动。",
      "任职要求：",
      "1. 熟悉医疗器械法规政策，有独立推进私域裂变项目经验。",
    ].join("\n");

    const result = analyzeJdMatch(jd, resume);
    expect(result).not.toBeNull();
    expect(result!.jdKeywords).toEqual(expect.arrayContaining(["医疗器械", "私域裂变"]));
    expect(result!.requirements.length).toBeGreaterThanOrEqual(2);
    expect(
      result!.requirements.some((req) => req.matchedKeywords.includes("医疗器械"))
    ).toBe(true);
  });
});
