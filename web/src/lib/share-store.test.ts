import assert from "node:assert/strict";
import test from "node:test";
import type { NewShareSnapshot } from "./share-store";

process.env.SHARE_DB_PATH = ":memory:";
(globalThis as typeof globalThis & { __filename: string }).__filename = `${process.cwd()}/share-store.test.ts`;

const storePath = "./share-store.ts";
const store = (await import(storePath)) as typeof import("./share-store");

function snapshot(expiresAt: string): NewShareSnapshot {
  return {
    results: [
      {
        agentId: "universe-factory",
        rememberedKeywords: ["React"],
        firstImpressionScore: 80,
        passed: true,
        roast: "结果清晰",
      },
    ],
    passCount: 1,
    total: 1,
    createdAt: new Date().toISOString(),
    expiresAt,
  };
}

test("INSERT-only creation retries a collision without overwriting the first share", () => {
  const codes = ["AAAAAAAAAAAA", "AAAAAAAAAAAA", "BBBBBBBBBBBB"];
  const factory = () => codes.shift() ?? "CCCCCCCCCCCC";
  const expiry = new Date(Date.now() + 60_000).toISOString();
  const first = store.createShare(snapshot(expiry), "a".repeat(64), factory);
  const second = store.createShare(snapshot(expiry), "b".repeat(64), factory);

  assert.equal(first.code, "AAAAAAAAAAAA");
  assert.equal(second.code, "BBBBBBBBBBBB");
  assert.equal(store.lookupShare(first.code).status, "ok");
});

test("storage projects legacy private fields out of the public snapshot", () => {
  const expiry = new Date(Date.now() + 60_000).toISOString();
  const legacy = snapshot(expiry);
  (legacy.results[0] as unknown as Record<string, unknown>).suggestion = {
    text: "不应公开的私有建议",
    evidence: "完整简历证据",
  };

  const created = store.createShare(
    legacy,
    "9".repeat(64),
    () => "HHHHHHHHHHHH"
  );
  assert.equal("suggestion" in created.results[0], false);

  const lookup = store.lookupShare(created.code);
  assert.equal(lookup.status, "ok");
  if (lookup.status === "ok") {
    assert.equal("suggestion" in lookup.snapshot.results[0], false);
  }
});

test("public code or wrong revoke hash cannot delete a live share", () => {
  const expiry = new Date(Date.now() + 60_000).toISOString();
  const created = store.createShare(
    snapshot(expiry),
    "c".repeat(64),
    () => "DDDDDDDDDDDD"
  );

  assert.equal(store.deleteShareWithRevokeHash(created.code, "d".repeat(64)), "forbidden");
  assert.equal(store.lookupShare(created.code).status, "ok");
  assert.equal(store.deleteShareWithRevokeHash(created.code, "c".repeat(64)), "deleted");
  assert.equal(store.lookupShare(created.code).status, "missing");
});

test("expired payload is deleted while a minimal expired state remains", () => {
  const created = store.createShare(
    snapshot(new Date(Date.now() - 1_000).toISOString()),
    "e".repeat(64),
    () => "EEEEEEEEEEEE"
  );

  assert.equal(store.lookupShare(created.code).status, "expired");
  assert.equal(store.lookupShare(created.code).status, "expired");
  assert.equal(store.getShare(created.code), undefined);
  assert.equal(store.deleteShareWithRevokeHash(created.code, "e".repeat(64)), "missing");
});

test("a snapshot is unavailable at the exact expiry instant", () => {
  const exactExpiry = Date.now() + 60_000;
  const created = store.createShare(
    snapshot(new Date(exactExpiry).toISOString()),
    "8".repeat(64),
    () => "IIIIIIIIIIII"
  );
  const originalNow = Date.now;

  try {
    Date.now = () => exactExpiry;
    assert.equal(store.isExpired(created), true);
    assert.equal(store.lookupShare(created.code).status, "expired");
  } finally {
    Date.now = originalNow;
  }
});

test("health-triggered periodic prune is throttled and removes an unvisited expired payload", () => {
  const baseNow = Date.now();
  const expiry = new Date(baseNow + 1_000).toISOString();
  const stillLiveBeforeScheduledPrune = store.createShare(
    snapshot(expiry),
    "f".repeat(64),
    () => "FFFFFFFFFFFF"
  );
  const prunedWithoutLookup = store.createShare(
    snapshot(expiry),
    "1".repeat(64),
    () => "GGGGGGGGGGGG"
  );
  const originalNow = Date.now;

  try {
    Date.now = () => baseNow + 2_000;
    store.checkShareStore();
    // Still inside the prune interval: health must not open a prune transaction.
    assert.equal(
      store.deleteShareWithRevokeHash(
        stillLiveBeforeScheduledPrune.code,
        "f".repeat(64)
      ),
      "deleted"
    );

    Date.now = () => baseNow + store.SHARE_PRUNE_INTERVAL_MS + 2_000;
    store.checkShareStore();
    // No lookup of this code occurred before health; periodic pruning removed
    // its payload and retained only the minimal expired tombstone.
    assert.equal(store.lookupShare(prunedWithoutLookup.code).status, "expired");
    assert.equal(
      store.deleteShareWithRevokeHash(prunedWithoutLookup.code, "1".repeat(64)),
      "missing"
    );

    const batchExpiry = new Date(Date.now() - 1_000).toISOString();
    const batch = Array.from({ length: 129 }, (_, index) =>
      store.createShare(
        snapshot(batchExpiry),
        "2".repeat(64),
        () => `B${index.toString(36).padStart(11, "0")}`
      )
    );
    Date.now = () => baseNow + store.SHARE_PRUNE_INTERVAL_MS * 2 + 4_000;
    store.checkShareStore();
    const payloadsLeftAfterOneBatch = batch.filter(
      ({ code }) =>
        store.deleteShareWithRevokeHash(code, "2".repeat(64)) === "deleted"
    );
    assert.equal(payloadsLeftAfterOneBatch.length, 1);
  } finally {
    Date.now = originalNow;
  }
});
