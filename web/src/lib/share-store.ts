import type { ShareSnapshot } from "./types";

/**
 * 分享快照存储（服务端唯一持久层，E4.3 / S1-4）。
 *
 * 生产：自建 VPS 单机（systemd 守护 Next standalone），用 Node 内置 `node:sqlite`
 * 落盘到本机文件——零外部服务、自包含、重启不丢、跨进程共享。替代原「Cloudflare
 * Worker + KV」方案（见 docs/deploy/README.md）。
 *
 * 落点：`SHARE_DB_PATH` 环境变量，未配置时默认 `./data/shares.db`（相对进程 cwd；
 * systemd 下 WorkingDirectory=/opt/easy-resume/current，故建议显式注入绝对路径到
 * 数据卷，见 docs/deploy/easy-resume.service）。WAL 模式 + 过期惰性删除 + 启动清理。
 *
 * 说明：
 * - 只存脱敏快照 JSON（不含简历正文），30 天 TTL。
 * - code 是 6 位短链凭证，按存在与否操作，无需额外鉴权。
 * - `node:sqlite` 为 Node ≥22.5 内置模块（运行时 Node 24 已实测可用）。因 Turbopack
 *   不认识该内置（会误当 URL external 编译成 throw），经 loadBuiltin 动态加载绕过，
 *   见下方注释。客户端永远不会 import 本文件。
 */

const TABLE = "share_snapshots";

/** 进程内缓存的单例连接（standalone 单进程；多实例部署需换外部存储） */
let db: import("node:sqlite").DatabaseSync | null = null;

function resolveDbPath(): string {
  const p = process.env.SHARE_DB_PATH?.trim();
  return p && p.length > 0 ? p : "./data/shares.db";
}

/**
 * 运行时加载 Node 内置模块（fs/path/sqlite）。
 *
 * 必须绕过 Turbopack 对 `node:sqlite` 的静态解析：直接写 `require("node:sqlite")`
 * （或动态 `require("node:" + x)`）都会被 Turbopack 误判——`node:sqlite` 不在其内置
 * 模块白名单（`node:fs`/`node:path` 在），会被编译成 throw 或 "Can't resolve"。
 *
 * 绕过：用 Turbopack 能正常 external 的 `node:module` 的 `createRequire`，在运行时
 * 以 Node 原生解析加载 `node:sqlite`（Node 24 实测可用，standalone 产物上下文亦验证）。
 */
import { createRequire } from "node:module";

const nodeRequire = createRequire(/* istanbul ignore next */ __filename ?? "/");

function loadBuiltin<T>(name: string): T {
  return nodeRequire(`node:${name}`) as T;
}

function getDb(): import("node:sqlite").DatabaseSync {
  if (db) return db;
  // 延迟到首次访问才加载，避免在构建/静态生成期触碰文件系统
  const { DatabaseSync } = loadBuiltin<typeof import("node:sqlite")>("sqlite");
  const fs = loadBuiltin<typeof import("node:fs")>("fs");
  const path = loadBuiltin<typeof import("node:path")>("path");

  const file = resolveDbPath();
  const dir = path.dirname(file);
  if (dir && dir !== "." && !fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const conn = new DatabaseSync(file);
  conn.exec("PRAGMA journal_mode = WAL");
  conn.exec(`
    CREATE TABLE IF NOT EXISTS ${TABLE} (
      code TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      expires_at INTEGER
    )
  `);
  conn.exec(`CREATE INDEX IF NOT EXISTS idx_${TABLE}_expires ON ${TABLE}(expires_at)`);
  // 启动时清一次过期，之后靠读取时惰性删除兜底
  pruneExpired(conn);
  db = conn;
  return conn;
}

function toEpochMs(iso: string | undefined): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  return Number.isFinite(t) ? t : null;
}

/** 删除所有已过期的快照（30 天 TTL 的服务端兜底） */
function pruneExpired(conn: import("node:sqlite").DatabaseSync = getDb()): void {
  conn
    .prepare(`DELETE FROM ${TABLE} WHERE expires_at IS NOT NULL AND expires_at < ?`)
    .run(Date.now());
}

export function saveShare(snapshot: ShareSnapshot): void {
  const conn = getDb();
  conn
    .prepare(
      `INSERT INTO ${TABLE} (code, payload, expires_at) VALUES (?, ?, ?)
       ON CONFLICT(code) DO UPDATE SET payload = excluded.payload, expires_at = excluded.expires_at`
    )
    .run(snapshot.code, JSON.stringify(snapshot), toEpochMs(snapshot.expiresAt));
}

/** 读取结果：区分「不存在」与「已过期」（F9-1 分享页需对过期态渲染 200 承接页） */
export type ShareLookup =
  | { status: "ok"; snapshot: ShareSnapshot }
  | { status: "expired"; snapshot: ShareSnapshot }
  | { status: "missing" };

/**
 * 读取快照并判定状态，不做删除——是否清理由调用方/启动清理决定。
 * 这样分享页能把「已过期」渲染成 200 承接页（而非 404），承接回流流量。
 */
export function lookupShare(code: string): ShareLookup {
  const conn = getDb();
  const row = conn
    .prepare(`SELECT payload, expires_at FROM ${TABLE} WHERE code = ?`)
    .get(code) as { payload: string; expires_at: number | null } | undefined;
  if (!row) return { status: "missing" };
  let snapshot: ShareSnapshot;
  try {
    snapshot = JSON.parse(row.payload) as ShareSnapshot;
  } catch {
    // 数据损坏按不存在处理并清掉
    deleteShare(code);
    return { status: "missing" };
  }
  if (row.expires_at !== null && row.expires_at < Date.now()) {
    return { status: "expired", snapshot };
  }
  return { status: "ok", snapshot };
}

/** 便捷读取：仅在「存在且未过期」时返回快照；已过期者顺带删除（API 消费用） */
export function getShare(code: string): ShareSnapshot | undefined {
  const r = lookupShare(code);
  if (r.status === "ok") return r.snapshot;
  if (r.status === "expired") deleteShare(code);
  return undefined;
}

export function deleteShare(code: string): boolean {
  const conn = getDb();
  const res = conn.prepare(`DELETE FROM ${TABLE} WHERE code = ?`).run(code);
  return Number(res.changes) > 0;
}

export function isExpired(snapshot: ShareSnapshot): boolean {
  return Boolean(
    snapshot.expiresAt && new Date(snapshot.expiresAt).getTime() < Date.now()
  );
}
