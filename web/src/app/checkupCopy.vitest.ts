import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import config from "@/lib/checkup/config.json";
import { DIMENSION_LABELS } from "@/lib/checkup/engine";
import { ATS_RISK_BADGE, TEMPLATE_DETAILS, TEMPLATE_LIST } from "@/lib/content/templates";
import { BYOK_FREE_QUOTA_GUIDES, KEY_REQUIRED_FEATURES } from "@/lib/copy";
import { FAQS } from "@/components/home/landing/Faq";

const APP_DIR = join(process.cwd(), "src/app");
const COMPONENTS_DIR = join(process.cwd(), "src/components");

const PUBLIC_OWNED_DIRS = [
  join(process.cwd(), "src/app/(site)"),
  join(process.cwd(), "src/components/home"),
  join(process.cwd(), "src/components/content"),
  join(process.cwd(), "src/lib/content"),
];

const PUBLIC_OWNED_FILES = [
  join(process.cwd(), "src/components/site/SiteChrome.tsx"),
  join(process.cwd(), "src/components/shared/TemplateGallery.tsx"),
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (name.startsWith("._")) return [];
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !/\.vitest\.tsx?$/.test(name) ? [path] : [];
  });
}

function publicSourceFiles(): string[] {
  return [...PUBLIC_OWNED_DIRS.flatMap(sourceFiles), ...PUBLIC_OWNED_FILES];
}

function stripCommentsAndImports(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((line) => !/^\s*(import\b|\/\/)/.test(line))
    .join("\n");
}

describe("public checkup copy", () => {
  it("describes the same number of dimensions as the scoring config", () => {
    const weights = Object.keys(config.weights);
    expect(weights).toHaveLength(7);
    expect(Object.keys(DIMENSION_LABELS).sort()).toEqual([...weights].sort());
  });

  it("never advertises the retired five-dimension model", () => {
    const offenders = [...sourceFiles(APP_DIR), ...sourceFiles(COMPONENTS_DIR)]
      .filter((path) => /五维|五个维度|5 ?维/.test(readFileSync(path, "utf8")))
      .map((path) => relative(process.cwd(), path));
    expect(offenders).toEqual([]);
  });

  it("uses unified terminology and avoids jargon across public site pages", () => {
    const forbidden =
      /初筛|毒舌|AI简历大师|荣誉证书|卡片分区|分区标题|文档标题|文档名称|维度影响|个人 API Key|IndexedDB|noindex|HTTP 429|置信度|跨域|孤儿快照|撤回凭证|pdfjs|error 级/;
    const offenders = publicSourceFiles()
      .filter((path) => forbidden.test(stripCommentsAndImports(readFileSync(path, "utf8"))))
      .map((path) => relative(process.cwd(), path));
    expect(offenders).toEqual([]);
  });

  it("links internal routes with Next Link instead of plain text paths or raw anchors", () => {
    const offenders = publicSourceFiles()
      .filter((path) => {
        const text = stripCommentsAndImports(readFileSync(path, "utf8"));
        return /method="[^"]*\/(methodology|guides|resume-)/.test(text) || /<a\s+href="\//.test(text);
      })
      .map((path) => relative(process.cwd(), path));
    expect(offenders).toEqual([]);
  });

  it("keeps the five key-required features aligned across copy SSOT, Hero, FreePromise, and FAQ", () => {
    const required = [
      "深度体检",
      "对话改写",
      "JD 语义分析",
      "5 种招聘视角首筛与追问",
      "求职配套文案与双语翻译",
    ];
    expect(KEY_REQUIRED_FEATURES.map((f) => f.name)).toEqual(required);
    expect(BYOK_FREE_QUOTA_GUIDES).toHaveLength(10);

    for (const item of required) {
      expect(FAQS[0].a).toContain(item);
    }

    const consumerFiles = [
      join(process.cwd(), "src/components/home/landing/Hero.tsx"),
      join(process.cwd(), "src/components/home/landing/FreePromise.tsx"),
      join(process.cwd(), "src/components/home/landing/Faq.tsx"),
    ];
    for (const file of consumerFiles) {
      const content = readFileSync(file, "utf8");
      expect(content, `${relative(process.cwd(), file)} should consume KEY_REQUIRED_FEATURES`).toContain(
        "KEY_REQUIRED_FEATURES"
      );
    }
  });

  it("labels ATS risk level for all 12 templates and prioritizes classic for fresh graduates", () => {
    expect(TEMPLATE_DETAILS).toHaveLength(12);
    expect(ATS_RISK_BADGE["低"].shortLabel).toBe("低风险·推荐");
    expect(ATS_RISK_BADGE["中"].shortLabel).toBe("中风险");
    expect(ATS_RISK_BADGE["高"].shortLabel).toBe("高风险");
    for (const t of TEMPLATE_DETAILS) {
      expect(["低", "中", "高"]).toContain(t.atsRisk);
    }
    expect(TEMPLATE_LIST[0].id).toBe("classic");
    expect(TEMPLATE_LIST[0].atsRisk).toBe("低");
    expect(TEMPLATE_LIST[0].recommendedBadge).toContain("应届生");
  });
});
