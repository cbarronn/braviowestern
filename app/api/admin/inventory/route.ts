import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/data/mock-db";

export async function GET() {
  try {
    const inventory = db.getInventory();
    return NextResponse.json({ success: true, inventory });
  } catch (error) {
    return NextResponse.json({ error: "Error al consultar inventario." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { sku, id, size, newPhysical, sizesMap, reason } = body;

    const target = sku || id;
    if (!target) {
      return NextResponse.json({ error: "SKU o ID del producto es requerido." }, { status: 400 });
    }

    // Batch update of all sizes for a single product
    if (sizesMap && typeof sizesMap === "object") {
      const updated = db.updateProductVariantsStock(
        target,
        sizesMap,
        reason || "Actualización de existencias por talla"
      );
      if (!updated) {
        return NextResponse.json({ error: "Producto no encontrado." }, { status: 404 });
      }
      return NextResponse.json({ success: true, product: updated });
    }

    // Single size adjustment
    if (!size || typeof newPhysical !== "number") {
      return NextResponse.json(
        { error: "Talla y nueva cantidad física son requeridos." },
        { status: 400 }
      );
    }

    const success = db.updateStock(target, size, newPhysical, reason || "Ajuste manual desde panel");
    if (!success) {
      return NextResponse.json({ error: "No se pudo actualizar el inventario." }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: "Error al ajustar inventario." }, { status: 500 });
  }
}
