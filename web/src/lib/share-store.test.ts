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

test("password protection uses scrypt + salt, hides payload when locked, and increments viewCount only on verified reads", () => {
  const expiry = new Date(Date.now() + 60_000).toISOString();
  const hash1 = store.hashSharePassword("Secret2026");
  const hash2 = store.hashSharePassword("Secret2026");
  assert.notEqual(hash1, hash2); // random salt each time
  assert.equal(store.verifySharePassword("Secret2026", hash1), true);
  assert.equal(store.verifySharePassword("wrong-pass", hash1), false);

  const created = store.createShare(
    {
      ...snapshot(expiry),
      shareKind: "checkup",
      isPreview: true,
      ttlDays: 7,
      checkupSummary: {
        total: 88,
        atsScore: 95,
        issueCount: 2,
        dimensions: [{ dimension: "ats", score: 95 }],
      },
    },
    "7".repeat(64),
    {
      codeFactory: () => "PPPPPPPPPPPP",
      passwordHash: hash1,
    }
  );
  assert.equal(created.passwordProtected, true);
  assert.equal(created.viewCount, 0);

  // Locked read does NOT leak payload and does NOT increment viewCount
  const locked = store.lookupShareForClient(created.code, { countView: true });
  assert.equal(locked.status, "locked");
  if (locked.status === "locked") {
    assert.equal(locked.meta.passwordProtected, true);
    assert.equal("results" in locked.meta, false);
    assert.equal("checkupSummary" in locked.meta, false);
  }

  // Wrong password stays locked
  const wrong = store.lookupShareForClient(created.code, {
    password: "nope",
    countView: true,
  });
  assert.equal(wrong.status, "locked");

  // Correct password unlocks, returns unlockToken, increments viewCount -> 1
  const unlocked = store.lookupShareForClient(created.code, {
    password: "Secret2026",
    countView: true,
  });
  assert.equal(unlocked.status, "ok");
  if (unlocked.status === "ok") {
    assert.equal(unlocked.snapshot.viewCount, 1);
    assert.equal(unlocked.snapshot.checkupSummary?.total, 88);
    assert.ok(unlocked.unlockToken);

    // Subsequent read with unlockToken increments viewCount -> 2
    const again = store.lookupShareForClient(created.code, {
      unlockToken: unlocked.unlockToken,
      countView: true,
    });
    assert.equal(again.status, "ok");
    if (again.status === "ok") {
      assert.equal(again.snapshot.viewCount, 2);
    }
  }
});

test("workspace event counters accumulate atomically per day and return aggregates", () => {
  const day = new Date().toISOString().slice(0, 10);
  const r1 = store.incrementWorkspaceEventCount("export_pdf", day);
  const r2 = store.incrementWorkspaceEventCount("export_pdf", day);
  const r3 = store.incrementWorkspaceEventCount("export_docx", day);

  assert.equal(r1.count, 1);
  assert.equal(r2.count, 2);
  assert.equal(r3.count, 1);

  const summary = store.getWorkspaceEventCounts(30);
  assert.equal(summary.totals.export_pdf, 2);
  assert.equal(summary.totals.export_docx, 1);
  assert.ok(summary.totalCount >= 3);
  const todayBucket = summary.byDay.find((b) => b.day === day);
  assert.equal(todayBucket?.counts.export_pdf, 2);
  assert.equal(todayBucket?.counts.export_docx, 1);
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
