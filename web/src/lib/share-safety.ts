import type {
  CheckupDimensionId,
  PublicShareResult,
  Resume,
  ScreeningResult,
  ShareSnapshot,
} from "./types";

export type ShareTtlDays = 7 | 30 | 90;

function isAllowedTtlDays(value: unknown): value is ShareTtlDays {
  return value === 7 || value === 30 || value === 90;
}

export type ShareKind = "screening" | "checkup";
export type ShareRoastLevel = "mild" | "standard" | "sharp";

export interface ShareCheckupDimensionSummary {
  dimension: CheckupDimensionId;
  label?: string;
  score: number;
}

export interface ShareCheckupSummary {
  total: number;
  atsScore?: number;
  issueCount: number;
  dimensions: ShareCheckupDimensionSummary[];
  highlights?: string[];
  computedAt?: string;
}

export interface ExtendedShareSnapshot extends ShareSnapshot {
  shareKind?: ShareKind;
  /** 效果预览（未调用模型）标记，分享页与分享图必须醒目标注 */
  isPreview?: boolean;
  /** 点评犀利度（温和/标准/犀利），用于消除分享卡语气冲突 */
  roastLevel?: ShareRoastLevel;
  /** 脱敏增强开关（默认 true，隐藏联系方式与个人标识） */
  hideContact?: boolean;
  /** 分享有效期（7 / 30 / 90 天，默认 30） */
  ttlDays?: ShareTtlDays;
  /** 服务端有效浏览次数（仅存整数，不含 IP/UA） */
  viewCount?: number;
  /** 是否受访问密码保护（仅布尔标识，绝不返回密码或哈希） */
  passwordProtected?: boolean;
  /** 本地体检分报告卡摘要（shareKind === "checkup" 时必填） */
  checkupSummary?: ShareCheckupSummary;
}

const AGENT_IDS = new Set([
  "universe-factory",
  "penguin-factory",
  "orange-factory",
  "foreign-capital",
  "system-factory",
]);

const CHECKUP_DIMENSION_IDS = new Set<CheckupDimensionId>([
  "aiTaste",
  "quantification",
  "completeness",
  "readability",
  "ats",
  "timeline",
  "length",
]);

const ROAST_LEVELS = new Set<ShareRoastLevel>(["mild", "standard", "sharp"]);

const RESULT_KEYS = new Set([
  "agentId",
  "rememberedKeywords",
  "firstImpressionScore",
  "passed",
  "roast",
  "suggestion",
]);
const SUGGESTION_KEYS = new Set([
  "text",
  "targetSectionId",
  "targetItemId",
  "evidence",
  "suggested",
]);
const CHECKUP_SUMMARY_KEYS = new Set([
  "total",
  "atsScore",
  "issueCount",
  "dimensions",
  "highlights",
  "computedAt",
]);
const CHECKUP_DIM_KEYS = new Set(["dimension", "label", "score"]);
const TOP_LEVEL_KEYS = new Set([
  "code",
  "results",
  "resumeName",
  "passCount",
  "total",
  "createdAt",
  "expiresAt",
  "isDemo",
  "isPreview",
  "shareKind",
  "roastLevel",
  "ttlDays",
  "hideContact",
  "password",
  "checkupSummary",
  "viewCount",
  "passwordProtected",
]);

const MAX_ROAST_LENGTH = 160;
const MAX_SUGGESTION_LENGTH = 600;
const MAX_KEYWORD_LENGTH = 40;
const MAX_HIGHLIGHT_LENGTH = 120;
const MAX_DIM_LABEL_LENGTH = 24;
const MAX_RAW_TEXT_LENGTH = 1_200;
export const SHARE_PASSWORD_MIN_LENGTH = 4;
export const SHARE_PASSWORD_MAX_LENGTH = 64;

type RecordValue = Record<string, unknown>;

export interface ParsedShareCreation {
  shareKind: ShareKind;
  results: PublicShareResult[];
  checkupSummary?: ShareCheckupSummary;
  isDemo?: boolean;
  isPreview?: boolean;
  roastLevel?: ShareRoastLevel;
  ttlDays: ShareTtlDays;
  hideContact: boolean;
  /** 仅用于服务端即时 scrypt 哈希，绝不写入快照 payload 或回传客户端 */
  password?: string;
  sanitized: boolean;
}

