import { nanoid } from "nanoid";
import type {
  BasicFieldMeta,
  Basics,
  ContentItem,
  CustomField,
  LayoutSettings,
  PhotoConfig,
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

/** 默认排版设置（字段对齐 Magic Resume 设计面板） */
export const DEFAULT_LAYOUT: LayoutSettings = {
  fontSize: 12,
  lineHeight: 1.5,
  pageMargin: 40,
  sidebarWidthPct: 34,
  fontFamily: "sans",
  headerSize: 16,
  subheaderSize: 13,
  sectionSpacing: 32,
  paragraphSpacing: 14,
  useIconMode: true,
  centerSubtitle: true,
  flexibleHeaderLayout: false,
  autoOnePage: false,
};

/** 字号可选值（对齐 Magic Resume 的字号下拉） */
export const FONT_SIZE_OPTIONS = [12, 13, 14, 15, 16, 18, 20, 24];

export const DEFAULT_PHOTO_CONFIG: PhotoConfig = {
  visible: true,
  width: 90,
  height: 120,
  aspectRatio: "3:4",
  borderRadius: "none",
  customBorderRadius: 0,
};

/** 基础字段默认顺序与图标（name/label 固定在最前，不可删） */
export function defaultFieldOrder(): BasicFieldMeta[] {
  return [
    { key: "name", visible: true, icon: "User" },
    { key: "label", visible: true, icon: "Briefcase" },
    { key: "status", visible: true, icon: "Briefcase" },
    { key: "birthDate", visible: true, icon: "CalendarRange" },
    { key: "email", visible: true, icon: "Mail" },
    { key: "phone", visible: true, icon: "Phone" },
    { key: "location", visible: true, icon: "MapPin" },
    { key: "url", visible: true, icon: "Globe" },
    { key: "summary", visible: true, icon: "FileText" },
  ];
}

export function emptyBasics(): Basics {
  return {
    name: "",
    label: "",
    email: "",
    phone: "",
    url: "",
    summary: "",
    location: "",
    status: "",
    birthDate: "",
    photoConfig: { ...DEFAULT_PHOTO_CONFIG },
    layout: "left",
    fieldOrder: defaultFieldOrder(),
    customFields: [],
    githubKey: "",
    githubUsername: "",
    githubContributionsVisible: false,
  };
}

export function createCustomField(partial?: Partial<CustomField>): CustomField {
  return {
    id: createId(),
    label: "",
    value: "",
    icon: "User",
    visible: true,
    displayLabel: false,
    ...partial,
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
    visible: true,
    ...partial,
  };
}

const SECTION_DEFAULT_TITLES: Record<SectionType, string> = {
  education: "教育经历",
  work: "工作经历",
  project: "项目经历",
  skill: "专业技能",
  selfEvaluation: "自我评价",
  certificates: "证书作品",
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
    items: type === "certificates" ? [] : [createContentItem()],
    visible: true,
    ...partial,
  };
}

/** 默认分区结构：工作 / 项目 / 教育 / 技能 */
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

/** 旧版 profiles → 自定义字段 */
interface LegacyProfile {
  id?: string;
  network?: string;
  label?: string;
  url?: string;
}

/**
 * 为旧版本简历补齐默认字段，保证向后兼容：
 * - 无 layout/photo/meta → 补默认
 * - 旧 spacing 档位 → 换算为 px 级模块/段落间距
 * - 旧 profiles → customFields
 * - 无 fieldOrder/photoConfig/新基础字段 → 补默认
 * - 分区/条目补 visible
 */
