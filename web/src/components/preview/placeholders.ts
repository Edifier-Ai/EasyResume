import { htmlToText } from "@/lib/richtext";
import type { BasicFieldKey, BasicFieldMeta, Basics, ContentItem, SectionType } from "@/lib/types";

export interface SectionItemPlaceholder {
  heading?: string;
  subheading?: string;
  dates?: string;
  bullets?: readonly string[];
  paragraphs?: readonly string[];
}

export interface ContactPlaceholderEntry {
  key: BasicFieldKey;
  icon: string;
  label: string;
  text: string;
}

export const CONTACT_FIELD_PLACEHOLDERS: Record<
  Exclude<BasicFieldKey, "name" | "label" | "summary">,
  { label: string; text: string }
> = {
  phone: { label: "电话", text: "手机号" },
  email: { label: "邮箱", text: "邮箱地址" },
  location: { label: "所在城市", text: "所在城市" },
  status: { label: "状态", text: "求职状态" },
  birthDate: { label: "生日", text: "出生年月" },
  url: { label: "个人主页", text: "个人主页" },
};

const PREFERRED_CONTACT_KEYS: readonly Exclude<BasicFieldKey, "name" | "label" | "summary">[] = [
  "phone",
  "email",
  "location",
];

export const BASICS_PLACEHOLDERS = {
  photo: "证件照",
  name: "你的姓名",
  label: "求职意向",
  summary: "结合过往经历简述与目标岗位匹配的优势（选填）",
  custom: "自定义信息",
  github: "GitHub 贡献热力图 · 填写用户名后显示",
} as const;

export const SECTION_PLACEHOLDERS: Record<SectionType, SectionItemPlaceholder> = {
  work: {
    heading: "公司 / 实习单位名称",
    subheading: "职位 / 实习岗位",
    dates: "2024.06 – 至今",
    bullets: [
      "说明负责的具体工作内容、协作范围与业务场景",
      "补充实际结果或前后对比，例：策划校园推广活动，报名转化率提升 25%",
    ],
  },
  project: {
    heading: "项目 / 活动 / 课题名称",
    subheading: "承担角色",
    dates: "2024.03 – 2024.06",
    bullets: [
      "交代项目目标与你独立负责的部分（调研、策划、执行或开发）",
      "写出可核对的产出或数据，例：收集 300 份有效问卷，输出改进方案并落地",
    ],
  },
  education: {
    heading: "学校名称",
    subheading: "专业 · 学历",
    dates: "2022.09 – 2026.06",
    paragraphs: ["主修课程、专业排名或奖学金情况（选填）"],
  },
  skill: {
    paragraphs: ["熟悉的工具、语言或业务技能，例：Excel 数据分析 / 用户调研 / 新媒体运营 / Python"],
  },
  selfEvaluation: {
    paragraphs: ["结合具体经历说明你的做事习惯与岗位匹配点，避免堆砌空泛形容词"],
  },
  certificates: {
    heading: "证书 / 获奖名称",
    subheading: "颁发机构",
    dates: "2024.12",
    paragraphs: ["点击填写证书与荣誉，或上传证书图片"],
  },
  custom: {
    heading: "条目标题",
    subheading: "角色 / 补充说明",
    dates: "2024.01 – 至今",
    paragraphs: ["填写该模块的具体经历与实际成果"],
  },
};

export function hasRichTextContent(html: string | undefined): boolean {
  if (!html) return false;
  return htmlToText(html).trim().length > 0;
}

export function isContentItemEmpty(item: ContentItem, sectionType: SectionType): boolean {
  if (sectionType === "certificates") {
    return (
      !item.photoUrl &&
      !(item.heading ?? "").trim() &&
      !(item.subheading ?? "").trim() &&
      !hasRichTextContent(item.text)
    );
  }
  const hasDates = item.dates?.start !== undefined || item.dates?.end !== undefined;
  const hasEdu =
    sectionType === "education" &&
    Boolean((item.major ?? "").trim() || (item.degree ?? "").trim() || (item.gpa ?? "").trim());
  const hasLink = sectionType === "project" && Boolean((item.link ?? "").trim());

  return (
    !(item.heading ?? "").trim() &&
    !(item.subheading ?? "").trim() &&
    !hasDates &&
    !hasEdu &&
    !hasLink &&
    !hasRichTextContent(item.text)
  );
}

/** 仅在全部联系字段均为空时返回最多 3 项占位，避免已填部分联系方式时再堆叠灰字干扰。 */
export function resolveContactPlaceholders(basics: Basics): ContactPlaceholderEntry[] {
  const visibleContactFields = basics.fieldOrder.filter(
    (f): f is BasicFieldMeta & { key: Exclude<BasicFieldKey, "name" | "label" | "summary"> } =>
      f.visible && f.key !== "name" && f.key !== "label" && f.key !== "summary"
  );
  if (visibleContactFields.length === 0) return [];

  const preferred = PREFERRED_CONTACT_KEYS.map((key) =>
    visibleContactFields.find((f) => f.key === key)
  ).filter((f): f is (typeof visibleContactFields)[number] => Boolean(f));

  const picked = preferred.length > 0 ? preferred : visibleContactFields.slice(0, 3);
  return picked.map((f) => ({
    key: f.key,
    icon: f.icon,
    label: CONTACT_FIELD_PLACEHOLDERS[f.key].label,
    text: CONTACT_FIELD_PLACEHOLDERS[f.key].text,
  }));
}

export function previewPlaceholderColor(light: boolean): string {
  return light ? "rgba(255,255,255,0.48)" : "rgba(15,23,42,0.36)";
}
