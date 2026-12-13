import type {
  Basics,
  ContentItem,
  ContentItemDates,
  CustomField,
  LocalShareRecord,
  Resume,
  ScreeningReport,
  Section,
  SectionType,
} from "./types";
import {
  createContentItem,
  createCustomField,
  createId,
  createResume,
  createSection,
  migrateResume,
  nowIso,
} from "./schema";
import { htmlToText } from "./richtext";

export const BACKUP_SCHEMA = "https://resume.esaylab.com/schema/backup-v1.json";
export const BACKUP_VERSION = 1;

export type ImportMergeMode = "create" | "overwrite" | "merge";

export type ExternalImportFormat =
  | "easy-resume"
  | "json-resume"
  | "linkedin-json"
  | "linkedin-text";

export interface ParsedBackup {
  resumes: Resume[];
  reports: ScreeningReport[];
  shares: LocalShareRecord[];
}

export interface ParsedExternalResume {
  format: ExternalImportFormat;
  resume: Resume;
}

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function asStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => asString(item)).filter(Boolean);
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildRichText(summary?: string, bullets?: string[]): string {
  const parts: string[] = [];
  const trimmedSummary = summary?.trim();
  if (trimmedSummary) {
    for (const para of trimmedSummary.split(/\n{2,}/)) {
      const clean = para.trim();
      if (!clean) continue;
      const lines = clean.split(/\n+/).map((l) => l.trim()).filter(Boolean);
      const allBulleted = lines.length > 1 && lines.every((l) => /^[-•·*]\s+/.test(l));
      if (allBulleted) {
        parts.push(
          `<ul>${lines
            .map((l) => `<li><p>${escapeHtml(l.replace(/^[-•·*]\s+/, ""))}</p></li>`)
            .join("")}</ul>`
        );
      } else {
        parts.push(`<p>${lines.map(escapeHtml).join("<br/>")}</p>`);
      }
    }
  }
  const cleanBullets = (bullets ?? []).map((b) => b.trim()).filter(Boolean);
  if (cleanBullets.length > 0) {
    parts.push(
      `<ul>${cleanBullets.map((b) => `<li><p>${escapeHtml(b)}</p></li>`).join("")}</ul>`
    );
  }
  return parts.join("");
}

const MONTH_MAP: Record<string, string> = {
  jan: "01", january: "01",
  feb: "02", february: "02",
  mar: "03", march: "03",
  apr: "04", april: "04",
  may: "05",
  jun: "06", june: "06",
  jul: "07", july: "07",
  aug: "08", august: "08",
  sep: "09", sept: "09", september: "09",
  oct: "10", october: "10",
  nov: "11", november: "11",
  dec: "12", december: "12",
};

/** 归一化常见日期格式（ISO yyyy-MM-dd / yyyy.MM / yyyy年M月 / Mar 2022 / {year, month} / Present） */
function normalizeDateValue(input: unknown): string {
  if (!input) return "";
  if (isObject(input)) {
    const year = Number(input.year);
    const month = Number(input.month);
    if (Number.isInteger(year) && year >= 1950 && year <= 2100) {
      if (Number.isInteger(month) && month >= 1 && month <= 12) {
        return `${year}-${String(month).padStart(2, "0")}`;
      }
      return String(year);
    }
    return "";
  }
  if (typeof input !== "string") return "";
  const raw = input.trim();
  if (!raw || /^(?:present|current|now|至今|现在|目前)$/i.test(raw)) return "";

  const iso = raw.match(/^(\d{4})[-./年](\d{1,2})(?:[-./日]\d{1,2})?/);
  if (iso) {
    return `${iso[1]}-${iso[2].padStart(2, "0")}`;
  }
  const eng = raw.match(/^([A-Za-z]+)\.?\s+(\d{4})$/);
  if (eng) {
    const m = MONTH_MAP[eng[1].toLowerCase()];
    return m ? `${eng[2]}-${m}` : eng[2];
  }
  const yearOnly = raw.match(/^(\d{4})$/);
  if (yearOnly) return yearOnly[1];
  return "";
}

function makeDates(start: unknown, end: unknown): ContentItemDates | undefined {
  const s = normalizeDateValue(start);
  const e = normalizeDateValue(end);
  if (!s && !e) return undefined;
  return { start: s, end: e };
}

function inferIconForNetwork(network: string): string {
  const lower = network.toLowerCase();
  if (lower.includes("github")) return "Github";
  if (lower.includes("mail")) return "Mail";
  if (lower.includes("phone")) return "Phone";
  return "Globe";
}

/** Portable backups intentionally never contain credentials. */
export function redactResumeSecrets(resume: Resume): Resume {
  const copy = structuredClone(resume);
  copy.basics = { ...copy.basics, githubKey: "" };
  return copy;
}

