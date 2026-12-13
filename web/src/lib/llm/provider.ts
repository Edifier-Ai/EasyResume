import type { Provider } from "../settings";
import { recordLastAiRequest } from "../privacy";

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

export interface ProviderPreset {
  label: string;
  baseUrl: string;
  model: string;
  models: readonly string[];
  keyPlaceholder: string;
  hint: string;
  /** 免费额度 / 费用参考一句话说明 */
  freeQuotaSummary: string;
  /** 免费额度或计费说明官方链接 */
  freeQuotaUrl: string;
  /** 获取个人 API 密钥的控制台链接（云端服务商必填） */
  docsUrl?: string;
}

export const PROVIDER_PRESETS: Record<Provider, ProviderPreset> = {
  deepseek: {
    label: "DeepSeek（深度求索）",
    baseUrl: "https://api.deepseek.com/v1",
    model: "deepseek-chat",
    models: ["deepseek-chat", "deepseek-reasoner"],
    keyPlaceholder: "sk-…",
    hint: "性价比高、中文理解稳定，单次 5 视角首筛约 ¥0.01–0.03",
    freeQuotaSummary: "按量计费极低价，充值 ¥1 可体验数十次 5 视角首筛",
    freeQuotaUrl: "https://api-docs.deepseek.com/zh-cn/quick_start/pricing",
    docsUrl: "https://platform.deepseek.com/api_keys",
  },
  siliconflow: {
    label: "硅基流动（SiliconFlow）",
    baseUrl: "https://api.siliconflow.cn/v1",
    model: "Qwen/Qwen2.5-72B-Instruct",
    models: [
      "Qwen/Qwen2.5-72B-Instruct",
      "deepseek-ai/DeepSeek-V3",
      "deepseek-ai/DeepSeek-R1",
      "Qwen/Qwen2.5-7B-Instruct",
    ],
    keyPlaceholder: "sk-…",
    hint: "国内直连速度快，新用户常有免费体验额度",
    freeQuotaSummary: "新用户注册赠送体验额度，多款开源模型提供免费调用档",
    freeQuotaUrl: "https://cloud.siliconflow.cn/models",
    docsUrl: "https://cloud.siliconflow.cn/account/ak",
  },
  zhipu: {
    label: "智谱清言（GLM）",
    baseUrl: "https://open.bigmodel.cn/api/paas/v4",
    model: "glm-4-flash",
    models: ["glm-4-flash", "glm-4-air", "glm-4-plus"],
    keyPlaceholder: "输入智谱个人 API 密钥",
    hint: "glm-4-flash 提供免费/低价额度，适合先试用",
    freeQuotaSummary: "glm-4-flash 提供免费调用额度，适合零成本先试用",
    freeQuotaUrl: "https://open.bigmodel.cn/pricing",
    docsUrl: "https://open.bigmodel.cn/usercenter/apikeys",
  },
  dashscope: {
    label: "阿里云百炼（通义千问）",
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    model: "qwen-plus",
    models: ["qwen-plus", "qwen-turbo", "qwen-max", "deepseek-v3"],
    keyPlaceholder: "sk-…",
    hint: "响应稳定，适合中文简历润色与岗位匹配",
    freeQuotaSummary: "新开通百炼可领取主力模型百万级免费 Token 体验额度",
    freeQuotaUrl: "https://help.aliyun.com/zh/model-studio/new-free-quota",
    docsUrl: "https://bailian.console.aliyun.com/",
  },
  moonshot: {
    label: "Kimi（Moonshot）",
    baseUrl: "https://api.moonshot.cn/v1",
    model: "moonshot-v1-8k",
    models: ["moonshot-v1-8k", "moonshot-v1-32k", "kimi-k2-0711-preview"],
    keyPlaceholder: "sk-…",
    hint: "擅长长文本阅读与结构化总结",
    freeQuotaSummary: "新注册账号赠送体验代金券，适合长简历与完整 JD 分析",
    freeQuotaUrl: "https://platform.moonshot.cn/docs/pricing/chat",
    docsUrl: "https://platform.moonshot.cn/console/api-keys",
  },
  openai: {
    label: "OpenAI（GPT）",
    baseUrl: "https://api.openai.com/v1",
    model: "gpt-4.1-mini",
    models: ["gpt-4.1-mini", "gpt-4.1", "gpt-4o-mini", "gpt-4o"],
    keyPlaceholder: "sk-…",
    hint: "英文与双语简历表现优秀",
    freeQuotaSummary: "按量计费，gpt-4.1-mini 单次首筛约 $0.005–0.02",
    freeQuotaUrl: "https://openai.com/api/pricing/",
    docsUrl: "https://platform.openai.com/api-keys",
  },
  gemini: {
    label: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    model: "gemini-2.5-flash",
    models: ["gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash"],
    keyPlaceholder: "AIza…",
    hint: "Google AI Studio 提供免费试用额度，响应快",
    freeQuotaSummary: "Google AI Studio 提供免费调用层（带速率限制），零成本试用",
    freeQuotaUrl: "https://ai.google.dev/pricing",
    docsUrl: "https://aistudio.google.com/apikey",
  },
  anthropic: {
    label: "Anthropic（Claude）",
    baseUrl: "https://api.anthropic.com/v1",
    model: "claude-opus-5-5",
    models: [
      "claude-opus-5-5",
      "claude-sonnet-5-5",
      "claude-sonnet-4-5",
      "claude-haiku-4-5",
    ],
    keyPlaceholder: "sk-ant-…",
    hint: "细节推理与改写质量出色",
    freeQuotaSummary: "按量计费，适合深度体检与精细改写",
    freeQuotaUrl: "https://www.anthropic.com/pricing",
    docsUrl: "https://console.anthropic.com/settings/keys",
  },
  "coding-plan": {
    label: "火山方舟（Coding Plan）",
    baseUrl: "https://ark.cn-beijing.volces.com/api/coding/v3",
    model: "deepseek-v4-flash",
    models: ["deepseek-v4-flash", "deepseek-v3", "doubao-1-5-pro-32k"],
    keyPlaceholder: "输入火山方舟个人 API 密钥",
    hint: "火山方舟新用户含体验额度，Coding Plan 套餐用户可直接复用",
    freeQuotaSummary: "火山方舟新用户提供免费体验额度，套餐用户可直接复用",
    freeQuotaUrl: "https://www.volcengine.com/docs/82379",
    docsUrl: "https://console.volcengine.com/ark",
  },
  "openai-compatible": {
    label: "自定义接口（本机 Ollama / 第三方中转）",
    baseUrl: "",
    model: "",
    models: [],
    keyPlaceholder: "本机模型随便填几个字母即可",
    hint: "浏览器直接请求你填写的地址，支持本机 Ollama / LM Studio 或第三方中转",
    freeQuotaSummary: "接入本机 Ollama / LM Studio 完全免费，数据全程留在本机",
    freeQuotaUrl: "https://ollama.com",
  },
};

