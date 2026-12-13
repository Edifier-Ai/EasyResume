import { NextResponse } from "next/server";
import {
  getWorkspaceEventCounts,
  incrementWorkspaceEventCount,
} from "@/lib/share-store";
import {
  ShareBodyTooLargeError,
  checkWorkspaceEventRateLimit,
  isAuditHeaderPresent,
  readJsonBodyWithLimit,
} from "@/lib/share-request-security";
import {
  WORKSPACE_EVENTS,
  isWorkspaceEventName,
} from "@/lib/workspaceEvents";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "cache-control": "no-store, max-age=0" };
const EVENT_BODY_MAX_BYTES = 1024;

/**
 * 工作台纯计数匿名事件统计：
 * - POST 仅接收严格白名单内的 { event }，拒绝一切多余字段以杜绝简历文本/PII 误传；
 * - 带 X-Easy-Resume-Audit 头直接跳过计数；
 * - 仅在 SQLite workspace_event_counts 按自然日累加整数，不存 IP、UA 或个人标识。
 */
export async function POST(request: Request) {
  const limit = checkWorkspaceEventRateLimit(request.headers);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "too many event requests" },
      {
        status: 429,
        headers: {
          ...NO_STORE_HEADERS,
          "retry-after": String(limit.retryAfterSeconds),
        },
      }
    );
  }

  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (
    !contentType.startsWith("application/json") &&
    !contentType.startsWith("text/plain")
  ) {
    return NextResponse.json(
      { error: "content-type must be application/json" },
      { status: 415, headers: NO_STORE_HEADERS }
    );
  }

  let body: unknown;
  try {
    body = await readJsonBodyWithLimit(request, EVENT_BODY_MAX_BYTES);
  } catch (error) {
    const status = error instanceof ShareBodyTooLargeError ? 413 : 400;
    return NextResponse.json(
      { error: status === 413 ? "request body too large" : "invalid body" },
      { status, headers: NO_STORE_HEADERS }
    );
  }

  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json(
      { error: "invalid event payload" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const keys = Object.keys(body);
  if (keys.length !== 1 || keys[0] !== "event") {
    return NextResponse.json(
      { error: "only the allowlisted event field is permitted" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  const event = (body as { event?: unknown }).event;
  if (!isWorkspaceEventName(event)) {
    return NextResponse.json(
      { error: "unknown workspace event" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  if (isAuditHeaderPresent(request.headers)) {
    return NextResponse.json(
      { ok: true, counted: false, event },
      { status: 200, headers: NO_STORE_HEADERS }
    );
  }

  const record = incrementWorkspaceEventCount(event);
  return NextResponse.json(
    { ok: true, counted: true, event: record.event, day: record.day },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}

/** 返回汇总与近 N 天日计数（零个人数据） */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const rawDays = Number(url.searchParams.get("days") ?? "30");
  const days = Number.isFinite(rawDays) && rawDays >= 1 ? Math.min(90, Math.floor(rawDays)) : 30;
  const summary = getWorkspaceEventCounts(days);

  return NextResponse.json(
    {
      ...summary,
      events: WORKSPACE_EVENTS,
    },
    { status: 200, headers: NO_STORE_HEADERS }
  );
}
