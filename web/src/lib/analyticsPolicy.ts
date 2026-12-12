import { publicPageViewKey } from "./publicPageViews";

export const ANALYTICS_ORIGIN = "https://resume.esaylab.com";
export const BAIDU_SCRIPT_URL = "https://hm.baidu.com/hm.js?18a36571df3afce699ade1dab6d3b8c1";

const SENSITIVE_QUERY_KEYS = new Set([
  "apikey",
  "api_key",
  "token",
  "secret",
  "password",
  "revoke",
]);

function hasExcludedQuery(search: string): boolean {
  if (!search) return false;
  const params = new URLSearchParams(search);
  const audit = params.get("audit")?.trim().toLowerCase();
  if (audit === "1" || audit === "true") return true;
  for (const key of params.keys()) {
    if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) return true;
  }
  return false;
}

export function canCountPublicVisit(input: {
  production: boolean;
  origin: string;
  pathname: string;
  search: string;
  hash: string;
  automated: boolean;
  doNotTrack: string | null;
}): boolean {
  // 显式排除 ?audit=1 审计访问及携带敏感密钥参数的 URL；
  // 保留正常带 utm_source、搜索来源参数与页面锚点（#features 等）的真实访客统计
  // （PublicAnalytics 仅上报白名单 pathname，不发送 query/hash）。
  return (
    input.production &&
    input.origin === ANALYTICS_ORIGIN &&
    !input.automated &&
    input.doNotTrack !== "1" &&
    !hasExcludedQuery(input.search) &&
    publicPageViewKey(input.pathname) !== null
  );
}

export function canLoadBaidu(input: Parameters<typeof canCountPublicVisit>[0]): boolean {
  // The privacy page contains a local storage/network inspector.
  return canCountPublicVisit(input) && input.pathname.replace(/\/+$/, "") !== "/privacy";
}
