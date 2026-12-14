import { describe, expect, it } from "vitest";
import sitemap from "./sitemap";
import { buildEnSitemapXml } from "./(en)/en/sitemap.xml/route";

describe("public sitemap", () => {
  it("contains only unique canonical public URLs with stable content dates", () => {
    const entries = sitemap();
    const urls = entries.map((entry) => entry.url);

    expect(entries).toHaveLength(76);
    expect(new Set(urls).size).toBe(urls.length);
    expect(urls.every((url) => url.startsWith("https://resume.esaylab.com/"))).toBe(true);
    expect(urls.some((url) => /\/(dashboard|editor|settings|r)(\/|$)/.test(url))).toBe(false);

    for (const entry of entries) {
      expect(entry.lastModified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Date.parse(String(entry.lastModified))).toBeLessThanOrEqual(Date.now());
    }

    expect(entries.find((entry) => entry.url.endsWith("/"))?.lastModified).toBe("2026-12-13");
    expect(entries.find((entry) => entry.url.endsWith("/tools"))?.lastModified).toBe("2026-12-14");
    expect(entries.find((entry) => entry.url.endsWith("/tools/ats-pdf-checker"))?.lastModified).toBe("2026-12-14");
    expect(entries.find((entry) => entry.url.endsWith("/compare/free-resume-builders"))?.lastModified).toBe("2026-12-14");
    expect(entries.find((entry) => entry.url.endsWith("/resume-templates/classic"))?.lastModified).toBe("2026-12-13");
    expect(entries.find((entry) => entry.url.endsWith("/resume-examples/java-backend"))?.lastModified).toBe("2026-12-14");
    expect(entries.find((entry) => entry.url.endsWith("/guides/postgrad-to-spring-recruitment"))?.lastModified).toBe("2026-12-14");
  });

  it("emits canonical Global English sitemap with 37 unique URLs and hreflang alternates", () => {
    const xml = buildEnSitemapXml();
    const locs = Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), (m) => m[1]);
    expect(locs).toHaveLength(37);
    expect(new Set(locs).size).toBe(37);
    expect(locs.every((u) => u.startsWith("https://en.esaylab.com/"))).toBe(true);
    expect(locs).toContain("https://en.esaylab.com/");
    expect(locs).toContain("https://en.esaylab.com/tools/resume-builder");
    expect(locs).toContain("https://en.esaylab.com/compare/zety-resume-io-alternatives");
    expect(xml).toContain('hreflang="zh-CN"');
    expect(xml).toContain('hreflang="x-default"');
  });
});