export class InvalidShareSnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidShareSnapshotError";
  }
}

function isRecord(value: unknown): value is RecordValue {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasOnlyKeys(value: RecordValue, allowed: Set<string>): boolean {
  return Object.keys(value).every((key) => allowed.has(key));
}

function requireString(
  value: unknown,
  field: string,
  maxLength = MAX_RAW_TEXT_LENGTH
): string {
  if (typeof value !== "string" || value.length > maxLength) {
    throw new InvalidShareSnapshotError(`${field} must be a bounded string`);
  }
  return value;
}

function optionalString(value: unknown, field: string, maxLength: number): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || value.length > maxLength) {
    throw new InvalidShareSnapshotError(`${field} must be a bounded string`);
  }
  return value;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function extractShortOrgNames(heading: string | undefined): string[] {
  const trimmed = heading?.trim();
  if (!trimmed || trimmed.length < 2) return [];
  const out = [trimmed];
  const stripped = trimmed
    .replace(
      /(?:股份)?(?:有限)?(?:责任)?公司$|信息科技有限公司$|网络科技有限公司$|科技有限公司$|集团有限公司$|集团$|科技$|网络$|信息$|研究院$|大学$|学院$/g,
      ""
    )
    .trim();
  if (stripped.length >= 2 && stripped !== trimmed) {
    out.push(stripped);
  }
  return out;
}

function resumeIdentityValues(resume?: Resume, hideContact = true): string[] {
  if (!resume) return [];
  const basics = resume.basics;
  const rawUrl = basics.url?.trim() ?? "";
  const urlWithoutProtocol = rawUrl.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  const emailLocal = basics.email?.includes("@") ? basics.email.split("@")[0]?.trim() : "";
  const customFieldValues = (basics.customFields ?? [])
    .filter((field) => (hideContact ? true : (field.visible ?? true)))
    .map((field) => field.value);

  const candidates = [
    basics.name,
    basics.label,
    basics.location,
    basics.email,
    ...(hideContact && emailLocal && emailLocal.length >= 4 ? [emailLocal] : []),
    basics.phone,
    basics.birthDate,
    rawUrl,
    urlWithoutProtocol,
    basics.githubUsername,
    ...customFieldValues,
    ...resume.sections.flatMap((section) =>
      section.items.flatMap((item) => extractShortOrgNames(item.heading))
    ),
  ];
  return [...new Set(candidates.map((value) => value?.trim()).filter(Boolean) as string[])]
    .filter((value) => value.length >= 2 && value.length <= 80)
    .sort((a, b) => b.length - a.length);
}

function truncateText(value: string, maxLength: number): string {
  const chars = Array.from(value);
  return chars.length <= maxLength ? value : chars.slice(0, maxLength).join("");
}

/**
 * 分享专用文本清洗：去除标记/控制字符，遮盖邮箱、手机/座机/海外号码、微信号、
 * QQ/钉钉/飞书、证件号、独立长编号与 URL/主页路径。
 * 保留评语中带业务单位的正常大额指标（如 1000000+ / 5000000次 / 1000000元）。
 */
