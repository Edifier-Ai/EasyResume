import { nanoid } from "nanoid";
import type {
  Basics,
  ContentItem,
  LayoutSettings,
  Resume,
  ResumeMeta,
  Section,
  SectionType,
  TemplateId,
} from "./types";

export function nowIso(): string {
  return new Date().toISOString();
}

export function createId(): string {
  return nanoid(10);
}

/** 默认排版设置 */
export const DEFAULT_LAYOUT: LayoutSettings = {
  fontSize: 12,
  lineHeight: 1.5,
  spacing: "normal",
  pageMargin: 40,
  sidebarWidthPct: 34,
  fontFamily: "sans",
};

export function emptyBasics(): Basics {
  return {
    name: "",
    label: "",
    email: "",
    phone: "",
    url: "",
    summary: "",
    location: "",
    profiles: [],
  };
}

export function createContentItem(partial?: Partial<ContentItem>): ContentItem {
  return {
    id: createId(),
    text: "",
    heading: "",
    subheading: "",
    metrics: [],
    verified: false,
    source: "user",
    aiGenerated: false,
    ...partial,
  };
}

const SECTION_DEFAULT_TITLES: Record<SectionType, string> = {
  education: "教育经历",
  work: "工作经历",
  project: "项目经历",
  skill: "技能",
  custom: "自定义分区",
};

export function createSection(
  type: SectionType,
  partial?: Partial<Section>
): Section {
  return {
    id: createId(),
    type,
    title: SECTION_DEFAULT_TITLES[type],
    items: [createContentItem()],
    ...partial,
  };
}

/** 默认分区结构：教育 / 工作 / 项目 / 技能 */
export function defaultSections(): Section[] {
  return [
    createSection("work"),
    createSection("project"),
    createSection("education"),
    createSection("skill"),
  ];
}

export function createResume(templateId: TemplateId = "classic"): Resume {
  const ts = nowIso();
  return {
    id: createId(),
    basics: emptyBasics(),
    sections: defaultSections(),
    meta: {
      templateId,
      theme: { accentColor: "#2563eb", darkMode: false },
      layout: { ...DEFAULT_LAYOUT },
      createdAt: ts,
      updatedAt: ts,
      version: 1,
    },
  };
}

/** 为旧版本（无 layout/photo/meta）的简历补齐默认字段，保证向后兼容 */
export function migrateResume(resume: Resume): Resume {
  const meta = (resume.meta ?? {}) as Partial<ResumeMeta>;
  const ts = nowIso();
  return {
    ...resume,
    basics: { ...emptyBasics(), ...resume.basics },
    meta: {
      templateId: meta.templateId ?? "classic",
      createdAt: meta.createdAt ?? ts,
      updatedAt: meta.updatedAt ?? ts,
      version: meta.version ?? 1,
      layout: { ...DEFAULT_LAYOUT, ...(meta.layout ?? {}) },
      theme: {
        accentColor: meta.theme?.accentColor ?? "#2563eb",
        darkMode: meta.theme?.darkMode ?? false,
      },
    },
  };
}

/** 带示例内容的简历，用于首次体验 / 演示 / 体检引擎调试 */
export function createSampleResume(): Resume {
  const resume = createResume("classic");
  resume.basics = {
    name: "王晓明",
    label: "前端工程师",
    email: "xiaoming@example.com",
    phone: "138-0000-0000",
    url: "https://example.com",
    location: "上海",
    summary:
      "5 年前端经验，专注于性能优化与工程化建设，主导过多个千万级 DAU 产品的核心模块。",
    profiles: [
      { id: createId(), network: "GitHub", label: "GitHub", url: "https://github.com/example" },
    ],
  };

  const work = resume.sections.find((s) => s.type === "work")!;
  work.items = [
    createContentItem({
      heading: "某互联网公司",
      subheading: "高级前端工程师",
      dates: { start: "2022-03", end: "" },
      text: "<p>负责核心交易链路的前端架构升级，将首屏加载时间从 3.2s 优化至 1.1s，转化率提升 18%。</p><ul><li>搭建组件库与设计系统，覆盖 40+ 业务组件</li><li>推动 CI/CD 流程改造，发布效率提升 60%</li></ul>",
    }),
    createContentItem({
      heading: "某创业公司",
      subheading: "前端工程师",
      dates: { start: "2019-07", end: "2022-02" },
      text: "<p>参与从 0 到 1 搭建 SaaS 产品前端，独立完成管理后台与数据看板开发。</p>",
    }),
  ];

  const project = resume.sections.find((s) => s.type === "project")!;
  project.items = [
    createContentItem({
      heading: "开源可视化组件库",
      subheading: "作者 / 维护者",
      dates: { start: "2021-01", end: "" },
      text: "<p>开源图表组件库，GitHub 2.3k stars，被 30+ 企业项目采用。</p>",
    }),
  ];

  const edu = resume.sections.find((s) => s.type === "education")!;
  edu.items = [
    createContentItem({
      heading: "某大学",
      subheading: "计算机科学与技术 · 本科",
      dates: { start: "2015-09", end: "2019-06" },
      text: "<p>GPA 3.7/4.0，获校级奖学金两次。</p>",
    }),
  ];

  const skill = resume.sections.find((s) => s.type === "skill")!;
  skill.items = [
    createContentItem({
      text: "<p>TypeScript / React / Node.js / 性能优化 / 工程化</p>",
    }),
  ];

  return resume;
}

/** 计算简历内容哈希（用于报告过期判定与首筛缓存） */
export function hashResumeContent(resume: Resume): string {
  const payload = JSON.stringify({
    basics: resume.basics,
    sections: resume.sections,
    templateId: resume.meta.templateId,
  });
  // FNV-1a 32bit —— 轻量、确定性、纯前端，无需 crypto 依赖
  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(36);
}
