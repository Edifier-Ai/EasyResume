import type { ShareSnapshot } from "./types";

/**
 * 分享快照存储。
 * 开发/单机版：进程内 Map（模拟 KV）。
 * 生产：Cloudflare Worker + KV（30 天 TTL），接口一致。
 */
declare global {
  // eslint-disable-next-line no-var
  var __shareStore: Map<string, ShareSnapshot> | undefined;
}

export function getShareStore(): Map<string, ShareSnapshot> {
  if (!globalThis.__shareStore) globalThis.__shareStore = new Map();
  return globalThis.__shareStore;
}

export function isExpired(snapshot: ShareSnapshot): boolean {
  return Boolean(
    snapshot.expiresAt && new Date(snapshot.expiresAt).getTime() < Date.now()
  );
}
