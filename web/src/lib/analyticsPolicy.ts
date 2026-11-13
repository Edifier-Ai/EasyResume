import { publicPageViewKey } from "./publicPageViews";

export const ANALYTICS_ORIGIN = "https://resume.esaylab.com";
export const BAIDU_SCRIPT_URL = "https://hm.baidu.com/hm.js?18a36571df3afce699ade1dab6d3b8c1";

export function canCountPublicVisit(input: {
  production: boolean;
  origin: string;
  pathname: string;
  search: string;
  hash: string;
  automated: boolean;
  doNotTrack: string | null;
}): boolean {
  return input.production && input.origin === ANALYTICS_ORIGIN &&
    !input.automated && input.doNotTrack !== "1" &&
    !input.search && !input.hash && publicPageViewKey(input.pathname) !== null;
}

export function canLoadBaidu(input: Parameters<typeof canCountPublicVisit>[0]): boolean {
  // The privacy page contains a local storage/network inspector.
  return canCountPublicVisit(input) && input.pathname.replace(/\/+$/, "") !== "/privacy";
}
