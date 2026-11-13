import type { NextConfig } from "next";
import { execFileSync } from "node:child_process";

const isDevelopment = process.env.NODE_ENV !== "production";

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

const releaseSha = resolveReleaseSha();
const releaseDirty = resolveReleaseDirty();
const releaseBuiltAt = (() => {
  const configured = process.env.RELEASE_BUILT_AT;
  return configured && Number.isFinite(Date.parse(configured))
    ? new Date(configured).toISOString()
    : new Date().toISOString();
})();

// Static CSP keeps public pages cacheable. Next/Tailwind and the print-accurate
// preview currently require inline style support; script attributes remain
// blocked, while Next's inline bootstrap and OCR WebAssembly stay compatible.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://hm.baidu.com${isDevelopment ? " 'unsafe-eval'" : ""}`,
  "script-src-attr 'none'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  `connect-src 'self' https:${isDevelopment ? " http: ws: wss:" : " http://localhost:* http://127.0.0.1:*"}`,
  "worker-src 'self' blob: https:",
  "child-src 'self' blob:",
  "media-src 'self' data: blob:",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const nextConfig: NextConfig = {
  output: "standalone",
  experimental: { globalNotFound: true },
  // All product images are pre-sized local assets. Serving them directly keeps
  // the immutable standalone release read-only at runtime (no image cache writes).
  images: { unoptimized: true },
  env: {
    EASY_RESUME_RELEASE_SHA: releaseSha,
    EASY_RESUME_BUILT_AT: releaseBuiltAt,
    EASY_RESUME_RELEASE_DIRTY: String(releaseDirty),
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "Referrer-Policy", value: "no-referrer" },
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
        ],
      },
    ];
  },
};

export default nextConfig;
