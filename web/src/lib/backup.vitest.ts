import { describe, expect, it } from "vitest";
import {
  applyImportedResume,
  buildBackupPayload,
  parseBackup,
  parseExternalResume,
  parseJsonResume,
  parseLinkedInImport,
} from "./backup";
import { createContentItem, createResume, createSection } from "./schema";

describe("credential-free backups", () => {
  it("removes the GitHub token without mutating the live resume", () => {
    const resume = createResume();
    resume.basics.githubKey = "github_pat_secret";

    const backup = buildBackupPayload({
      resumes: [resume],
      reports: [],
      shares: [
        {
          code: "public-code",
          resumeId: resume.id,
          reportKey: "report-1",
          createdAt: new Date().toISOString(),
          expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
        },
      ],
    });

    expect(backup.credentialsExcluded).toBe(true);
    expect(backup.sharePointersExcluded).toBe(true);
    expect(backup.shares).toEqual([]);
    expect(backup.resumes[0].basics.githubKey).toBe("");
    expect(resume.basics.githubKey).toBe("github_pat_secret");
  });

  it("rejects an unversioned full-backup envelope", () => {
    expect(parseBackup({ resumes: [] })).toBeNull();
  });

  it("accepts a legacy single-resume export but strips credentials", () => {
    const resume = createResume();
    resume.basics.githubKey = "legacy-secret";

    const parsed = parseBackup({ resume });

    expect(parsed?.resumes).toHaveLength(1);
    expect(parsed?.resumes[0].basics.githubKey).toBe("");
  });

  it("ignores share pointers from older versioned backups", () => {
    const parsed = parseBackup({
      $schema: "https://resume.esaylab.com/schema/backup-v1.json",
      app: "easy-resume",
      version: 1,
      resumes: [],
      reports: [],
      shares: [
        {
          code: "legacy-code",
          resumeId: "resume-1",
          reportKey: "report-1",
          createdAt: "2026-01-01T00:00:00.000Z",
          expiresAt: "2026-02-01T00:00:00.000Z",
        },
      ],
    });

    expect(parsed?.shares).toEqual([]);
  });
});

describe("unified external resume parsers (JSON Resume & LinkedIn)", () => {
  it("parses a standard JSON Resume object into internal Resume schema", () => {
    const jsonResume = {
      $schema: "https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json",
      basics: {
        name: "林清",
        label: "后端开发工程师",
        email: "linqing@example.com",
        phone: "13800138000",
        url: "https://linqing.dev",
        summary: "专注于高并发分布式系统建设。",
        location: { city: "杭州", region: "浙江" },
        profiles: [{ network: "GitHub", url: "https://github.com/linqing" }],
      },
      work: [
        {
          name: "星河科技",
          position: "高级后端工程师",
          startDate: "2022-04-01",
          endDate: "Present",
          summary: "负责核心订单交易服务重构",
          highlights: ["峰值 QPS 从 4k 提升至 18k", "核心接口 P99 延迟下降 52%"],
        },
      ],
      education: [
        {
          institution: "浙江大学",
          area: "软件工程",
          studyType: "硕士",
          startDate: "2019-09",
          endDate: "2022-03",
          score: "3.85/4.0",
        },
      ],
      skills: [{ name: "后端", keywords: ["Go", "PostgreSQL", "Redis"] }],
      certificates: [{ name: "AWS Solutions Architect", issuer: "AWS", date: "2024-05" }],
    };

    const parsed = parseJsonResume(jsonResume);
    expect(parsed).not.toBeNull();
    expect(parsed!.basics.name).toBe("林清");
    expect(parsed!.basics.location).toBe("杭州, 浙江");
    expect(parsed!.basics.customFields[0]?.value).toBe("https://github.com/linqing");

    const work = parsed!.sections.find((s) => s.type === "work");
    expect(work?.items[0]?.heading).toBe("星河科技");
    expect(work?.items[0]?.dates).toEqual({ start: "2022-04", end: "" });
    expect(work?.items[0]?.text).toContain("峰值 QPS");

    const edu = parsed!.sections.find((s) => s.type === "education");
    expect(edu?.items[0]?.major).toBe("软件工程");
    expect(edu?.items[0]?.gpa).toBe("3.85/4.0");

    const certs = parsed!.sections.find((s) => s.type === "certificates");
    expect(certs?.items[0]?.heading).toBe("AWS Solutions Architect");

    const unified = parseExternalResume(JSON.stringify(jsonResume));
    expect(unified?.format).toBe("json-resume");
  });

  it("parses LinkedIn JSON and LinkedIn exported plain text", () => {
    const linkedInJson = {
      firstName: "陈",
      lastName: "默",
      headline: "数据分析师",
      emailAddress: "chenmo@example.com",
      geoLocationName: "深圳",
      publicIdentifier: "chenmo-data",
      positions: [
        {
          companyName: "云帆数科",
          title: "数据分析师",
          startDate: { year: 2021, month: 7 },
          endDate: { year: 2024, month: 6 },
          description: "搭建全链路增长指标体系。",
        },
      ],
      educations: [
        {
          schoolName: "中山大学",
          degreeName: "本科",
          fieldOfStudy: "统计学",
          startDate: { year: 2017, month: 9 },
          endDate: { year: 2021, month: 6 },
        },
      ],
      skills: [{ name: "SQL" }, { name: "Python" }],
    };

    const fromJson = parseLinkedInImport(linkedInJson);
    expect(fromJson).not.toBeNull();
    expect(fromJson!.basics.name).toBe("默陈");
    expect(fromJson!.basics.url).toBe("https://www.linkedin.com/in/chenmo-data");
    expect(fromJson!.sections.find((s) => s.type === "work")?.items[0]?.dates).toEqual({
      start: "2021-07",
      end: "2024-06",
    });

    const linkedInText = `
Alex Zhang
Senior Frontend Engineer
Shanghai, China
Contact
alex@example.com
www.linkedin.com/in/alex-zhang-fe
Top Skills
TypeScript
React
Next.js
Summary
6 years building web applications with focus on performance.
Experience
Acme Cloud
Senior Frontend Engineer
Mar 2022 - Present (3 years)
Led checkout redesign and improved conversion by 14%.
Education
Fudan University
Bachelor, Computer Science
2014 - 2018
Page 1 of 1
`;
    const fromText = parseExternalResume(linkedInText);
    expect(fromText?.format).toBe("linkedin-text");
    expect(fromText?.resume.basics.name).toBe("Alex Zhang");
    expect(fromText?.resume.basics.email).toBe("alex@example.com");
    expect(fromText?.resume.sections.find((s) => s.type === "work")?.items[0]?.heading).toBe("Acme Cloud");
    expect(fromText?.resume.sections.find((s) => s.type === "work")?.items[0]?.dates).toEqual({
      start: "2022-03",
      end: "",
    });
    expect(fromText?.resume.sections.find((s) => s.type === "education")?.items[0]?.heading).toBe(
      "Fudan University"
    );
  });

  it("does not misclassify ordinary pasted Chinese resumes as LinkedIn text", () => {
    const plainChineseResume = `林知远
前端工程师
lin.zhiyuan@example.com
13800138000
工作经历
2022.03 - 至今 星河科技 前端工程师
40% 的加载耗时下降，覆盖 12 个业务模块。
项目经历
2023.01 - 2024.12 数据看板
搭建组件库，将首屏加载时间从 3.2 秒降至 1.1 秒。
教育经历
2018.09 - 2022.06 江南大学 计算机科学与技术 本科
专业技能
React、TypeScript、Node.js、Git`;

    expect(parseLinkedInImport(plainChineseResume)).toBeNull();
    expect(parseExternalResume(plainChineseResume)).toBeNull();
  });
});

