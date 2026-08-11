import type { Provider } from "../settings";

export type ModelErrorKind = "network" | "http" | "parse" | "config" | "unknown";

export class ModelError extends Error {
  readonly kind: ModelErrorKind;
  readonly status?: number;
  readonly cause?: unknown;

  constructor(
    kind: ModelErrorKind,
    message: string,
    options?: { status?: number; cause?: unknown }
  ) {
    super(message);
    this.name = "ModelError";
    this.kind = kind;
    this.status = options?.status;
    this.cause = options?.cause;
  }
}

export interface ModelConfig {
  provider: Provider;
  apiKey: string;
  baseUrl: string;
  model: string;
}

export const PROVIDER_PRESETS: Record<
  Provider,
  { label: string; baseUrl: string; model: string; keyPlaceholder: string }
> = {
  anthropic: {
    label: "Anthropic（Claude）",
    baseUrl: "https://api.anthropic.com/v1",
    model: "claude-sonnet-4-5",
    keyPlaceholder: "sk-ant-…",
  },
  deepseek: {
    label: "DeepSeek",
    baseUrl: "https://api.deepseek.com/v1",
    model: "deepseek-chat",
    keyPlaceholder: "sk-…",
  },
  "coding-plan": {
    label: "火山方舟 Coding Plan",
    baseUrl: "https://ark.cn-beijing.volces.com/api/coding/v3",
    model: "deepseek-v4-flash",
    keyPlaceholder: "输入 Coding Plan API Key",
  },
  "openai-compatible": {
    label: "自定义 OpenAI 兼容接口",
    baseUrl: "",
    model: "",
    keyPlaceholder: "输入兼容接口的 API Key",
  },
};

/**
 * 接受两种用户输入：兼容接口的 Base URL，或完整 chat/completions 地址。
 * 例如 Coding Plan 的 /api/coding/v3 会正确拼到 /chat/completions。
 */
export function openAiChatEndpoint(baseUrl: string): string {
  const normalized = baseUrl.trim().replace(/\/+$/, "");
  if (!normalized) throw new ModelError("config", "请填写 Base URL");
  return normalized.endsWith("/chat/completions")
    ? normalized
    : `${normalized}/chat/completions`;
}

export async function callModelText(params: {
  config: ModelConfig;
  prompt: string;
  system?: string;
  maxTokens?: number;
  temperature?: number;
  signal?: AbortSignal;
  timeoutMs?: number;
}): Promise<string> {
  const { config, prompt, system, signal } = params;
  const apiKey = config.apiKey.trim();
  const model = config.model.trim();
  if (!apiKey) throw new ModelError("config", "请先配置 API Key");
  if (!model) throw new ModelError("config", "请填写模型名称");

  // 模型服务偶发不结束连接时，不能让整块 AI UI 永久停在加载态。
  // 高级分析默认给足两分钟；首筛等短任务可由调用方传更短时限。
  const timeoutSignal = AbortSignal.timeout(params.timeoutMs ?? 120_000);
  const requestSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

  // 国内常见模型接口通常不开放浏览器 CORS。预设模型通过 Easy Resume
  // 无状态路由转发（Key 只存在单次请求内）；自定义兼容接口保留直连，
  // 便于访问本机 Ollama / LM Studio 或自行开启 CORS 的服务。
  if (typeof window !== "undefined" && config.provider !== "openai-compatible") {
    let proxied: Response;
    try {
      proxied = await fetch("/api/llm", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          provider: config.provider,
          apiKey,
          model,
          prompt,
          system,
          maxTokens: params.maxTokens,
          temperature: params.temperature,
        }),
        signal: requestSignal,
      });
    } catch (error) {
      if ((error as { name?: string })?.name === "TimeoutError") {
        throw new ModelError("network", "模型响应超时，请稍后重试", { cause: error });
      }
      throw new ModelError("network", "网络请求未发出", { cause: error });
    }
    const data = (await proxied.json().catch(() => ({}))) as {
      text?: string;
      error?: string;
    };
    if (!proxied.ok) {
      throw new ModelError("http", data.error || `模型服务返回 ${proxied.status}`, {
        status: proxied.status,
      });
    }
    if (!data.text?.trim()) throw new ModelError("parse", "模型没有返回可用文本");
    return data.text;
  }

  let response: Response;
  try {
    if (config.provider === "anthropic") {
      const endpoint = `${config.baseUrl.trim().replace(/\/+$/, "") || PROVIDER_PRESETS.anthropic.baseUrl}/messages`;
      response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({
          model,
          max_tokens: params.maxTokens ?? 1200,
          temperature: params.temperature ?? 0.3,
          system,
          messages: [{ role: "user", content: prompt }],
        }),
        signal: requestSignal,
      });
    } else {
      response = await fetch(openAiChatEndpoint(config.baseUrl), {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          model,
          max_tokens: params.maxTokens ?? 1200,
          temperature: params.temperature ?? 0.3,
          messages: [
            ...(system ? [{ role: "system", content: system }] : []),
            { role: "user", content: prompt },
          ],
        }),
        signal: requestSignal,
      });
    }
  } catch (error) {
    if (error instanceof ModelError) throw error;
    if ((error as { name?: string })?.name === "TimeoutError") {
      throw new ModelError("network", "模型响应超时，请稍后重试", { cause: error });
    }
    throw new ModelError("network", "网络请求未发出", { cause: error });
  }

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new ModelError(
      "http",
      `模型服务返回 ${response.status}${detail ? `：${detail.slice(0, 160)}` : ""}`,
      { status: response.status }
    );
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch (error) {
    throw new ModelError("parse", "模型服务响应无法解析", { cause: error });
  }

  const text =
    config.provider === "anthropic"
      ? (data as { content?: Array<{ text?: string }> })?.content?.[0]?.text
      : (data as { choices?: Array<{ message?: { content?: string } }> })?.choices?.[0]
          ?.message?.content;
  if (!text?.trim()) throw new ModelError("parse", "模型没有返回可用文本");
  return text;
}
