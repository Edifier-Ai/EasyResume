import { NextResponse } from "next/server";
import type { Provider } from "@/lib/settings";
import {
  callModelText,
  ModelError,
  PROVIDER_PRESETS,
} from "@/lib/llm/provider";
import {
  FixedWindowRateLimiter,
  ShareBodyTooLargeError,
  clientAddress,
  readJsonBodyWithLimit,
} from "@/lib/share-request-security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_PROVIDERS = new Set<Provider>([
  "anthropic",
  "deepseek",
  "coding-plan",
]);
const LLM_BODY_MAX_BYTES = 512 * 1024;
const globalLlmLimiter = new FixedWindowRateLimiter(600, 10 * 60 * 1000, 1);
const ipLlmLimiter = new FixedWindowRateLimiter(60, 10 * 60 * 1000, 500);

function requestIdFor(request: Request): string {
  const supplied = request.headers.get("x-request-id")?.trim();
  return supplied && /^[A-Za-z0-9_-]{8,64}$/.test(supplied)
    ? supplied
    : crypto.randomUUID();
}

/**
 * 预设模型的无状态 BYOK 转发。只允许内置上游，避免自定义 URL 形成 SSRF；
 * 不写日志、不缓存、不持久化 Key / prompt / response。
 */
export async function POST(request: Request) {
  const requestId = requestIdFor(request);
  const startedAt = Date.now();
  // Reject an abusive client at its own bucket before spending shared global
  // capacity; otherwise one IP could consume the fuse with already-denied calls.
  const ipLimit = ipLlmLimiter.consume(clientAddress(request.headers));
  const rateLimit = ipLimit.allowed
    ? globalLlmLimiter.consume("global")
    : ipLimit;
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: "请求过于频繁，请稍后重试" },
      {
        status: 429,
        headers: {
          "cache-control": "no-store",
          "retry-after": String(rateLimit.retryAfterSeconds),
          "x-request-id": requestId,
        },
      }
    );
  }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return NextResponse.json(
      { error: "请求格式无效" },
      { status: 415, headers: { "cache-control": "no-store", "x-request-id": requestId } }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await readJsonBodyWithLimit(request, LLM_BODY_MAX_BYTES)) as Record<string, unknown>;
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof ShareBodyTooLargeError ? "请求内容过长" : "请求格式无效" },
      {
        status: error instanceof ShareBodyTooLargeError ? 413 : 400,
        headers: { "cache-control": "no-store", "x-request-id": requestId },
      }
    );
  }

  const provider = String(body.provider ?? "") as Provider;
  const apiKey = String(body.apiKey ?? "").trim();
  const model = String(body.model ?? "").trim();
  const prompt = String(body.prompt ?? "");
  const system = typeof body.system === "string" ? body.system : undefined;

  if (!ALLOWED_PROVIDERS.has(provider)) {
    return NextResponse.json({ error: "该模型商不允许走预设代理" }, { status: 400 });
  }
  if (!apiKey || apiKey.length > 1024 || !model || model.length > 200) {
    return NextResponse.json({ error: "API Key 或模型名称无效" }, { status: 400 });
  }
  if (!prompt || prompt.length > 120_000 || (system?.length ?? 0) > 20_000) {
    return NextResponse.json({ error: "提示内容为空或过长" }, { status: 400 });
  }

  try {
    const text = await callModelText({
      config: {
        provider,
        apiKey,
        baseUrl: PROVIDER_PRESETS[provider].baseUrl,
        model,
      },
      prompt,
      system,
      maxTokens: Math.max(1, Math.min(5000, Number(body.maxTokens) || 1200)),
      temperature:
        body.temperature === undefined
          ? undefined
          : Math.max(0, Math.min(1, Number(body.temperature) || 0)),
      signal: request.signal,
      timeoutMs: 90_000,
      allowTruncated: body.allowTruncated === true,
    });
    console.info("[llm] request complete", {
      requestId,
      provider,
      status: 200,
      durationMs: Date.now() - startedAt,
    });
    return NextResponse.json(
      { text },
      { headers: { "cache-control": "no-store", "x-request-id": requestId } }
    );
  } catch (error) {
    if (error instanceof ModelError) {
      const status = error.status && error.status >= 400 && error.status < 500
        ? error.status
        : 502;
      console.warn("[llm] request failed", {
        requestId,
        provider,
        status,
        errorKind: error.kind,
        durationMs: Date.now() - startedAt,
      });
      return NextResponse.json(
        { error: error.message, kind: error.kind },
        { status, headers: { "cache-control": "no-store", "x-request-id": requestId } }
      );
    }
    console.warn("[llm] request failed", {
      requestId,
      provider,
      status: 502,
      errorKind: error instanceof Error ? error.name : "unknown",
      durationMs: Date.now() - startedAt,
    });
    return NextResponse.json(
      { error: "模型转发失败" },
      { status: 502, headers: { "cache-control": "no-store", "x-request-id": requestId } }
    );
  }
}
