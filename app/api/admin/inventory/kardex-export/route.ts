import { NextResponse } from "next/server";
import { buildExcelBuffer } from "@/lib/excel/workbook";
import { db } from "@/lib/data/mock-db";

export const dynamic = "force-dynamic";

const TYPE_LABELS: Record<string, string> = {
  produccion: "Entrada Producción / Taller",
  venta: "Salida por Venta",
  devolucion: "Entrada por Devolución",
  ajuste_positivo: "Ajuste Positivo (+)",
  ajuste_negativo: "Ajuste Negativo / Merma (-)",
  traspaso: "Traspaso / Consignación",
  baja_agotado: "Baja / Sin Existencia",
};

export async function GET() {
  try {
    await db.refreshFromStorage(true);
    const kardex = db.getKardex();
    const rows = kardex.map((k) => ({
      Folio: k.folio,
      Fecha_Hora: new Date(k.timestamp).toLocaleString("es-MX"),
      Tipo_Movimiento: TYPE_LABELS[k.type] || k.type,
      Direccion: k.direction.toUpperCase(),
      SKU: k.sku,
      Modelo: k.productName,
      Talla: k.size,
      Saldo_Anterior: k.previousStock,
      Movimiento: k.quantity,
      Saldo_Final: k.newStock,
      Referencia: k.reference,
      Motivo_Observaciones: k.notes,
      Usuario: k.user,
    }));

    const finalRows =
      rows.length > 0
        ? rows
        : [
            {
              Folio: "—",
              Fecha_Hora: "—",
              Tipo_Movimiento: "Sin movimientos registrados aún",
              Direccion: "",
              SKU: "",
              Modelo: "",
              Talla: "",
              Saldo_Anterior: "",
              Movimiento: "",
              Saldo_Final: "",
              Referencia: "",
              Motivo_Observaciones: "",
              Usuario: "",
            },
          ];

    const buffer = await buildExcelBuffer([
      {
        name: "Kardex_Inventario",
        rows: finalRows,
        colWidths: [16, 20, 26, 12, 18, 28, 10, 14, 12, 12, 18, 42, 20],
      },
    ]);
    const filename = `BRAVIO_Kardex_Inventario_${new Date().toISOString().slice(0, 10)}.xlsx`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("Error exporting kardex:", error);
    return NextResponse.json({ error: "Error al exportar Kárdex." }, { status: 500 });
  }
}
