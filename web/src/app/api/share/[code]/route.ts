import { NextResponse } from "next/server";
import { getShare, deleteShare } from "@/lib/share-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  // getShare 内做 30 天 TTL 惰性过期删除，命中过期按不存在返回 410
  const snapshot = getShare(code);
  if (!snapshot) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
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
  const deleted = deleteShare(code);
  return NextResponse.json({ ok: true, deleted });
}