export function buildBackupPayload(input: ParsedBackup) {
  return {
    $schema: BACKUP_SCHEMA,
    app: "easy-resume" as const,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    resumes: input.resumes.map(redactResumeSecrets),
    reports: input.reports,
    // Keep the field for backup-v1 compatibility, but never export local share
    // pointers: revocation authority lives in a non-portable HttpOnly cookie.
    shares: [] as LocalShareRecord[],
    credentialsExcluded: true,
    sharePointersExcluded: true,
  };
}

export function isFullBackupEnvelope(raw: unknown): boolean {
  return isObject(raw) && "resumes" in raw;
}

// ---------------------------------------------------------------------------
// JSON Resume 标准解析（https://jsonresume.org/schema）
// ---------------------------------------------------------------------------

const JSON_RESUME_SECTION_KEYS = [
  "work",
  "volunteer",
  "education",
  "awards",
  "certificates",
  "publications",
  "skills",
  "languages",
  "interests",
  "projects",
] as const;

export function isJsonResume(raw: unknown): boolean {
  if (!isObject(raw)) return false;
  if (Array.isArray(raw.sections)) return false;
  const hasBasics = isObject(raw.basics);
  const hasSchemaHint =
    typeof raw.$schema === "string" && raw.$schema.toLowerCase().includes("jsonresume");
  const hasAnySection = JSON_RESUME_SECTION_KEYS.some((key) => Array.isArray(raw[key]));
  return (hasBasics && (hasAnySection || hasSchemaHint)) || (hasSchemaHint && hasAnySection);
}

function formatJsonResumeLocation(loc: unknown): string {
  if (typeof loc === "string") return loc.trim();
  if (!isObject(loc)) return "";
  return [asString(loc.city), asString(loc.region), asString(loc.countryCode)]
    .filter(Boolean)
    .join(", ");
}

export function parseJsonResume(raw: unknown): Resume | null {
  if (!isJsonResume(raw) || !isObject(raw)) return null;

  const base = createResume();
  const rawBasics = isObject(raw.basics) ? raw.basics : {};
  const customFields: CustomField[] = [];
  if (Array.isArray(rawBasics.profiles)) {
    for (const p of rawBasics.profiles) {
      if (!isObject(p)) continue;
      const network = asString(p.network) || "个人主页";
      const url = asString(p.url) || asString(p.username);
      if (!url) continue;
      customFields.push(
        createCustomField({
          label: network,
          value: url,
          icon: inferIconForNetwork(network),
          displayLabel: true,
        })
      );
    }
  }

  base.basics = {
    ...base.basics,
    name: asString(rawBasics.name),
    label: asString(rawBasics.label),
    email: asString(rawBasics.email),
    phone: asString(rawBasics.phone),
    url: asString(rawBasics.url) || asString(rawBasics.website),
    summary: asString(rawBasics.summary),
    location: formatJsonResumeLocation(rawBasics.location),
    photo: asString(rawBasics.image) || asString(rawBasics.picture) || undefined,
    customFields,
  };

  const sections: Section[] = [];

  if (Array.isArray(raw.work) && raw.work.length > 0) {
    const items = raw.work.filter(isObject).map((w) =>
      createContentItem({
        heading: asString(w.name) || asString(w.company),
        subheading: asString(w.position),
        dates: makeDates(w.startDate, w.endDate),
        text: buildRichText(asString(w.summary), asStringArray(w.highlights)),
      })
    );
    if (items.length > 0) sections.push(createSection("work", { title: "工作经历", items }));
  }

  if (Array.isArray(raw.projects) && raw.projects.length > 0) {
    const items = raw.projects.filter(isObject).map((p) => {
      const roles = asStringArray(p.roles).join(" / ");
      const keywords = asStringArray(p.keywords);
      const summaryParts = [
        asString(p.description),
        keywords.length > 0 ? `技术栈：${keywords.join(" / ")}` : "",
      ].filter(Boolean);
      return createContentItem({
        heading: asString(p.name),
        subheading: roles || asString(p.entity),
        link: asString(p.url) || undefined,
        dates: makeDates(p.startDate, p.endDate),
        text: buildRichText(summaryParts.join("\n"), asStringArray(p.highlights)),
      });
    });
    if (items.length > 0) sections.push(createSection("project", { title: "项目经历", items }));
  }

  if (Array.isArray(raw.education) && raw.education.length > 0) {
    const items = raw.education.filter(isObject).map((e) => {
      const courses = asStringArray(e.courses);
      return createContentItem({
        heading: asString(e.institution),
        subheading: asString(e.studyType),
        major: asString(e.area) || undefined,
        degree: asString(e.studyType) || undefined,
        gpa: asString(e.score) || asString(e.gpa) || undefined,
        dates: makeDates(e.startDate, e.endDate),
        text: courses.length > 0 ? buildRichText(`主修课程：${courses.join("、")}`) : "",
      });
    });
    if (items.length > 0) sections.push(createSection("education", { title: "教育经历", items }));
  }

  const skillLines: string[] = [];
  if (Array.isArray(raw.skills)) {
    for (const s of raw.skills) {
      if (!isObject(s)) continue;
      const name = asString(s.name);
      const level = asString(s.level);
      const keywords = asStringArray(s.keywords);
      const head = [name, level ? `(${level})` : ""].filter(Boolean).join(" ");
      if (head && keywords.length > 0) skillLines.push(`${head}：${keywords.join(" / ")}`);
      else if (head) skillLines.push(head);
      else if (keywords.length > 0) skillLines.push(keywords.join(" / "));
    }
  }
  if (Array.isArray(raw.languages)) {
    const langs = raw.languages
      .filter(isObject)
      .map((l) => [asString(l.language), asString(l.fluency)].filter(Boolean).join(" · "))
      .filter(Boolean);
    if (langs.length > 0) skillLines.push(`语言能力：${langs.join(" / ")}`);
  }
  if (skillLines.length > 0) {
    sections.push(
      createSection("skill", {
        title: "专业技能",
        items: [createContentItem({ text: buildRichText(undefined, skillLines) })],
      })
    );
  }

  const certItems: ContentItem[] = [];
  if (Array.isArray(raw.certificates)) {
    for (const c of raw.certificates) {
      if (!isObject(c)) continue;
      const heading = asString(c.name);
      if (!heading) continue;
      certItems.push(
        createContentItem({
          heading,
          subheading: asString(c.issuer),
          dates: makeDates(c.date, undefined),
          text: asString(c.url) ? buildRichText(asString(c.url)) : "",
        })
      );
    }
  }
  if (Array.isArray(raw.awards)) {
    for (const a of raw.awards) {
      if (!isObject(a)) continue;
      const heading = asString(a.title);
      if (!heading) continue;
      certItems.push(
        createContentItem({
          heading,
          subheading: asString(a.awarder),
          dates: makeDates(a.date, undefined),
          text: buildRichText(asString(a.summary)),
        })
      );
    }
  }
  if (certItems.length > 0) {
    sections.push(createSection("certificates", { title: "证书与荣誉", items: certItems }));
  }

  if (Array.isArray(raw.volunteer) && raw.volunteer.length > 0) {
    const items = raw.volunteer.filter(isObject).map((v) =>
      createContentItem({
        heading: asString(v.organization),
        subheading: asString(v.position),
        dates: makeDates(v.startDate, v.endDate),
        text: buildRichText(asString(v.summary), asStringArray(v.highlights)),
      })
    );
    if (items.length > 0) sections.push(createSection("custom", { title: "志愿经历", items }));
  }

  if (Array.isArray(raw.publications) && raw.publications.length > 0) {
    const items = raw.publications.filter(isObject).map((p) =>
      createContentItem({
        heading: asString(p.name),
        subheading: asString(p.publisher),
        dates: makeDates(p.releaseDate, undefined),
        text: buildRichText(asString(p.summary)),
      })
    );
    if (items.length > 0) sections.push(createSection("custom", { title: "发表与著作", items }));
  }

  if (sections.length > 0) {
    base.sections = sections;
  }
  if (base.basics.name) {
    base.meta.title = `${base.basics.name}（JSON Resume 导入）`;
  }
  return redactResumeSecrets(migrateResume(base));
}

