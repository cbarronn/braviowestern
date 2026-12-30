import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/data/mock-db";

function safeDecode(val: string | null): string {
  if (!val) return "";
  try {
    return decodeURIComponent(val).trim();
  } catch {
    return val.trim();
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || !body.event) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    if (body.event === "duration") {
      if (body.visitId && typeof body.durationSeconds === "number") {
        db.updateVisitDuration(String(body.visitId), Number(body.durationSeconds));
      }
      return NextResponse.json({ ok: true });
    }

    if (body.event === "pageview") {
      // Read real geolocation from Vercel Edge/Serverless headers (available automatically in production)
      const country = (req.headers.get("x-vercel-ip-country") || "MX").toUpperCase();
      const region = safeDecode(req.headers.get("x-vercel-ip-country-region"));
      const city = safeDecode(req.headers.get("x-vercel-ip-city"));

      db.recordPageVisit({
        visitId: String(body.visitId || `v-${Date.now()}`),
        visitorId: String(body.visitorId || "anon"),
        sessionId: String(body.sessionId || "sess"),
        path: String(body.path || "/"),
        referrer: String(body.referrer || "Directo"),
        device:
          body.device === "mobile" || body.device === "tablet"
            ? body.device
            : "desktop",
        country,
        region,
        city,
        searchQuery: body.searchQuery ? String(body.searchQuery).trim() : undefined,
      });

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
