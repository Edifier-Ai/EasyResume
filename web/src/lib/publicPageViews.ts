export const PUBLIC_PAGE_VIEW_KEYS = [
  "home",
  "privacy",
  "resume-builder",
  "ats-resume-check",
  "ai-resume-review",
  "resume-templates",
  "resume-template",
  "resume-examples",
  "resume-example",
  "guide",
  "methodology",
] as const;

export type PublicPageViewKey = (typeof PUBLIC_PAGE_VIEW_KEYS)[number];

const PUBLIC_PAGE_VIEW_KEY_SET = new Set<string>(PUBLIC_PAGE_VIEW_KEYS);

const EXACT_PUBLIC_PAGES = new Map<string, PublicPageViewKey>([
  ["/", "home"],
  ["/privacy", "privacy"],
  ["/resume-builder", "resume-builder"],
  ["/ats-resume-check", "ats-resume-check"],
  ["/ai-resume-review", "ai-resume-review"],
  ["/resume-templates", "resume-templates"],
  ["/resume-examples", "resume-examples"],
  ["/guides", "guide"],
]);

/**
 * Map only marketing/content routes to fixed, non-sensitive metric names.
 * Editor, dashboard, settings and bearer-token share URLs deliberately return
 * null, and dynamic slugs are never sent to the server.
 */
export function publicPageViewKey(pathname: string): PublicPageViewKey | null {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const exact = EXACT_PUBLIC_PAGES.get(normalized);
  if (exact) return exact;

  if (/^\/resume-templates\/[^/]+$/.test(normalized)) return "resume-template";
  if (/^\/resume-examples\/[^/]+$/.test(normalized)) return "resume-example";
  if (/^\/guides\/[^/]+$/.test(normalized)) return "guide";
  if (/^\/methodology\/[^/]+$/.test(normalized)) return "methodology";
  return null;
}

export function isPublicPageViewKey(value: string): value is PublicPageViewKey {
  return PUBLIC_PAGE_VIEW_KEY_SET.has(value);
}
