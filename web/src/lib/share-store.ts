import { createRequire } from "node:module";
import type {
  ExtendedShareSnapshot,
  ShareKind,
  ShareTtlDays,
} from "./share-safety";

/**
 * 分享快照与匿名事件计数存储（服务端唯一持久层，E4.3 / S1-4 / A2）。
 *
 * 生产为自建 VPS 单进程 Next standalone，使用 Node 内置 `node:sqlite`。公开 code
 * 仅用于读取；撤回使用只存哈希的独立高熵能力；可选访问密码使用 scrypt + 随机 salt
 * 独立存储（绝不写入 payload 或回传客户端）。浏览次数与工作台匿名事件计数均仅存整数，
 * 严禁记录 IP、UA 或个人数据。
 */

const TABLE = "share_snapshots";
const EXPIRED_TABLE = "share_expired_codes";
const EVENTS_TABLE = "workspace_event_counts";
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
      revoke_hash TEXT,
      password_hash TEXT,
      view_count INTEGER NOT NULL DEFAULT 0
    )
  `);
  const columns = conn.prepare(`PRAGMA table_info(${TABLE})`).all() as Array<{ name: string }>;
  if (!columns.some((column) => column.name === "revoke_hash")) {
    conn.exec(`ALTER TABLE ${TABLE} ADD COLUMN revoke_hash TEXT`);
  }
  if (!columns.some((column) => column.name === "password_hash")) {
    conn.exec(`ALTER TABLE ${TABLE} ADD COLUMN password_hash TEXT`);
  }
  if (!columns.some((column) => column.name === "view_count")) {
    conn.exec(`ALTER TABLE ${TABLE} ADD COLUMN view_count INTEGER NOT NULL DEFAULT 0`);
  }
  conn.exec(`
    CREATE TABLE IF NOT EXISTS ${EXPIRED_TABLE} (
      code TEXT PRIMARY KEY,
      expired_at INTEGER NOT NULL,
      delete_after INTEGER NOT NULL
    )
  `);
  conn.exec(`
    CREATE TABLE IF NOT EXISTS ${EVENTS_TABLE} (
      day TEXT NOT NULL,
      event TEXT NOT NULL,
      count INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY(day, event)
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

// ---------------------------------------------------------------------------
// 密码哈希与解锁令牌（scrypt + 随机 salt + timingSafeEqual）
// ---------------------------------------------------------------------------

export function hashSharePassword(password: string): string {
  const crypto = loadBuiltin<typeof import("node:crypto")>("crypto");
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

export function verifySharePassword(password: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || typeof password !== "string" || password.length === 0) return false;
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !/^[0-9a-f]{128}$/i.test(expectedHex)) return false;
  try {
    const crypto = loadBuiltin<typeof import("node:crypto")>("crypto");
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function deriveShareUnlockToken(code: string, passwordHash: string): string {
  const crypto = loadBuiltin<typeof import("node:crypto")>("crypto");
  return crypto
    .createHmac("sha256", passwordHash)
    .update(`easy-resume-unlock:${code}`)
    .digest("base64url");
}

export function verifyShareUnlockToken(
  code: string,
  passwordHash: string | null | undefined,
  candidateToken: string | null | undefined
): boolean {
  if (!passwordHash || !candidateToken) return false;
  const crypto = loadBuiltin<typeof import("node:crypto")>("crypto");
  const expected = Buffer.from(deriveShareUnlockToken(code, passwordHash), "utf8");
  const actual = Buffer.from(candidateToken, "utf8");
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

// ---------------------------------------------------------------------------
// 过期清理
// ---------------------------------------------------------------------------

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
function projectStoredSnapshot(snapshot: ExtendedShareSnapshot): ExtendedShareSnapshot {
  const results = (Array.isArray(snapshot.results) ? snapshot.results : []).map((result) => ({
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
    ...(snapshot.shareKind ? { shareKind: snapshot.shareKind } : {}),
    ...(snapshot.isDemo === true ? { isDemo: true } : {}),
    ...(snapshot.isPreview === true ? { isPreview: true } : {}),
    ...(snapshot.roastLevel ? { roastLevel: snapshot.roastLevel } : {}),
    ...(snapshot.hideContact !== undefined ? { hideContact: Boolean(snapshot.hideContact) } : {}),
    ...(snapshot.ttlDays ? { ttlDays: snapshot.ttlDays } : {}),
    ...(snapshot.checkupSummary ? { checkupSummary: snapshot.checkupSummary } : {}),
  };
}

export type NewShareSnapshot = Omit<ExtendedShareSnapshot, "code">;

export interface CreateShareOptions {
  codeFactory?: () => string;
  passwordHash?: string | null;
}

/** 服务端生成 code 并 INSERT-only；碰撞时换码重试，绝不覆盖已有分享。 */
export function createShare(
  snapshot: NewShareSnapshot,
  revokeHash: string,
  codeFactoryOrOptions: (() => string) | CreateShareOptions = generateShareCode
): ExtendedShareSnapshot {
  const options: CreateShareOptions =
    typeof codeFactoryOrOptions === "function"
      ? { codeFactory: codeFactoryOrOptions }
      : codeFactoryOrOptions;
  const codeFactory = options.codeFactory ?? generateShareCode;
  const passwordHash = options.passwordHash ?? null;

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
    `INSERT OR IGNORE INTO ${TABLE} (code, payload, expires_at, revoke_hash, password_hash, view_count)
     VALUES (?, ?, ?, ?, ?, 0)`
  );

  for (let attempt = 0; attempt < CREATE_ATTEMPTS; attempt += 1) {
    const code = codeFactory();
    if (!NEW_CODE_PATTERN.test(code)) throw new Error("share code factory returned invalid code");
    const stored = projectStoredSnapshot({ ...snapshot, code });
    const result = insert.run(
      code,
      JSON.stringify(stored),
      expiresAt,
      revokeHash,
      passwordHash
    );
    if (Number(result.changes) === 1) {
      return {
        ...stored,
        viewCount: 0,
        ...(passwordHash ? { passwordProtected: true } : {}),
      };
    }
  }
  throw new Error("unable to allocate a unique share code");
}

/** 读取结果：过期态只返回时间，不再返回已经删除的 payload。 */
export type ShareLookup =
  | {
      status: "ok";
      snapshot: ExtendedShareSnapshot;
      passwordProtected: boolean;
      viewCount: number;
    }
  | { status: "expired"; expiredAt: string }
  | { status: "missing" };

export interface LockedShareMeta {
  code: string;
  shareKind: ShareKind;
  isDemo?: boolean;
  isPreview?: boolean;
  expiresAt: string;
  ttlDays?: ShareTtlDays;
  passwordProtected: true;
}

export type ClientShareLookup =
  | {
      status: "ok";
      snapshot: ExtendedShareSnapshot;
      unlockToken?: string;
    }
  | { status: "locked"; meta: LockedShareMeta }
  | { status: "expired"; expiredAt: string }
  | { status: "missing" };

function lookupTombstone(
  conn: import("node:sqlite").DatabaseSync,
  code: string,
  now: number
): { status: "expired"; expiredAt: string } | { status: "missing" } {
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

interface RawShareRow {
  payload: string;
  expires_at: number;
  password_hash: string | null;
  view_count: number | null;
}

function readProjectedRow(
  conn: import("node:sqlite").DatabaseSync,
  code: string,
  now: number
):
  | { status: "ok"; snapshot: ExtendedShareSnapshot; passwordHash: string | null; viewCount: number }
  | { status: "expired"; expiredAt: string }
  | { status: "missing" } {
  maybePruneExpired(conn, now);
  const row = conn
    .prepare(`SELECT payload, expires_at, password_hash, view_count FROM ${TABLE} WHERE code = ?`)
    .get(code) as RawShareRow | undefined;
  if (!row) return lookupTombstone(conn, code, now);
  if (row.expires_at <= now) {
    expireSnapshot(conn, code, row.expires_at, now);
    return lookupTombstone(conn, code, now);
  }

  try {
    const snapshot = projectStoredSnapshot(JSON.parse(row.payload) as ExtendedShareSnapshot);
    const projectedPayload = JSON.stringify(snapshot);
    if (projectedPayload !== row.payload) {
      // One-way lazy migration: old rows may contain private suggestion fields.
      conn
        .prepare(`UPDATE ${TABLE} SET payload = ? WHERE code = ?`)
        .run(projectedPayload, code);
    }
    const viewCount = typeof row.view_count === "number" && Number.isFinite(row.view_count) ? row.view_count : 0;
    return {
      status: "ok",
      snapshot,
      passwordHash: row.password_hash ?? null,
      viewCount,
    };
  } catch {
    deleteSnapshotInternal(code);
    return { status: "missing" };
  }
}

/** 原子增加浏览次数（仅计数，不存 IP/UA） */
export function recordShareView(code: string): number | null {
  const conn = getDb();
  const now = Date.now();
  const updated = conn
    .prepare(
      `UPDATE ${TABLE} SET view_count = view_count + 1 WHERE code = ? AND expires_at > ?`
    )
    .run(code, now);
  if (Number(updated.changes) !== 1) return null;
  const row = conn
    .prepare(`SELECT view_count FROM ${TABLE} WHERE code = ?`)
    .get(code) as { view_count?: number } | undefined;
  return typeof row?.view_count === "number" ? row.view_count : null;
}

export function lookupShare(code: string): ShareLookup {
  const conn = getDb();
  const raw = readProjectedRow(conn, code, Date.now());
  if (raw.status !== "ok") return raw;
  const passwordProtected = Boolean(raw.passwordHash);
  return {
    status: "ok",
    snapshot: {
      ...raw.snapshot,
      viewCount: raw.viewCount,
      ...(passwordProtected ? { passwordProtected: true } : {}),
    },
    passwordProtected,
    viewCount: raw.viewCount,
  };
}

/**
 * 面向公开路由与页面的安全查询：
 * - 若受密码保护且未通过密码或解锁 cookie 校验，只返回最小锁态元信息（绝不泄露正文/评语/哈希），也不累加浏览量；
 * - 校验通过且 countView=true 时，原子累加浏览次数并返回完整脱敏快照。
 */
export function lookupShareForClient(
  code: string,
  options?: {
    password?: string;
    unlockToken?: string;
    countView?: boolean;
  }
): ClientShareLookup {
  const conn = getDb();
  const now = Date.now();
  const raw = readProjectedRow(conn, code, now);
  if (raw.status !== "ok") return raw;

  let grantedUnlockToken: string | undefined;
  if (raw.passwordHash) {
    const tokenOk = verifyShareUnlockToken(code, raw.passwordHash, options?.unlockToken);
    const passwordOk = !tokenOk && Boolean(options?.password) && verifySharePassword(options!.password!, raw.passwordHash);
    if (!tokenOk && !passwordOk) {
      return {
        status: "locked",
        meta: {
          code,
          shareKind: raw.snapshot.shareKind ?? "screening",
          ...(raw.snapshot.isDemo ? { isDemo: true } : {}),
          ...(raw.snapshot.isPreview ? { isPreview: true } : {}),
          expiresAt: raw.snapshot.expiresAt,
          ...(raw.snapshot.ttlDays ? { ttlDays: raw.snapshot.ttlDays } : {}),
          passwordProtected: true,
        },
      };
    }
    if (passwordOk) {
      grantedUnlockToken = deriveShareUnlockToken(code, raw.passwordHash);
    }
  }

  let viewCount = raw.viewCount;
  if (options?.countView) {
    const next = recordShareView(code);
    if (next !== null) viewCount = next;
  }

  return {
    status: "ok",
    snapshot: {
      ...raw.snapshot,
      viewCount,
      ...(raw.passwordHash ? { passwordProtected: true } : {}),
    },
    ...(grantedUnlockToken ? { unlockToken: grantedUnlockToken } : {}),
  };
}

/** 便捷读取：仅存在、未过期且未加密时返回快照。 */
export function getShare(code: string): ExtendedShareSnapshot | undefined {
  const result = lookupShareForClient(code);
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

export function isExpired(snapshot: Pick<ExtendedShareSnapshot, "expiresAt">): boolean {
  return Boolean(snapshot.expiresAt && Date.parse(snapshot.expiresAt) <= Date.now());
}

// ---------------------------------------------------------------------------
// 工作台纯计数匿名事件统计（共享同一 SQLite DB，仅存 day + event + count）
// ---------------------------------------------------------------------------

export function incrementWorkspaceEventCount(
  event: string,
  day: string = new Date().toISOString().slice(0, 10)
): { day: string; event: string; count: number } {
  const conn = getDb();
  let count = 1;
  transaction(conn, () => {
    conn
      .prepare(
        `INSERT INTO ${EVENTS_TABLE} (day, event, count) VALUES (?, ?, 1)
         ON CONFLICT(day, event) DO UPDATE SET count = count + 1`
      )
      .run(day, event);
    const row = conn
      .prepare(`SELECT count FROM ${EVENTS_TABLE} WHERE day = ? AND event = ?`)
      .get(day, event) as { count?: number } | undefined;
    count = typeof row?.count === "number" ? row.count : 1;
  });
  return { day, event, count };
}

export interface WorkspaceEventSummary {
  totals: Record<string, number>;
  byDay: Array<{ day: string; counts: Record<string, number> }>;
  totalCount: number;
}

export function getWorkspaceEventCounts(limitDays = 30): WorkspaceEventSummary {
  const conn = getDb();
  const safeDays = Math.max(1, Math.min(90, Math.floor(limitDays)));
  const cutoffDate = new Date(Date.now() - (safeDays - 1) * 86_400_000)
    .toISOString()
    .slice(0, 10);

  const totalRows = conn
    .prepare(`SELECT event, SUM(count) AS total FROM ${EVENTS_TABLE} GROUP BY event`)
    .all() as Array<{ event: string; total: number }>;

  const totals: Record<string, number> = {};
  let totalCount = 0;
  for (const row of totalRows) {
    const value = Number(row.total) || 0;
    totals[row.event] = value;
    totalCount += value;
  }

  const dayRows = conn
    .prepare(
      `SELECT day, event, count FROM ${EVENTS_TABLE}
       WHERE day >= ? ORDER BY day DESC, event ASC`
    )
    .all(cutoffDate) as Array<{ day: string; event: string; count: number }>;

  const byDayMap = new Map<string, Record<string, number>>();
  for (const row of dayRows) {
    let bucket = byDayMap.get(row.day);
    if (!bucket) {
      bucket = {};
      byDayMap.set(row.day, bucket);
    }
    bucket[row.event] = Number(row.count) || 0;
  }

  const byDay = Array.from(byDayMap.entries()).map(([day, counts]) => ({
    day,
    counts,
  }));

  return { totals, byDay, totalCount };
}

/** Health endpoint probe: initializes/migrates SQLite, then verifies a read query. */
export function checkShareStore(): void {
  const conn = getDb();
  maybePruneExpired(conn);
  const row = conn.prepare("SELECT 1 AS ok").get() as { ok?: number } | undefined;
  if (row?.ok !== 1) throw new Error("share store health check failed");
}