export const PROVIDER_ORDER: readonly Provider[] = [
  "deepseek",
  "siliconflow",
  "zhipu",
  "dashscope",
  "moonshot",
  "openai",
  "gemini",
  "anthropic",
  "coding-plan",
  "openai-compatible",
];

/**
 * 接受两种用户输入：兼容接口的根地址，或完整 chat/completions 地址。
 */
export function openAiChatEndpoint(baseUrl: string): string {
  const normalized = baseUrl.trim().replace(/\/+$/, "");
  if (!normalized) throw new ModelError("config", "请填写接口地址");
  return normalized.endsWith("/chat/completions")
    ? normalized
    : `${normalized}/chat/completions`;
}

export function claudeModelTraits(model: string): {
  acceptsTemperature: boolean;
  thinksByDefault: boolean;
} {
  const match = model
    .trim()
    .toLowerCase()
    .match(/^claude-(opus|sonnet|haiku|fable|mythos)-(\d+)(?:-(\d{1,2}))?(?:$|-)/);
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

const THINKING_HEADROOM_TOKENS = 4096;

export function openAiReasoningTraits(model: string): {
  acceptsTemperature: boolean;
  thinksByDefault: boolean;
} {
  const normalized = model.trim().toLowerCase();
  if (
    /(?:^|\/)deepseek-(?:reasoner|r1)(?:$|[-_])/i.test(normalized) ||
    /(?:^|\/)o[134](?:$|-(?:mini|pro|preview))/i.test(normalized)
  ) {
    return { acceptsTemperature: false, thinksByDefault: true };
  }
  return { acceptsTemperature: true, thinksByDefault: false };
}

export function openAiChatRequestBody(params: {
  model: string;
  prompt: string;
  system?: string;
  maxTokens?: number;
  temperature?: number;
  stream?: boolean;
}): Record<string, unknown> {
  const traits = openAiReasoningTraits(params.model);
  const baseMaxTokens = params.maxTokens ?? 1200;
  return {
    model: params.model,
    max_tokens: traits.thinksByDefault
      ? baseMaxTokens + THINKING_HEADROOM_TOKENS
      : baseMaxTokens,
    ...(traits.acceptsTemperature ? { temperature: params.temperature ?? 0.3 } : {}),
    ...(params.stream ? { stream: true } : {}),
    messages: [
      ...(params.system ? [{ role: "system", content: params.system }] : []),
      { role: "user", content: params.prompt },
    ],
  };
}

export function anthropicRequestBody(params: {
  model: string;
  prompt: string;
  system?: string;
  maxTokens?: number;
  temperature?: number;
  stream?: boolean;
}): Record<string, unknown> {
  const traits = claudeModelTraits(params.model);
  const maxTokens = params.maxTokens ?? 1200;
  return {
    model: params.model,
    max_tokens: traits.thinksByDefault ? maxTokens + THINKING_HEADROOM_TOKENS : maxTokens,
    ...(traits.acceptsTemperature ? { temperature: params.temperature ?? 0.3 } : {}),
    ...(traits.thinksByDefault ? { output_config: { effort: "low" } } : {}),
    ...(params.system ? { system: params.system } : {}),
    ...(params.stream ? { stream: true } : {}),
    messages: [{ role: "user", content: params.prompt }],
  };
}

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
    if (stop === "refusal") {
      throw new ModelError("refusal", "模型拒绝回答这次请求，可换个模型或调整内容后重试");
    }
    if (stop === "max_tokens") stop = "length";
  } else {
    const body = data as {
      choices?: Array<{ message?: { content?: unknown }; finish_reason?: string }>;
    };
    const choice = body?.choices?.[0];
    const content = choice?.message?.content;
    text =
      typeof content === "string"
        ? content
        : Array.isArray(content)
          ? content
              .map((part) =>
                part &&
                typeof part === "object" &&
                typeof (part as { text?: unknown }).text === "string"
                  ? (part as { text: string }).text
                  : ""
              )
              .join("")
          : "";
    stop = choice?.finish_reason ?? "";
    if (stop === "content_filter") {
      throw new ModelError("refusal", "模型服务的内容策略拦截了这次请求，可调整内容后重试");
    }
  }
  if (stop === "length" && !options.allowTruncated) {
    throw new ModelError("truncated", "模型输出超出长度上限被截断，请重试");
  }
  if (!text.trim()) throw new ModelError("parse", "模型没有返回可用文本");
  return text;
}

