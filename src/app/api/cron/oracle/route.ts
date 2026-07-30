export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";

/** Sunday midnight cron → delegates to /api/oracle?cron=1 */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const secret = url.searchParams.get("secret");
  const auth = req.headers.get("authorization");
  const target = new URL("/api/oracle?cron=1", url.origin);
  if (secret) target.searchParams.set("secret", secret);

  const res = await fetch(target.toString(), {
    headers: auth ? { Authorization: auth } : {},
    cache: "no-store",
  });
  const json = await res.json();
  return NextResponse.json(json, { status: res.status });
}

export async function POST(req: NextRequest) {
  return GET(req);
}
