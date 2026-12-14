import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { proxy } from "./proxy";

function makeReq(url: string, host: string): NextRequest {
  return new NextRequest(url, { headers: { host } });
}

describe("multi-host proxy routing", () => {
  it("rewrites en.esaylab.com canonical routes to internal /en paths", () => {
    const cases: Array<[string, string]> = [
      ["https://en.esaylab.com/", "/en"],
      ["https://en.esaylab.com/tools", "/en/tools"],
      ["https://en.esaylab.com/tools/ats-pdf-checker", "/en/tools/ats-pdf-checker"],
      ["https://en.esaylab.com/examples/software-engineer", "/en/examples/software-engineer"],
      ["https://en.esaylab.com/guides/pdf-vs-word-resume", "/en/guides/pdf-vs-word-resume"],
      ["https://en.esaylab.com/compare/zety-resume-io-alternatives", "/en/compare/zety-resume-io-alternatives"],
      ["https://en.esaylab.com/privacy", "/en/privacy"],
      ["https://en.esaylab.com/sitemap.xml", "/en/sitemap.xml"],
      ["https://en.esaylab.com/robots.txt", "/en/robots.txt"],
      ["https://en.esaylab.com/llms.txt", "/en/llms.txt"],
      ["https://en.esaylab.com/llms-full.txt", "/en/llms-full.txt"],
    ];

    for (const [url, expectedPath] of cases) {
      const res = proxy(makeReq(url, "en.esaylab.com"));
      const rewrite = res.headers.get("x-middleware-rewrite");
      expect(rewrite, `expected rewrite for ${url}`).toBeTruthy();
      expect(new URL(rewrite!).pathname).toBe(expectedPath);
    }
  });

  it("308-redirects duplicate /en prefixes and short aliases on en.esaylab.com", () => {
    const dup = proxy(makeReq("https://en.esaylab.com/en/tools/resume-score?utm_source=hn", "en.esaylab.com"));
    expect(dup.status).toBe(308);
    expect(dup.headers.get("location")).toBe("https://en.esaylab.com/tools/resume-score?utm_source=hn");

    const alias = proxy(makeReq("https://en.esaylab.com/builder", "en.esaylab.com"));
    expect(alias.status).toBe(308);
    expect(alias.headers.get("location")).toBe("https://en.esaylab.com/tools/resume-builder");
  });

  it("308-redirects /en paths on resume.esaylab.com to en.esaylab.com to prevent duplicate indexing", () => {
    const res = proxy(makeReq("https://resume.esaylab.com/en/tools/ats-pdf-checker", "resume.esaylab.com"));
    expect(res.status).toBe(308);
    expect(res.headers.get("location")).toBe("https://en.esaylab.com/tools/ats-pdf-checker");

    const zhHome = proxy(makeReq("https://resume.esaylab.com/", "resume.esaylab.com"));
    expect(zhHome.headers.get("location")).toBeNull();
    expect(zhHome.headers.get("x-middleware-rewrite")).toBeNull();
  });

  it("passes /en routes straight through on localhost for local dev and E2E", () => {
    const local = proxy(makeReq("http://localhost:3000/en/tools/resume-builder", "localhost:3000"));
    expect(local.headers.get("location")).toBeNull();
    expect(local.headers.get("x-middleware-rewrite")).toBeNull();
  });

  it("allows internal rewritten /en dispatch without looping back into 308", () => {
    const internal = new NextRequest("https://en.esaylab.com/en/tools/resume-builder", {
      headers: { host: "en.esaylab.com", "x-er-internal-en-rewrite": "1" },
    });
    const res = proxy(internal);
    expect(res.status).toBe(200);
    expect(res.headers.get("location")).toBeNull();
  });
});