// ---------------------------------------------------------------------------
// LinkedIn 导出解析（支持 JSON 结构与“存为 PDF”/页面复制纯文本）
// ---------------------------------------------------------------------------

export function isLinkedInJson(raw: unknown): boolean {
  if (!isObject(raw)) return false;
  if (Array.isArray(raw.sections)) return false;
  const hasLinkedInProfileKey =
    "firstName" in raw ||
    "lastName" in raw ||
    "headline" in raw ||
    "publicIdentifier" in raw ||
    "geoLocationName" in raw ||
    "linkedinUrl" in raw;
  const hasLinkedInSectionKey =
    Array.isArray(raw.positions) ||
    Array.isArray(raw.experience) ||
    Array.isArray(raw.experiences) ||
    Array.isArray(raw.educations) ||
    Array.isArray(raw.certifications);
  return hasLinkedInProfileKey || hasLinkedInSectionKey;
}

function parseLinkedInJsonObject(raw: Record<string, unknown>): Resume | null {
  if (!isLinkedInJson(raw)) return null;
  const base = createResume();
  const profile = isObject(raw.profile) ? raw.profile : raw;

  const first = asString(profile.firstName);
  const last = asString(profile.lastName);
  const combinedName =
    asString(profile.fullName) ||
    asString(profile.name) ||
    (first && last
      ? /[\u3400-\u9fff]/.test(first + last)
        ? `${last}${first}`
        : `${first} ${last}`
      : first || last);

  const publicId = asString(profile.publicIdentifier);
  const profileUrl =
    asString(profile.linkedinUrl) ||
    asString(profile.profileUrl) ||
    (publicId ? `https://www.linkedin.com/in/${publicId}` : "");

  const phone =
    asString(profile.phone) ||
    (Array.isArray(profile.phoneNumbers) && isObject(profile.phoneNumbers[0])
      ? asString(profile.phoneNumbers[0].number)
      : "");

  const customFields: CustomField[] = [];
  if (profileUrl) {
    customFields.push(
      createCustomField({
        label: "LinkedIn",
        value: profileUrl,
        icon: "Globe",
        displayLabel: true,
      })
    );
  }
  if (Array.isArray(profile.websites)) {
    for (const site of profile.websites) {
      const value = typeof site === "string" ? site.trim() : isObject(site) ? asString(site.url) : "";
      if (!value) continue;
      customFields.push(
        createCustomField({ label: "个人网站", value, icon: "Globe", displayLabel: true })
      );
    }
  }

  base.basics = {
    ...base.basics,
    name: combinedName,
    label: asString(profile.headline) || asString(profile.occupation),
    email: asString(profile.emailAddress) || asString(profile.email),
    phone,
    location:
      asString(profile.geoLocationName) ||
      asString(profile.locationName) ||
      asString(profile.location),
    summary: asString(profile.summary) || asString(profile.about),
    url: profileUrl,
    customFields,
  };

  const sections: Section[] = [];

  const rawExp =
    (Array.isArray(raw.positions) && raw.positions) ||
    (Array.isArray(raw.experience) && raw.experience) ||
    (Array.isArray(raw.experiences) && raw.experiences) ||
    [];
  if (rawExp.length > 0) {
    const items = rawExp.filter(isObject).map((p) => {
      const period = isObject(p.timePeriod) ? p.timePeriod : p;
      return createContentItem({
        heading: asString(p.companyName) || asString(p.company),
        subheading: asString(p.title) || asString(p.role),
        dates: makeDates(period.startDate ?? p.startedOn, period.endDate ?? p.finishedOn),
        text: buildRichText(asString(p.description), asStringArray(p.highlights)),
      });
    });
    if (items.length > 0) sections.push(createSection("work", { title: "工作经历", items }));
  }

  const rawEdu =
    (Array.isArray(raw.educations) && raw.educations) ||
    (Array.isArray(raw.education) && raw.education) ||
    [];
  if (rawEdu.length > 0) {
    const items = rawEdu.filter(isObject).map((e) => {
      const period = isObject(e.timePeriod) ? e.timePeriod : e;
      return createContentItem({
        heading: asString(e.schoolName) || asString(e.school),
        subheading: asString(e.degreeName) || asString(e.degree),
        major: asString(e.fieldOfStudy) || asString(e.major) || undefined,
        degree: asString(e.degreeName) || asString(e.degree) || undefined,
        gpa: asString(e.grade) || asString(e.gpa) || undefined,
        dates: makeDates(period.startDate ?? e.startedOn, period.endDate ?? e.finishedOn),
        text: buildRichText(asString(e.description) || asString(e.notes) || asString(e.activities)),
      });
    });
    if (items.length > 0) sections.push(createSection("education", { title: "教育经历", items }));
  }

  if (Array.isArray(raw.projects) && raw.projects.length > 0) {
    const items = raw.projects.filter(isObject).map((p) => {
      const period = isObject(p.timePeriod) ? p.timePeriod : p;
      return createContentItem({
        heading: asString(p.title) || asString(p.name),
        subheading: asString(p.role),
        link: asString(p.url) || undefined,
        dates: makeDates(period.startDate ?? p.startedOn, period.endDate ?? p.finishedOn),
        text: buildRichText(asString(p.description)),
      });
    });
    if (items.length > 0) sections.push(createSection("project", { title: "项目经历", items }));
  }

  if (Array.isArray(raw.skills) && raw.skills.length > 0) {
    const names = raw.skills
      .map((s) => (typeof s === "string" ? s.trim() : isObject(s) ? asString(s.name) : ""))
      .filter(Boolean);
    if (names.length > 0) {
      sections.push(
        createSection("skill", {
          title: "专业技能",
          items: [createContentItem({ text: buildRichText(names.join(" / ")) })],
        })
      );
    }
  }

  const rawCerts = [
    ...(Array.isArray(raw.certifications) ? raw.certifications : []),
    ...(Array.isArray(raw.honors) ? raw.honors : []),
    ...(Array.isArray(raw.awards) ? raw.awards : []),
  ];
  if (rawCerts.length > 0) {
    const items = rawCerts.filter(isObject).map((c) =>
      createContentItem({
        heading: asString(c.name) || asString(c.title),
        subheading: asString(c.authority) || asString(c.issuer),
        dates: makeDates(c.startDate ?? c.date ?? c.issuedOn, undefined),
        text: buildRichText(asString(c.description)),
      })
    );
    if (items.length > 0) {
      sections.push(createSection("certificates", { title: "证书与荣誉", items }));
    }
  }

  if (sections.length > 0) base.sections = sections;
  if (base.basics.name) base.meta.title = `${base.basics.name}（LinkedIn 导入）`;
  return redactResumeSecrets(migrateResume(base));
}

