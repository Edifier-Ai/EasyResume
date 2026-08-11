import { NextResponse } from "next/server";
import { getReleaseInfo } from "@/lib/release";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json(getReleaseInfo(), {
    headers: { "cache-control": "no-store" },
  });
}
