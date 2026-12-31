import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { db } from "@/lib/data/mock-db";
import { sendEmail } from "@/lib/email/send";

export const dynamic = "force-dynamic";

function buildDigestData() {
  const balance = db.getFinancialBalance("last_30_days");
  const reports = db.getCommercialReports();
  const inventory = db.getInventory();
  const consignments = db.getConsignmentRecords();
  const abandoned = db.getAbandonedCarts().filter((c) => c.status !== "recovered");
  const openReturns = db.getReturnTickets().filter(
    (t) => t.status !== "completado" && t.status !== "rechazado"
  );
  const activeProduction = db.getProductionOrders().filter(
    (o) => o.stage !== "terminado" && o.stage !== "cancelado"
  );

  // Critical low-stock sizes (<= 2)
  const lowStockItems: { sku: string; name: string; size: string; available: number }[] = [];
  for (const rec of inventory) {
    for (const [size, info] of Object.entries(rec.sizes)) {
      if (info.available <= 2) {
        lowStockItems.push({
          sku: rec.sku,
          name: rec.productName,
          size,
          available: info.available,
        });
      }
    }
  }

  // Upcoming or overdue consignments (next 7 days)
  const cutoff = Date.now() + 7 * 86400000;
  const dueConsignments = consignments
    .filter((c) => c.status !== "liquidado" && c.status !== "devuelto")
    .filter((c) => new Date(c.dueDate).getTime() <= cutoff)
    .map((c) => ({
      folio: c.folio,
      partnerName: c.partnerName,
      dueDate: c.dueDate,
      status: c.status,
    }));

  const topInterest = (reports.productInterest?.ranking || []).slice(0, 3);

  return {
    generatedAt: new Date().toISOString(),
    balance,
    traffic: {
      pageViews: reports.trafficAnalytics.pageViews,
      uniqueVisitors: reports.trafficAnalytics.uniqueVisitors,
      avgDuration: reports.trafficAnalytics.avgDuration,
    },
    lowStockCount: lowStockItems.length,
    lowStockTop: lowStockItems.slice(0, 10),
    dueConsignments,
    abandonedCount: abandoned.length,
    abandonedValue: abandoned.reduce((s, c) => s + (c.total || 0), 0),
    openReturnsCount: openReturns.length,
    activeProductionCount: activeProduction.length,
    topInterest,
  };
}