const DATE_RANGE_LINE_RE =
  /^((?:[A-Za-z]{3,9}\.?\s+)?\d{4}(?:[-./年]\d{1,2}月?)?)\s*[-–—~至]\s*((?:[A-Za-z]{3,9}\.?\s+)?\d{4}(?:[-./年]\d{1,2}月?)?|Present|Current|Now|至今|现在|目前)(?:\s*[（(][^）)]+[）)])?$/i;

const LINKEDIN_STRONG_MARKER_RE =
  /linkedin\.com\/in\/|^\s*(?:top skills|licenses\s*&\s*certifications|honors-awards|page\s+\d+\s+of\s+\d+|热门技能)\s*$/im;

const LINKEDIN_DURATION_DATE_LINE_RE =
  /^((?:[A-Za-z]{3,9}\.?\s+)?\d{4}(?:[-./年]\d{1,2}月?)?)\s*[-–—~至]\s*((?:[A-Za-z]{3,9}\.?\s+)?\d{4}(?:[-./年]\d{1,2}月?)?|Present|Current|Now|至今|现在|目前)\s*[（(][^）)]*(?:year|month|yr|mo|年|个月)[^）)]*[）)]$/i;

const LINKEDIN_SECTION_HEADERS: Array<{ key: string; pattern: RegExp }> = [
  { key: "contact", pattern: /^(?:contact|联系方式)$/i },
  { key: "skills", pattern: /^(?:top skills|skills|热门技能|专业技能|技能)$/i },
  { key: "languages", pattern: /^(?:languages|语言|语言能力)$/i },
  { key: "summary", pattern: /^(?:summary|about|个人简介|简介|关于)$/i },
  { key: "experience", pattern: /^(?:experience|工作经历|工作经验)$/i },
  { key: "education", pattern: /^(?:education|教育背景|教育经历)$/i },
  { key: "projects", pattern: /^(?:projects|项目经历|项目)$/i },
  {
    key: "certifications",
    pattern: /^(?:certifications|licenses\s*&\s*certifications|honors-awards|荣誉奖项|资格认证|证书与荣誉)$/i,
  },
];