export function sanitizeShareText(
  input: string,
  maxLength: number,
  identityValues: string[] = [],
  hideContact = true
): string {
  let value = input;
  for (const identity of identityValues) {
    value = value.replace(new RegExp(escapeRegExp(identity), "gi"), "[个人信息已隐藏]");
  }
  value = value
    .replace(/<[^>]*>/g, " ")
    .replace(/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ")
    .replace(/\bmailto:\S+/gi, "[邮箱已隐藏]")
    .replace(/\btel:\S+/gi, "[电话已隐藏]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[邮箱已隐藏]")
    .replace(/(^|[^\d])(?:\+?86[-\s]?)?1[3-9]\d(?:[-\s]?\d){8}(?!\d)/g, "$1[电话已隐藏]")
    .replace(/(^|[^\d])1[3-9]\d[-\s]?\*{3,4}[-\s]?\d{3,4}(?!\d)/g, "$1[电话已隐藏]")
    .replace(/(^|[^\d])0\d{2,3}-\d{7,8}(?!\d)/g, "$1[电话已隐藏]")
    .replace(/(^|[^\d])\+\d{1,3}[-\s]?\d{2,4}[-\s]?\d{3,4}[-\s]?\d{3,4}(?!\d)/g, "$1[电话已隐藏]")
    .replace(/((?:微信|微信号|WeChat|wx)\s*[:：]?\s*)[A-Za-z][A-Za-z0-9_-]{4,19}/gi, "$1[微信号已隐藏]")
    .replace(/(^|[^\d])\d{17}[\dXx](?![\dXx])/g, "$1[证件号已隐藏]")
    .replace(
      /(^|[^\d])\d{7,}(?!\d|\s*(?:\+|%|万|亿|次|条|份|人|户|元|美元|美金|PV|UV|DAU|MAU|QPS|TPS|GMV|MB|GB|TB|KB|ms|users?))/gi,
      "$1[号码已隐藏]"
    )
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, "[链接已隐藏]");

  if (hideContact) {
    value = value
      .replace(/((?:QQ|qq|钉钉|飞书|Telegram|TG)\s*[:：]?\s*)[A-Za-z0-9._@-]{4,28}/gi, "$1[联系方式已隐藏]")
      .replace(/\b(?:github\.com|gitee\.com|linkedin\.com\/in)\/[A-Za-z0-9._%-]+/gi, "[链接已隐藏]");
  }

  value = value.replace(/\s+/g, " ").trim();
  return truncateText(value, maxLength);
}

export function sanitizeScreeningResultForShare(
  result: PublicShareResult | ScreeningResult,
  resume?: Resume,
  options?: { hideContact?: boolean }
): PublicShareResult {
  const hideContact = options?.hideContact ?? true;
  const identityValues = resumeIdentityValues(resume, hideContact);
  const keywords = result.rememberedKeywords
    .map((keyword) => sanitizeShareText(keyword, MAX_KEYWORD_LENGTH, identityValues, hideContact))
    .filter(
      (keyword) =>
        Boolean(keyword) &&
        !/^\[(?:个人信息|邮箱|电话|微信号|联系方式|证件号|号码|链接)已隐藏\]$/.test(keyword)
    );
  const rememberedKeywords = [...new Set(keywords)].slice(0, 5);
  const roast = sanitizeShareText(result.roast, MAX_ROAST_LENGTH, identityValues, hideContact);

  return {
    agentId: result.agentId,
    rememberedKeywords,
    firstImpressionScore: result.firstImpressionScore,
    passed: result.passed,
    roast: roast || "评语已隐藏（可能包含个人信息）",
  };
}

export function sanitizeCheckupSummaryForShare(
  summary: ShareCheckupSummary,
  resume?: Resume,
  options?: { hideContact?: boolean }
): ShareCheckupSummary {
  const hideContact = options?.hideContact ?? true;
  const identityValues = resumeIdentityValues(resume, hideContact);
  const clampScore = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
  const dimensions = summary.dimensions.slice(0, 7).map((item) => ({
    dimension: item.dimension,
    ...(item.label
      ? { label: sanitizeShareText(item.label, MAX_DIM_LABEL_LENGTH, identityValues, hideContact) }
      : {}),
    score: clampScore(item.score),
  }));
  const highlights = (summary.highlights ?? [])
    .map((text) => sanitizeShareText(text, MAX_HIGHLIGHT_LENGTH, identityValues, hideContact))
    .filter(Boolean)
    .slice(0, 5);

  return {
    total: clampScore(summary.total),
    ...(typeof summary.atsScore === "number" ? { atsScore: clampScore(summary.atsScore) } : {}),
    issueCount: Math.max(0, Math.min(200, Math.round(summary.issueCount))),
    dimensions,
    ...(highlights.length > 0 ? { highlights } : {}),
    ...(summary.computedAt ? { computedAt: truncateText(summary.computedAt.trim(), 64) } : {}),
  };
}

