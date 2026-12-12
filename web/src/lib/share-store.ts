import type { ShareSnapshot } from "./types";

/**
 * 分享快照存储（服务端唯一持久层，E4.3 / S1-4）。
 *
 * 生产为自建 VPS 单进程 Next standalone，使用 Node 内置 `node:sqlite`。公开 code
 * 仅用于读取；撤回使用只存哈希的独立高熵能力。创建始终 INSERT-only，绝不按 code
 * 覆盖。完整 payload 到期后会原子迁移为只含 code/时间的短期墓碑，以保留过期承接页。
 */

const TABLE = "share_snapshots";
const EXPIRED_TABLE = "share_expired_codes";
const CREATE_ATTEMPTS = 8;
const EXPIRED_TOMBSTONE_MS = 30 * 24 * 60 * 60 * 1000;
const NEW_CODE_PATTERN = /^[A-Za-z0-9_-]{12}$/;
const PRUNE_BATCH_SIZE = 128;
const PRUNE_BACKLOG_RETRY_MS = 5_000;
export const SHARE_PRUNE_INTERVAL_MS = 5 * 60 * 1000;
const DEFAULT_MAX_LIVE_SHARES = 50_000;

export class ShareStoreFullError extends Error {
  constructor() {
    super("share store capacity limit reached");
    this.name = "ShareStoreFullError";
  }
}

function resolveMaxLiveShares(): number {
  const raw = Number(process.env.SHARE_MAX_LIVE);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : DEFAULT_MAX_LIVE_SHARES;
}

/** 进程内缓存的单例连接（standalone 单进程；多实例部署需换外部存储） */
let db: import("node:sqlite").DatabaseSync | null = null;
let nextPruneAt = 0;

function resolveDbPath(): string {
  const value = process.env.SHARE_DB_PATH?.trim();
  return value && value.length > 0 ? value : "./data/shares.db";
}

/**
 * Turbopack 尚不能直接识别 node:sqlite；优先使用 Node 内置 process.getBuiltinModule，
 * 并在需要时回退到 ESM/CJS 均安全的 createRequire（避免纯 ESM 下 __filename ReferenceError，
 * 同时避免 Turbopack 对 createRequire(import.meta.url) 的动态模板静态解析报错）。
 */
import { createRequire } from "node:module";

function loadBuiltin<T>(name: string): T {
  const id = `node:${name}`;
  const getBuiltin = (
    process as unknown as { getBuiltinModule?: (moduleId: string) => unknown }
  ).getBuiltinModule;
  if (typeof getBuiltin === "function") {
    const builtin = getBuiltin(id);
    if (builtin) return builtin as T;
  }
  const base =
    typeof __filename === "string"
      ? __filename
      : `${process.cwd()}/package.json`;
  const req = createRequire(base);
  return req(id) as T;
}

function transaction(conn: import("node:sqlite").DatabaseSync, action: () => void): void {
  conn.exec("BEGIN IMMEDIATE");
  try {
    action();
    conn.exec("COMMIT");
  } catch (error) {
    conn.exec("ROLLBACK");
    throw error;
  }
}

