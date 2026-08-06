import { NextResponse } from "next/server";
import { getShareStore, isExpired } from "@/lib/share-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  const snapshot = getShareStore().get(code);
  if (!snapshot) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  // 30 天 TTL 过期判断（生产由 KV TTL 原生处理）
  if (isExpired(snapshot)) {
    getShareStore().delete(code);
    return NextResponse.json({ error: "expired" }, { status: 410 });
  }
  return NextResponse.json(snapshot);
}