function parseResult(
  value: unknown,
  index: number,
  hideContact: boolean
): { result: PublicShareResult; sanitized: boolean } {
  if (!isRecord(value) || !hasOnlyKeys(value, RESULT_KEYS)) {
    throw new InvalidShareSnapshotError(`results[${index}] has an invalid shape`);
  }
  const agentId = requireString(value.agentId, `results[${index}].agentId`, 32);
  if (!AGENT_IDS.has(agentId)) {
    throw new InvalidShareSnapshotError(`results[${index}].agentId is unknown`);
  }
  if (!Array.isArray(value.rememberedKeywords) || value.rememberedKeywords.length > 5) {
    throw new InvalidShareSnapshotError(`results[${index}].rememberedKeywords is invalid`);
  }
  const rememberedKeywords = value.rememberedKeywords.map((keyword, keywordIndex) =>
    requireString(keyword, `results[${index}].rememberedKeywords[${keywordIndex}]`, 80)
  );
  if (
    typeof value.firstImpressionScore !== "number" ||
    !Number.isInteger(value.firstImpressionScore) ||
    value.firstImpressionScore < 0 ||
    value.firstImpressionScore > 100 ||
    typeof value.passed !== "boolean"
  ) {
    throw new InvalidShareSnapshotError(`results[${index}] has an invalid score or verdict`);
  }
  const roast = requireString(value.roast, `results[${index}].roast`);
  // Cached pre-hardening clients still submit suggestion. Validate its bounds
  // for compatibility, but deliberately discard the entire private object.
  if (value.suggestion !== undefined) {
    if (!isRecord(value.suggestion) || !hasOnlyKeys(value.suggestion, SUGGESTION_KEYS)) {
      throw new InvalidShareSnapshotError(`results[${index}].suggestion has an invalid shape`);
    }
    requireString(value.suggestion.text, `results[${index}].suggestion.text`, MAX_SUGGESTION_LENGTH);
    optionalString(value.suggestion.targetSectionId, "targetSectionId", 120);
    optionalString(value.suggestion.targetItemId, "targetItemId", 120);
    optionalString(value.suggestion.evidence, "evidence", MAX_RAW_TEXT_LENGTH);
    optionalString(value.suggestion.suggested, "suggested", MAX_RAW_TEXT_LENGTH);
  }

  const original: PublicShareResult = {
    agentId,
    rememberedKeywords,
    firstImpressionScore: value.firstImpressionScore,
    passed: value.passed,
    roast,
  };
  const result = sanitizeScreeningResultForShare(original, undefined, { hideContact });
  return {
    result,
    sanitized:
      value.suggestion !== undefined || JSON.stringify(result) !== JSON.stringify(original),
  };
}