describe("applyImportedResume modes (create / overwrite / merge)", () => {
  it("supports create, overwrite, and non-destructive deduplicating merge", () => {
    const existing = createResume("modern");
    existing.basics.name = "原姓名";
    existing.basics.email = "";
    existing.meta.version = 3;
    const workSec = existing.sections.find((s) => s.type === "work")!;
    workSec.items = [
      createContentItem({
        heading: "已有公司",
        subheading: "前端工程师",
        dates: { start: "2021-01", end: "2023-01" },
        text: "<p>原有经历描述</p>",
      }),
    ];

    const incoming = createResume("classic");
    incoming.basics.name = "新姓名";
    incoming.basics.email = "new@example.com";
    incoming.basics.githubKey = "ghp_should_be_stripped";
    incoming.sections = [
      createSection("work", {
        items: [
          createContentItem({
            heading: "已有公司",
            subheading: "前端工程师",
            dates: { start: "2021-01", end: "2023-01" },
            text: "<p>原有经历描述</p>",
          }),
          createContentItem({
            heading: "新增公司",
            subheading: "高级前端",
            dates: { start: "2023-02", end: "" },
            text: "<p>主导前端架构升级</p>",
          }),
        ],
      }),
      createSection("certificates", {
        title: "证书与荣誉",
        items: [createContentItem({ heading: "软考高级" })],
      }),
    ];

    // create: new id, version 1, secret stripped
    const created = applyImportedResume(existing, incoming, "create");
    expect(created.id).not.toBe(existing.id);
    expect(created.meta.version).toBe(1);
    expect(created.basics.name).toBe("新姓名");
    expect(created.basics.githubKey).toBe("");

    // overwrite: preserves existing id & templateId, bumps version, replaces basics & sections
    const overwritten = applyImportedResume(existing, incoming, "overwrite");
    expect(overwritten.id).toBe(existing.id);
    expect(overwritten.meta.templateId).toBe("modern");
    expect(overwritten.meta.version).toBe(4);
    expect(overwritten.basics.name).toBe("新姓名");
    expect(overwritten.sections.find((s) => s.type === "work")?.items).toHaveLength(2);

    // merge: keeps existing non-empty name, fills empty email, deduplicates identical work item, adds new item & new section
    const merged = applyImportedResume(existing, incoming, "merge");
    expect(merged.id).toBe(existing.id);
    expect(merged.meta.version).toBe(4);
    expect(merged.basics.name).toBe("原姓名");
    expect(merged.basics.email).toBe("new@example.com");
    const mergedWork = merged.sections.find((s) => s.type === "work")!;
    expect(mergedWork.items).toHaveLength(2);
    expect(mergedWork.items.map((i) => i.heading)).toEqual(["已有公司", "新增公司"]);
    expect(merged.sections.find((s) => s.type === "certificates")?.items[0]?.heading).toBe("软考高级");
  });
});
