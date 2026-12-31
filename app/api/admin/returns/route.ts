import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { db } from "@/lib/data/mock-db";
import { ReturnTicketStatus, ReturnTicketType } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

    await db.refreshFromStorage(true);
    return NextResponse.json({
      success: true,
      tickets: db.getReturnTickets(),
      products: db.getProducts(),
      orders: db.getOrders().slice(0, 50),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Error consultando postventa." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

    await db.refreshFromStorage(true);
    const body = await req.json();

    if (!body.customerName || !body.sku || !body.originalSize || !body.reason) {
      return NextResponse.json(
        { error: "Cliente, SKU, talla original y motivo son requeridos." },
        { status: 400 }
      );
    }

    const ticket = db.createReturnTicket({
      type: (body.type || "cambio_talla") as ReturnTicketType,
      orderNumber: String(body.orderNumber || "DIRECTO"),
      customerName: String(body.customerName),
      customerEmail: body.customerEmail,
      customerPhone: body.customerPhone,
      sku: String(body.sku),
      originalSize: String(body.originalSize),
      requestedSize: body.requestedSize,
      reason: String(body.reason),
      returnTracking: body.returnTracking,
      notes: body.notes,
      createdBy: session.name,
    });

    await db.flushPersist();
    return NextResponse.json({ success: true, ticket }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Error creando ticket." }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

    await db.refreshFromStorage(true);
    const body = await req.json();
    if (!body.id) return NextResponse.json({ error: "ID requerido." }, { status: 400 });

    const updated = db.updateReturnTicket(
      body.id,
      {
        status: body.status as ReturnTicketStatus | undefined,
        returnTracking: body.returnTracking,
        replacementTracking: body.replacementTracking,
        notes: body.notes,
      },
      session.name
    );
    if (!updated) return NextResponse.json({ error: "Ticket no encontrado." }, { status: 404 });

    await db.flushPersist();
    return NextResponse.json({ success: true, ticket: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Error actualizando ticket." }, { status: 400 });
  }
}
