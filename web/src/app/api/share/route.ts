import { NextResponse } from "next/server";
import type { ShareSnapshot } from "@/lib/types";
import { saveShare } from "@/lib/share-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * 服务端仅存脱敏快照（E4.3）。生产为自建 VPS 单机，用 Node 内置 node:sqlite
 * 落盘本机（30 天 TTL，见 lib/share-store.ts 与 docs/deploy/README.md）。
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
  saveShare(snapshot);
  return NextResponse.json({ code: snapshot.code });
}
