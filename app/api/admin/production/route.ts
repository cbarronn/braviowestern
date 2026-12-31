import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { db } from "@/lib/data/mock-db";
import { ProductionStage } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

    await db.refreshFromStorage(true);
    return NextResponse.json({
      success: true,
      orders: db.getProductionOrders(),
      costing: db.getProductCostingSummary(),
      products: db.getProducts(),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Error consultando taller." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

    await db.refreshFromStorage(true);
    const body = await req.json();

    if (body.action === "save_costing") {
      if (!body.sku) return NextResponse.json({ error: "SKU requerido." }, { status: 400 });
      const saved = db.saveProductCosting(
        {
          sku: body.sku,
          leatherCost: Number(body.leatherCost || 0),
          workshopCost: Number(body.workshopCost || 0),
          packagingCost: Number(body.packagingCost || 0),
          shippingCost: Number(body.shippingCost || 0),
          otherCost: Number(body.otherCost || 0),
        },
        session.name
      );
      await db.flushPersist();
      return NextResponse.json({ success: true, costing: saved });
    }

    const order = db.createProductionOrder({
      sku: body.sku,
      items: body.items,
      unitCost: body.unitCost !== undefined && body.unitCost !== "" ? Number(body.unitCost) : undefined,
      workshopName: body.workshopName,
      promisedDate: body.promisedDate,
      autoAddExpense: body.autoAddExpense !== false,
      notes: body.notes,
      createdBy: session.name,
    });

    await db.flushPersist();
    return NextResponse.json({ success: true, order }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Error creando orden de producción." }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

    await db.refreshFromStorage(true);
    const body = await req.json();
    const { id, stage } = body;
    if (!id || !stage) {
      return NextResponse.json({ error: "ID y etapa son requeridos." }, { status: 400 });
    }

    const updated = db.updateProductionStage(id, stage as ProductionStage, session.name);
    if (!updated) return NextResponse.json({ error: "Orden no encontrada." }, { status: 404 });

    await db.flushPersist();
    return NextResponse.json({ success: true, order: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Error actualizando etapa." }, { status: 400 });
  }
}