export function formatHttpErrorMessage(status: number, fallback?: string): string {
  if (status === 401 || status === 403) {
    return "个人 API 密钥无效、已过期或缺少权限，请在设置中核对后重试";
  }
  if (status === 400 || status === 404) {
    return "模型名称填写有误，或当前密钥无权调用该模型，请更换推荐模型后重试";
  }
  if (status === 429) {
    return "请求过于频繁或模型额度已用完，请稍后再试";
  }
  if (status >= 500) {
    return "模型服务暂时不可用，请稍后再试";
  }
  if (fallback && /[\u4e00-\u9fff]/.test(fallback) && !/[{}]/.test(fallback)) {
    return fallback.trim();
  }
  return "模型服务请求未成功，请检查配置或稍后重试";
}

/**
 * 解析 SSE 流，把增量文本交给 onDelta，并在结束时返回完整拼接文本。
 */
async function consumeSseText(
  response: Response,
  onDelta?: (delta: string) => void,
  options: { allowTruncated?: boolean } = {}
): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) throw new ModelError("parse", "模型流式响应不可读");
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";
  let stopReason = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(payload) as Record<string, unknown>;
      } catch {
        continue;
      }
      if (typeof parsed.delta === "string") {
        full += parsed.delta;
        onDelta?.(parsed.delta);
      } else if (parsed.type === "content_block_delta") {
        const deltaObj = parsed.delta as { type?: string; text?: string } | undefined;
        if (deltaObj?.type === "text_delta" && typeof deltaObj.text === "string") {
          full += deltaObj.text;
          onDelta?.(deltaObj.text);
        }
      } else if (Array.isArray(parsed.choices)) {
        const choice = parsed.choices[0] as
          | { delta?: { content?: string }; finish_reason?: string }
          | undefined;
        if (typeof choice?.delta?.content === "string") {
          full += choice.delta.content;
          onDelta?.(choice.delta.content);
        }
        if (choice?.finish_reason) stopReason = choice.finish_reason;
      } else if (typeof parsed.error === "string") {
        const errStatus = typeof parsed.status === "number" ? parsed.status : undefined;
        const errKind = isModelErrorKind(parsed.kind) ? parsed.kind : "http";
        const errMsg =
          errStatus !== undefined
            ? formatHttpErrorMessage(errStatus, parsed.error)
            : /[\u4e00-\u9fff]/.test(parsed.error) && !/[{}]/.test(parsed.error)
              ? parsed.error
              : "模型服务请求未成功，请稍后重试";
        throw new ModelError(
          errKind,
          errMsg,
          errStatus !== undefined ? { status: errStatus } : undefined
        );
      }
      if (typeof parsed.stopReason === "string") stopReason = parsed.stopReason;
    }
  }
  if (stopReason === "content_filter" || stopReason === "refusal") {
    throw new ModelError("refusal", "模型服务拒绝回答这次请求");
  }
  if ((stopReason === "length" || stopReason === "max_tokens") && !options.allowTruncated) {
    throw new ModelError("truncated", "模型输出超出长度上限被截断，请重试");
  }
  if (!full.trim()) throw new ModelError("parse", "模型没有返回可用文本");
  return full;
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
  /** 审计标签：写入隐私检查器的调用用途 */
  purpose?: string;
  /** 审计计数：默认 1；传 true 跳过重复记录（如批量首筛由上层统一记 1 条或每路单独记） */
  skipAudit?: boolean;
  /** 可选流式增量回调（SSE 转发或直连流式输出） */
  onDelta?: (delta: string) => void;
}): Promise<string> {
  const { config, prompt, system, signal } = params;
  const apiKey = config.apiKey.trim();
  const model = config.model.trim();
  if (!apiKey) throw new ModelError("config", "请先配置个人 API 密钥");
  if (!model) throw new ModelError("config", "请填写模型名称");

  const isBrowser = typeof window !== "undefined";
  const wantsStream = Boolean(params.onDelta);

  // 统一在 provider 层写入隐私请求检查器：覆盖全部 AI 功能（首筛、深度体检、JD 语义、陪练、追问、改写、导入增强、连接测试）
  if (isBrowser && !params.skipAudit) {
    const endpoint =
      config.provider === "openai-compatible"
        ? `${config.baseUrl.trim() || "自定义接口"}（浏览器直连）`
        : `/api/llm → ${PROVIDER_PRESETS[config.provider]?.label ?? config.provider}（官方接口中转，不保存记录）`;
    const auditPayload = system ? `[系统指令]\n${system}\n\n[请求内容]\n${prompt}` : prompt;
    recordLastAiRequest({
      at: new Date().toISOString(),
      mode: "byok",
      provider: config.provider,
      model,
      purpose: params.purpose ?? "AI 分析",
      agentCount: 1,
      endpoint,
      sentContent: auditPayload.slice(0, 12_000),
    });
  }

  const timeoutSignal = AbortSignal.timeout(params.timeoutMs ?? 120_000);
  const requestSignal = signal ? AbortSignal.any([signal, timeoutSignal]) : timeoutSignal;

  // 预设模型经服务端无状态转发（避免浏览器跨域限制）；自定义兼容接口由浏览器直连
  if (isBrowser && config.provider !== "openai-compatible") {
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
          stream: wantsStream,
        }),
        signal: requestSignal,
      });
    } catch (error) {
      if ((error as { name?: string })?.name === "TimeoutError") {
        throw new ModelError("network", "模型响应超时，请稍后重试", { cause: error });
      }
      throw new ModelError("network", "网络连接失败，请检查网络或接口地址后重试", { cause: error });
    }

    const contentType = proxied.headers.get("content-type") ?? "";
    if (proxied.ok && wantsStream && contentType.includes("text/event-stream")) {
      return consumeSseText(proxied, params.onDelta, {
        allowTruncated: params.allowTruncated,
      });
    }

    const data = (await proxied.json().catch(() => ({}))) as {
      text?: string;
      error?: string;
      kind?: unknown;
    };
    if (!proxied.ok) {
      const kind = isModelErrorKind(data.kind) && data.kind !== "config" ? data.kind : "http";
      const message =
        kind === "http"
          ? formatHttpErrorMessage(proxied.status, data.error)
          : data.error && /[\u4e00-\u9fff]/.test(data.error) && !/[{}]/.test(data.error)
            ? data.error
            : formatHttpErrorMessage(proxied.status);
      throw new ModelError(kind, message, {
        status: proxied.status,
      });
    }
    if (!data.text?.trim()) throw new ModelError("parse", "模型没有返回可用文本");
    params.onDelta?.(data.text);
    return data.text;
  }

  let response: Response;
  try {
    if (config.provider === "anthropic") {
      const endpoint = `${config.baseUrl.trim().replace(/\/+$/, "") || PROVIDER_PRESETS.anthropic.baseUrl}/messages`;
      const headers: Record<string, string> = {
        "content-type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      };
      // 仅在浏览器直连时携带此 CORS 头，服务端 Node.js 转发绝不附带浏览器专用头
      if (isBrowser) {
        headers["anthropic-dangerous-direct-browser-access"] = "true";
      }
      response = await fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify(
          anthropicRequestBody({
            model,
            prompt,
            system,
            maxTokens: params.maxTokens,
            temperature: params.temperature,
            stream: wantsStream,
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
        body: JSON.stringify(
          openAiChatRequestBody({
            model,
            prompt,
            system,
            maxTokens: params.maxTokens,
            temperature: params.temperature,
            stream: wantsStream,
          })
        ),
        signal: requestSignal,
      });
    }
  } catch (error) {
    if (error instanceof ModelError) throw error;
    if ((error as { name?: string })?.name === "TimeoutError") {
      throw new ModelError("network", "模型响应超时，请稍后重试", { cause: error });
    }
    throw new ModelError("network", "网络连接失败，请检查网络或接口地址后重试", { cause: error });
  }

  if (!response.ok) {
    throw new ModelError("http", formatHttpErrorMessage(response.status), {
      status: response.status,
    });
  }

  const ct = response.headers.get("content-type") ?? "";
  if (wantsStream && ct.includes("text/event-stream")) {
    return consumeSseText(response, params.onDelta, {
      allowTruncated: params.allowTruncated,
    });
  }

  let data: unknown;
  try {
    data = await response.json();
  } catch (error) {
    throw new ModelError("parse", "模型服务响应无法解析", { cause: error });
  }

  const text = extractModelText(config.provider, data, {
    allowTruncated: params.allowTruncated,
  });
  params.onDelta?.(text);
  return text;
}
