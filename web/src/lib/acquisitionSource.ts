export type AcquisitionSourceEvent =
  | "src_baidu"
  | "src_bing"
  | "src_google"
  | "src_ai_search"
  | "src_xhs"
  | "src_zhihu"
  | "src_bilibili"
  | "src_community"
  | "src_github"
  | "src_reddit"
  | "src_hackernews"
  | "src_producthunt";

const UTM_SOURCE_MAP: Readonly<Record<string, AcquisitionSourceEvent>> = {
  baidu: "src_baidu",
  bing: "src_bing",
  google: "src_google",
  doubao: "src_ai_search",
  kimi: "src_ai_search",
  deepseek: "src_ai_search",
  yuanbao: "src_ai_search",
  chatgpt: "src_ai_search",
  "chatgpt.com": "src_ai_search",
  perplexity: "src_ai_search",
  "perplexity.ai": "src_ai_search",
  claude: "src_ai_search",
  ai: "src_ai_search",
  geo: "src_ai_search",
  xhs: "src_xhs",
  xiaohongshu: "src_xhs",
  rednote: "src_xhs",
  zhihu: "src_zhihu",
  bilibili: "src_bilibili",
  bili: "src_bilibili",
  github: "src_github",
  hellogithub: "src_github",
  reddit: "src_reddit",
  hn: "src_hackernews",
  hackernews: "src_hackernews",
  producthunt: "src_producthunt",
  ph: "src_producthunt",
  v2ex: "src_community",
  juejin: "src_community",
  sspai: "src_community",
  ruanyf: "src_community",
  linuxdo: "src_community",
  nowcoder: "src_community",
  cnblogs: "src_community",
  csdn: "src_community",
  devto: "src_community",
  alternativeto: "src_community",
  nav: "src_community",
  share: "src_community",
};

const REFERRER_HOST_RULES: ReadonlyArray<{
  event: AcquisitionSourceEvent;
  patterns: readonly RegExp[];
}> = [
  {
    event: "src_baidu",
    patterns: [/(^|\.)baidu\.com$/i],
  },
  {
    event: "src_bing",
    patterns: [/(^|\.)bing\.com$/i, /(^|\.)cn\.bing\.com$/i],
  },
  {
    event: "src_google",
    patterns: [/(^|\.)google\.[a-z.]+$/i],
  },
  {
    event: "src_ai_search",
    patterns: [
      /(^|\.)doubao\.com$/i,
      /(^|\.)kimi\.moonshot\.cn$/i,
      /(^|\.)kimi\.com$/i,
      /(^|\.)deepseek\.com$/i,
      /(^|\.)yuanbao\.tencent\.com$/i,
      /(^|\.)chatgpt\.com$/i,
      /(^|\.)chat\.openai\.com$/i,
      /(^|\.)perplexity\.ai$/i,
      /(^|\.)claude\.ai$/i,
      /(^|\.)metaso\.cn$/i,
      /(^|\.)n\.cn$/i,
    ],
  },
  {
    event: "src_xhs",
    patterns: [/(^|\.)xiaohongshu\.com$/i, /(^|\.)xhscdn\.com$/i],
  },
  {
    event: "src_zhihu",
    patterns: [/(^|\.)zhihu\.com$/i],
  },
  {
    event: "src_bilibili",
    patterns: [/(^|\.)bilibili\.com$/i, /(^|\.)b23\.tv$/i],
  },
  {
    event: "src_github",
    patterns: [/(^|\.)github\.com$/i, /(^|\.)hellogithub\.com$/i],
  },
  {
    event: "src_reddit",
    patterns: [/(^|\.)reddit\.com$/i, /(^|\.)redd\.it$/i],
  },
  {
    event: "src_hackernews",
    patterns: [/(^|\.)news\.ycombinator\.com$/i],
  },
  {
    event: "src_producthunt",
    patterns: [/(^|\.)producthunt\.com$/i],
  },
  {
    event: "src_community",
    patterns: [
      /(^|\.)v2ex\.com$/i,
      /(^|\.)juejin\.cn$/i,
      /(^|\.)sspai\.com$/i,
      /(^|\.)ruanyifeng\.com$/i,
      /(^|\.)linux\.do$/i,
      /(^|\.)nowcoder\.com$/i,
      /(^|\.)cnblogs\.com$/i,
      /(^|\.)csdn\.net$/i,
      /(^|\.)segmentfault\.com$/i,
      /(^|\.)oschina\.net$/i,
      /(^|\.)dev\.to$/i,
      /(^|\.)alternativeto\.net$/i,
      /(^|\.)appinn\.com$/i,
      /(^|\.)iplaysoft\.com$/i,
      /(^|\.)summer2077\.com$/i,
      /(^|\.)esaylab\.com$/i,
    ],
  },
];

function extractUtmSource(search: string): AcquisitionSourceEvent | null {
  if (!search) return null;
  const params = new URLSearchParams(search);
  const raw = (params.get("utm_source") ?? params.get("ref") ?? "").trim().toLowerCase();
  if (!raw) return null;
  return UTM_SOURCE_MAP[raw] ?? null;
}

function extractReferrerSource(referrer: string, ownHost: string): AcquisitionSourceEvent | null {
  const trimmed = referrer.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }
  const host = parsed.hostname.toLowerCase();
  if (!host || host === ownHost.toLowerCase()) {
    // 站内从脱敏分享页回流至首页时归入社区/分享传播
    if (host === ownHost.toLowerCase() && parsed.pathname.startsWith("/r/")) {
      return "src_community";
    }
    return null;
  }
  for (const rule of REFERRER_HOST_RULES) {
    if (rule.patterns.some((pattern) => pattern.test(host))) {
      return rule.event;
    }
  }
  return null;
}

/**
 * 将访问来源映射为固定白名单枚举事件（不回传任何原始 URL、查询参数或 Referer 字符串）。
 * 优先识别显式 utm_source/ref，其次按 document.referrer 主机名归类。
 */
export function classifyAcquisitionSource(input: {
  search: string;
  referrer: string;
  ownHost: string;
}): AcquisitionSourceEvent | null {
  const fromQuery = extractUtmSource(input.search);
  if (fromQuery) return fromQuery;
  return extractReferrerSource(input.referrer, input.ownHost);
}
