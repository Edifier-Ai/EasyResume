export const SHARE_BODY_MAX_BYTES = 48 * 1024;
export const SHARE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const SHARE_TTL_SECONDS = SHARE_TTL_MS / 1000;

const ID_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const NEW_SHARE_CODE = /^[A-Za-z0-9_-]{12}$/;
const LEGACY_SHARE_CODE = /^[a-z2-9]{6}$/;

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
    if (this.buckets.size >= this.maxKeys) {
      const oldest = this.buckets.keys().next().value as string | undefined;
      if (oldest) this.buckets.delete(oldest);
    }
  }
}

const globalCreateLimiter = new FixedWindowRateLimiter(120, 10 * 60 * 1000, 1);
const ipCreateLimiter = new FixedWindowRateLimiter(12, 10 * 60 * 1000, 500);
export const LEGACY_SHARE_READ_LIMIT = 120;
const legacyReadLimiter = new FixedWindowRateLimiter(
  LEGACY_SHARE_READ_LIMIT,
  60 * 1000,
  1_000
);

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
 * New 72-bit codes are not enumerable and keep normal public-read semantics.
 * Legacy six-character codes have only about 30 bits of entropy, so bound
 * anonymous online guessing per trusted client address during the transition.
 */
export function checkShareReadRateLimit(
  headers: Headers,
  code: string,
  now = Date.now()
): RateLimitDecision {
  if (!isLegacyShareCode(code)) return { allowed: true, retryAfterSeconds: 0 };
  return legacyReadLimiter.consume(clientAddress(headers), now);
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
