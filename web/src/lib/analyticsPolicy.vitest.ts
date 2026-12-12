import { describe, expect, it } from "vitest";
import { canCountPublicVisit, canLoadBaidu } from "./analyticsPolicy";

const publicVisit = {
  production: true, origin: "https://resume.esaylab.com", pathname: "/guides/one-page-resume",
  search: "", hash: "", automated: false, doNotTrack: null,
};

describe("analytics privacy boundary", () => {
  it("counts human visits on the exact production origin including UTM params and section anchors", () => {
    expect(canLoadBaidu(publicVisit)).toBe(true);
    expect(canCountPublicVisit({ ...publicVisit, search: "?utm_source=baidu&utm_medium=cpc" })).toBe(true);
    expect(canLoadBaidu({ ...publicVisit, search: "?utm_source=baidu&utm_medium=cpc" })).toBe(true);
    expect(canCountPublicVisit({ ...publicVisit, hash: "#features" })).toBe(true);
    expect(canLoadBaidu({ ...publicVisit, hash: "#features" })).toBe(true);

    for (const patch of [
      { production: false },
      { origin: "http://127.0.0.1:3000" },
      { origin: "https://esaylab.com" },
      { origin: "https://preview.resume.esaylab.com" },
      { automated: true },
      { doNotTrack: "1" },
      { search: "?audit=1" },
      { search: "?utm_source=baidu&audit=1" },
      { search: "?apiKey=secret" },
      { search: "?token=abc" },
    ]) {
      expect(canCountPublicVisit({ ...publicVisit, ...patch })).toBe(false);
      expect(canLoadBaidu({ ...publicVisit, ...patch })).toBe(false);
    }
  });

  it("never loads third-party analytics on local-data and share routes", () => {
    for (const pathname of ["/dashboard", "/editor/private-id", "/settings", "/r/private-code", "/privacy", "/privacy/"]) {
      expect(canLoadBaidu({ ...publicVisit, pathname })).toBe(false);
    }
    expect(canCountPublicVisit({ ...publicVisit, pathname: "/privacy" })).toBe(true);
    expect(canCountPublicVisit({ ...publicVisit, pathname: "/editor/private-id" })).toBe(false);
  });
});
