import type { NextConfig } from "next";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const isDevelopment = process.env.NODE_ENV !== "production";

function resolvePackageVersion(): string {
  const configured = process.env.RELEASE_VERSION?.trim();
  if (configured) return configured;
  try {
    const pkg = JSON.parse(
      readFileSync(join(process.cwd(), "package.json"), "utf8")
    ) as { version?: unknown };
    return typeof pkg.version === "string" && pkg.version.trim()
      ? pkg.version.trim()
      : "0.0.0";
  } catch {
    return "0.0.0";
  }
}

function resolveReleaseSha(): string {
  const configured = process.env.RELEASE_SHA ?? process.env.GITHUB_SHA;
  if (configured && /^[0-9a-f]{40}$/i.test(configured)) return configured.toLowerCase();
  try {
    const sha = execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: process.cwd(),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: 2_000,
    }).trim();
    return /^[0-9a-f]{40}$/i.test(sha) ? sha.toLowerCase() : "unknown";
  } catch {
    return "unknown";
  }
}

function resolveReleaseDirty(): boolean {
  const configured = process.env.RELEASE_DIRTY;
  try {
    const observedDirty = execFileSync(
      "git",
      ["status", "--porcelain", "--untracked-files=normal"],
      {
        cwd: process.cwd(),
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
        timeout: 2_000,
      }
    ).trim().length > 0;
    // An explicit dirty marker may only make the claim more conservative; it
    // can never override a dirty worktree observed from Git.
    return observedDirty || configured === "true";
  } catch {
    // Artifact-only environments may not contain .git; in that case the build
    // pipeline must make an explicit clean/dirty assertion.
    return configured !== "false";
  }
}

const releaseVersion = resolvePackageVersion();
const releaseSha = resolveReleaseSha();
const releaseDirty = resolveReleaseDirty();
const releaseBuiltAt = (() => {
  const configured = process.env.RELEASE_BUILT_AT;
  return configured && Number.isFinite(Date.parse(configured))
    ? new Date(configured).toISOString()
    : new Date().toISOString();
})();

// Static CSP keeps public pages cacheable.
// 公开页允许加载百度统计脚本且采用 strict-origin-when-cross-origin；
// 工作台/隐私/分享等私密路由彻底禁止加载 hm.baidu.com 且强制 no-referrer。
function buildCsp(allowBaidu: boolean): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${allowBaidu ? " https://hm.baidu.com" : ""}${isDevelopment ? " 'unsafe-eval'" : ""}`,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src 'self' data: blob: https:${isDevelopment ? " http: ws: wss:" : " http://localhost:* http://127.0.0.1:*"}`,
    "worker-src 'self' blob:",
    "child-src 'self' blob:",
    "media-src 'self' data: blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
}

const publicCsp = buildCsp(true);
const workspaceCsp = buildCsp(false);

const commonSecurityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains",
  },
];

const workspaceSources = [
  "/dashboard",
  "/dashboard/:path*",
  "/editor",
  "/editor/:path*",
  "/settings",
  "/settings/:path*",
  "/privacy",
  "/privacy/:path*",
  "/r/:path*",
];

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: { globalNotFound: true },
  // All product images are pre-sized local assets. Serving them directly keeps
  // the immutable standalone release read-only at runtime (no image cache writes).
  images: { unoptimized: true },
  env: {
    EASY_RESUME_VERSION: releaseVersion,
    EASY_RESUME_RELEASE_SHA: releaseSha,
    EASY_RESUME_BUILT_AT: releaseBuiltAt,
    EASY_RESUME_RELEASE_DIRTY: String(releaseDirty),
  },
  async redirects() {
    return [
      { source: "/templates", destination: "/resume-templates", permanent: true },
      { source: "/template", destination: "/resume-templates", permanent: true },
      { source: "/examples", destination: "/resume-examples", permanent: true },
      { source: "/example", destination: "/resume-examples", permanent: true },
      { source: "/guide", destination: "/guides", permanent: true },
      { source: "/tool", destination: "/tools", permanent: true },
      { source: "/score", destination: "/tools/resume-score", permanent: true },
      { source: "/ats", destination: "/tools/ats-pdf-checker", permanent: true },
      { source: "/jd", destination: "/tools/jd-keyword-match", permanent: true },
      { source: "/photo", destination: "/tools/resume-photo", permanent: true },
      { source: "/word", destination: "/tools/word-resume", permanent: true },
      { source: "/compare", destination: "/compare/free-resume-builders", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: publicCsp },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          ...commonSecurityHeaders,
        ],
      },
      ...workspaceSources.map((source) => ({
        source,
        headers: [
          { key: "Content-Security-Policy", value: workspaceCsp },
          { key: "Referrer-Policy", value: "no-referrer" },
          ...commonSecurityHeaders,
        ],
      })),
      {
        source: "/fonts/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/ocr/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
      {
        source: "/brand/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=2592000, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

export default nextConfig;
