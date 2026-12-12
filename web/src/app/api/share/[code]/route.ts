import { type NextRequest, NextResponse } from "next/server";
import { deleteShareWithRevokeHash, lookupShare } from "@/lib/share-store";
import {
  checkShareDeleteRateLimit,
  checkShareReadRateLimit,
  hashShareSecret,
  isStoredShareCode,
  revokeCookieName,
} from "@/lib/share-request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "cache-control": "no-store" };

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const { code } = await params;
  if (!isStoredShareCode(code)) {
    return NextResponse.json(
      { error: "invalid code" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }
  const readLimit = checkShareReadRateLimit(request.headers, code);
  if (!readLimit.allowed) {
    return NextResponse.json(
      { error: "too many share reads" },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "retry-after": String(readLimit.retryAfterSeconds),
        },
      }
    );
  }
  const lookup = lookupShare(code);
  if (lookup.status === "expired") {
    return NextResponse.json(
      { error: "expired", expiredAt: lookup.expiredAt },
      { status: 410, headers: NO_STORE_HEADERS }
    );
  }
  if (lookup.status === "missing") {
    return NextResponse.json(
      { error: "not found" },
      { status: 404, headers: NO_STORE_HEADERS }
    );
  }
  return NextResponse.json(lookup.snapshot, { headers: NO_STORE_HEADERS });
}

/** 公开读码不能删除；只有发布时写入 HttpOnly cookie 的独立能力可以撤回。 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const deleteLimit = checkShareDeleteRateLimit(request.headers);
  if (!deleteLimit.allowed) {
    return NextResponse.json(
      { error: "too many revoke requests" },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "retry-after": String(deleteLimit.retryAfterSeconds),
        },
      }
    );
  }

  const { code } = await params;
  if (!isStoredShareCode(code)) {
    return NextResponse.json(
      { error: "invalid code" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const cookieName = revokeCookieName(code);
  const revokeToken = request.cookies.get(cookieName)?.value;
  if (!revokeToken || !/^[A-Za-z0-9_-]{43}$/.test(revokeToken)) {
    return NextResponse.json(
      { error: "revoke capability required" },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const revokeHash = await hashShareSecret(revokeToken);
  const result = deleteShareWithRevokeHash(code, revokeHash);
  if (result === "forbidden") {
    return NextResponse.json(
      { error: "invalid revoke capability" },
      { status: 403, headers: NO_STORE_HEADERS }
    );
  }

  const response = NextResponse.json(
    { ok: true, deleted: result === "deleted" },
    { headers: NO_STORE_HEADERS }
  );
  response.cookies.set({
    name: cookieName,
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: `/api/share/${code}`,
    maxAge: 0,
    priority: "high",
  });
  return response;
}
