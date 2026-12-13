export const SHARE_BODY_MAX_BYTES = 48 * 1024;
export const ALLOWED_SHARE_TTL_DAYS = [7, 30, 90] as const;
export type ShareTtlDays = (typeof ALLOWED_SHARE_TTL_DAYS)[number];
export const DEFAULT_SHARE_TTL_DAYS: ShareTtlDays = 30;
export const SHARE_TTL_MS = DEFAULT_SHARE_TTL_DAYS * 24 * 60 * 60 * 1000;
export const SHARE_TTL_SECONDS = SHARE_TTL_MS / 1000;

const DAY_MS = 24 * 60 * 60 * 1000;
const ID_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const NEW_SHARE_CODE = /^[A-Za-z0-9_-]{12}$/;
const LEGACY_SHARE_CODE = /^[a-z2-9]{6}$/;

export function isAllowedShareTtlDays(value: unknown): value is ShareTtlDays {
  return value === 7 || value === 30 || value === 90;
}

export function resolveShareTtl(ttlDays?: ShareTtlDays): {
  ttlDays: ShareTtlDays;
  ttlMs: number;
  ttlSeconds: number;
} {
  const days: ShareTtlDays = isAllowedShareTtlDays(ttlDays) ? ttlDays : DEFAULT_SHARE_TTL_DAYS;
  const ttlMs = days * DAY_MS;
  return { ttlDays: days, ttlMs, ttlSeconds: ttlMs / 1000 };
}

export class ShareBodyTooLargeError extends Error {
  constructor() {
    super("share body too large");
    this.name = "ShareBodyTooLargeError";
  }
}

export async function readJsonBodyWithLimit(
  request: Request,
  maxBytes = SHARE_BODY_MAX_BYTES
): Promise<unknown> {
  const contentLength = request.headers.get("content-length");
  if (contentLength !== null) {
    const declared = Number(contentLength);
    if (!Number.isFinite(declared) || declared < 0) throw new SyntaxError("invalid content-length");
    if (declared > maxBytes) throw new ShareBodyTooLargeError();
  }
  if (!request.body) throw new SyntaxError("missing body");

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        throw new ShareBodyTooLargeError();
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
}

interface Bucket {
  count: number;
  resetsAt: number;
}

export interface RateLimitDecision {
  allowed: boolean;
  retryAfterSeconds: number;
}

export class FixedWindowRateLimiter {
  private readonly buckets = new Map<string, Bucket>();
  private readonly limit: number;
  private readonly windowMs: number;
  private readonly maxKeys: number;

  constructor(limit: number, windowMs: number, maxKeys = 1_000) {
    this.limit = limit;
    this.windowMs = windowMs;
    this.maxKeys = maxKeys;
  }

  consume(key: string, now = Date.now()): RateLimitDecision {
    const current = this.buckets.get(key);
    if (!current || current.resetsAt <= now) {
      if (this.buckets.size >= this.maxKeys) this.prune(now);
      this.buckets.set(key, { count: 1, resetsAt: now + this.windowMs });
      return { allowed: true, retryAfterSeconds: 0 };
    }
    if (current.count >= this.limit) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((current.resetsAt - now) / 1000)),
      };
    }
    current.count += 1;
    return { allowed: true, retryAfterSeconds: 0 };
  }

  private prune(now: number): void {
    for (const [key, bucket] of this.buckets) {
      if (bucket.resetsAt <= now) this.buckets.delete(key);
    }
    if (this.buckets.size < this.maxKeys) return;

    // 避免驱逐正在被限流的恶意来源：优先淘汰未触顶且计数最低的旧键
    let candidateKey: string | undefined;
    let candidateCount = Infinity;
    for (const [key, bucket] of this.buckets) {
      if (bucket.count < this.limit && bucket.count < candidateCount) {
        candidateKey = key;
        candidateCount = bucket.count;
        if (candidateCount <= 1) break;
      }
    }
    if (!candidateKey) {
      // 全桶均已触顶时，仅淘汰最快过期的键
      let soonest = Infinity;
      for (const [key, bucket] of this.buckets) {
        if (bucket.resetsAt < soonest) {
          soonest = bucket.resetsAt;
          candidateKey = key;
        }
      }
    }
    if (candidateKey) this.buckets.delete(candidateKey);
  }
}

