import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ScreeningReport } from "../types";
import { createSampleResume } from "../schema";
import { useSettings } from "../settings";

const callModelText = vi.fn();

vi.mock("./provider", async (importOriginal) => {
  const original = await importOriginal<typeof import("./provider")>();
  return { ...original, callModelText: (...args: unknown[]) => callModelText(...args) };
});

const {
  analyzeJdSemantic,
  chatResumeCoach,
  generateApplicationCopy,
  runDeepCheckup,
  runHrFollowup,
  translateResumeBilingual,
} = await import("./advanced");
const { runCheckup } = await import("../checkup/engine");
const { findFactBoundaryWarnings } = await import("../rewrite");
const { useReviewSuggestions } = await import("../reviewSuggestions");
const { ModelError } = await import("./provider");
const { PREVIEW_MODE_LABEL } = await import("../copy");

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

describe("application copy and bilingual translation", () => {
  it("returns structured templates and redacted copy prompts without calling model when API key is missing", async () => {
    useSettings.setState({ byokEnabled: false, apiKey: "" });
    const kinds = ["boss_greeting", "cover_letter", "self_intro_60s", "email_body"] as const;

    for (const kind of kinds) {
      const res = await generateApplicationCopy({
        kind,
        resume,
        targetCompany: "示例团队",
        targetRole: "前端工程师",
        agentId: "universe-factory",
      });
      expect(res.isPreview).toBe(true);
      expect(res.modeLabel).toBe(PREVIEW_MODE_LABEL);
      expect(res.content.length).toBeGreaterThan(20);
      expect(res.promptToCopy).toContain("宇宙厂 HR");
      // 脱敏校验：绝不泄露真实邮箱或手机号
      expect(res.promptToCopy).not.toContain(resume.basics.email);
      expect(res.promptToCopy).not.toContain(resume.basics.phone);
      if (kind === "email_body") {
        expect(res.subject).toBeTruthy();
      }
    }
    expect(callModelText).not.toHaveBeenCalled();
  });

  it("uses the real LLM channel and HR persona context for application copy when BYOK is configured", async () => {
    callModelText.mockResolvedValueOnce(
      JSON.stringify({
        subject: "应聘前端工程师-候选人-性能优化与组件库",
        content: "您好，我曾将首屏加载时间从 3.2s 优化至 1.1s，转化率提升 18%，附件为个人简历。",
        highlights: ["首屏加载时间从 3.2s 优化至 1.1s"],
      })
    );

    const res = await generateApplicationCopy({
      kind: "email_body",
      resume,
      targetRole: "前端工程师",
      agentId: "universe-factory",
    });

    expect(callModelText).toHaveBeenCalledTimes(1);
    expect(callModelText.mock.calls[0][0].prompt).toContain("宇宙厂 HR");
    expect(callModelText.mock.calls[0][0].prompt).not.toContain(resume.basics.email);
    expect(res.isPreview).toBe(false);
    expect(res.subject).toContain("前端工程师");
    expect(res.content).toContain("3.2s");
    expect(res.warnings).toEqual([]);
  });

  it("provides redacted translation prompt offline and builds bilingual resume copy via PII-redacted model call", async () => {
    useSettings.setState({ byokEnabled: false, apiKey: "" });
    const offline = await translateResumeBilingual({
      resume,
      direction: "zh-to-en",
      targetRole: "Frontend Engineer",
    });
    expect(offline.isPreview).toBe(true);
    expect(offline.modeLabel).toBe(PREVIEW_MODE_LABEL);
    expect(offline.translatedResume).toBeNull();
    expect(offline.promptToCopy).not.toContain(resume.basics.name);
    expect(offline.promptToCopy).not.toContain(resume.basics.email);
    expect(offline.promptToCopy).not.toContain(resume.basics.phone);
    expect(callModelText).not.toHaveBeenCalled();

    useSettings.setState({ byokEnabled: true, apiKey: "sk-ant-test" });
    const workSection = resume.sections[0];
    const workItem = workSection.items[0];
    callModelText.mockResolvedValueOnce(
      JSON.stringify({
        basics: {
          label: "Frontend Engineer",
          location: "Shanghai",
          status: "Open to opportunities",
          summary: "5 years of frontend engineering focused on performance optimization.",
        },
        sections: [
          {
            sectionId: workSection.id,
            title: "Work Experience",
            items: [
              {
                itemId: workItem.id,
                heading: "Tech Company",
                subheading: "Senior Frontend Engineer",
                major: "",
                degree: "",
                text: "- Upgraded core checkout architecture, cutting FCP from 3.2s to 1.1s and lifting conversion by 18%.",
              },
            ],
          },
        ],
      })
    );

    const translated = await translateResumeBilingual({
      resume,
      direction: "zh-to-en",
      outputLanguage: "bilingual",
    });

    expect(callModelText).toHaveBeenCalledTimes(1);
    expect(callModelText.mock.calls[0][0].prompt).not.toContain(resume.basics.email);
    expect(callModelText.mock.calls[0][0].prompt).not.toContain(resume.basics.phone);
    expect(callModelText.mock.calls[0][0].prompt).not.toContain(resume.basics.name);
    expect(translated.isPreview).toBe(false);
    expect(translated.targetLanguage).toBe("bilingual");
    expect(translated.translatedResume).not.toBeNull();
    expect(translated.translatedResume!.parentId).toBe(resume.id);
    expect(translated.translatedResume!.language).toBe("bilingual");
    // 本地隐私字段应完好保留
    expect(translated.translatedResume!.basics.email).toBe(resume.basics.email);
    expect(translated.translatedResume!.basics.phone).toBe(resume.basics.phone);
    expect(translated.translatedResume!.basics.label).toContain("Frontend Engineer");
    expect(translated.translatedResume!.sections[0].items[0].text).toContain("3.2s to 1.1s");
  });
});