function getDb(): import("node:sqlite").DatabaseSync {
  if (db) return db;
  const { DatabaseSync } = loadBuiltin<typeof import("node:sqlite")>("sqlite");
  const fs = loadBuiltin<typeof import("node:fs")>("fs");
  const path = loadBuiltin<typeof import("node:path")>("path");

  const file = resolveDbPath();
  const dir = path.dirname(file);
  if (dir && dir !== "." && !fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const conn = new DatabaseSync(file);
  conn.exec("PRAGMA busy_timeout = 5000");
  conn.exec("PRAGMA auto_vacuum = INCREMENTAL");
  conn.exec("PRAGMA journal_mode = WAL");
  conn.exec("PRAGMA synchronous = NORMAL");
  conn.exec(`
    CREATE TABLE IF NOT EXISTS ${TABLE} (
      code TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      expires_at INTEGER,
      revoke_hash TEXT
    )
  `);
  const columns = conn.prepare(`PRAGMA table_info(${TABLE})`).all() as Array<{ name: string }>;
  if (!columns.some((column) => column.name === "revoke_hash")) {
    conn.exec(`ALTER TABLE ${TABLE} ADD COLUMN revoke_hash TEXT`);
  }
  conn.exec(`
    CREATE TABLE IF NOT EXISTS ${EXPIRED_TABLE} (
      code TEXT PRIMARY KEY,
      expired_at INTEGER NOT NULL,
      delete_after INTEGER NOT NULL
    )
  `);
  conn.exec(`CREATE INDEX IF NOT EXISTS idx_${TABLE}_expires ON ${TABLE}(expires_at)`);
  conn.exec(
    `CREATE INDEX IF NOT EXISTS idx_${EXPIRED_TABLE}_delete_after ON ${EXPIRED_TABLE}(delete_after)`
  );

  // 旧版允许无效/缺失 expiresAt；迁移时立即失效，避免永久数据继续留盘。
  const now = Date.now();
  conn.prepare(`UPDATE ${TABLE} SET expires_at = ? WHERE expires_at IS NULL`).run(now);
  const pruned = pruneExpiredBatch(conn, now);
  nextPruneAt = now + nextPruneDelay(pruned);
  db = conn;
  return conn;
}

interface PruneResult {
  payloads: number;
  tombstones: number;
}

/** 单次只处理固定数量，避免过期积压把一个正常请求变成长写事务。 */
function pruneExpiredBatch(
  conn: import("node:sqlite").DatabaseSync,
  now: number
): PruneResult {
  let payloads = 0;
  let tombstones = 0;
  transaction(conn, () => {
    const expiredRows = conn
      .prepare(
        `SELECT code, expires_at FROM ${TABLE}
         WHERE expires_at <= ? ORDER BY expires_at ASC LIMIT ?`
      )
      .all(now, PRUNE_BATCH_SIZE) as Array<{ code: string; expires_at: number }>;
    const upsertTombstone = conn.prepare(
      `INSERT INTO ${EXPIRED_TABLE} (code, expired_at, delete_after) VALUES (?, ?, ?)
       ON CONFLICT(code) DO UPDATE SET
         expired_at = excluded.expired_at,
         delete_after = excluded.delete_after`
    );
    const deletePayload = conn.prepare(
      `DELETE FROM ${TABLE} WHERE code = ? AND expires_at <= ?`
    );
    for (const row of expiredRows) {
      upsertTombstone.run(
        row.code,
        row.expires_at,
        row.expires_at + EXPIRED_TOMBSTONE_MS
      );
      payloads += Number(deletePayload.run(row.code, now).changes);
    }

    const expiredTombstones = conn
      .prepare(
        `SELECT code FROM ${EXPIRED_TABLE}
         WHERE delete_after <= ? ORDER BY delete_after ASC LIMIT ?`
      )
      .all(now, PRUNE_BATCH_SIZE) as Array<{ code: string }>;
    const deleteTombstone = conn.prepare(`DELETE FROM ${EXPIRED_TABLE} WHERE code = ?`);
    for (const row of expiredTombstones) {
      tombstones += Number(deleteTombstone.run(row.code).changes);
    }
  });
  return { payloads, tombstones };
}

function nextPruneDelay(result: PruneResult): number {
  return result.payloads >= PRUNE_BATCH_SIZE || result.tombstones >= PRUNE_BATCH_SIZE
    ? PRUNE_BACKLOG_RETRY_MS
    : SHARE_PRUNE_INTERVAL_MS;
}

/**
 * 普通创建/读取和 health 都可触发；时间窗内直接返回，不为每次请求开启写事务。
 * 若批次打满则缩短下一次间隔，让持续流量逐批清掉积压而不产生长事务。
 */
function maybePruneExpired(
  conn: import("node:sqlite").DatabaseSync,
  now = Date.now()
): void {
  if (now < nextPruneAt) return;
  // 先设置短退避；即使 SQLite 暂时失败，也不会让随后每个请求立刻重试重事务。
  nextPruneAt = now + PRUNE_BACKLOG_RETRY_MS;
  const pruned = pruneExpiredBatch(conn, now);
  nextPruneAt = now + nextPruneDelay(pruned);
}

function generateShareCode(): string {
  const crypto = loadBuiltin<typeof import("node:crypto")>("crypto");
  // 9 random bytes -> 12 base64url chars -> 72 bits entropy.
  return crypto.randomBytes(9).toString("base64url");
}

/** Runtime projection also cleans pre-hardening rows that still contain suggestion. */
function projectStoredSnapshot(snapshot: ShareSnapshot): ShareSnapshot {
  const results = snapshot.results.map((result) => ({
    agentId: result.agentId,
    rememberedKeywords: result.rememberedKeywords,
    firstImpressionScore: result.firstImpressionScore,
    passed: result.passed,
    roast: result.roast,
  }));
  return {
    code: snapshot.code,
    results,
    passCount: results.filter((result) => result.passed).length,
    total: results.length,
    createdAt: snapshot.createdAt,
    expiresAt: snapshot.expiresAt,
    ...(snapshot.isDemo === true ? { isDemo: true } : {}),
  };
}

export type NewShareSnapshot = Omit<ShareSnapshot, "code">;

/** 服务端生成 code 并 INSERT-only；碰撞时换码重试，绝不覆盖已有分享。 */
export function createShare(
  snapshot: NewShareSnapshot,
  revokeHash: string,
  codeFactory: () => string = generateShareCode
): ShareSnapshot {
  const expiresAt = Date.parse(snapshot.expiresAt);
  if (!Number.isFinite(expiresAt) || !/^[a-f0-9]{64}$/.test(revokeHash)) {
    throw new Error("invalid server-generated share metadata");
  }
  const conn = getDb();
  const now = Date.now();
  maybePruneExpired(conn, now);

  // 总条数容量护栏：超限时先强制清理一批过期记录，仍满则拒绝写入保护磁盘
  const maxLive = resolveMaxLiveShares();
  let countRow = conn.prepare(`SELECT COUNT(*) AS cnt FROM ${TABLE}`).get() as { cnt?: number } | undefined;
  if ((countRow?.cnt ?? 0) >= maxLive) {
    pruneExpiredBatch(conn, now);
    countRow = conn.prepare(`SELECT COUNT(*) AS cnt FROM ${TABLE}`).get() as { cnt?: number } | undefined;
    if ((countRow?.cnt ?? 0) >= maxLive) {
      throw new ShareStoreFullError();
    }
  }

  const insert = conn.prepare(
    `INSERT OR IGNORE INTO ${TABLE} (code, payload, expires_at, revoke_hash)
     VALUES (?, ?, ?, ?)`
  );

  for (let attempt = 0; attempt < CREATE_ATTEMPTS; attempt += 1) {
    const code = codeFactory();
    if (!NEW_CODE_PATTERN.test(code)) throw new Error("share code factory returned invalid code");
    const stored = projectStoredSnapshot({ ...snapshot, code });
    const result = insert.run(code, JSON.stringify(stored), expiresAt, revokeHash);
    if (Number(result.changes) === 1) return stored;
  }
  throw new Error("unable to allocate a unique share code");
}

/** 读取结果：过期态只返回时间，不再返回已经删除的 payload。 */
export type ShareLookup =
  | { status: "ok"; snapshot: ShareSnapshot }
  | { status: "expired"; expiredAt: string }
  | { status: "missing" };

function lookupTombstone(
  conn: import("node:sqlite").DatabaseSync,
  code: string,
  now: number
): ShareLookup {
  const row = conn
    .prepare(`SELECT expired_at, delete_after FROM ${EXPIRED_TABLE} WHERE code = ?`)
    .get(code) as { expired_at: number; delete_after: number } | undefined;
  if (!row) return { status: "missing" };
  if (row.delete_after <= now) {
    conn.prepare(`DELETE FROM ${EXPIRED_TABLE} WHERE code = ?`).run(code);
    return { status: "missing" };
  }
  return { status: "expired", expiredAt: new Date(row.expired_at).toISOString() };
}

function expireSnapshot(
  conn: import("node:sqlite").DatabaseSync,
  code: string,
  expiredAt: number,
  now: number
): void {
  transaction(conn, () => {
    const deleted = conn
      .prepare(`DELETE FROM ${TABLE} WHERE code = ? AND expires_at <= ?`)
      .run(code, now);
    if (Number(deleted.changes) === 1) {
      conn
        .prepare(
          `INSERT INTO ${EXPIRED_TABLE} (code, expired_at, delete_after) VALUES (?, ?, ?)
           ON CONFLICT(code) DO UPDATE SET
             expired_at = excluded.expired_at,
             delete_after = excluded.delete_after`
        )
        .run(code, expiredAt, expiredAt + EXPIRED_TOMBSTONE_MS);
    }
  });
}

function deleteSnapshotInternal(code: string): void {
  getDb().prepare(`DELETE FROM ${TABLE} WHERE code = ?`).run(code);
}

export function lookupShare(code: string): ShareLookup {
  const conn = getDb();
  const now = Date.now();
  maybePruneExpired(conn, now);
  const row = conn
    .prepare(`SELECT payload, expires_at FROM ${TABLE} WHERE code = ?`)
    .get(code) as { payload: string; expires_at: number } | undefined;
  if (!row) return lookupTombstone(conn, code, now);
  if (row.expires_at <= now) {
    expireSnapshot(conn, code, row.expires_at, now);
    return lookupTombstone(conn, code, now);
  }

  try {
    const snapshot = projectStoredSnapshot(JSON.parse(row.payload) as ShareSnapshot);
    const projectedPayload = JSON.stringify(snapshot);
    if (projectedPayload !== row.payload) {
      // One-way lazy migration: old rows may contain private suggestion fields.
      // Rewrite only the payload; expiry and revoke capability stay untouched.
      conn
        .prepare(`UPDATE ${TABLE} SET payload = ? WHERE code = ?`)
        .run(projectedPayload, code);
    }
    return { status: "ok", snapshot };
  } catch {
    deleteSnapshotInternal(code);
    return { status: "missing" };
  }
}

/** 便捷读取：仅存在且未过期时返回快照。 */
export function getShare(code: string): ShareSnapshot | undefined {
  const result = lookupShare(code);
  return result.status === "ok" ? result.snapshot : undefined;
}

export type DeleteShareResult = "deleted" | "missing" | "forbidden";

/** 只有独立撤回能力的哈希匹配时才删除；旧分享 revoke_hash 为空，不能再凭 code 删除。 */
export function deleteShareWithRevokeHash(code: string, revokeHash: string): DeleteShareResult {
  const conn = getDb();
  const deleted = conn
    .prepare(`DELETE FROM ${TABLE} WHERE code = ? AND revoke_hash = ?`)
    .run(code, revokeHash);
  if (Number(deleted.changes) === 1) return "deleted";
  const exists = conn.prepare(`SELECT 1 FROM ${TABLE} WHERE code = ?`).get(code);
  return exists ? "forbidden" : "missing";
}

export function isExpired(snapshot: ShareSnapshot): boolean {
  return Boolean(snapshot.expiresAt && Date.parse(snapshot.expiresAt) <= Date.now());
}

/** Health endpoint probe: initializes/migrates SQLite, then verifies a read query. */
export function checkShareStore(): void {
  const conn = getDb();
  maybePruneExpired(conn);
  const row = conn.prepare("SELECT 1 AS ok").get() as { ok?: number } | undefined;
  if (row?.ok !== 1) throw new Error("share store health check failed");
}
