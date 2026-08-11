import { isPublicPageViewKey } from "@/lib/publicPageViews";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
};

/**
 * Intentionally persists nothing. A 204 request for an allowlisted fixed key
 * can be counted from Nginx access logs without loading a third-party script.
 */
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ key: string }> }
) {
  const { key } = await params;
  if (!isPublicPageViewKey(key)) {
    return new Response(null, { status: 404, headers: NO_STORE_HEADERS });
  }

  return new Response(null, { status: 204, headers: NO_STORE_HEADERS });
}
