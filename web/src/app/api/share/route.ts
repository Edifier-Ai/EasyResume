import { NextResponse } from "next/server";
import { createShare, ShareStoreFullError, type NewShareSnapshot } from "@/lib/share-store";
import {
  InvalidShareSnapshotError,
  parseShareCreationInput,
} from "@/lib/share-safety";
import {
  SHARE_TTL_MS,
  SHARE_TTL_SECONDS,
  ShareBodyTooLargeError,
  checkShareCreationRateLimit,
  hashShareSecret,
  randomOpaqueId,
  readJsonBodyWithLimit,
  revokeCookieName,
} from "@/lib/share-request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "cache-control": "no-store" };

/** 创建 30 天公开快照：服务端控制 code、TTL、汇总与撤回能力。 */
export async function POST(request: Request) {
  const rateLimit = checkShareCreationRateLimit(request.headers);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "too many share requests" },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "retry-after": String(rateLimit.retryAfterSeconds),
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

  let input: unknown;
  try {
    input = await readJsonBodyWithLimit(request);
  } catch (error) {
    const status = error instanceof ShareBodyTooLargeError ? 413 : 400;
    return NextResponse.json(
      { error: status === 413 ? "request body too large" : "invalid body" },
      { status, headers: NO_STORE_HEADERS }
    );
  }

  let parsed: ReturnType<typeof parseShareCreationInput>;
  try {
    parsed = parseShareCreationInput(input);
  } catch (error) {
    if (error instanceof InvalidShareSnapshotError) {
      return NextResponse.json(
        { error: "invalid snapshot" },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    throw error;
  }

  const now = Date.now();
  const createdAt = new Date(now).toISOString();
  const expiresAt = new Date(now + SHARE_TTL_MS).toISOString();
  const snapshot: NewShareSnapshot = {
    results: parsed.results,
    passCount: parsed.results.filter((result) => result.passed).length,
    total: parsed.results.length,
    createdAt,
    expiresAt,
    ...(parsed.isDemo ? { isDemo: true } : {}),
  };
  const revokeToken = randomOpaqueId(43);
  const revokeHash = await hashShareSecret(revokeToken);

  let stored;
  try {
    stored = createShare(snapshot, revokeHash);
  } catch (error) {
    if (error instanceof ShareStoreFullError) {
      return NextResponse.json(
        { error: "share storage capacity reached; please retry later" },
        { status: 503, headers: NO_STORE_HEADERS }
      );
    }
    throw error;
  }

  const response = NextResponse.json(
    {
      code: stored.code,
      createdAt,
      expiresAt,
      sanitized: parsed.sanitized,
    },
    { status: 201, headers: NO_STORE_HEADERS }
  );
  response.cookies.set({
    name: revokeCookieName(stored.code),
    value: revokeToken,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: `/api/share/${stored.code}`,
    maxAge: SHARE_TTL_SECONDS,
    expires: new Date(now + SHARE_TTL_MS),
    priority: "high",
  });
  return response;
}
