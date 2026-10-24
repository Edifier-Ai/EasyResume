import type { Provider } from "../settings";

export type ModelErrorKind =
  | "network"
  | "http"
  | "parse"
  | "config"
  /** 输出撞到 max_tokens 被截断：JSON 几乎必然不完整，调用侧可加大额度重试 */
  | "truncated"
  /** 模型或其安全策略拒绝回答（Anthropic stop_reason=refusal / OpenAI content_filter） */
  | "refusal"
  | "unknown";

const MODEL_ERROR_KINDS: ReadonlySet<string> = new Set<ModelErrorKind>([
  "network",
  "http",
  "parse",
  "config",
  "truncated",
  "refusal",
  "unknown",
]);

export function isModelErrorKind(value: unknown): value is ModelErrorKind {
  return typeof value === "string" && MODEL_ERROR_KINDS.has(value);
}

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
    model: "claude-opus-5-5",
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

/**
 * Claude 新世代模型的请求面差异（按模型名判断，用户可在设置里填任意型号）：
 * - Opus 4.7+ / Sonnet 5+ / Haiku 5+ / Fable / Mythos 不再接受自定义 temperature，传了直接 400；
 * - Opus 5+ / Sonnet 5+ / Haiku 5+ / Fable / Mythos 默认开启思考，思考 token 计入 max_tokens，
 *   content 里 text 块前面会先出现 thinking 块。
 * 旧型号（如 claude-sonnet-4-5）保持原请求形态。
 */
export function claudeModelTraits(model: string): {
  acceptsTemperature: boolean;
  thinksByDefault: boolean;
} {
  const match = model.trim().toLowerCase().match(/^claude-(opus|sonnet|haiku|fable|mythos)-(\d+)(?:-(\d{1,2}))?(?:$|-)/);
  if (!match) return { acceptsTemperature: true, thinksByDefault: false };
  const [, family, majorText, minorText] = match;
  const major = Number(majorText);
  const minor = Number(minorText ?? 0);
  if (family === "fable" || family === "mythos" || major >= 5) {
    return { acceptsTemperature: false, thinksByDefault: true };
  }
  if (family === "opus" && major === 4 && minor >= 7) {
    return { acceptsTemperature: false, thinksByDefault: false };
  }
  return { acceptsTemperature: true, thinksByDefault: false };
}

/** 思考常开的模型额外留给思考的输出额度（短任务用 low effort，通常远用不完） */
const THINKING_HEADROOM_TOKENS = 4096;

export function anthropicRequestBody(params: {
  model: string;
  prompt: string;
  system?: string;
  maxTokens?: number;
  temperature?: number;
}): Record<string, unknown> {
  const traits = claudeModelTraits(params.model);
  const maxTokens = params.maxTokens ?? 1200;
  return {
    model: params.model,
    max_tokens: traits.thinksByDefault ? maxTokens + THINKING_HEADROOM_TOKENS : maxTokens,
    ...(traits.acceptsTemperature ? { temperature: params.temperature ?? 0.3 } : {}),
    // 简历体检/首筛都是短结构化任务，低思考强度即可，避免拖慢 5 路并发首筛。
    ...(traits.thinksByDefault ? { output_config: { effort: "low" } } : {}),
    ...(params.system ? { system: params.system } : {}),
    messages: [{ role: "user", content: params.prompt }],
  };
}

/** 从上游响应里取出全部可见文本，并把截断/拒答翻译成明确的错误。 */
export function extractModelText(
  provider: Provider,
  data: unknown,
  options: { allowTruncated?: boolean } = {}
): string {
  let text = "";
  let stop = "";
  if (provider === "anthropic") {
    const body = data as {
      content?: Array<{ type?: string; text?: string }>;
      stop_reason?: string;
    };
    text = (body?.content ?? [])
      .filter((block) => (block.type ?? "text") === "text" && typeof block.text === "string")
      .map((block) => block.text)
      .join("");
    stop = body?.stop_reason ?? "";
    if (stop === "refusal") throw new ModelError("refusal", "模型拒绝回答这次请求，可换个模型或调整内容后重试");
    if (stop === "max_tokens") stop = "length";
  } else {
    const body = data as {
      choices?: Array<{ message?: { content?: unknown }; finish_reason?: string }>;
    };
    const choice = body?.choices?.[0];
    const content = choice?.message?.content;
    text = typeof content === "string"
      ? content
      : Array.isArray(content)
        ? content
            .map((part) => (part && typeof part === "object" && typeof (part as { text?: unknown }).text === "string" ? (part as { text: string }).text : ""))
            .join("")
        : "";
    stop = choice?.finish_reason ?? "";
    if (stop === "content_filter") throw new ModelError("refusal", "模型服务的内容策略拦截了这次请求，可调整内容后重试");
  }
  if (stop === "length" && !options.allowTruncated) {
    throw new ModelError("truncated", "模型输出超出长度上限被截断，请重试");
  }
  if (!text.trim()) throw new ModelError("parse", "模型没有返回可用文本");
  return text;
}

export async function callModelText(params: {
  config: ModelConfig;
  prompt: string;
  system?: string;
  maxTokens?: number;
  temperature?: number;
  signal?: AbortSignal;
  timeoutMs?: number;
  /** 连接测试等只关心“能不能通”的调用，允许输出被截断 */
  allowTruncated?: boolean;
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
          allowTruncated: params.allowTruncated,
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
      kind?: unknown;
    };
    if (!proxied.ok) {
      // 代理会回传上游错误的 kind，截断/拒答等需要区别处理的情况不被压扁成 http。
      const kind = isModelErrorKind(data.kind) && data.kind !== "config" ? data.kind : "http";
      throw new ModelError(kind, data.error || `模型服务返回 ${proxied.status}`, {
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
        body: JSON.stringify(
          anthropicRequestBody({
            model,
            prompt,
            system,
            maxTokens: params.maxTokens,
            temperature: params.temperature,
          })
        ),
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

  return extractModelText(config.provider, data, { allowTruncated: params.allowTruncated });
}
