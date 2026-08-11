import { NextResponse } from "next/server";

export const runtime = "nodejs";
// 无状态代理：不缓存、不落日志正文，仅转发 + 返回（E5.2）
export const dynamic = "force-dynamic";

/**
 * /api/screening —— 首筛无状态代理（本地与 VPS 生产共用的 Next Route Handler）。
 * 仅转发模型请求；请求/响应不持久化。当前配额计数仍由浏览器侧实现，
 * 服务端 IP 限流与日总量熔断尚未落地，不能在文档中声称已经具备。
 *
 * 读取服务端环境变量里的模型商密钥；若未配置，返回 503，
 * 前端据此降级为演示模式或引导用户开启 BYOK。
 */
export async function POST(request: Request) {
  let prompt: string;
  try {
    const body = (await request.json()) as { prompt?: string };
    prompt = body.prompt ?? "";
  } catch {
    return NextResponse.json({ error: "invalid body" }, { status: 400 });
  }
  if (!prompt) {
    return NextResponse.json({ error: "missing prompt" }, { status: 400 });
  }

  const anthropicKey = process.env.ANTHROPIC_API_KEY;
  const deepseekKey = process.env.DEEPSEEK_API_KEY;

  if (anthropicKey) {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": anthropicKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: process.env.SCREENING_MODEL ?? "claude-sonnet-4-5",
        max_tokens: 600,
        temperature: 0.4,
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: `upstream ${res.status}` },
        { status: 502 }
      );
    }
    const data = await res.json();
    return NextResponse.json({ text: data?.content?.[0]?.text ?? "" });
  }

  if (deepseekKey) {
    const res = await fetch("https://api.deepseek.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${deepseekKey}`,
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        temperature: 0.4,
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (!res.ok) {
      return NextResponse.json(
        { error: `upstream ${res.status}` },
        { status: 502 }
      );
    }
    const data = await res.json();
    return NextResponse.json({
      text: data?.choices?.[0]?.message?.content ?? "",
    });
  }

  // 未配置服务端密钥
  return NextResponse.json({ error: "no server key" }, { status: 503 });
}
