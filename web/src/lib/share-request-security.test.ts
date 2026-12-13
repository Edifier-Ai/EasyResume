import assert from "node:assert/strict";
import test from "node:test";

const securityPath = "./share-request-security.ts";
const {
  FixedWindowRateLimiter,
  LEGACY_SHARE_READ_LIMIT,
  ShareBodyTooLargeError,
  checkShareCreationRateLimit,
  checkShareReadRateLimit,
  checkShareUnlockRateLimit,
  clientAddress,
  hashShareSecret,
  isAllowedShareTtlDays,
  isAuditHeaderPresent,
  randomOpaqueId,
  readJsonBodyWithLimit,
  resolveShareTtl,
  shouldLookupShareMetadata,
  unlockCookieName,
} = (await import(securityPath)) as typeof import("./share-request-security");

test("body reader enforces the byte limit before JSON parsing", async () => {
  const valid = new Request("http://local/api/share", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ok: true }),
  });
  assert.deepEqual(await readJsonBodyWithLimit(valid, 64), { ok: true });

  const oversized = new Request("http://local/api/share", {
    method: "POST",
    body: JSON.stringify({ value: "x".repeat(100) }),
  });
  await assert.rejects(() => readJsonBodyWithLimit(oversized, 32), ShareBodyTooLargeError);
});

test("fixed-window limiter blocks excess attempts and reports retry time", () => {
  const limiter = new FixedWindowRateLimiter(2, 10_000);
  assert.equal(limiter.consume("ip", 1_000).allowed, true);
  assert.equal(limiter.consume("ip", 1_001).allowed, true);
  assert.deepEqual(limiter.consume("ip", 1_002), {
    allowed: false,
    retryAfterSeconds: 10,
  });
  assert.equal(limiter.consume("ip", 11_000).allowed, true);
});

test("requests rejected by one IP do not drain the global creation bucket", () => {
  const now = 1_000_000_000;
  const abusiveHeaders = new Headers({ "x-real-ip": "203.0.113.99" });

  for (let attempt = 0; attempt < 12; attempt += 1) {
    assert.equal(checkShareCreationRateLimit(abusiveHeaders, now).allowed, true);
  }
  for (let attempt = 0; attempt < 200; attempt += 1) {
    assert.equal(checkShareCreationRateLimit(abusiveHeaders, now).allowed, false);
  }

  assert.equal(
    checkShareCreationRateLimit(
      new Headers({ "x-real-ip": "198.51.100.42" }),
      now
    ).allowed,
    true
  );
});

test("anonymous legacy reads are bounded without throttling high-entropy codes", () => {
  const now = 2_000_000_000;
  const anonymous = new Headers();

  for (let attempt = 0; attempt < LEGACY_SHARE_READ_LIMIT; attempt += 1) {
    assert.equal(checkShareReadRateLimit(anonymous, "abc234", now).allowed, true);
  }
  const blocked = checkShareReadRateLimit(anonymous, "abc234", now);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds > 0);

  // New 72-bit codes are not part of the enumerable legacy namespace and must
  // remain readable even after the anonymous legacy bucket is exhausted.
  for (let attempt = 0; attempt < LEGACY_SHARE_READ_LIMIT + 10; attempt += 1) {
    assert.equal(
      checkShareReadRateLimit(anonymous, "AbCdEf0123_-", now).allowed,
      true
    );
  }
  assert.equal(
    checkShareReadRateLimit(
      new Headers({ "x-real-ip": "198.51.100.81" }),
      "abc234",
      now
    ).allowed,
    true
  );
});

test("metadata skips legacy and invalid codes so a page spends at most one legacy read", () => {
  assert.equal(shouldLookupShareMetadata("abc234"), false);
  assert.equal(shouldLookupShareMetadata("AbCdEf0123_-"), true);
  assert.equal(shouldLookupShareMetadata("not/a/share/code"), false);
});

test("client address trusts nginx real-ip and otherwise uses the appended last hop", () => {
  assert.equal(
    clientAddress(new Headers({ "x-real-ip": "203.0.113.7", "x-forwarded-for": "spoofed" })),
    "203.0.113.7"
  );
  assert.equal(
    clientAddress(new Headers({ "x-forwarded-for": "198.51.100.1, 127.0.0.1" })),
    "127.0.0.1"
  );
});

test("revoke tokens are high entropy and hashes are stable", async () => {
  const first = randomOpaqueId(43);
  const second = randomOpaqueId(43);
  assert.match(first, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(first, second);
  assert.equal(await hashShareSecret(first), await hashShareSecret(first));
  assert.notEqual(await hashShareSecret(first), await hashShareSecret(second));
});

test("share TTL resolution, unlock limiter, cookie name, and audit header detection", () => {
  assert.equal(isAllowedShareTtlDays(7), true);
  assert.equal(isAllowedShareTtlDays(30), true);
  assert.equal(isAllowedShareTtlDays(90), true);
  assert.equal(isAllowedShareTtlDays(14), false);

  assert.equal(resolveShareTtl(7).ttlDays, 7);
  assert.equal(resolveShareTtl(undefined).ttlDays, 30);
  assert.equal(resolveShareTtl(90).ttlSeconds, 90 * 86_400);
  assert.equal(unlockCookieName("AbCdEf0123_-"), "easy_resume_unlock_AbCdEf0123_-");

  const now = 3_000_000_000;
  const headers = new Headers({ "x-real-ip": "198.51.100.77" });
  for (let i = 0; i < 10; i += 1) {
    assert.equal(checkShareUnlockRateLimit(headers, "AbCdEf0123_-", now).allowed, true);
  }
  assert.equal(checkShareUnlockRateLimit(headers, "AbCdEf0123_-", now).allowed, false);

  assert.equal(isAuditHeaderPresent(new Headers()), false);
  assert.equal(isAuditHeaderPresent(new Headers({ "X-Easy-Resume-Audit": "1" })), true);
  assert.equal(isAuditHeaderPresent(new Headers({ "X-Easy-Resume-Audit": "true" })), true);
  assert.equal(isAuditHeaderPresent(new Headers({ "X-Easy-Resume-Audit": "0" })), false);
  assert.equal(isAuditHeaderPresent(new Headers({ "X-Easy-Resume-Audit": "false" })), false);
});
