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
  "tools",
  "tool",
  "compare",
] as const;

export type PublicPageViewKey = (typeof PUBLIC_PAGE_VIEW_KEYS)[number];

const PUBLIC_PAGE_VIEW_KEY_SET = new Set<string>(PUBLIC_PAGE_VIEW_KEYS);

const EXACT_PUBLIC_PAGES = new Map<string, PublicPageViewKey>([
  ["/", "home"],
  ["/en", "home"],
  ["/privacy", "privacy"],
  ["/en/privacy", "privacy"],
  ["/resume-builder", "resume-builder"],
  ["/ats-resume-check", "ats-resume-check"],
  ["/ai-resume-review", "ai-resume-review"],
  ["/resume-templates", "resume-templates"],
  ["/resume-examples", "resume-examples"],
  ["/examples", "resume-examples"],
  ["/en/examples", "resume-examples"],
  ["/guides", "guide"],
  ["/en/guides", "guide"],
  ["/tools", "tools"],
  ["/en/tools", "tools"],
  ["/compare/free-resume-builders", "compare"],
]);

// 严格匹配小写 kebab-case slug，阻断外部括号黏连等非法 404 路径污染统计报表
const VALID_SLUG = "[a-z0-9]+(?:-[a-z0-9]+)*";
const TEMPLATE_DETAIL_RE = new RegExp(`^/resume-templates/${VALID_SLUG}$`);
const EXAMPLE_DETAIL_RE = new RegExp(`^(?:/en)?/(?:resume-examples|examples)/${VALID_SLUG}$`);
const GUIDE_DETAIL_RE = new RegExp(`^(?:/en)?/guides/${VALID_SLUG}$`);
const METHODOLOGY_DETAIL_RE = new RegExp(`^/methodology/${VALID_SLUG}$`);
const TOOL_DETAIL_RE = new RegExp(`^(?:/en)?/tools/${VALID_SLUG}$`);
const COMPARE_DETAIL_RE = new RegExp(`^(?:/en)?/compare/${VALID_SLUG}$`);

/**
 * Map only marketing/content routes to fixed, non-sensitive metric names.
 * Editor, dashboard, settings and bearer-token share URLs deliberately return
 * null, and dynamic slugs are never sent to the server.
 */
export function publicPageViewKey(pathname: string): PublicPageViewKey | null {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const exact = EXACT_PUBLIC_PAGES.get(normalized);
  if (exact) return exact;

  if (TEMPLATE_DETAIL_RE.test(normalized)) return "resume-template";
  if (EXAMPLE_DETAIL_RE.test(normalized)) return "resume-example";
  if (GUIDE_DETAIL_RE.test(normalized)) return "guide";
  if (METHODOLOGY_DETAIL_RE.test(normalized)) return "methodology";
  if (TOOL_DETAIL_RE.test(normalized)) return "tool";
  if (COMPARE_DETAIL_RE.test(normalized)) return "compare";
  return null;
}

export function isPublicPageViewKey(value: string): value is PublicPageViewKey {
  return PUBLIC_PAGE_VIEW_KEY_SET.has(value);
}
