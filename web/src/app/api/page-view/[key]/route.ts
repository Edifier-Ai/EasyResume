import { isPublicPageViewKey } from "@/lib/publicPageViews";
import { checkPageViewRateLimit } from "@/lib/share-request-security";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

/**
 * Intentionally persists nothing. A 204 request for an allowlisted fixed key
 * can be counted from Nginx access logs without loading a third-party script.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ key: string }> }
) {
  const limit = checkPageViewRateLimit(request.headers);
  if (!limit.allowed) {
    return new Response(null, {
      status: 429,
      headers: {
        ...NO_STORE_HEADERS,
        "Retry-After": String(limit.retryAfterSeconds),
      },
    });
  }

  const { key } = await params;
  if (!isPublicPageViewKey(key)) {
    return new Response(null, { status: 404, headers: NO_STORE_HEADERS });
  }

  return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
}
