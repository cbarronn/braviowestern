import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/data/mock-db";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    await db.refreshFromStorage(true);
    const body = await req.json();
    const { scope, ids, gender, collectionId, mode, value, saveCompareAt, rounding } = body;

    if (!mode || value === undefined || value === null || Number.isNaN(Number(value))) {
      return NextResponse.json(
        { error: "Selecciona el tipo de ajuste y un valor numérico válido." },
        { status: 400 }
      );
    }

    const result = db.bulkUpdatePrices({
      scope: scope || "all",
      ids,
      gender,
      collectionId,
      mode,
      value: Number(value),
      saveCompareAt: Boolean(saveCompareAt),
      rounding: rounding || "none",
    });

    await db.flushPersist();
    return NextResponse.json({
      success: true,
      updatedCount: result.updatedCount,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Error al actualizar precios masivamente." },
      { status: 400 }
    );
  }
}
