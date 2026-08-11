import { NextResponse } from "next/server";
import { getReleaseInfo } from "@/lib/release";
import { checkShareStore } from "@/lib/share-store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export function GET() {
  try {
    checkShareStore();
    return NextResponse.json(
      { status: "ok", release: getReleaseInfo(), shareStore: "ok" },
      { headers: { "cache-control": "no-store" } }
    );
  } catch (error) {
    console.error("[health] share store unavailable", {
      error: error instanceof Error ? error.name : "unknown",
    });
    return NextResponse.json(
      { status: "degraded", release: getReleaseInfo(), shareStore: "unavailable" },
      { status: 503, headers: { "cache-control": "no-store" } }
    );
  }
}