function matchLinkedInHeader(line: string): string | null {
  const clean = line.replace(/[:：]+$/, "").trim();
  for (const h of LINKEDIN_SECTION_HEADERS) {
    if (h.pattern.test(clean)) return h.key;
  }
  return null;
}

function parseLinkedInDateRange(line: string): ContentItemDates | null {
  const m = line.trim().match(DATE_RANGE_LINE_RE);
  if (!m) return null;
  return makeDates(m[1], m[2]) ?? null;
}

function parseLinkedInText(rawText: string): Resume | null {
  const lines = rawText
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^Page\s+\d+\s+of\s+\d+$/i.test(l));

  if (lines.length < 3) return null;

  const buckets: Record<string, string[]> = { header: [] };
  let current = "header";
  let matchedSectionCount = 0;

  for (const line of lines) {
    const headerKey = matchLinkedInHeader(line);
    if (headerKey) {
      current = headerKey;
      matchedSectionCount += 1;
      if (!buckets[current]) buckets[current] = [];
      continue;
    }
    if (!buckets[current]) buckets[current] = [];
    buckets[current].push(line);
  }

  const hasStrongLinkedInMarker = LINKEDIN_STRONG_MARKER_RE.test(rawText);
  const hasStandaloneDateLine = lines.some((line) => parseLinkedInDateRange(line) !== null);
  const hasDurationDateLine = lines.some((line) => LINKEDIN_DURATION_DATE_LINE_RE.test(line));
  const hasEnglishLinkedInStructure =
    /^\s*experience\s*$/im.test(rawText) &&
    /^\s*education\s*$/im.test(rawText) &&
    hasStandaloneDateLine;

  if (!hasStrongLinkedInMarker && !hasDurationDateLine && !hasEnglishLinkedInStructure) {
    return null;
  }
  if (matchedSectionCount < 1 && !/linkedin\.com\/in\//i.test(rawText)) {
    return null;
  }

  const base = createResume();
  const contactLines = [...(buckets.contact ?? []), ...(buckets.header ?? [])];
  const emailMatch = rawText.match(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/i);
  const phoneMatch = rawText.match(/(?:\+?\d{1,3}[-\s]?)?1[3-9]\d(?:[-\s]?\d){8}/);
  const linkedinMatch = rawText.match(/(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9._%-]+/i);

  const nonContactHeaderLines = (buckets.header ?? []).filter(
    (l) =>
      !l.includes("@") &&
      !/linkedin\.com/i.test(l) &&
      !/^\+?\d[\d\s-]{6,}$/.test(l)
  );
  // 若 header 为空（例如 LinkedIn PDF 先写 Contact/Top Skills，再在 Summary 前出现姓名+头衔），从 contactLines 兜底
  const nameLine = nonContactHeaderLines[0] ?? contactLines.find((l) => !l.includes("@") && !/http|linkedin/i.test(l)) ?? "";
  const headlineLine = nonContactHeaderLines[1] ?? "";
  const locationLine = nonContactHeaderLines[2] ?? "";

  const linkedinUrl = linkedinMatch
    ? /^https?:\/\//i.test(linkedinMatch[0])
      ? linkedinMatch[0]
      : `https://${linkedinMatch[0]}`
    : "";

  base.basics = {
    ...base.basics,
    name: nameLine,
    label: headlineLine,
    location: locationLine,
    email: emailMatch?.[0] ?? "",
    phone: phoneMatch?.[0] ?? "",
    url: linkedinUrl,
    summary: (buckets.summary ?? []).join("\n"),
    customFields: linkedinUrl
      ? [
          createCustomField({
            label: "LinkedIn",
            value: linkedinUrl,
            icon: "Globe",
            displayLabel: true,
          }),
        ]
      : [],
  };

  const sections: Section[] = [];

  // 解析工作经历：以日期行为锚点，日期前 1-2 行为公司/职位，之后为经历描述
  const expLines = buckets.experience ?? [];
  if (expLines.length > 0) {
    const items: ContentItem[] = [];
    let i = 0;
    while (i < expLines.length) {
      let dateIdx = -1;
      for (let j = i; j < Math.min(expLines.length, i + 4); j += 1) {
        if (parseLinkedInDateRange(expLines[j])) {
          dateIdx = j;
          break;
        }
      }
      if (dateIdx === -1) {
        items.push(createContentItem({ heading: expLines[i], text: buildRichText(expLines.slice(i + 1).join("\n")) }));
        break;
      }
      const headerSlice = expLines.slice(i, dateIdx);
      const dates = parseLinkedInDateRange(expLines[dateIdx]) ?? undefined;
      const heading = headerSlice[0] ?? "";
      const subheading = headerSlice[1] ?? "";

      // 找到下一条经历的起始（下一条日期行的前 2 行）
      let nextDateIdx = -1;
      for (let k = dateIdx + 1; k < expLines.length; k += 1) {
        if (parseLinkedInDateRange(expLines[k])) {
          nextDateIdx = k;
          break;
        }
      }
      const descEnd =
        nextDateIdx === -1 ? expLines.length : Math.max(dateIdx + 1, nextDateIdx - 2);
      const descLines = expLines.slice(dateIdx + 1, descEnd);
      items.push(
        createContentItem({
          heading,
          subheading,
          dates,
          text: buildRichText(descLines.join("\n")),
        })
      );
      i = descEnd;
    }
    if (items.length > 0) sections.push(createSection("work", { title: "工作经历", items }));
  }

  // 解析教育经历
  const eduLines = buckets.education ?? [];
  if (eduLines.length > 0) {
    const items: ContentItem[] = [];
    for (let i = 0; i < eduLines.length; ) {
      const school = eduLines[i];
      const nextLine = eduLines[i + 1] ?? "";
      const dateInNext = parseLinkedInDateRange(nextLine);
      const thirdLine = eduLines[i + 2] ?? "";
      const dateInThird = parseLinkedInDateRange(thirdLine);

      if (dateInNext) {
        items.push(createContentItem({ heading: school, dates: dateInNext }));
        i += 2;
      } else if (dateInThird) {
        const [degree, major] = nextLine.split(/[,，·|]/).map((s) => s.trim());
        items.push(
          createContentItem({
            heading: school,
            degree: degree || undefined,
            major: major || undefined,
            subheading: degree || nextLine,
            dates: dateInThird,
          })
        );
        i += 3;
      } else {
        const detail = nextLine && !parseLinkedInDateRange(nextLine) ? nextLine : "";
        const [degree, major] = detail.split(/[,，·|]/).map((s) => s.trim());
        items.push(
          createContentItem({
            heading: school,
            degree: degree || undefined,
            major: major || undefined,
            subheading: detail,
          })
        );
        i += detail ? 2 : 1;
      }
    }
    if (items.length > 0) sections.push(createSection("education", { title: "教育经历", items }));
  }

  // 项目
  const projLines = buckets.projects ?? [];
  if (projLines.length > 0) {
    sections.push(
      createSection("project", {
        title: "项目经历",
        items: [createContentItem({ heading: projLines[0], text: buildRichText(projLines.slice(1).join("\n")) })],
      })
    );
  }

  // 技能 + 语言
  const skillParts: string[] = [];
  if (buckets.skills && buckets.skills.length > 0) {
    skillParts.push(buckets.skills.join(" / "));
  }
  if (buckets.languages && buckets.languages.length > 0) {
    skillParts.push(`语言能力：${buckets.languages.join(" / ")}`);
  }
  if (skillParts.length > 0) {
    sections.push(
      createSection("skill", {
        title: "专业技能",
        items: [createContentItem({ text: buildRichText(undefined, skillParts) })],
      })
    );
  }

  // 证书与荣誉
  const certLines = buckets.certifications ?? [];
  if (certLines.length > 0) {
    sections.push(
      createSection("certificates", {
        title: "证书与荣誉",
        items: certLines.map((line) => createContentItem({ heading: line })),
      })
    );
  }

  if (sections.length > 0) base.sections = sections;
  if (base.basics.name) base.meta.title = `${base.basics.name}（LinkedIn 导入）`;
  return redactResumeSecrets(migrateResume(base));
}

