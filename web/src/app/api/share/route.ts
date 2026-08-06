import { NextResponse } from "next/server";
import type { ShareSnapshot } from "@/lib/types";
import { getShareStore } from "@/lib/share-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * 服务端仅存脱敏快照（E4.3）。生产环境为 Cloudflare Worker + KV（30 天 TTL）。
 * 开发/单机版使用进程内 Map 模拟，行为一致（存取 + 过期判断）。
 */
export async function POST(request: Request) {
  let snapshot: ShareSnapshot;
  try {
    snapshot = (await request.json()) as ShareSnapshot;
  } catch {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }
  if (!snapshot?.code || !Array.isArray(snapshot.results)) {
    return NextResponse.json({ error: "invalid snapshot" }, { status: 400 });
  }
  getShareStore().set(snapshot.code, snapshot);
  return NextResponse.json({ code: snapshot.code });
}