function parseCheckupSummary(
  value: unknown,
  hideContact: boolean
): { summary: ShareCheckupSummary; sanitized: boolean } {
  if (!isRecord(value) || !hasOnlyKeys(value, CHECKUP_SUMMARY_KEYS)) {
    throw new InvalidShareSnapshotError("checkupSummary has an invalid shape");
  }
  if (
    typeof value.total !== "number" ||
    !Number.isInteger(value.total) ||
    value.total < 0 ||
    value.total > 100
  ) {
    throw new InvalidShareSnapshotError("checkupSummary.total is invalid");
  }
  if (
    value.atsScore !== undefined &&
    (typeof value.atsScore !== "number" ||
      !Number.isInteger(value.atsScore) ||
      value.atsScore < 0 ||
      value.atsScore > 100)
  ) {
    throw new InvalidShareSnapshotError("checkupSummary.atsScore is invalid");
  }
  if (
    typeof value.issueCount !== "number" ||
    !Number.isInteger(value.issueCount) ||
    value.issueCount < 0 ||
    value.issueCount > 200
  ) {
    throw new InvalidShareSnapshotError("checkupSummary.issueCount is invalid");
  }
  if (
    !Array.isArray(value.dimensions) ||
    value.dimensions.length < 1 ||
    value.dimensions.length > 7
  ) {
    throw new InvalidShareSnapshotError("checkupSummary.dimensions is invalid");
  }

  const seenDims = new Set<string>();
  const originalDims: ShareCheckupDimensionSummary[] = value.dimensions.map((item, idx) => {
    if (!isRecord(item) || !hasOnlyKeys(item, CHECKUP_DIM_KEYS)) {
      throw new InvalidShareSnapshotError(`checkupSummary.dimensions[${idx}] has an invalid shape`);
    }
    const dim = requireString(item.dimension, `checkupSummary.dimensions[${idx}].dimension`, 32);
    if (!CHECKUP_DIMENSION_IDS.has(dim as CheckupDimensionId)) {
      throw new InvalidShareSnapshotError(`checkupSummary.dimensions[${idx}].dimension is unknown`);
    }
    if (seenDims.has(dim)) {
      throw new InvalidShareSnapshotError("duplicate checkup dimension is not allowed");
    }
    seenDims.add(dim);
    if (
      typeof item.score !== "number" ||
      !Number.isInteger(item.score) ||
      item.score < 0 ||
      item.score > 100
    ) {
      throw new InvalidShareSnapshotError(`checkupSummary.dimensions[${idx}].score is invalid`);
    }
    const label = optionalString(
      item.label,
      `checkupSummary.dimensions[${idx}].label`,
      MAX_DIM_LABEL_LENGTH
    );
    return {
      dimension: dim as CheckupDimensionId,
      ...(label !== undefined ? { label } : {}),
      score: item.score,
    };
  });

  let originalHighlights: string[] | undefined;
  if (value.highlights !== undefined) {
    if (!Array.isArray(value.highlights) || value.highlights.length > 5) {
      throw new InvalidShareSnapshotError("checkupSummary.highlights is invalid");
    }
    originalHighlights = value.highlights.map((text, idx) =>
      requireString(text, `checkupSummary.highlights[${idx}]`, MAX_RAW_TEXT_LENGTH)
    );
  }

  const computedAt = optionalString(value.computedAt, "checkupSummary.computedAt", 64);

  const original: ShareCheckupSummary = {
    total: value.total,
    ...(typeof value.atsScore === "number" ? { atsScore: value.atsScore } : {}),
    issueCount: value.issueCount,
    dimensions: originalDims,
    ...(originalHighlights ? { highlights: originalHighlights } : {}),
    ...(computedAt ? { computedAt } : {}),
  };

  const sanitizedSummary = sanitizeCheckupSummaryForShare(original, undefined, { hideContact });
  return {
    summary: sanitizedSummary,
    sanitized: JSON.stringify(sanitizedSummary) !== JSON.stringify(original),
  };
}

