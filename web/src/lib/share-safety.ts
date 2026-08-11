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

function resumeIdentityValues(resume?: Resume): string[] {
  if (!resume) return [];
  const basics = resume.basics;
  const candidates = [
    basics.name,
    basics.label,
    basics.location,
    basics.email,
    basics.phone,
    basics.birthDate,
    ...(basics.customFields ?? [])
      .filter((field) => field.visible ?? true)
      .map((field) => field.value),
    ...resume.sections.flatMap((section) => section.items.map((item) => item.heading)),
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
 * 分享专用文本清洗：去除标记/控制字符，遮盖常见邮箱、电话、证件号、长号码与 URL。
 * 客户端还会传入当前简历里的身份字段，服务端则再次执行通用模式兜底。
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
    .replace(/(^|[^\d])\d{17}[\dXx](?![\dXx])/g, "$1[证件号已隐藏]")
    .replace(/(^|[^\d])\d{7,}(?!\d)/g, "$1[号码已隐藏]")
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
        !/^\[(?:个人信息|邮箱|电话|证件号|号码|链接)已隐藏\]$/.test(keyword)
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