describe("deep checkup redaction, evidence normalization, placeholders, and review suggestion dismissal", () => {
  it("redacts PII inside localReport/localResult, keeps missing-info confidence, supports ellipsis/English quotes, and flags placeholders", async () => {
    const piiResume = createSampleResume();
    piiResume.basics.email = "secret_user@example.com";
    piiResume.basics.phone = "13800138999";
    piiResume.basics.summary = "5 年前端开发经验，聚焦性能优化。";
    const workSection = piiResume.sections[0];
    const workItem = workSection.items[0];
    workItem.text = "<p>联系 13800138999，将首屏加载时间从 3.2s 优化至 1.1s，转化率提升 18%。</p>";

    const localReport = runCheckup(piiResume);
    callModelText.mockResolvedValueOnce(
      JSON.stringify({
        summary: "目标清晰，核心指标有支撑。",
        strengths: [
          '证据"首屏加载时间从3.2s...1.1s"→ 性能收益明确',
        ],
        risks: [
          {
            title: "缺少开源作品或线上演示链接",
            kind: "missing",
            sectionId: workSection.id,
            itemId: workItem.id,
            evidence: "未提供",
            impact: "技术面试前难以直观验证代码质量",
            action: "补充可公开访问的项目链接",
            confidence: "high",
          },
        ],
        priorityActions: ["补充项目演示链接"],
        edits: [
          {
            sectionId: "basics",
            itemId: "summary",
            evidence: "5 年前端开发经验",
            suggested: "5 年前端开发经验，专注性能优化与核心转化链路提升，【待确认：代表项目体量】。",
            reason: "补充代表成果占位",
          },
        ],
      })
    );

    const deep = await runDeepCheckup(piiResume, localReport, {
      jdText: "熟悉 React 与性能优化，联系 hr@company.com",
    });

    const sentPrompt = callModelText.mock.calls[0][0].prompt as string;
    expect(sentPrompt).not.toContain("13800138999");
    expect(sentPrompt).not.toContain("secret_user@example.com");
    expect(sentPrompt).not.toContain("hr@company.com");

    expect(deep.strengths).toHaveLength(1);
    expect(deep.risks[0]).toMatchObject({
      kind: "missing",
      confidence: "high",
      evidence: "未提供（信息缺失）",
      sectionId: workSection.id,
      itemId: workItem.id,
    });
    expect(deep.edits).toHaveLength(1);
    expect(deep.edits[0].sectionId).toBe("basics");
    expect(deep.edits[0].itemId).toBe("summary");
    expect(deep.edits[0].warnings.some((w) => w.includes("占位项"))).toBe(true);

    // 事实边界检测：识别占位符、英文职责升级词，并放行 10000 与 1万 / 10k 等值数字
    const boundary = findFactBoundaryWarnings(
      "参与用户增长活动，覆盖 10000 名活跃用户。",
      "Led 用户增长活动，覆盖 1万 名活跃用户，【待确认：转化率】。"
    );
    expect(boundary.some((w) => w.includes("占位项"))).toBe(true);
    expect(boundary.some((w) => w.includes("led"))).toBe(true);
    expect(boundary.some((w) => w.includes("1万"))).toBe(false);

    // reviewSuggestions 会话级忽略记忆：重新同步相同确定性 ID 不复活，消除后自动释放
    const store = useReviewSuggestions.getState();
    store.clearResume("r-dismiss-test");
    store.replaceSource("r-dismiss-test", "checkup", [
      {
        id: "chk-aiTaste-stable1",
        sectionId: "sec1",
        itemId: "item1",
        evidence: "抓手",
        message: "「抓手」偏空泛",
        warnings: [],
        isPreview: false,
        baseItemText: "打造抓手",
      },
    ]);
    const fullId = useReviewSuggestions.getState().suggestions[0].id;
    store.dismiss(fullId);
    expect(useReviewSuggestions.getState().suggestions).toHaveLength(0);

    // 再次全量同步同一问题不应复活
    store.replaceSource("r-dismiss-test", "checkup", [
      {
        id: "chk-aiTaste-stable1",
        sectionId: "sec1",
        itemId: "item1",
        evidence: "抓手",
        message: "「抓手」偏空泛",
        warnings: [],
        isPreview: false,
        baseItemText: "打造抓手",
      },
    ]);
    expect(useReviewSuggestions.getState().suggestions).toHaveLength(0);

    // 问题修复后同步空列表，忽略记录自动释放
    store.replaceSource("r-dismiss-test", "checkup", []);
    expect(useReviewSuggestions.getState().dismissedByResume["r-dismiss-test"]).toBeUndefined();
  });
});
