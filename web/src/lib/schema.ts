import { nanoid } from "nanoid";
import { sanitizeRichTextHtml } from "./sanitizeRichText";
import { htmlToText } from "./richtext";
import type {
  BasicFieldMeta,
  Basics,
  ContentItem,
  CustomField,
  DiffChangeKind,
  ForkResumeForJdOptions,
  LayoutSettings,
  PhotoConfig,
  Resume,
  ResumeDiffResult,
  ResumeFieldDiff,
  ResumeItemDiff,
  ResumeLanguage,
  ResumeMeta,
  ResumeSectionDiff,
  ResumeTheme,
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
  certificates: "证书与荣誉",
  custom: "自定义模块",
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

export const ALL_TEMPLATE_IDS: readonly TemplateId[] = [
  "classic",
  "modern",
  "minimal",
  "elegant",
  "banner-curve",
  "banner-flat",
  "header-dark",
  "sidebar-left",
  "sidebar-right",
  "timeline",
  "compact",
  "card",
];

const TEMPLATE_ID_SET: ReadonlySet<string> = new Set(ALL_TEMPLATE_IDS);

export function isTemplateId(value: unknown): value is TemplateId {
  return typeof value === "string" && TEMPLATE_ID_SET.has(value);
}

/** 展示用文档标题：优先独立 meta.title，其次简历姓名，再回落「未命名简历」。 */
export function resumeDisplayName(resume: Pick<Resume, "basics" | "meta">): string {
  const title = resume.meta?.title?.trim();
  if (title) return title;
  const name = resume.basics?.name?.trim();
  if (name) return name;
  return "未命名简历";
}

const SECTION_TYPE_SET: ReadonlySet<string> = new Set([
  "education",
  "work",
  "project",
  "skill",
  "selfEvaluation",
  "certificates",
  "custom",
]);

const RESUME_LANGUAGE_SET: ReadonlySet<string> = new Set<ResumeLanguage>([
  "zh",
  "en",
  "bilingual",
]);

function normalizeLanguage(value: unknown): ResumeLanguage | undefined {
  return typeof value === "string" && RESUME_LANGUAGE_SET.has(value)
    ? (value as ResumeLanguage)
    : undefined;
}

const str = (v: unknown): string => (typeof v === "string" ? v : "");

/**
 * 为旧版本简历补齐默认字段，保证向后兼容：
 * - 无 layout/photo/meta → 补默认
 * - 旧 spacing 档位 → 换算为 px 级模块/段落间距
 * - 旧 profiles → customFields
 * - 无 fieldOrder/photoConfig/新基础字段 → 补默认
 * - 分区/条目补 visible
 *
 * F8-1 容错兜底：对损坏数据（非对象输入、缺 meta/basics/sections、
 * 字段类型错乱）不抛错，尽力还原一份可用骨架；id 缺失时重新生成，
 * 保证「一条坏数据不打崩整列表」。
 */
export function migrateResume(resume: Resume): Resume {
  const input: Record<string, unknown> =
    resume && typeof resume === "object"
      ? (resume as unknown as Record<string, unknown>)
      : {};
  const id = str(input.id) || createId();
  const meta = (
    input.meta && typeof input.meta === "object" ? input.meta : {}
  ) as Partial<ResumeMeta>;
  const oldLayout = (
    meta.layout && typeof meta.layout === "object" ? meta.layout : {}
  ) as Record<string, unknown>;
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

  // 基础信息迁移（缺 basics 视为空对象，字符串字段逐个验型）
  const ob = (
    input.basics && typeof input.basics === "object" ? input.basics : {}
  ) as Record<string, unknown>;
  const legacyProfiles = Array.isArray(ob.profiles) ? (ob.profiles as LegacyProfile[]) : [];
  const basics: Basics = {
    ...emptyBasics(),
    ...ob,
    name: str(ob.name),
    label: str(ob.label),
    email: str(ob.email),
    phone: str(ob.phone),
    url: str(ob.url),
    summary: str(ob.summary),
    location: str(ob.location),
    status: str(ob.status),
    birthDate: str(ob.birthDate),
    photo: typeof ob.photo === "string" ? ob.photo : undefined,
    layout: ob.layout === "center" || ob.layout === "right" ? ob.layout : "left",
    photoConfig: {
      ...DEFAULT_PHOTO_CONFIG,
      ...((ob.photoConfig && typeof ob.photoConfig === "object"
        ? ob.photoConfig
        : undefined) as Partial<PhotoConfig> | undefined),
    },
    fieldOrder:
      Array.isArray(ob.fieldOrder) && ob.fieldOrder.length > 0
        ? sanitizeFieldOrder(ob.fieldOrder as BasicFieldMeta[])
        : defaultFieldOrder(),
    customFields:
      Array.isArray(ob.customFields) && ob.customFields.length > 0
        ? (ob.customFields as CustomField[])
            .filter((c) => Boolean(c) && typeof c === "object")
            .map((c) => ({
              ...createCustomField(),
              ...c,
              visible: c.visible ?? true,
            }))
        : legacyProfiles
            .filter((p) => Boolean(p) && typeof p === "object")
            .map((p) =>
              createCustomField({
                id: p.id ?? createId(),
                label: p.label || p.network || "个人网站",
                value: p.url ?? "",
                icon: "Globe",
              })
            ),
    githubKey: str(ob.githubKey),
    githubUsername: str(ob.githubUsername),
    githubContributionsVisible: ob.githubContributionsVisible === true,
  };
  delete (basics as unknown as Record<string, unknown>).profiles;

  // 分区/条目迁移（非对象分区/条目直接隔离丢弃）
  const sections: Section[] = (
    Array.isArray(input.sections) ? input.sections : []
  )
    .filter((s): s is Section => Boolean(s) && typeof s === "object")
    .map((s) => {
      const type: SectionType = SECTION_TYPE_SET.has(s.type) ? s.type : "custom";
      return {
        ...s,
        id: str(s.id) || createId(),
        type,
        title: str(s.title) || SECTION_DEFAULT_TITLES[type],
        visible: s.visible ?? true,
        items: (Array.isArray(s.items) ? s.items : [])
          .filter((it): it is ContentItem => Boolean(it) && typeof it === "object")
          .map((it) => ({
            ...createContentItem(),
            ...it,
            id: str(it.id) || createId(),
            // JSON backups and legacy IndexedDB records are untrusted at this
            // boundary. Persist only the editor's non-executable HTML subset.
            text: sanitizeRichTextHtml(str(it.text)),
            metrics: Array.isArray(it.metrics) ? it.metrics : [],
            visible: it.visible ?? true,
          })),
      };
    });

  const theme = (
    meta.theme && typeof meta.theme === "object" ? meta.theme : {}
  ) as Partial<ResumeTheme>;

  const title = str(meta.title).trim();
  const tags = Array.isArray(meta.tags)
    ? [...new Set(meta.tags.map((t) => str(t).trim()).filter(Boolean))].slice(0, 8)
    : undefined;
  const isSample = meta.isSample === true ? true : undefined;

  const metaObj = meta as Record<string, unknown>;
  const parentId = str(input.parentId ?? metaObj.parentId).trim() || undefined;
  const targetRole = str(input.targetRole ?? metaObj.targetRole).trim() || undefined;
  const targetCompany = str(input.targetCompany ?? metaObj.targetCompany).trim() || undefined;
  const targetJdText = str(input.targetJdText ?? metaObj.targetJdText).trim() || undefined;
  const language = normalizeLanguage(input.language ?? metaObj.language);

  return {
    id,
    basics,
    sections,
    ...(parentId ? { parentId } : {}),
    ...(targetRole ? { targetRole } : {}),
    ...(targetCompany ? { targetCompany } : {}),
    ...(targetJdText ? { targetJdText } : {}),
    ...(language ? { language } : {}),
    meta: {
      ...(title ? { title } : {}),
      ...(tags && tags.length > 0 ? { tags } : {}),
      ...(isSample ? { isSample: true } : {}),
      templateId: (
        TEMPLATE_ID_SET.has(meta.templateId ?? "") ? meta.templateId : "classic"
      ) as TemplateId,
      createdAt: str(meta.createdAt) || ts,
      updatedAt: str(meta.updatedAt) || ts,
      version:
        typeof meta.version === "number" && Number.isFinite(meta.version)
          ? meta.version
          : 1,
      layout,
      theme: {
        accentColor: theme.accentColor ?? "#2563eb",
        darkMode: theme.darkMode ?? false,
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
    .filter((f) => Boolean(f) && typeof f === "object" && defaults.some((d) => d.key === f.key))
    .map((f) => ({
      key: f.key,
      visible: f.visible ?? true,
      icon: f.icon || defaults.find((d) => d.key === f.key)?.icon || "User",
    }));
  const present = new Set(known.map((f) => f.key));
  // 固定字段 name/label：已存在的按默认顺序放回最前，缺失的兜底补回。
  //（注意不能只补"缺失的"——rest 过滤掉了 name/label，若不把已存在的放回去，
  // 每次迁移都会把姓名/职位行从 fieldOrder 里丢掉。）
  const fixedPresent = defaults
    .filter((d) => d.key === "name" || d.key === "label")
    .map((d) => known.find((f) => f.key === d.key))
    .filter((f): f is BasicFieldMeta => Boolean(f));
  const missingFixed = defaults.filter(
    (d) => (d.key === "name" || d.key === "label") && !present.has(d.key)
  );
  const rest = known.filter((f) => f.key !== "name" && f.key !== "label");
  return [...fixedPresent, ...missingFixed, ...rest];
}

/** 带示例内容的简历，用于首次体验 / 演示 / 体检引擎调试 */
export function createSampleResume(templateId: TemplateId = "classic"): Resume {
  const resume = createResume(templateId);
  resume.meta.title = "示例简历 · 前端工程师";
  resume.meta.isSample = true;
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

// ---------------------------------------------------------------------------
// 按 JD 派生定制版本与结构化差异对比
// ---------------------------------------------------------------------------

function deepCloneResume(resume: Resume): Resume {
  return typeof structuredClone === "function"
    ? structuredClone(resume)
    : (JSON.parse(JSON.stringify(resume)) as Resume);
}

/**
 * 基于源简历按目标岗位 JD 派生一份独立定制副本。
 * 保留原有模块与条目 ID，以便后续通过 diffResumes 进行精确的结构化差异对比。
 */
export function createJdForkResume(
  source: Resume,
  options: ForkResumeForJdOptions = {}
): Resume {
  const normalized = migrateResume(source);
  const cloned = deepCloneResume(normalized);
  const ts = nowIso();

  const targetCompany = options.targetCompany?.trim() || undefined;
  const targetRole = options.targetRole?.trim() || undefined;
  const targetJdText = options.targetJdText?.trim() || undefined;
  const language = normalizeLanguage(options.language) ?? normalized.language ?? "zh";

  const baseName = resumeDisplayName(normalized);
  const suffix = [targetCompany, targetRole].filter(Boolean).join(" · ") || "岗位定制版";
  const title = options.title?.trim() || `${baseName}（${suffix}）`;

  const mergedTags = [
    ...new Set(
      [
        ...(normalized.meta.tags ?? []),
        ...(options.tags ?? []),
        targetCompany ?? "",
        targetRole ?? "",
      ]
        .map((t) => t.trim())
        .filter(Boolean)
    ),
  ].slice(0, 8);

  const nextMeta: ResumeMeta = {
    ...cloned.meta,
    title,
    createdAt: ts,
    updatedAt: ts,
    version: 1,
  };
  delete nextMeta.isSample;
  if (mergedTags.length > 0) nextMeta.tags = mergedTags;
  else delete nextMeta.tags;

  return {
    id: createId(),
    basics: cloned.basics,
    sections: cloned.sections,
    parentId: normalized.id,
    ...(targetRole ? { targetRole } : {}),
    ...(targetCompany ? { targetCompany } : {}),
    ...(targetJdText ? { targetJdText } : {}),
    language,
    meta: nextMeta,
  };
}

function normalizeDiffText(value: string | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

function diffKindFor(before: string, after: string): DiffChangeKind | null {
  if (before === after) return null;
  if (!before && after) return "added";
  if (before && !after) return "removed";
  return "modified";
}

function pushFieldDiff(
  out: ResumeFieldDiff[],
  field: string,
  label: string,
  beforeRaw: string | undefined,
  afterRaw: string | undefined
): void {
  const before = normalizeDiffText(beforeRaw);
  const after = normalizeDiffText(afterRaw);
  const kind = diffKindFor(before, after);
  if (!kind) return;
  out.push({ field, label, kind, before, after });
}

function formatDates(item: ContentItem): string {
  const start = item.dates?.start?.trim() ?? "";
  const end = item.dates?.end?.trim() ?? "";
  if (!start && !end) return "";
  return `${start || "?"} ~ ${end || "至今"}`;
}

function itemDisplayHeading(item: ContentItem): string {
  return (
    item.heading?.trim() ||
    item.subheading?.trim() ||
    normalizeDiffText(htmlToText(item.text)).slice(0, 28) ||
    "未命名条目"
  );
}

function collectItemFieldDiffs(base: ContentItem, target: ContentItem): ResumeFieldDiff[] {
  const diffs: ResumeFieldDiff[] = [];
  pushFieldDiff(diffs, "heading", "名称", base.heading, target.heading);
  pushFieldDiff(diffs, "subheading", "角色/职位", base.subheading, target.subheading);
  pushFieldDiff(diffs, "dates", "起止时间", formatDates(base), formatDates(target));
  pushFieldDiff(diffs, "major", "专业", base.major, target.major);
  pushFieldDiff(diffs, "degree", "学历", base.degree, target.degree);
  pushFieldDiff(diffs, "gpa", "成绩/GPA", base.gpa, target.gpa);
  pushFieldDiff(diffs, "link", "链接", base.link, target.link);
  pushFieldDiff(diffs, "text", "正文内容", htmlToText(base.text), htmlToText(target.text));
  const baseVis = base.visible ?? true;
  const targetVis = target.visible ?? true;
  if (baseVis !== targetVis) {
    diffs.push({
      field: "visible",
      label: "显示状态",
      kind: "modified",
      before: baseVis ? "显示" : "隐藏",
      after: targetVis ? "显示" : "隐藏",
    });
  }
  return diffs;
}

function serializeCustomFields(fields: CustomField[]): string {
  return fields
    .filter((f) => f.visible !== false && (f.label.trim() || f.value.trim()))
    .map((f) => `${f.label.trim()}: ${f.value.trim()}`)
    .join(" | ");
}

function buildWholeItemDiff(item: ContentItem, kind: "added" | "removed"): ResumeItemDiff {
  const summaryText = [
    item.subheading?.trim(),
    formatDates(item),
    normalizeDiffText(htmlToText(item.text)),
  ]
    .filter(Boolean)
    .join(" · ");
  const fields: ResumeFieldDiff[] = [];
  if (summaryText) {
    fields.push({
      field: "text",
      label: "条目内容",
      kind,
      before: kind === "removed" ? summaryText : "",
      after: kind === "added" ? summaryText : "",
    });
  }
  return {
    itemId: item.id,
    heading: itemDisplayHeading(item),
    kind,
    fields,
  };
}

/** 对比两份简历的结构化差异（适用于主简历与按 JD 派生定制版的差异审阅）。 */
export function diffResumes(baseInput: Resume, targetInput: Resume): ResumeDiffResult {
  const base = migrateResume(baseInput);
  const target = migrateResume(targetInput);

  const metaChanges: ResumeFieldDiff[] = [];
  pushFieldDiff(metaChanges, "title", "文档名", base.meta.title, target.meta.title);
  pushFieldDiff(metaChanges, "templateId", "模板", base.meta.templateId, target.meta.templateId);
  pushFieldDiff(
    metaChanges,
    "accentColor",
    "强调色",
    base.meta.theme.accentColor,
    target.meta.theme.accentColor
  );
  pushFieldDiff(metaChanges, "language", "简历语言", base.language ?? "zh", target.language ?? "zh");
  pushFieldDiff(metaChanges, "targetCompany", "目标公司", base.targetCompany, target.targetCompany);
  pushFieldDiff(metaChanges, "targetRole", "目标岗位", base.targetRole, target.targetRole);
  pushFieldDiff(metaChanges, "targetJdText", "目标 JD", base.targetJdText, target.targetJdText);

  const basicsChanges: ResumeFieldDiff[] = [];
  pushFieldDiff(basicsChanges, "name", "姓名", base.basics.name, target.basics.name);
  pushFieldDiff(basicsChanges, "label", "求职意向", base.basics.label, target.basics.label);
  pushFieldDiff(basicsChanges, "status", "求职状态", base.basics.status, target.basics.status);
  pushFieldDiff(basicsChanges, "location", "所在城市", base.basics.location, target.basics.location);
  pushFieldDiff(basicsChanges, "email", "邮箱", base.basics.email, target.basics.email);
  pushFieldDiff(basicsChanges, "phone", "电话", base.basics.phone, target.basics.phone);
  pushFieldDiff(basicsChanges, "url", "个人主页", base.basics.url, target.basics.url);
  pushFieldDiff(
    basicsChanges,
    "summary",
    "个人简介",
    htmlToText(base.basics.summary),
    htmlToText(target.basics.summary)
  );
  pushFieldDiff(
    basicsChanges,
    "customFields",
    "自定义字段",
    serializeCustomFields(base.basics.customFields),
    serializeCustomFields(target.basics.customFields)
  );

  const sectionChanges: ResumeSectionDiff[] = [];
  const matchedBaseSectionIds = new Set<string>();
  const baseById = new Map(base.sections.map((s) => [s.id, s]));

  let sectionsAdded = 0;
  let sectionsRemoved = 0;
  let sectionsModified = 0;
  let itemsAdded = 0;
  let itemsRemoved = 0;
  let itemsModified = 0;

  for (const targetSection of target.sections) {
    let baseSection = baseById.get(targetSection.id);
    if (!baseSection) {
      baseSection = base.sections.find(
        (candidate) =>
          !matchedBaseSectionIds.has(candidate.id) &&
          candidate.type === targetSection.type &&
          candidate.title.trim() === targetSection.title.trim()
      );
    }

    if (!baseSection) {
      sectionsAdded += 1;
      itemsAdded += targetSection.items.length;
      sectionChanges.push({
        sectionId: targetSection.id,
        sectionType: targetSection.type,
        title: targetSection.title,
        kind: "added",
        items: targetSection.items.map((item) => buildWholeItemDiff(item, "added")),
      });
      continue;
    }

    matchedBaseSectionIds.add(baseSection.id);

    const titleChanged =
      baseSection.title.trim() !== targetSection.title.trim()
        ? { before: baseSection.title, after: targetSection.title }
        : undefined;
    const baseVis = baseSection.visible ?? true;
    const targetVis = targetSection.visible ?? true;
    const visibilityChanged =
      baseVis !== targetVis ? { before: baseVis, after: targetVis } : undefined;

    const itemDiffs: ResumeItemDiff[] = [];
    const matchedBaseItemIds = new Set<string>();
    const baseItemsById = new Map(baseSection.items.map((it) => [it.id, it]));

    for (const targetItem of targetSection.items) {
      let baseItem = baseItemsById.get(targetItem.id);
      if (!baseItem && targetItem.heading?.trim()) {
        baseItem = baseSection.items.find(
          (candidate) =>
            !matchedBaseItemIds.has(candidate.id) &&
            candidate.heading?.trim() === targetItem.heading?.trim()
        );
      }
      if (!baseItem) {
        itemsAdded += 1;
        itemDiffs.push(buildWholeItemDiff(targetItem, "added"));
        continue;
      }
      matchedBaseItemIds.add(baseItem.id);
      const fields = collectItemFieldDiffs(baseItem, targetItem);
      if (fields.length > 0) {
        itemsModified += 1;
        itemDiffs.push({
          itemId: targetItem.id,
          heading: itemDisplayHeading(targetItem),
          kind: "modified",
          fields,
        });
      }
    }

    for (const baseItem of baseSection.items) {
      if (matchedBaseItemIds.has(baseItem.id)) continue;
      itemsRemoved += 1;
      itemDiffs.push(buildWholeItemDiff(baseItem, "removed"));
    }

    if (titleChanged || visibilityChanged || itemDiffs.length > 0) {
      sectionsModified += 1;
      sectionChanges.push({
        sectionId: targetSection.id,
        sectionType: targetSection.type,
        title: targetSection.title,
        kind: "modified",
        ...(titleChanged ? { titleChanged } : {}),
        ...(visibilityChanged ? { visibilityChanged } : {}),
        items: itemDiffs,
      });
    }
  }

  for (const baseSection of base.sections) {
    if (matchedBaseSectionIds.has(baseSection.id)) continue;
    sectionsRemoved += 1;
    itemsRemoved += baseSection.items.length;
    sectionChanges.push({
      sectionId: baseSection.id,
      sectionType: baseSection.type,
      title: baseSection.title,
      kind: "removed",
      items: baseSection.items.map((item) => buildWholeItemDiff(item, "removed")),
    });
  }

  const hasChanges =
    metaChanges.length > 0 || basicsChanges.length > 0 || sectionChanges.length > 0;

  return {
    baseId: base.id,
    targetId: target.id,
    baseName: resumeDisplayName(base),
    targetName: resumeDisplayName(target),
    hasChanges,
    summary: {
      metaChanged: metaChanges.length,
      basicsChanged: basicsChanges.length,
      sectionsAdded,
      sectionsRemoved,
      sectionsModified,
      itemsAdded,
      itemsRemoved,
      itemsModified,
    },
    metaChanges,
    basicsChanges,
    sectionChanges,
  };
}