export function migrateResume(resume: Resume): Resume {
  const meta = (resume.meta ?? {}) as Partial<ResumeMeta>;
  const oldLayout = (meta.layout ?? {}) as Record<string, unknown>;
  const ts = nowIso();

  // 旧间距档位换算（沿用旧公式 fontSize × 倍数）
  const num = (k: string, fallback: number): number =>
    typeof oldLayout[k] === "number" ? (oldLayout[k] as number) : fallback;
  const bool = (k: string, fallback: boolean): boolean =>
    typeof oldLayout[k] === "boolean" ? (oldLayout[k] as boolean) : fallback;
  const fontSize = num("fontSize", DEFAULT_LAYOUT.fontSize);
  const oldSpacing = oldLayout.spacing;
  const mult = oldSpacing === "compact" ? { s: 2.0, i: 1.0 } : oldSpacing === "loose" ? { s: 3.6, i: 2.0 } : { s: 2.8, i: 1.5 };
  const gap = { s: Math.round(fontSize * mult.s), i: Math.round(fontSize * mult.i) };

  const layout: LayoutSettings = {
    fontSize,
    lineHeight: num("lineHeight", DEFAULT_LAYOUT.lineHeight),
    pageMargin: num("pageMargin", DEFAULT_LAYOUT.pageMargin),
    sidebarWidthPct: num("sidebarWidthPct", DEFAULT_LAYOUT.sidebarWidthPct),
    fontFamily: oldLayout.fontFamily === "serif" ? "serif" : "sans",
    headerSize: num("headerSize", DEFAULT_LAYOUT.headerSize),
    subheaderSize: num("subheaderSize", DEFAULT_LAYOUT.subheaderSize),
    sectionSpacing: num("sectionSpacing", gap.s),
    paragraphSpacing: num("paragraphSpacing", gap.i),
    useIconMode: bool("useIconMode", DEFAULT_LAYOUT.useIconMode),
    centerSubtitle: bool("centerSubtitle", DEFAULT_LAYOUT.centerSubtitle),
    flexibleHeaderLayout: bool("flexibleHeaderLayout", DEFAULT_LAYOUT.flexibleHeaderLayout),
    autoOnePage: bool("autoOnePage", DEFAULT_LAYOUT.autoOnePage),
  };

  // 基础信息迁移
  const ob = (resume.basics ?? {}) as unknown as Record<string, unknown>;
  const legacyProfiles = Array.isArray(ob.profiles) ? (ob.profiles as LegacyProfile[]) : [];
  const basics: Basics = {
    ...emptyBasics(),
    ...ob,
    status: typeof ob.status === "string" ? ob.status : "",
    birthDate: typeof ob.birthDate === "string" ? ob.birthDate : "",
    layout: ob.layout === "center" || ob.layout === "right" ? ob.layout : "left",
    photoConfig: {
      ...DEFAULT_PHOTO_CONFIG,
      ...((ob.photoConfig as Partial<PhotoConfig> | undefined) ?? {}),
    },
    fieldOrder:
      Array.isArray(ob.fieldOrder) && ob.fieldOrder.length > 0
        ? sanitizeFieldOrder(ob.fieldOrder as BasicFieldMeta[])
        : defaultFieldOrder(),
    customFields:
      Array.isArray(ob.customFields) && ob.customFields.length > 0
        ? (ob.customFields as CustomField[]).map((c) => ({
            ...createCustomField(),
            ...c,
            visible: c.visible ?? true,
          }))
        : legacyProfiles.map((p) =>
            createCustomField({
              id: p.id ?? createId(),
              label: p.label || p.network || "个人网站",
              value: p.url ?? "",
              icon: "Globe",
            })
          ),
    githubKey: typeof ob.githubKey === "string" ? ob.githubKey : "",
    githubUsername: typeof ob.githubUsername === "string" ? ob.githubUsername : "",
    githubContributionsVisible: ob.githubContributionsVisible === true,
  };
  delete (basics as unknown as Record<string, unknown>).profiles;

  // 分区/条目迁移
  const sections: Section[] = (resume.sections ?? []).map((s) => ({
    ...s,
    visible: s.visible ?? true,
    items: (s.items ?? []).map((it) => ({ ...createContentItem(), ...it, visible: it.visible ?? true })),
  }));

  return {
    ...resume,
    basics,
    sections,
    meta: {
      templateId: meta.templateId ?? "classic",
      createdAt: meta.createdAt ?? ts,
      updatedAt: meta.updatedAt ?? ts,
      version: meta.version ?? 1,
      layout,
      theme: {
        accentColor: meta.theme?.accentColor ?? "#2563eb",
        darkMode: meta.theme?.darkMode ?? false,
      },
    },
  };
}

/**
 * 清洗已保存的 fieldOrder：丢弃未知键、补齐 visible/icon。
 * 注意：不补回"缺失的默认可删字段"——缺失即代表用户已删除该字段
 *（removeBasicField 以"键不存在"编码删除），迁移必须尊重删除。
 * 仅 name/label 固定字段在损坏数据下兜底补回。
 */
function sanitizeFieldOrder(saved: BasicFieldMeta[]): BasicFieldMeta[] {
  const defaults = defaultFieldOrder();
  const known = saved
    .filter((f) => defaults.some((d) => d.key === f.key))
    .map((f) => ({
      key: f.key,
      visible: f.visible ?? true,
      icon: f.icon || defaults.find((d) => d.key === f.key)?.icon || "User",
    }));
  const present = new Set(known.map((f) => f.key));
  const missingFixed = defaults.filter(
    (d) => (d.key === "name" || d.key === "label") && !present.has(d.key)
  );
  const rest = known.filter((f) => f.key !== "name" && f.key !== "label");
  return [...missingFixed, ...rest];
}

/** 带示例内容的简历，用于首次体验 / 演示 / 体检引擎调试 */
export function createSampleResume(): Resume {
  const resume = createResume("classic");
  resume.basics = {
    ...emptyBasics(),
    name: "王晓明",
    label: "前端工程师",
    email: "xiaoming@example.com",
    phone: "138-0000-0000",
    url: "https://example.com",
    location: "上海",
    status: "在职 · 看机会",
    birthDate: "1997-06",
    summary:
      "5 年前端经验，专注于性能优化与工程化建设，主导过多个千万级 DAU 产品的核心模块。",
    customFields: [
      createCustomField({ label: "GitHub", value: "https://github.com/example", icon: "Github" }),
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
      link: "https://github.com/example/charts",
      linkLabel: "",
      text: "<p>开源图表组件库，GitHub 2.3k stars，被 30+ 企业项目采用。</p>",
    }),
  ];

  const edu = resume.sections.find((s) => s.type === "education")!;
  edu.items = [
    createContentItem({
      heading: "某大学",
      subheading: "本科",
      major: "计算机科学与技术",
      degree: "本科",
      gpa: "3.7 / 4.0",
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