/** 解析 LinkedIn 导出（支持 JSON 字符串、JSON 对象或 PDF/页面复制文本） */
export function parseLinkedInImport(input: string | Record<string, unknown>): Resume | null {
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith("{")) {
      try {
        const parsed = JSON.parse(trimmed) as unknown;
        if (isObject(parsed)) return parseLinkedInJsonObject(parsed);
      } catch {
        // 非合法 JSON 时按纯文本解析
      }
    }
    return parseLinkedInText(trimmed);
  }
  if (isObject(input)) {
    return parseLinkedInJsonObject(input);
  }
  return null;
}

/** 统一外部导入识别：Easy Resume JSON / JSON Resume / LinkedIn JSON / LinkedIn 文本 */
export function parseExternalResume(input: string | unknown): ParsedExternalResume | null {
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) return null;
    if (trimmed.startsWith("{")) {
      try {
        const parsed = JSON.parse(trimmed) as unknown;
        const fromJson = parseExternalResume(parsed);
        if (fromJson) return fromJson;
      } catch {
        // 回落到 LinkedIn 文本识别
      }
    }
    const linkedInText = parseLinkedInText(trimmed);
    return linkedInText ? { format: "linkedin-text", resume: linkedInText } : null;
  }

  if (!isObject(input)) return null;

  // 1) Easy Resume 单份/备份格式
  const inner = isObject(input.resume) ? input.resume : input;
  if (isObject(inner.basics) && Array.isArray(inner.sections)) {
    return {
      format: "easy-resume",
      resume: redactResumeSecrets(migrateResume(inner as unknown as Resume)),
    };
  }

  // 2) JSON Resume 标准结构
  const jsonResume = parseJsonResume(inner);
  if (jsonResume) return { format: "json-resume", resume: jsonResume };

  // 3) LinkedIn JSON
  const linkedInJson = parseLinkedInJsonObject(inner);
  if (linkedInJson) return { format: "linkedin-json", resume: linkedInJson };

  return null;
}

