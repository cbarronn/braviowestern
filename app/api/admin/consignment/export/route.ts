import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { db } from "@/lib/data/mock-db";

export async function GET() {
  try {
    const partners = db.getConsignmentPartners();
    const records = db.getConsignmentRecords();

    // Sheet 1: Summary by Partner (Estado de Cuenta)
    const partnerRows = partners.map((p) => {
      const pRecords = records.filter((r) => r.partnerId === p.id);
      let delivered = 0;
      let sold = 0;
      let returned = 0;
      let pendingValue = 0;
      let soldNetValue = 0;
      let paid = 0;

      for (const rec of pRecords) {
        paid += rec.amountPaid || 0;
        const factor = 1 - (rec.commissionPercent || 0) / 100;
        for (const it of rec.items) {
          const pend = Math.max(0, it.deliveredQty - it.soldQty - it.returnedQty);
          delivered += it.deliveredQty;
          sold += it.soldQty;
          returned += it.returnedQty;
          pendingValue += pend * it.unitPrice * factor;
          soldNetValue += it.soldQty * it.unitPrice * factor;
        }
      }

      const pendingPairs = Math.max(0, delivered - sold - returned);
      const balanceDue = Math.max(0, Math.round((soldNetValue - paid) * 100) / 100);
      const sellThroughPct = delivered > 0 ? Math.round((sold / delivered) * 100) : 0;
      const returnPct = delivered > 0 ? Math.round((returned / delivered) * 100) : 0;
      const collectionPct = soldNetValue > 0 ? Math.round((paid / soldNetValue) * 100) : 0;

      return {
        Tienda_Socio: p.businessName,
        Contacto: p.contactName,
        Telefono: p.phone,
        Correo: p.email,
        Ciudad: `${p.city}, ${p.state}`.replace(/^,\s*|,\s*$/g, ""),
        RFC: p.rfc || "",
        Comision_Pct: `${p.commissionPercent}%`,
        Dias_Corte: p.settlementDays,
        Pares_Entregados: delivered,
        Pares_Vendidos: sold,
        Pares_Devueltos: returned,
        Pares_En_Consignacion: pendingPairs,
        Eficiencia_Venta_Pct: `${sellThroughPct}%`,
        Tasa_Devolucion_Pct: `${returnPct}%`,
        Eficiencia_Cobranza_Pct: `${collectionPct}%`,
        Valor_Mercancia_Afuera_MXN: Math.round(pendingValue),
        Total_Vendido_Neto_MXN: Math.round(soldNetValue),
        Pagado_MXN: Math.round(paid),
        Saldo_Por_Cobrar_MXN: Math.round(balanceDue),
      };
    });

    // Sheet 2: Detailed Items in Consignment
    const detailRows: Record<string, string | number>[] = [];
    for (const rec of records) {
      const factor = 1 - (rec.commissionPercent || 0) / 100;
      for (const it of rec.items) {
        const pending = Math.max(0, it.deliveredQty - it.soldQty - it.returnedQty);
        detailRows.push({
          Folio: rec.folio,
          Fecha_Entrega: new Date(rec.deliveredAt).toLocaleDateString("es-MX"),
          Fecha_Corte: rec.dueDate,
          Estado: rec.status.toUpperCase(),
          Socio_Tienda: rec.partnerName,
          SKU: it.sku,
          Modelo: it.productName,
          Talla: it.size,
          Precio_Publico_MXN: it.unitPrice,
          Comision_Pct: `${rec.commissionPercent}%`,
          Entregados: it.deliveredQty,
          Vendidos: it.soldQty,
          Devueltos: it.returnedQty,
          Pendientes_En_Tienda: pending,
          Valor_Pendiente_Neto_MXN: Math.round(pending * it.unitPrice * factor),
        });
      }
    }

    const wb = XLSX.utils.book_new();
    const ws1 = XLSX.utils.json_to_sheet(
      partnerRows.length > 0
        ? partnerRows
        : [{ Tienda_Socio: "Sin socios registrados aún" }]
    );
    ws1["!cols"] = [
      { wch: 26 }, { wch: 20 }, { wch: 15 }, { wch: 24 }, { wch: 18 },
      { wch: 14 }, { wch: 12 }, { wch: 10 }, { wch: 14 }, { wch: 14 },
      { wch: 14 }, { wch: 18 }, { wch: 22 }, { wch: 20 }, { wch: 14 }, { wch: 18 },
    ];
    XLSX.utils.book_append_sheet(wb, ws1, "Resumen_Socios");

    const ws2 = XLSX.utils.json_to_sheet(
      detailRows.length > 0
        ? detailRows
        : [{ Folio: "Sin entregas a consignación registradas aún" }]
    );
    ws2["!cols"] = [
      { wch: 16 }, { wch: 14 }, { wch: 14 }, { wch: 16 }, { wch: 24 },
      { wch: 16 }, { wch: 28 }, { wch: 10 }, { wch: 16 }, { wch: 12 },
      { wch: 12 }, { wch: 10 }, { wch: 10 }, { wch: 18 }, { wch: 22 },
    ];
    XLSX.utils.book_append_sheet(wb, ws2, "Detalle_Consignacion");

    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    const filename = `BRAVIO_Reporte_Consignacion_${new Date().toISOString().slice(0, 10)}.xlsx`;

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("Error exporting consignment report:", error);
    return NextResponse.json(
      { error: "Error al exportar reporte de consignación." },
      { status: 500 }
    );
  }
}
