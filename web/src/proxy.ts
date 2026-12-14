import { NextResponse, type NextRequest } from "next/server";

const EN_HOST = "en.esaylab.com";
const ZH_HOST = "resume.esaylab.com";

const EN_SHORT_REDIRECTS: Readonly<Record<string, string>> = {
  "/builder": "/tools/resume-builder",
  "/resume-builder": "/tools/resume-builder",
  "/ats": "/tools/ats-pdf-checker",
  "/ats-checker": "/tools/ats-pdf-checker",
  "/score": "/tools/resume-score",
  "/jd": "/tools/jd-keyword-match",
  "/keywords": "/tools/jd-keyword-match",
  "/photo": "/tools/resume-photo",
  "/compare": "/compare/free-resume-builders",
};

const EN_REWRITE_PREFIXES = [
  "/tools",
  "/examples",
  "/guides",
  "/compare",
  "/privacy",
] as const;

const EN_EXACT_REWRITES: Readonly<Record<string, string>> = {
  "/": "/en",
  "/sitemap.xml": "/en/sitemap.xml",
  "/robots.txt": "/en/robots.txt",
  "/llms.txt": "/en/llms.txt",
  "/llms-full.txt": "/en/llms-full.txt",
};

function resolveRequestHost(request: NextRequest): string {
  const raw =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    request.nextUrl.hostname;
  return raw.split(",")[0].trim().toLowerCase().replace(/:\d+$/, "");
}

function stripEnPrefix(pathname: string): string {
  if (pathname === "/en" || pathname === "/en/") return "/";
  return pathname.slice(3) || "/";
}

/**
 * Multi-host router for China (resume.esaylab.com) and Global English (en.esaylab.com).
 *
 * - en.esaylab.com serves canonical clean paths (/tools/*, /examples/*, /guides/*, /sitemap.xml,
 *   /robots.txt, /llms.txt, /llms-full.txt) internally rewritten to the (en) root layout under /en/*.
 * - resume.esaylab.com 308-redirects /en* to https://en.esaylab.com/* so search engines never
 *   index duplicate English URLs across both origins.
 * - localhost / 127.0.0.1 passes /en/* through unchanged for local dev and Playwright E2E.
 */
export function proxy(request: NextRequest): NextResponse {
  const host = resolveRequestHost(request);
  const { pathname, search } = request.nextUrl;

  // Prevent infinite redirect loops when Next.js standalone re-enters proxy after an internal rewrite.
  if (
    request.headers.get("x-er-internal-en-rewrite") === "1" &&
    (pathname === "/en" || pathname.startsWith("/en/"))
  ) {
    return NextResponse.next();
  }

  const rewriteToEn = (targetPath: string): NextResponse => {
    const url = request.nextUrl.clone();
    if (url.hostname === "localhost" || url.hostname === "127.0.0.1") {
      url.protocol = "http:";
    }
    url.pathname = targetPath;
    const headers = new Headers(request.headers);
    headers.set("x-er-internal-en-rewrite", "1");
    return NextResponse.rewrite(url, { request: { headers } });
  };

  if (host === EN_HOST) {
    if (pathname === "/en" || pathname.startsWith("/en/")) {
      const target = `https://${EN_HOST}${stripEnPrefix(pathname)}${search}`;
      return NextResponse.redirect(target, 308);
    }

    const shortTarget = EN_SHORT_REDIRECTS[pathname];
    if (shortTarget) {
      return NextResponse.redirect(`https://${EN_HOST}${shortTarget}${search}`, 308);
    }

    const exactTarget = EN_EXACT_REWRITES[pathname];
    if (exactTarget) {
      return rewriteToEn(exactTarget);
    }

    if (
      EN_REWRITE_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
      )
    ) {
      return rewriteToEn(`/en${pathname}`);
    }

    return NextResponse.next();
  }

  if (host === ZH_HOST && (pathname === "/en" || pathname.startsWith("/en/"))) {
    const target = `https://${EN_HOST}${stripEnPrefix(pathname)}${search}`;
    return NextResponse.redirect(target, 308);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|fonts|ocr|brand|favicon\\.ico|icon\\.png|apple-icon\\.png|opengraph-image\\.png|release\\.json|sw\\.js|manifest\\.webmanifest).*)",
  ],
};
