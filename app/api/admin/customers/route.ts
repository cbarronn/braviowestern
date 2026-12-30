import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { db } from "@/lib/data/mock-db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    await db.refreshFromStorage();
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("query") || undefined;
    const source = searchParams.get("source") || undefined;

    const customers = db.getCustomers(query, source);
    return NextResponse.json({ success: true, customers });
  } catch (error) {
    return NextResponse.json(
      { error: "Error al consultar clientes." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    await db.refreshFromStorage();
    const body = await req.json();

    if (!body.firstName?.trim() || !body.email?.trim()) {
      return NextResponse.json(
        { error: "Nombre y correo electrónico son requeridos." },
        { status: 400 }
      );
    }

    const customer = db.createCustomer(
      {
        firstName: body.firstName,
        lastName: body.lastName,
        email: body.email,
        phone: body.phone,
        city: body.city,
        state: body.state,
        address: body.address,
        source: body.source === "tienda_online" ? "tienda_online" : "cautivo",
        preferredSize: body.preferredSize,
        rfc: body.rfc,
        ordersCount: body.ordersCount,
        totalSpent: body.totalSpent,
        notes: body.notes,
      },
      session.name
    );

    await db.flushPersist();
    return NextResponse.json({ success: true, customer }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Error al registrar cliente." },
      { status: 400 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    await db.refreshFromStorage();
    const body = await req.json();
    if (!body.id) {
      return NextResponse.json({ error: "ID de cliente requerido." }, { status: 400 });
    }

    const updated = db.updateCustomer(
      body.id,
      {
        firstName: body.firstName,
        lastName: body.lastName,
        email: body.email,
        phone: body.phone,
        city: body.city,
        state: body.state,
        address: body.address,
        source: body.source,
        preferredSize: body.preferredSize,
        rfc: body.rfc,
        ordersCount: body.ordersCount,
        totalSpent: body.totalSpent,
        notes: body.notes,
      },
      session.name
    );

    if (!updated) {
      return NextResponse.json({ error: "Cliente no encontrado." }, { status: 404 });
    }

    await db.flushPersist();
    return NextResponse.json({ success: true, customer: updated });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Error al actualizar cliente." },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    await db.refreshFromStorage();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID requerido." }, { status: 400 });
    }

    const ok = db.deleteCustomer(id, session.name);
    if (!ok) {
      return NextResponse.json({ error: "Cliente no encontrado." }, { status: 404 });
    }

    await db.flushPersist();
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Error al eliminar cliente." },
      { status: 400 }
    );
  }
}
