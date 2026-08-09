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

/**
 * 撤回分享（S1-4）：删除服务端快照。
 * code 即 6 位短链凭证，删除时校验存在即可，无需额外鉴权；
 * 幂等——快照已不存在（过期清理/重复撤回）也返回成功。
 */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  if (!code) {
    return NextResponse.json({ error: "invalid code" }, { status: 400 });
  }
  const deleted = getShareStore().delete(code);
  return NextResponse.json({ ok: true, deleted });
}
