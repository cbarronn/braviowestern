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

function parseUserAgent(uaRaw: string): { browser: string; os: string } {
  const ua = uaRaw || "";
  let browser = "Navegador";
  if (/Edg\//i.test(ua)) browser = "Microsoft Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/SamsungBrowser/i.test(ua)) browser = "Samsung Internet";
  else if (/Firefox|FxiOS/i.test(ua)) browser = "Firefox";
  else if (/CriOS|Chrome/i.test(ua)) browser = "Google Chrome";
  else if (/Safari/i.test(ua)) browser = "Safari";

  let os = "Desconocido";
  if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/Linux/i.test(ua)) os = "Linux";

  return { browser, os };
}

function extractClientIp(req: NextRequest): string {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}

export async function GET(req: NextRequest) {
  try {
    // Only authenticated admin sessions can read the visitor log
    const sessionCookie = req.cookies.get("bravio_admin_session")?.value;
    if (!sessionCookie) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    await db.refreshFromStorage();
    const reports = db.getCommercialReports();

    return NextResponse.json({
      success: true,
      trafficAnalytics: reports.trafficAnalytics,
      geographicOrigins: reports.geographicOrigins,
      searchQueries: reports.searchQueries,
      productInterest: reports.productInterest,
    });
  } catch (err) {
    console.error("Analytics read error:", err);
    return NextResponse.json({ error: "Error al leer tráfico." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || !body.event) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    // Hydrate latest snapshot before mutating so serverless instances stay in sync
    await db.refreshFromStorage();

    if (body.event === "duration") {
      if (body.visitId && typeof body.durationSeconds === "number") {
        db.updateVisitDuration(String(body.visitId), Number(body.durationSeconds));
        await db.flushPersist();
      }
      return NextResponse.json({ ok: true });
    }

    if (body.event === "product_interaction") {
      if (body.sku && body.action) {
        db.recordProductInteraction({
          action:
            body.action === "buy_now"
              ? "buy_now"
              : body.action === "size_select"
              ? "size_select"
              : "add_to_cart",
          sku: String(body.sku),
          productName: String(body.productName || body.sku),
          size: body.size ? String(body.size) : undefined,
          price: body.price !== undefined ? Number(body.price) : undefined,
          visitorId: body.visitorId ? String(body.visitorId) : undefined,
        });
        await db.flushPersist();
      }
      return NextResponse.json({ ok: true });
    }

    if (body.event === "pageview") {
      const ip = extractClientIp(req);
      const { browser, os } = parseUserAgent(req.headers.get("user-agent") || "");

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
        ip,
        browser,
        os,
        country,
        region,
        city,
        searchQuery: body.searchQuery ? String(body.searchQuery).trim() : undefined,
      });

      // Await persistence immediately so Vercel Serverless doesn't freeze before saving
      await db.flushPersist();

      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Analytics track error:", err);
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