/**
 * Full backups must match the versioned envelope. A single editor export,
 * JSON Resume or LinkedIn JSON remains backwards compatible, with credentials
 * always stripped before entering storage.
 */
export function parseBackup(raw: unknown): ParsedBackup | null {
  if (!isObject(raw)) return null;

  if (isFullBackupEnvelope(raw)) {
    if (
      raw.$schema !== BACKUP_SCHEMA ||
      raw.app !== "easy-resume" ||
      raw.version !== BACKUP_VERSION ||
      !Array.isArray(raw.resumes)
    ) {
      return null;
    }
    return {
      resumes: raw.resumes.filter(isObject).map((resume) =>
        redactResumeSecrets(resume as unknown as Resume)
      ),
      reports: (Array.isArray(raw.reports) ? raw.reports.filter(isObject) : []) as unknown as ScreeningReport[],
      // Legacy backup-v1 files may contain public codes, but importing those on
      // another browser creates records that cannot be revoked there.
      shares: [],
    };
  }

  const inner = isObject(raw.resume) ? raw.resume : raw;
  if (isObject(inner.basics) && Array.isArray(inner.sections)) {
    return {
      resumes: [redactResumeSecrets(inner as unknown as Resume)],
      reports: [],
      shares: [],
    };
  }

  const external = parseExternalResume(inner);
  if (external) {
    return {
      resumes: [external.resume],
      reports: [],
      shares: [],
    };
  }
  return null;
}

// ---------------------------------------------------------------------------
// 统一导入应用模式：create（新建）/ overwrite（覆写）/ merge（智能合并）
// ---------------------------------------------------------------------------

function isBlankItem(item: ContentItem): boolean {
  const plain = htmlToText(item.text).trim();
  return (
    !item.heading?.trim() &&
    !item.subheading?.trim() &&
    !plain &&
    !item.major?.trim() &&
    !item.degree?.trim() &&
    !item.photoUrl?.trim()
  );
}

function itemFingerprint(item: ContentItem): string {
  return [
    (item.heading ?? "").trim().toLowerCase(),
    (item.subheading ?? "").trim().toLowerCase(),
    (item.dates?.start ?? "").trim().toLowerCase(),
    htmlToText(item.text).replace(/\s+/g, "").toLowerCase().slice(0, 80),
  ].join("|");
}

