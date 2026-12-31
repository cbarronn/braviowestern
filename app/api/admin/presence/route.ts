import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { db } from "@/lib/data/mock-db";
import { loadPresenceCloud, persistPresenceCloud } from "@/lib/db/persistence";

export const dynamic = "force-dynamic";

function parseBrowserAndOS(ua: string): { browser: string; os: string } {
  let browser = "Navegador";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) browser = "Chrome";
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = "Safari";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";

  let os = "Desconocido";
  if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/Mac OS X|Macintosh/i.test(ua)) os = "macOS";
  else if (/Windows/i.test(ua)) os = "Windows";
  else if (/Linux/i.test(ua)) os = "Linux";

  return { browser, os };
}

function getClientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "Local";
}

function decodeHeaderVal(val: string | null, fallback: string): string {
  if (!val) return fallback;
  try {
    return decodeURIComponent(val);
  } catch {
    return val;
  }
}

const PATH_LABELS: Record<string, string> = {
  "/admin": "Dashboard",
  "/admin/products": "Catálogo de Productos",
  "/admin/inventory": "Matriz de Inventario",
  "/admin/consignment": "Consignación & Socios",
  "/admin/orders": "Pedidos & Envíos",
  "/admin/pos": "Venta Directa (POS)",
  "/admin/production": "Taller & Costeo",
  "/admin/postventa": "Carritos & Garantías",
  "/admin/labels": "Etiquetas QR & Resumen",
  "/admin/settings/payments": "Métodos de Pago & SPEI",
  "/admin/customers": "Clientes",
  "/admin/newsletter": "Newsletter & Envíos",
  "/admin/promotions": "Promociones & Cupones",
  "/admin/reports": "Reportes & Ventas",
  "/admin/finance": "Gastos & Balance",
  "/admin/media": "Multimedia",
  "/admin/media/audio": "Audio Ambiental",
  "/admin/content/home": "Editor del Home",
  "/admin/content/intro": "Intro Cinematográfica",
  "/admin/collections": "Colecciones",
  "/admin/campaigns": "Campañas",
  "/admin/users": "Usuarios & Roles",
  "/admin/audit": "Seguridad & Auditoría",
};

function enrichPresence(entries: ReturnType<typeof db.getAdminPresence>) {
  return entries.map((e) => ({
    ...e,
    sectionLabel: PATH_LABELS[e.currentPath] || e.currentPath || "Panel Admin",
  }));
}

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const cloudPresence = await loadPresenceCloud();
    if (cloudPresence) db.mergeAdminPresence(cloudPresence);
    const all = enrichPresence(db.getAdminPresence());
    const online = all.filter((u) => u.isOnline);

    return NextResponse.json({
      onlineCount: online.length,
      online,
      all,
      currentUserEmail: session.email.toLowerCase(),
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error GET /api/admin/presence:", error);
    return NextResponse.json({ error: "Error consultando presencia" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    let body: { path?: string; action?: string } = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    const cloudPresence = await loadPresenceCloud();
    if (cloudPresence) db.mergeAdminPresence(cloudPresence);

    if (body.action === "offline") {
      db.markAdminOffline(session.email);
      await persistPresenceCloud(db.getRawAdminPresence());
      return NextResponse.json({ ok: true });
    }

    const ua = req.headers.get("user-agent") || "";
    const { browser, os } = parseBrowserAndOS(ua);
    const ip = getClientIp(req);
    const city = decodeHeaderVal(req.headers.get("x-vercel-ip-city"), "Local");
    const country = decodeHeaderVal(req.headers.get("x-vercel-ip-country"), "MX");

    db.heartbeatAdminPresence({
      email: session.email,
      name: session.name,
      role: session.role,
      currentPath: body.path || "/admin",
      ip,
      browser,
      os,
      city,
      country,
    });

    await persistPresenceCloud(db.getRawAdminPresence());

    const all = enrichPresence(db.getAdminPresence());
    const online = all.filter((u) => u.isOnline);

    return NextResponse.json({
      ok: true,
      onlineCount: online.length,
      online,
      all,
      currentUserEmail: session.email.toLowerCase(),
      updatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Error POST /api/admin/presence:", error);
    return NextResponse.json({ error: "Error registrando presencia" }, { status: 500 });
  }
}
