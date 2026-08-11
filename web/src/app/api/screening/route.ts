import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Legacy endpoint intentionally closed: an unauthenticated server-funded model
 * proxy is an abuse and cost-amplification boundary. Screening now uses BYOK or
 * the explicitly labelled deterministic demo path.
 */
export function POST() {
  return NextResponse.json(
    { error: "server-funded screening proxy is disabled; use BYOK" },
    { status: 410, headers: { "cache-control": "no-store" } }
  );
}