function mergeBasics(existing: Basics, incoming: Basics): Basics {
  const next: Basics = structuredClone(existing);
  const stringFields = [
    "name",
    "label",
    "email",
    "phone",
    "url",
    "summary",
    "location",
    "status",
    "birthDate",
    "githubUsername",
  ] as const;

  for (const field of stringFields) {
    if (!next[field]?.trim() && incoming[field]?.trim()) {
      next[field] = incoming[field];
    }
  }
  if (!next.photo && incoming.photo) {
    next.photo = incoming.photo;
  }

  const seenCustom = new Set(
    next.customFields.map(
      (c) => `${c.label.trim().toLowerCase()}|${c.value.trim().toLowerCase()}`
    )
  );
  for (const field of incoming.customFields) {
    if (!field.value.trim()) continue;
    const key = `${field.label.trim().toLowerCase()}|${field.value.trim().toLowerCase()}`;
    if (seenCustom.has(key)) continue;
    seenCustom.add(key);
    next.customFields.push({ ...structuredClone(field), id: createId() });
  }
  return next;
}

function findMatchingSection(sections: Section[], incoming: Section): Section | undefined {
  if (incoming.type !== "custom") {
    return sections.find((s) => s.type === incoming.type);
  }
  const normalizedTitle = incoming.title.trim().toLowerCase();
  return sections.find(
    (s) => s.type === "custom" && s.title.trim().toLowerCase() === normalizedTitle
  );
}

/**
 * 按模式将导入的简历应用到当前简历（纯函数，不修改入参对象）：
 * - `create`: 生成带新 ID 的独立新简历；
 * - `overwrite`: 保留 existing.id、createdAt 与排版主题（递增 version），用导入内容覆写正文与模块；
 * - `merge`: 保留现有非空字段与条目，仅补齐空白基础信息并增量合并去重后的新条目与新模块。
 */
export function applyImportedResume(
  existing: Resume,
  incoming: Resume,
  mode: ImportMergeMode
): Resume {
  const safeExisting = migrateResume(structuredClone(existing));
  const safeIncoming = redactResumeSecrets(migrateResume(structuredClone(incoming)));
  const ts = nowIso();

  if (mode === "create") {
    return {
      ...safeIncoming,
      id: createId(),
      meta: {
        ...safeIncoming.meta,
        isSample: undefined,
        createdAt: ts,
        updatedAt: ts,
        version: 1,
      },
    };
  }

  if (mode === "overwrite") {
    return {
      ...safeIncoming,
      id: safeExisting.id,
      ...(safeIncoming.parentId ?? safeExisting.parentId
        ? { parentId: safeIncoming.parentId ?? safeExisting.parentId }
        : {}),
      ...(safeIncoming.targetRole ?? safeExisting.targetRole
        ? { targetRole: safeIncoming.targetRole ?? safeExisting.targetRole }
        : {}),
      ...(safeIncoming.targetCompany ?? safeExisting.targetCompany
        ? { targetCompany: safeIncoming.targetCompany ?? safeExisting.targetCompany }
        : {}),
      ...(safeIncoming.targetJdText ?? safeExisting.targetJdText
        ? { targetJdText: safeIncoming.targetJdText ?? safeExisting.targetJdText }
        : {}),
      ...(safeIncoming.language ?? safeExisting.language
        ? { language: safeIncoming.language ?? safeExisting.language }
        : {}),
      meta: {
        ...safeExisting.meta,
        ...(safeIncoming.meta.title ? { title: safeIncoming.meta.title } : {}),
        isSample: undefined,
        createdAt: safeExisting.meta.createdAt,
        updatedAt: ts,
        version: safeExisting.meta.version + 1,
      },
    };
  }

  // mode === "merge"
  const mergedBasics = mergeBasics(safeExisting.basics, safeIncoming.basics);
  const mergedSections: Section[] = safeExisting.sections.map((s) => structuredClone(s));

  for (const inSec of safeIncoming.sections) {
    const incomingNonBlank = inSec.items.filter((item) => !isBlankItem(item));
    if (incomingNonBlank.length === 0) continue;

    const target = findMatchingSection(mergedSections, inSec);
    if (!target) {
      mergedSections.push({
        ...structuredClone(inSec),
        id: createId(),
        items: incomingNonBlank.map((item) => ({ ...structuredClone(item), id: createId() })),
      });
      continue;
    }

    // 若现有模块只有空占位条目，直接清理掉再合并真实条目
    target.items = target.items.filter((item) => !isBlankItem(item));
    const seen = new Set(target.items.map(itemFingerprint));
    const existingIds = new Set(target.items.map((item) => item.id));

    for (const item of incomingNonBlank) {
      const fp = itemFingerprint(item);
      if (seen.has(fp)) continue;
      seen.add(fp);
      const nextId = existingIds.has(item.id) ? createId() : item.id;
      existingIds.add(nextId);
      target.items.push({ ...structuredClone(item), id: nextId });
    }
  }

  const sectionOrder: SectionType[] = [
    "work",
    "project",
    "education",
    "skill",
    "certificates",
    "selfEvaluation",
    "custom",
  ];
  void sectionOrder;

  return {
    ...safeExisting,
    basics: mergedBasics,
    sections: mergedSections,
    meta: {
      ...safeExisting.meta,
      isSample: undefined,
      updatedAt: ts,
      version: safeExisting.meta.version + 1,
    },
  };
}