function renderDigestHtml(d: ReturnType<typeof buildDigestData>): string {
  const fmt = (n: number) => `$${Math.round(n || 0).toLocaleString("es-MX")}`;
  const lowStockRows =
    d.lowStockTop.length === 0
      ? `<li>Sin alertas críticas de inventario.</li>`
      : d.lowStockTop
          .map(
            (i) =>
              `<li><strong>${i.sku}</strong> (${i.name}) · Talla <strong>${i.size}</strong> → <span style="color:${i.available === 0 ? "#dc2626" : "#b45309"};font-weight:bold;">${i.available} pares</span></li>`
          )
          .join("");

  const topInterestRows =
    d.topInterest.length === 0
      ? `<li>Sin visitas a fichas de producto registradas todavía.</li>`
      : d.topInterest
          .map(
            (p: any, idx: number) =>
              `<li>#${idx + 1} <strong>${p.name}</strong> (${p.sku}) — ${p.views} vistas · ${p.addToCarts} carrito</li>`
          )
          .join("");

  return `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #B1C7D4;padding:32px;color:#605246;font-size:13px;line-height:1.6;">
      <div style="border-bottom:2px solid #5E1C23;padding-bottom:14px;margin-bottom:20px;">
        <div style="font-size:10px;letter-spacing:2px;color:#849AAD;text-transform:uppercase;font-weight:bold;">BRAVÍO WESTERN · DIRECCIÓN GENERAL</div>
        <h1 style="margin:4px 0 0 0;font-size:20px;color:#5E1C23;text-transform:uppercase;">Resumen Ejecutivo Semanal</h1>
        <div style="font-size:11px;color:#849AAD;">Corte: ${new Date(d.generatedAt).toLocaleString("es-MX")}</div>
      </div>

      <table width="100%" cellpadding="8" cellspacing="0" style="border-collapse:collapse;margin-bottom:20px;">
        <tr>
          <td style="background:#F8FAFB;border:1px solid #B1C7D4;text-align:center;">
            <div style="font-size:10px;color:#849AAD;text-transform:uppercase;">Ingresos (30d)</div>
            <div style="font-size:18px;font-weight:bold;color:#047857;">${fmt(d.balance.totalRevenue)}</div>
          </td>
          <td style="background:#F8FAFB;border:1px solid #B1C7D4;text-align:center;">
            <div style="font-size:10px;color:#849AAD;text-transform:uppercase;">Gastos (30d)</div>
            <div style="font-size:18px;font-weight:bold;color:#be123c;">${fmt(d.balance.totalExpenses)}</div>
          </td>
          <td style="background:#F8FAFB;border:1px solid #B1C7D4;text-align:center;">
            <div style="font-size:10px;color:#849AAD;text-transform:uppercase;">Balance Neto</div>
            <div style="font-size:18px;font-weight:bold;color:${d.balance.netProfit >= 0 ? "#047857" : "#be123c"};">${fmt(d.balance.netProfit)}</div>
          </td>
        </tr>
      </table>

      <h3 style="color:#5E1C23;text-transform:uppercase;font-size:12px;margin-bottom:6px;">1. Operación & Pendientes</h3>
      <ul style="margin-top:0;">
        <li>Tráfico acumulado: <strong>${d.traffic.pageViews}</strong> vistas · <strong>${d.traffic.uniqueVisitors}</strong> visitantes únicos · Permanencia: <strong>${d.traffic.avgDuration}</strong></li>
        <li>Carritos abandonados recuperables: <strong>${d.abandonedCount}</strong> (${fmt(d.abandonedValue)} MXN)</li>
        <li>Órdenes de producción activas en taller: <strong>${d.activeProductionCount}</strong></li>
        <li>Tickets abiertos de cambio/garantía: <strong>${d.openReturnsCount}</strong></li>
        <li>Consignaciones próximas a corte (7 días): <strong>${d.dueConsignments.length}</strong></li>
      </ul>

      <h3 style="color:#5E1C23;text-transform:uppercase;font-size:12px;margin-bottom:6px;">2. Top 3 Modelos Más Deseados</h3>
      <ul style="margin-top:0;">${topInterestRows}</ul>

      <h3 style="color:#5E1C23;text-transform:uppercase;font-size:12px;margin-bottom:6px;">3. Alertas de Stock Bajo / Agotado (${d.lowStockCount} tallas)</h3>
      <ul style="margin-top:0;">${lowStockRows}</ul>

      <div style="text-align:center;margin-top:24px;">
        <a href="https://www.braviowestern.com.mx/admin" style="display:inline-block;background:#5E1C23;color:#ffffff;text-decoration:none;padding:10px 22px;font-weight:bold;font-size:11px;text-transform:uppercase;letter-spacing:1px;">Abrir Panel BRAVÍO Control</a>
      </div>
    </div>
  `;
}

export async function GET(req: NextRequest) {
  try {
    // Allow either authenticated admin (preview) or Vercel Cron with CRON_SECRET
    const authHeader = req.headers.get("authorization");
    const isCron =
      Boolean(process.env.CRON_SECRET) && authHeader === `Bearer ${process.env.CRON_SECRET}`;
    const session = isCron ? null : await getAdminSession();
    if (!isCron && !session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    await db.refreshFromStorage(true);
    await db.refreshUsersFromCloud();
    const digest = buildDigestData();

    if (isCron) {
      const recipients = db
        .getAdminUsers()
        .filter((u) => u.isActive && u.role === "superadmin")
        .map((u) => u.email);
      let sent = 0;
      for (const to of recipients) {
        const res = await sendEmail({
          from: "BRAVÍO Control <hola@braviowestern.com.mx>",
          to,
          subject: `Resumen Semanal Directivo BRAVÍO · ${new Date().toLocaleDateString("es-MX")}`,
          html: renderDigestHtml(digest),
        });
        if (res?.success) sent++;
      }
      return NextResponse.json({ success: true, cron: true, sent, recipients });
    }

    return NextResponse.json({
      success: true,
      digest,
      recipients: db
        .getAdminUsers()
        .filter((u) => u.isActive)
        .map((u) => ({ name: u.name, email: u.email, role: u.role })),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Error generando resumen." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

    await db.refreshFromStorage(true);
    await db.refreshUsersFromCloud();
    const body = await req.json().catch(() => ({}));
    const targetEmails: string[] =
      Array.isArray(body.emails) && body.emails.length > 0
        ? body.emails
        : db
            .getAdminUsers()
            .filter((u) => u.isActive && u.role === "superadmin")
            .map((u) => u.email);

    const digest = buildDigestData();
    const html = renderDigestHtml(digest);
    let sent = 0;
    for (const to of targetEmails) {
      const res = await sendEmail({
        from: "BRAVÍO Control <hola@braviowestern.com.mx>",
        to,
        subject: `Resumen Semanal Directivo BRAVÍO · ${new Date().toLocaleDateString("es-MX")}`,
        html,
      });
      if (res?.success) sent++;
    }

    return NextResponse.json({ success: true, sent, total: targetEmails.length });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Error enviando resumen." }, { status: 500 });
  }
}
