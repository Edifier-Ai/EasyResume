import { type NextRequest, NextResponse } from "next/server";
import {
  deleteShareWithRevokeHash,
  lookupShareForClient,
} from "@/lib/share-store";
import { SHARE_PASSWORD_MAX_LENGTH } from "@/lib/share-safety";
import {
  ShareBodyTooLargeError,
  checkShareDeleteRateLimit,
  checkShareReadRateLimit,
  checkShareUnlockRateLimit,
  hashShareSecret,
  isStoredShareCode,
  readJsonBodyWithLimit,
  revokeCookieName,
  unlockCookieName,
} from "@/lib/share-request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "cache-control": "no-store" };
const UNLOCK_BODY_MAX_BYTES = 1024;

function applyUnlockCookie(
  response: NextResponse,
  code: string,
  unlockToken: string,
  expiresAt: string
) {
  const expiryMs = Date.parse(expiresAt);
  const maxAge = Number.isFinite(expiryMs)
    ? Math.max(60, Math.floor((expiryMs - Date.now()) / 1000))
    : 7 * 86_400;
  response.cookies.set({
    name: unlockCookieName(code),
    value: unlockToken,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge,
    expires: Number.isFinite(expiryMs) ? new Date(expiryMs) : undefined,
  });
}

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

  const unlockToken = request.cookies.get(unlockCookieName(code))?.value;
  const headerPassword = request.headers.get("x-share-password")?.trim() || undefined;
  const lookup = lookupShareForClient(code, {
    unlockToken,
    password: headerPassword,
    countView: true,
  });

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
  if (lookup.status === "locked") {
    return NextResponse.json(
      {
        error: "password required",
        requiresPassword: true,
        ...lookup.meta,
      },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const response = NextResponse.json(lookup.snapshot, { headers: NO_STORE_HEADERS });
  if (lookup.unlockToken) {
    applyUnlockCookie(response, code, lookup.unlockToken, lookup.snapshot.expiresAt);
  }
  return response;
}

/** 密码校验与解锁：通过 scrypt 校验后返回快照并写入 HttpOnly 解锁 Cookie。 */
export async function POST(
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

  const unlockLimit = checkShareUnlockRateLimit(request.headers, code);
  if (!unlockLimit.allowed) {
    return NextResponse.json(
      { error: "尝试次数过多，请稍后再试", requiresPassword: true },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "retry-after": String(unlockLimit.retryAfterSeconds),
        },
      }
    );
  }

  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return NextResponse.json(
      { error: "content-type must be application/json" },
      { status: 415, headers: NO_STORE_HEADERS }
    );
  }

  let body: unknown;
  try {
    body = await readJsonBodyWithLimit(request, UNLOCK_BODY_MAX_BYTES);
  } catch (error) {
    const status = error instanceof ShareBodyTooLargeError ? 413 : 400;
    return NextResponse.json(
      { error: status === 413 ? "request body too large" : "invalid body" },
      { status, headers: NO_STORE_HEADERS }
    );
  }

  const rawPassword =
    body && typeof body === "object" && !Array.isArray(body)
      ? (body as { password?: unknown }).password
      : undefined;
  if (typeof rawPassword !== "string") {
    return NextResponse.json(
      { error: "请输入访问密码", requiresPassword: true },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }
  const password = rawPassword.trim();
  if (!password || password.length > SHARE_PASSWORD_MAX_LENGTH) {
    return NextResponse.json(
      { error: "访问密码格式无效", requiresPassword: true },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const lookup = lookupShareForClient(code, { password, countView: true });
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
  if (lookup.status === "locked") {
    return NextResponse.json(
      { error: "访问密码不正确，请核对后重试", requiresPassword: true },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const response = NextResponse.json(
    { ok: true, snapshot: lookup.snapshot },
    { status: 200, headers: NO_STORE_HEADERS }
  );
  if (lookup.unlockToken) {
    applyUnlockCookie(response, code, lookup.unlockToken, lookup.snapshot.expiresAt);
  }
  return response;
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
  response.cookies.set({
    name: unlockCookieName(code),
    value: "",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
