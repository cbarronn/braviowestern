import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/data/mock-db";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || !Array.isArray(body.items) || body.items.length === 0) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    if (!body.customerEmail && !body.customerPhone) {
      return NextResponse.json({ ok: true });
    }

    await db.refreshFromStorage();
    db.upsertAbandonedCart({
      visitorId: String(body.visitorId || "checkout"),
      customerName: body.customerName ? String(body.customerName) : undefined,
      customerEmail: body.customerEmail ? String(body.customerEmail) : undefined,
      customerPhone: body.customerPhone ? String(body.customerPhone) : undefined,
      items: body.items.map((i: any) => ({
        sku: String(i.sku || i.productId || ""),
        name: String(i.name || "Bota BRAVÍO"),
        size: String(i.size || ""),
        qty: Math.max(1, Number(i.quantity || i.qty) || 1),
        price: Number(i.price || 0),
      })),
      total: Number(body.total || 0),
    });
    await db.flushPersist();
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