/** 严格解析公开分享创建 DTO；兼容旧客户端字段，支持预览/体检卡/有效期/脱敏增强与可选访问密码。 */
export function parseShareCreationInput(input: unknown): ParsedShareCreation {
  if (!isRecord(input) || !hasOnlyKeys(input, TOP_LEVEL_KEYS)) {
    throw new InvalidShareSnapshotError("snapshot has an invalid shape");
  }

  const shareKind: ShareKind =
    input.shareKind === undefined
      ? "screening"
      : input.shareKind === "screening" || input.shareKind === "checkup"
        ? input.shareKind
        : (() => {
            throw new InvalidShareSnapshotError("shareKind must be screening or checkup");
          })();

  optionalString(input.code, "code", 64);
  optionalString(input.createdAt, "createdAt", 64);
  optionalString(input.expiresAt, "expiresAt", 64);
  if (input.resumeName !== undefined) {
    throw new InvalidShareSnapshotError("resumeName is not allowed in a public snapshot");
  }
  if (input.isDemo !== undefined && typeof input.isDemo !== "boolean") {
    throw new InvalidShareSnapshotError("isDemo must be boolean");
  }
  if (input.isPreview !== undefined && typeof input.isPreview !== "boolean") {
    throw new InvalidShareSnapshotError("isPreview must be boolean");
  }
  if (input.hideContact !== undefined && typeof input.hideContact !== "boolean") {
    throw new InvalidShareSnapshotError("hideContact must be boolean");
  }
  if (input.passwordProtected !== undefined && typeof input.passwordProtected !== "boolean") {
    throw new InvalidShareSnapshotError("passwordProtected must be boolean");
  }
  if (
    input.viewCount !== undefined &&
    (typeof input.viewCount !== "number" || !Number.isInteger(input.viewCount) || input.viewCount < 0)
  ) {
    throw new InvalidShareSnapshotError("viewCount is invalid");
  }

  let roastLevel: ShareRoastLevel | undefined;
  if (input.roastLevel !== undefined) {
    if (typeof input.roastLevel !== "string" || !ROAST_LEVELS.has(input.roastLevel as ShareRoastLevel)) {
      throw new InvalidShareSnapshotError("roastLevel must be mild, standard or sharp");
    }
    roastLevel = input.roastLevel as ShareRoastLevel;
  }

  let ttlDays: ShareTtlDays = 30;
  if (input.ttlDays !== undefined) {
    if (!isAllowedTtlDays(input.ttlDays)) {
      throw new InvalidShareSnapshotError("ttlDays must be 7, 30 or 90");
    }
    ttlDays = input.ttlDays;
  }

  let password: string | undefined;
  if (input.password !== undefined) {
    if (typeof input.password !== "string") {
      throw new InvalidShareSnapshotError("password must be string");
    }
    const trimmed = input.password.trim();
    if (trimmed.length > 0) {
      if (trimmed.length < SHARE_PASSWORD_MIN_LENGTH || trimmed.length > SHARE_PASSWORD_MAX_LENGTH) {
        throw new InvalidShareSnapshotError(
          `password length must be between ${SHARE_PASSWORD_MIN_LENGTH} and ${SHARE_PASSWORD_MAX_LENGTH}`
        );
      }
      password = trimmed;
    }
  }

  for (const field of ["passCount", "total"] as const) {
    const value = input[field];
    if (
      value !== undefined &&
      (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value > 5)
    ) {
      throw new InvalidShareSnapshotError(`${field} is invalid`);
    }
  }

  const hideContact = input.hideContact ?? true;
  let results: PublicShareResult[] = [];
  let resultsSanitized = false;

  if (shareKind === "screening") {
    if (!Array.isArray(input.results) || input.results.length < 1 || input.results.length > 5) {
      throw new InvalidShareSnapshotError("snapshot must contain 1 to 5 results");
    }
    const parsed = input.results.map((item, idx) => parseResult(item, idx, hideContact));
    const agentIds = parsed.map(({ result }) => result.agentId);
    if (new Set(agentIds).size !== agentIds.length) {
      throw new InvalidShareSnapshotError("duplicate agent results are not allowed");
    }
    results = parsed.map(({ result }) => result);
    resultsSanitized = parsed.some((item) => item.sanitized);
  } else if (input.results !== undefined) {
    if (!Array.isArray(input.results) || input.results.length > 5) {
      throw new InvalidShareSnapshotError("checkup snapshot results must be an array of at most 5 items");
    }
    const parsed = input.results.map((item, idx) => parseResult(item, idx, hideContact));
    const agentIds = parsed.map(({ result }) => result.agentId);
    if (new Set(agentIds).size !== agentIds.length) {
      throw new InvalidShareSnapshotError("duplicate agent results are not allowed");
    }
    results = parsed.map(({ result }) => result);
    resultsSanitized = parsed.some((item) => item.sanitized);
  }

  let checkupSummary: ShareCheckupSummary | undefined;
  let checkupSanitized = false;
  if (input.checkupSummary !== undefined) {
    const parsedSummary = parseCheckupSummary(input.checkupSummary, hideContact);
    checkupSummary = parsedSummary.summary;
    checkupSanitized = parsedSummary.sanitized;
  } else if (shareKind === "checkup") {
    throw new InvalidShareSnapshotError("checkup snapshot must contain checkupSummary");
  }

  const isPreview = input.isPreview === true ? true : undefined;
  const isDemo = input.isDemo === true ? true : undefined;

  return {
    shareKind,
    results,
    ...(checkupSummary ? { checkupSummary } : {}),
    ...(isDemo ? { isDemo: true } : {}),
    ...(isPreview ? { isPreview: true } : {}),
    ...(roastLevel ? { roastLevel } : {}),
    ttlDays,
    hideContact,
    ...(password ? { password } : {}),
    sanitized: resultsSanitized || checkupSanitized,
  };
}
