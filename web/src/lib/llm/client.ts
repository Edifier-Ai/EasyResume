import type { AgentPersona, Resume, ScreeningResult } from "../types";
import { htmlToText } from "../richtext";
import type { Provider } from "../settings";

/**
 * LLM 客户端（Epic 5 隐私架构）。
 * - 默认模式：经 Easy Resume 无状态代理（仅鉴权/转发/限流，不留存正文）
 * - BYOK 模式：浏览器直连模型商，不经 Easy Resume 服务器
 * 输出强约束为 ScreeningResult JSON（temperature 0.3-0.5 在调用侧控制）。
 */

export function resumeToPromptText(resume: Resume): string {
  const b = resume.basics;
  const lines: string[] = [];
  lines.push(`【基本信息】`);
  lines.push(
    [
      b.name && `姓名：${b.name}`,
      b.label && `求职意向：${b.label}`,
      b.status && `状态：${b.status}`,
      b.birthDate && `生日：${b.birthDate}`,
      b.email && `邮箱：${b.email}`,
      b.phone && `电话：${b.phone}`,
      b.location && `城市：${b.location}`,
      b.url && `主页：${b.url}`,
    ]
      .filter(Boolean)
      .join("，")
  );
  const customs = b.customFields
    .filter((c) => (c.visible ?? true) && c.label && c.value)
    .map((c) => `${c.label}：${c.value}`)
    .join("，");
  if (customs) lines.push(customs);
  if (b.summary) lines.push(`简介：${b.summary}`);

  for (const section of resume.sections.filter((s) => s.visible ?? true)) {
    lines.push(`\n【${section.title}】`);
    for (const item of section.items.filter((i) => i.visible ?? true)) {
      const edu =
        section.type === "education"
          ? [item.major, item.degree, item.gpa ? `GPA ${item.gpa}` : ""].filter(Boolean).join(" · ")
          : "";
      const head = [item.heading, section.type === "education" ? edu : item.subheading]
        .filter(Boolean)
        .join(" · ");
      const dates = item.dates?.start
        ? `（${item.dates.start} ~ ${item.dates.end || "至今"}）`
        : "";
      if (head) lines.push(`- ${head}${dates}`);
      if (section.type === "project" && item.link) lines.push(`  链接：${item.linkLabel || item.link}`);
      const text = htmlToText(item.text);
      if (text) lines.push(`  ${text.replace(/\n/g, "\n  ")}`);
    }
  }
  return lines.join("\n");
}

function buildUserPrompt(agent: AgentPersona, resumeText: string): string {
  return `${agent.promptTemplate.replace("{scanSeconds}", String(agent.scanSeconds))}\n\n=== 简历内容 ===\n${resumeText}`;
}

/** 从 LLM 输出里稳健地抽出 JSON（容忍 markdown 代码块/前后缀） */
export function parseScreeningResult(raw: string, agentId: string): ScreeningResult {
  let text = raw.trim();
  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) text = fence[1].trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) text = text.slice(start, end + 1);

  const obj = JSON.parse(text) as Partial<ScreeningResult>;
  return {
    agentId,
    rememberedKeywords: Array.isArray(obj.rememberedKeywords)
      ? obj.rememberedKeywords.slice(0, 3).map(String)
      : [],
    firstImpressionScore: Math.max(0, Math.min(100, Number(obj.firstImpressionScore) || 0)),
    passed: Boolean(obj.passed),
    roast: String(obj.roast ?? "").slice(0, 120),
    suggestion: {
      text: String(obj.suggestion?.text ?? ""),
      targetSectionId: obj.suggestion?.targetSectionId,
    },
  };
}

// ---------------------------------------------------------------------------
// BYOK 直连（E5.3）
// ---------------------------------------------------------------------------

async function callAnthropicDirect(apiKey: string, prompt: string): Promise<string> {
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey,
      "anthropic-version": "2023-06-01",
      // 允许浏览器直连（CORS）——BYOK 场景
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model: "claude-sonnet-5",
      max_tokens: 600,
      temperature: 0.4,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) throw new Error(`Anthropic 调用失败：${res.status}`);
  const data = await res.json();
  return data?.content?.[0]?.text ?? "";
}

async function callDeepSeekDirect(apiKey: string, prompt: string): Promise<string> {
  const res = await fetch("https://api.deepseek.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "deepseek-chat",
      temperature: 0.4,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!res.ok) throw new Error(`DeepSeek 调用失败：${res.status}`);
  const data = await res.json();
  return data?.choices?.[0]?.message?.content ?? "";
}

export async function callByok(
  provider: Provider,
  apiKey: string,
  agent: AgentPersona,
  resumeText: string
): Promise<ScreeningResult> {
  const prompt = buildUserPrompt(agent, resumeText);
  const raw =
    provider === "anthropic"
      ? await callAnthropicDirect(apiKey, prompt)
      : await callDeepSeekDirect(apiKey, prompt);
  return parseScreeningResult(raw, agent.id);
}

// ---------------------------------------------------------------------------
// 无状态代理（默认模式）
// ---------------------------------------------------------------------------

export async function callProxy(
  agent: AgentPersona,
  resumeText: string
): Promise<ScreeningResult> {
  const prompt = buildUserPrompt(agent, resumeText);
  const res = await fetch("/api/screening", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ prompt }),
  });
  if (!res.ok) {
    const msg = await res.text().catch(() => "");
    throw new Error(`代理调用失败：${res.status} ${msg}`);
  }
  const data = await res.json();
  return parseScreeningResult(data?.text ?? "", agent.id);
}
