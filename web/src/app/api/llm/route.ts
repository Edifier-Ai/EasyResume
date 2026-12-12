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

/** 所有内置官方/托管预设走无状态转发；openai-compatible 仍强制浏览器直连以避免 SSRF */
const ALLOWED_PROVIDERS = new Set<Provider>([
  "deepseek",
  "openai",
  "anthropic",
  "gemini",
  "siliconflow",
  "dashscope",
  "moonshot",
  "zhipu",
  "coding-plan",
]);
const LLM_BODY_MAX_BYTES = 512 * 1024;
const LLM_TIMEOUT_MS = 120_000;
const globalLlmLimiter = new FixedWindowRateLimiter(2400, 10 * 60 * 1000, 1);
const ipLlmLimiter = new FixedWindowRateLimiter(90, 10 * 60 * 1000, 5000);

function requestIdFor(request: Request): string {
  const supplied = request.headers.get("x-request-id")?.trim();
  return supplied && /^[A-Za-z0-9_-]{8,64}$/.test(supplied)
    ? supplied
    : crypto.randomUUID();
}

/**
 * 预设模型的无状态 BYOK 转发。只允许内置上游，避免自定义 URL 形成 SSRF；
 * 不写日志内容、不缓存、不持久化 Key / prompt / response；支持 JSON 与可选 SSE 流式输出。
 */
export async function POST(request: Request) {
  const requestId = requestIdFor(request);
  const startedAt = Date.now();
  const baseHeaders = {
    "cache-control": "no-store",
    "x-request-id": requestId,
  };

  // 先检查单 IP 桶，防止单个滥用来源消耗全局共享配额。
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
          ...baseHeaders,
          "retry-after": String(rateLimit.retryAfterSeconds),
        },
      }
    );
  }
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    return NextResponse.json(
      { error: "请求格式无效" },
      { status: 415, headers: baseHeaders }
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
        headers: baseHeaders,
      }
    );
  }

  const provider = String(body.provider ?? "") as Provider;
  const apiKey = String(body.apiKey ?? "").trim();
  const model = String(body.model ?? "").trim();
  const prompt = String(body.prompt ?? "");
  const system = typeof body.system === "string" ? body.system : undefined;
  const wantStream = body.stream === true;

  if (!ALLOWED_PROVIDERS.has(provider)) {
    return NextResponse.json(
      { error: "该模型商不允许走预设代理" },
      { status: 400, headers: baseHeaders }
    );
  }
  if (!apiKey || apiKey.length > 1024 || !model || model.length > 200) {
    return NextResponse.json(
      { error: "API Key 或模型名称无效" },
      { status: 400, headers: baseHeaders }
    );
  }
  if (!prompt || prompt.length > 120_000 || (system?.length ?? 0) > 20_000) {
    return NextResponse.json(
      { error: "提示内容为空或过长" },
      { status: 400, headers: baseHeaders }
    );
  }

  const callArgs = {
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
    timeoutMs: LLM_TIMEOUT_MS,
    allowTruncated: body.allowTruncated === true,
  };

  if (wantStream) {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          await callModelText({
            ...callArgs,
            onDelta(delta) {
              controller.enqueue(
                encoder.encode(`data: ${JSON.stringify({ delta })}\n\n`)
              );
            },
          });
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          console.info("[llm] stream complete", {
            requestId,
            provider,
            status: 200,
            durationMs: Date.now() - startedAt,
          });
        } catch (error) {
          const message =
            error instanceof ModelError ? error.message : "模型流式转发失败";
          const kind = error instanceof ModelError ? error.kind : "upstream";
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ error: message, kind })}\n\n`)
          );
          console.warn("[llm] stream failed", {
            requestId,
            provider,
            errorKind: kind,
            durationMs: Date.now() - startedAt,
          });
        } finally {
          controller.close();
        }
      },
    });
    return new Response(stream, {
      status: 200,
      headers: {
        ...baseHeaders,
        "content-type": "text/event-stream; charset=utf-8",
        "x-accel-buffering": "no",
      },
    });
  }

  try {
    const text = await callModelText(callArgs);
    console.info("[llm] request complete", {
      requestId,
      provider,
      status: 200,
      durationMs: Date.now() - startedAt,
    });
    return NextResponse.json({ text }, { headers: baseHeaders });
  } catch (error) {
    if (error instanceof ModelError) {
      const status =
        error.status && error.status >= 400 && error.status < 500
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
        { status, headers: baseHeaders }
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
      { status: 502, headers: baseHeaders }
    );
  }
}
