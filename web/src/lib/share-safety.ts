import type {
  PublicShareResult,
  Resume,
  ScreeningResult,
} from "./types";

const AGENT_IDS = new Set([
  "universe-factory",
  "penguin-factory",
  "orange-factory",
  "foreign-capital",
  "system-factory",
]);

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
const TOP_LEVEL_KEYS = new Set([
  "code",
  "results",
  "resumeName",
  "passCount",
  "total",
  "createdAt",
  "expiresAt",
  "isDemo",
]);

const MAX_ROAST_LENGTH = 160;
const MAX_SUGGESTION_LENGTH = 600;
const MAX_KEYWORD_LENGTH = 40;
const MAX_RAW_TEXT_LENGTH = 1_200;

type RecordValue = Record<string, unknown>;

export interface ParsedShareCreation {
  results: PublicShareResult[];
  isDemo?: boolean;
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

function optionalString(value: unknown, field: string, maxLength: number): void {
  if (value !== undefined && (typeof value !== "string" || value.length > maxLength)) {
    throw new InvalidShareSnapshotError(`${field} must be a bounded string`);
  }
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

function resumeIdentityValues(resume?: Resume): string[] {
  if (!resume) return [];
  const basics = resume.basics;
  const rawUrl = basics.url?.trim() ?? "";
  const urlWithoutProtocol = rawUrl.replace(/^https?:\/\//i, "").replace(/\/+$/, "");
  const candidates = [
    basics.name,
    basics.label,
    basics.location,
    basics.email,
    basics.phone,
    basics.birthDate,
    rawUrl,
    urlWithoutProtocol,
    basics.githubUsername,
    ...(basics.customFields ?? [])
      .filter((field) => field.visible ?? true)
      .map((field) => field.value),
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
 * 分享专用文本清洗：去除标记/控制字符，遮盖邮箱、手机/座机/海外号码、微信号、证件号、独立长编号与 URL。
 * 保留评语中带业务单位的正常大额指标（如 1000000+ / 5000000次 / 1000000元）。
 */
export function sanitizeShareText(
  input: string,
  maxLength: number,
  identityValues: string[] = []
): string {
  let value = input;
  for (const identity of identityValues) {
    value = value.replace(new RegExp(escapeRegExp(identity), "gi"), "[个人信息已隐藏]");
  }
  value = value
    .replace(/<[^>]*>/g, " ")
    .replace(/[<>\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, " ")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[邮箱已隐藏]")
    .replace(/(^|[^\d])(?:\+?86[-\s]?)?1[3-9]\d(?:[-\s]?\d){8}(?!\d)/g, "$1[电话已隐藏]")
    .replace(/(^|[^\d])0\d{2,3}-\d{7,8}(?!\d)/g, "$1[电话已隐藏]")
    .replace(/(^|[^\d])\+\d{1,3}[-\s]?\d{2,4}[-\s]?\d{3,4}[-\s]?\d{3,4}(?!\d)/g, "$1[电话已隐藏]")
    .replace(/((?:微信|微信号|WeChat|wx)\s*[:：]?\s*)[A-Za-z][A-Za-z0-9_-]{4,19}/gi, "$1[微信号已隐藏]")
    .replace(/(^|[^\d])\d{17}[\dXx](?![\dXx])/g, "$1[证件号已隐藏]")
    .replace(
      /(^|[^\d])\d{7,}(?!\d|\s*(?:\+|%|万|亿|次|条|份|人|户|元|美元|美金|PV|UV|DAU|MAU|QPS|TPS|GMV|MB|GB|TB|KB|ms|users?))/gi,
      "$1[号码已隐藏]"
    )
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, "[链接已隐藏]")
    .replace(/\s+/g, " ")
    .trim();
  return truncateText(value, maxLength);
}

export function sanitizeScreeningResultForShare(
  result: PublicShareResult | ScreeningResult,
  resume?: Resume
): PublicShareResult {
  const identityValues = resumeIdentityValues(resume);
  const keywords = result.rememberedKeywords
    .map((keyword) => sanitizeShareText(keyword, MAX_KEYWORD_LENGTH, identityValues))
    .filter(
      (keyword) =>
        Boolean(keyword) &&
        !/^\[(?:个人信息|邮箱|电话|微信号|证件号|号码|链接)已隐藏\]$/.test(keyword)
    );
  const rememberedKeywords = [...new Set(keywords)].slice(0, 5);
  const roast = sanitizeShareText(result.roast, MAX_ROAST_LENGTH, identityValues);

  return {
    agentId: result.agentId,
    rememberedKeywords,
    firstImpressionScore: result.firstImpressionScore,
    passed: result.passed,
    roast: roast || "评语已隐藏（可能包含个人信息）",
  };
}

function parseResult(value: unknown, index: number): { result: PublicShareResult; sanitized: boolean } {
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
  const result = sanitizeScreeningResultForShare(original);
  return {
    result,
    sanitized:
      value.suggestion !== undefined || JSON.stringify(result) !== JSON.stringify(original),
  };
}

/** 严格解析公开分享创建 DTO；兼容旧客户端字段，但 code/时间/汇总均由服务端重算。 */
export function parseShareCreationInput(input: unknown): ParsedShareCreation {
  if (!isRecord(input) || !hasOnlyKeys(input, TOP_LEVEL_KEYS)) {
    throw new InvalidShareSnapshotError("snapshot has an invalid shape");
  }
  if (!Array.isArray(input.results) || input.results.length < 1 || input.results.length > 5) {
    throw new InvalidShareSnapshotError("snapshot must contain 1 to 5 results");
  }
  optionalString(input.code, "code", 64);
  optionalString(input.createdAt, "createdAt", 64);
  optionalString(input.expiresAt, "expiresAt", 64);
  if (input.resumeName !== undefined) {
    throw new InvalidShareSnapshotError("resumeName is not allowed in a public snapshot");
  }
  if (input.isDemo !== undefined && typeof input.isDemo !== "boolean") {
    throw new InvalidShareSnapshotError("isDemo must be boolean");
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

  const parsed = input.results.map(parseResult);
  const agentIds = parsed.map(({ result }) => result.agentId);
  if (new Set(agentIds).size !== agentIds.length) {
    throw new InvalidShareSnapshotError("duplicate agent results are not allowed");
  }
  return {
    results: parsed.map(({ result }) => result),
    ...(input.isDemo === true ? { isDemo: true } : {}),
    sanitized: parsed.some((item) => item.sanitized),
  };
}