const globalCreateLimiter = new FixedWindowRateLimiter(120, 10 * 60 * 1000, 1);
const ipCreateLimiter = new FixedWindowRateLimiter(12, 10 * 60 * 1000, 5_000);
export const LEGACY_SHARE_READ_LIMIT = 120;
export const NEW_SHARE_READ_LIMIT = 300;
const legacyReadLimiter = new FixedWindowRateLimiter(
  LEGACY_SHARE_READ_LIMIT,
  60 * 1000,
  5_000
);
const newReadLimiter = new FixedWindowRateLimiter(
  NEW_SHARE_READ_LIMIT,
  60 * 1000,
  5_000
);
const shareDeleteLimiter = new FixedWindowRateLimiter(30, 60 * 1000, 5_000);
const shareUnlockLimiter = new FixedWindowRateLimiter(10, 5 * 60 * 1000, 5_000);
const pageViewLimiter = new FixedWindowRateLimiter(120, 60 * 1000, 5_000);
const workspaceEventLimiter = new FixedWindowRateLimiter(180, 60 * 1000, 5_000);

function normalizedAddress(value: string | null): string | undefined {
  const candidate = value?.trim();
  if (!candidate || candidate.length > 64 || /[\s,]/.test(candidate)) return undefined;
  return candidate;
}

export function clientAddress(headers: Headers): string {
  const realIp = normalizedAddress(headers.get("x-real-ip"));
  if (realIp) return realIp;
  const forwarded = headers.get("x-forwarded-for")?.split(",").at(-1) ?? null;
  return normalizedAddress(forwarded) ?? "unknown";
}

export function checkShareCreationRateLimit(
  headers: Headers,
  now = Date.now()
): RateLimitDecision {
  // Reject an abusive source before touching the shared budget. Otherwise one
  // already-blocked IP could keep consuming the global bucket and deny service
  // to every well-behaved visitor.
  const ipDecision = ipCreateLimiter.consume(clientAddress(headers), now);
  if (!ipDecision.allowed) return ipDecision;
  return globalCreateLimiter.consume("global", now);
}

/**
 * Legacy 6-char codes use a tighter per-IP bucket to prevent enumeration;
 * new 12-char 72-bit codes use a separate, generous per-IP DoS guardrail so
 * exhausting legacy reads never blocks legitimate high-entropy reads.
 */
export function checkShareReadRateLimit(
  headers: Headers,
  code: string,
  now = Date.now()
): RateLimitDecision {
  const addr = clientAddress(headers);
  if (isLegacyShareCode(code)) {
    return legacyReadLimiter.consume(addr, now);
  }
  return newReadLimiter.consume(addr, now);
}

export function checkShareDeleteRateLimit(
  headers: Headers,
  now = Date.now()
): RateLimitDecision {
  return shareDeleteLimiter.consume(clientAddress(headers), now);
}

export function checkShareUnlockRateLimit(
  headers: Headers,
  code: string,
  now = Date.now()
): RateLimitDecision {
  return shareUnlockLimiter.consume(`${clientAddress(headers)}:${code}`, now);
}

export function checkPageViewRateLimit(
  headers: Headers,
  now = Date.now()
): RateLimitDecision {
  return pageViewLimiter.consume(clientAddress(headers), now);
}

export function checkWorkspaceEventRateLimit(
  headers: Headers,
  now = Date.now()
): RateLimitDecision {
  return workspaceEventLimiter.consume(clientAddress(headers), now);
}

export function isAuditHeaderPresent(headers: Headers): boolean {
  const raw = headers.get("x-easy-resume-audit");
  if (raw === null) return false;
  const normalized = raw.trim().toLowerCase();
  if (normalized === "0" || normalized === "false") return false;
  return true;
}

export function randomOpaqueId(length: number): string {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  let result = "";
  for (const byte of bytes) result += ID_ALPHABET[byte & 63];
  return result;
}

export async function hashShareSecret(secret: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(secret)
  );
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function isStoredShareCode(code: string): boolean {
  return NEW_SHARE_CODE.test(code) || isLegacyShareCode(code);
}

export function isLegacyShareCode(code: string): boolean {
  return LEGACY_SHARE_CODE.test(code);
}

/**
 * Metadata must not spend the legacy anonymous-read budget or perform a second
 * low-entropy lookup in the same render. Only new high-entropy codes may use
 * snapshot-derived metadata; legacy/invalid codes receive generic noindex data.
 */
export function shouldLookupShareMetadata(code: string): boolean {
  return NEW_SHARE_CODE.test(code);
}

export function revokeCookieName(code: string): string {
  return `easy_resume_revoke_${code}`;
}

export function unlockCookieName(code: string): string {
  return `easy_resume_unlock_${code}`;
}
