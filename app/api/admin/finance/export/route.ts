import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { db } from "@/lib/data/mock-db";

export const dynamic = "force-dynamic";

const CATEGORY_LABELS: Record<string, string> = {
  publicidad: "Publicidad & Marketing",
  nomina: "Sueldos & Nómina",
  servicios: "Luz, Agua, Internet & Renta",
  mensajeria: "Mensajería & Paquetería",
  produccion: "Producción, Pieles & Taller",
  empaque: "Empaque & Cajas",
  software: "Software, Dominios & Hosting",
  impuestos: "Impuestos, Contador & Comisiones",
  otros: "Otros Gastos Operativos",
};

function csvEscape(val: string | number | boolean | undefined): string {
  const s = String(val ?? "");
  if (s.includes(",") || s.includes('"') || s.includes("\n")) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export async function GET(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    await db.refreshFromStorage();

    const { searchParams } = new URL(req.url);
    const period = searchParams.get("period") || "this_month";

    const balance = db.getFinancialBalance(period);
    const expenses = db.getExpenses({ period });

    const rows: string[] = [];
    rows.push(`BALANCE FINANCIERO & GASTOS OPERATIVOS - BRAVIO WESTERN`);
    rows.push(`Periodo,${csvEscape(balance.periodLabel)}`);
    rows.push(`Fecha de generacion,${csvEscape(new Date().toLocaleString("es-MX"))}`);
    rows.push("");
    rows.push("RESUMEN ESTADO DE RESULTADOS");
    rows.push("Concepto,Monto MXN");
    rows.push(`Ingresos Tienda Online (Confirmados),${balance.onlineRevenue}`);
    rows.push(`Ingresos Consignacion (Liquidados),${balance.consignmentRevenue}`);
    rows.push(`INGRESOS TOTALES,${balance.totalRevenue}`);
    rows.push(`Gastos Fijos,${balance.fixedExpenses}`);
    rows.push(`Gastos Variables,${balance.variableExpenses}`);
    rows.push(`GASTOS TOTALES,${balance.totalExpenses}`);
    rows.push(`UTILIDAD NETA / BALANCE,${balance.netProfit}`);
    rows.push(`Margen Neto (%),${balance.netMarginPercent}%`);
    rows.push(`Gastos Deducibles (con factura),${balance.deductibleExpenses}`);
    rows.push(
      `ROAS Real (Ingresos / Publicidad),${balance.realRoas !== null ? `${balance.realRoas}x` : "N/A"}`
    );
    rows.push("");
    rows.push("DESGLOSE DE GASTOS POR CATEGORIA");
    rows.push("Categoria,Movimientos,Total MXN,% del Gasto");
    for (const c of balance.byCategory) {
      rows.push(
        [
          csvEscape(CATEGORY_LABELS[c.category] || c.category),
          c.count,
          c.amount,
          `${c.sharePercent}%`,
        ].join(",")
      );
    }
    rows.push("");
    rows.push("LIBRO DE GASTOS REGISTRADOS");
    rows.push(
      "Folio,Fecha,Categoria,Concepto,Proveedor,Tipo,Metodo de Pago,Deducible,Factura/Ref,Monto MXN,Registrado Por,Notas"
    );
    for (const e of expenses) {
      rows.push(
        [
          csvEscape(e.folio),
          csvEscape(e.date),
          csvEscape(CATEGORY_LABELS[e.category] || e.category),
          csvEscape(e.concept),
          csvEscape(e.vendor),
          csvEscape(e.expenseType === "fijo" ? "Fijo" : "Variable"),
          csvEscape(e.paymentMethod),
          csvEscape(e.isDeductible ? "Si" : "No"),
          csvEscape(e.invoiceRef || ""),
          e.amount,
          csvEscape(e.createdBy),
          csvEscape(e.notes || ""),
        ].join(",")
      );
    }

    const csv = "\uFEFF" + rows.join("\n");
    const filename = `BRAVIO_Balance_Gastos_${period}_${new Date().toISOString().slice(0, 10)}.csv`;

    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("Error GET /api/admin/finance/export:", error);
    return NextResponse.json({ error: "Error exportando balance." }, { status: 500 });
  }
}
