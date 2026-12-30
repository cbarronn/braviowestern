import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/data/mock-db";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { KardexMovementType } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await db.refreshFromStorage(true);
    const { searchParams } = new URL(req.url);
    const sku = searchParams.get("sku") || undefined;
    const type = searchParams.get("type") || undefined;
    const query = searchParams.get("query") || undefined;

    const inventory = db.getInventory();
    const kardex = db.getKardex({ sku, type, query });

    return NextResponse.json({ success: true, inventory, kardex });
  } catch (error) {
    return NextResponse.json({ error: "Error al consultar inventario y kárdex." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await db.refreshFromStorage(true);
    const session = await getAdminSession();
    const operator = session?.name || session?.email || "Administrador";

    const body = await req.json();
    const {
      sku,
      id,
      size,
      type,
      quantity,
      newPhysical,
      sizesMap,
      reference,
      notes,
      reason,
    } = body;

    const target = sku || id;
    if (!target) {
      return NextResponse.json({ error: "SKU o ID del producto es requerido." }, { status: 400 });
    }

    const documentedNotes = String(notes || reason || "").trim();
    if (!documentedNotes) {
      return NextResponse.json(
        { error: "Es obligatorio documentar el motivo / observación para el Kárdex." },
        { status: 400 }
      );
    }

    // Batch update of multiple sizes for a product (each changed size gets its own Kárdex entry)
    if (sizesMap && typeof sizesMap === "object") {
      const updated = db.updateProductVariantsStock(
        target,
        sizesMap,
        documentedNotes,
        type as KardexMovementType | undefined,
        reference,
        operator
      );
      if (!updated) {
        return NextResponse.json({ error: "Producto no encontrado." }, { status: 404 });
      }
      await db.flushPersist();
      return NextResponse.json({ success: true, product: updated });
    }

    // Single documented Kárdex movement
    if (!size) {
      return NextResponse.json({ error: "Selecciona una talla." }, { status: 400 });
    }

    const entry = db.recordKardexMovement({
      sku: target,
      size: String(size),
      type: (type as KardexMovementType) || "ajuste_positivo",
      quantity: quantity !== undefined ? Number(quantity) : undefined,
      newPhysical: newPhysical !== undefined ? Number(newPhysical) : undefined,
      reference: reference ? String(reference) : undefined,
      notes: documentedNotes,
      user: operator,
    });

    if (!entry) {
      return NextResponse.json({ error: "Producto no encontrado." }, { status: 404 });
    }

    await db.flushPersist();
    return NextResponse.json({ success: true, entry });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Error al registrar movimiento en Kárdex." },
      { status: 500 }
    );
  }
}
