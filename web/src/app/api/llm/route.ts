import { NextResponse } from "next/server";
import type { Provider } from "@/lib/settings";
import {
  callModelText,
  ModelError,
  PROVIDER_PRESETS,
} from "@/lib/llm/provider";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_PROVIDERS = new Set<Provider>([
  "anthropic",
  "deepseek",
  "coding-plan",
]);

/**
 * 预设模型的无状态 BYOK 转发。只允许内置上游，避免自定义 URL 形成 SSRF；
 * 不写日志、不缓存、不持久化 Key / prompt / response。
 */
export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "请求格式无效" }, { status: 400 });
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
      temperature: Math.max(0, Math.min(1, Number(body.temperature) || 0)),
    });
    return NextResponse.json(
      { text },
      { headers: { "cache-control": "no-store" } }
    );
  } catch (error) {
    if (error instanceof ModelError) {
      const status = error.status && error.status >= 400 && error.status < 500
        ? error.status
        : 502;
      return NextResponse.json(
        { error: error.message },
        { status, headers: { "cache-control": "no-store" } }
      );
    }
    return NextResponse.json({ error: "模型转发失败" }, { status: 502 });
  }
}

