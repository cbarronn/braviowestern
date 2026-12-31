import React from "react";
import Link from "next/link";
import { db } from "@/lib/data/mock-db";
import ModernCharts from "@/components/admin/ModernCharts";
import {
  ShoppingBag,
  ArrowRight,
  TrendingUp,
  Boxes,
  ShieldCheck,
  Store,
  Wallet,
  Users,
} from "lucide-react";
import { CruzDeHierro } from "@/components/ui/BravioLogo";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  await db.refreshFromStorage();

  const orders = db.getOrders();
  const products = db.getProducts();
  const inventory = db.getInventory();
  const customers = db.getCustomers();
  const auditLogs = db.getAuditLogs().slice(0, 5);
  const financial = db.getFinancialBalance("all");
  const reports = db.getCommercialReports();
  const consignmentRecords = db.getConsignmentRecords();
  const consignmentPartners = db.getConsignmentPartners();
  const productionOrders = db.getProductionOrders();
  const abandonedCarts = db.getAbandonedCarts();
  const returnTickets = db.getReturnTickets();

  const activeOrders = orders.filter((o) => o.status !== "cancelled");
  const totalSales = activeOrders.reduce((acc, o) => acc + o.total, 0);
  const totalStockPairs = inventory.reduce((acc, item) => acc + (item.totalPhysical || 0), 0);

  // Build real 7x4 weekly activity heatmap (visits + orders)
  const heatmap = Array.from({ length: 7 }, () => [0, 0, 0, 0]);
  const addHeatPoint = (iso?: string, weight = 1) => {
    if (!iso) return;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return;
    const dayIdx = (d.getDay() + 6) % 7;
    const hr = d.getHours();
    const slotIdx = hr < 12 ? 0 : hr < 16 ? 1 : hr < 20 ? 2 : 3;
    heatmap[dayIdx][slotIdx] += weight;
  };
  (reports.trafficAnalytics?.recentVisits || []).forEach((v: any) => addHeatPoint(v.timestamp, 1));
  activeOrders.forEach((o) => addHeatPoint(o.createdAt, 3));

  const inStockModelsCount = inventory.filter((i) => i.totalPhysical > 0).length;
  const extraAnalytics = {
    netMarginPercent: Number(financial.netMarginPercent) || 0,
    inStockModelsPercent:
      inventory.length > 0 ? Math.round((inStockModelsCount / inventory.length) * 100) : 0,
    totalProductViews: reports.productInterest?.totalProductViews || 0,
    totalAddToCarts: reports.productInterest?.totalAddToCarts || 0,
    heatmap,
    productionOrders,
    abandonedCartsCount: abandonedCarts.filter((c) => c.status === "abandoned").length,
    openTicketsCount: returnTickets.filter(
      (t) => t.status !== "completado" && t.status !== "rechazado"
    ).length,
  };

  const EXPENSE_LABELS: Record<string, string> = {
    publicidad: "Publicidad & Marketing",
    produccion: "Producción & Taller",
    mensajeria: "Mensajería & Envíos",
    sueldos: "Sueldos & Nómina",
    renta: "Renta & Local",
    servicios: "Luz, Agua & Internet",
    software: "Software & Dominio",
    impuestos: "Impuestos & Contabilidad",
    empaque: "Cajas & Empaque",
    otros: "Otros Gastos",
  };

  const consignmentSummary = {
    totalDeliveredPairs: consignmentRecords.reduce(
      (a, r) => a + (r.items || []).reduce((s, it) => s + (it.deliveredQty || 0), 0),
      0
    ),
    totalSoldPairs: consignmentRecords.reduce(
      (a, r) => a + (r.items || []).reduce((s, it) => s + (it.soldQty || 0), 0),
      0
    ),
    totalDeliveredValue: consignmentRecords.reduce(
      (a, r) => a + (r.items || []).reduce((s, it) => s + (it.deliveredQty || 0) * (it.unitPrice || 0), 0),
      0
    ),
    totalCollectedValue: consignmentRecords.reduce((a, r) => a + (r.amountPaid || 0), 0),
    activePartners: consignmentPartners.filter((p) => p.status === "active").length,
  };

  const financialSeries = (financial.monthlyEvolution || []).map((m) => ({
    month: m.ym,
    label: m.label,
    income: Number(m.totalRevenue) || 0,
    expenses: Number(m.totalExpenses) || 0,
    net: Number(m.netProfit) || 0,
  }));

  const expensesByCategory = (financial.byCategory || [])
    .filter((c) => (c.amount || 0) > 0)
    .map((c) => ({
      category: c.category,
      label: EXPENSE_LABELS[c.category] || c.category,
      total: Number(c.amount) || 0,
      share: Number(c.sharePercent) || 0,
    }));

  const topProductsInterest = (reports.productInterest?.ranking || []).map((p: any) => ({
    sku: p.sku,
    name: p.name,
    views: Number(p.views) || 0,
    addToCarts: Number(p.addToCarts) || 0,
    unitsSold: Number(p.unitsSold) || 0,
    interestScore: Number(p.interestScore) || 0,
  }));

  const trafficSummary = {
    weeklySessions: reports.trafficAnalytics?.weeklySessions || 0,
    uniqueVisitors: reports.trafficAnalytics?.uniqueVisitors || 0,
    pageViews: reports.trafficAnalytics?.pageViews || 0,
    avgDuration: reports.trafficAnalytics?.avgDuration || "0m 00s",
  };

  return (
    <div className="space-y-8 max-w-6xl font-[SpaceGrotesk]">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <CruzDeHierro size={15} color="#5E1C23" />
            <span className="text-[10px] uppercase tracking-[0.2em] text-[#849AAD] font-bold">
              Panel Comercial & Operaciones en Vivo
            </span>
          </div>
          <h1 className="font-archivo text-2xl sm:text-3xl text-[#605246] uppercase tracking-wide">
            DASHBOARD BRAVÍO
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/admin/pos"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#5E1C23] hover:bg-[#47151a] text-white text-xs font-bold uppercase tracking-wider rounded-sm shadow-xs transition-colors"
          >
            <Store size={14} /> Nueva Venta POS
          </Link>
          <Link
            href="/admin/orders"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-[#F4F7F9] border border-[#B1C7D4] text-[#605246] text-xs font-bold uppercase tracking-wider rounded-sm transition-colors"
          >
            <ShoppingBag size={14} className="text-[#5E1C23]" /> Pedidos ({orders.length})
          </Link>
        </div>
      </div>

      {/* KPI Stats Grid — Ventas como prioridad */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white border-l-4 border-l-[#5E1C23] border border-[#B1C7D4]/60 p-5 rounded shadow-xs">
          <div className="flex items-center justify-between text-[#849AAD] mb-1.5">
            <span className="text-[11px] uppercase font-bold tracking-wider">Ventas Generadas</span>
            <TrendingUp className="w-4 h-4 text-[#5E1C23]" />
          </div>
          <div className="font-archivo text-2xl sm:text-3xl text-[#5E1C23]">
            ${totalSales.toLocaleString("es-MX")}
          </div>
          <div className="text-[11px] text-[#849AAD] mt-1">
            {activeOrders.length} pedidos activos · Ticket prom. $
            {activeOrders.length > 0 ? Math.round(totalSales / activeOrders.length).toLocaleString("es-MX") : 0}
          </div>
        </div>

        <div className="bg-white border border-[#B1C7D4]/60 p-5 rounded shadow-xs">
          <div className="flex items-center justify-between text-[#849AAD] mb-1.5">
            <span className="text-[11px] uppercase font-bold tracking-wider">Utilidad Neta (P&L)</span>
            <Wallet className="w-4 h-4 text-emerald-700" />
          </div>
          <div
            className={`font-archivo text-2xl sm:text-3xl ${
              (financial.netProfit || 0) >= 0 ? "text-emerald-700" : "text-red-700"
            }`}
          >
            ${Math.round(financial.netProfit || 0).toLocaleString("es-MX")}
          </div>
          <div className="text-[11px] text-[#849AAD] mt-1">
            Gastos: ${Math.round(financial.totalExpenses || 0).toLocaleString("es-MX")} MXN
          </div>
        </div>

        <div className="bg-white border border-[#B1C7D4]/60 p-5 rounded shadow-xs">
          <div className="flex items-center justify-between text-[#849AAD] mb-1.5">
            <span className="text-[11px] uppercase font-bold tracking-wider">Inventario Físico</span>
            <Boxes className="w-4 h-4 text-[#5E1C23]" />
          </div>
          <div className="font-archivo text-2xl sm:text-3xl text-[#605246]">
            {totalStockPairs.toLocaleString("es-MX")}
          </div>
          <div className="text-[11px] text-[#849AAD] mt-1">
            Pares en {products.length} modelos activos
          </div>
        </div>

        <div className="bg-white border border-[#B1C7D4]/60 p-5 rounded shadow-xs">
          <div className="flex items-center justify-between text-[#849AAD] mb-1.5">
            <span className="text-[11px] uppercase font-bold tracking-wider">Clientes & Tráfico</span>
            <Users className="w-4 h-4 text-[#5E1C23]" />
          </div>
          <div className="font-archivo text-2xl sm:text-3xl text-[#605246]">{customers.length}</div>
          <div className="text-[11px] text-[#849AAD] mt-1">
            {trafficSummary.uniqueVisitors} visitantes · {trafficSummary.pageViews} vistas web
          </div>
        </div>
      </div>

      {/* 11 Executive Real-Time Operational Charts */}
      <ModernCharts
        orders={orders}
        inventory={inventory}
        financialSeries={financialSeries}
        expensesByCategory={expensesByCategory}
        topProductsInterest={topProductsInterest}
        consignmentSummary={consignmentSummary}
        trafficSummary={trafficSummary}
        extra={extraAnalytics}
      />

      {/* Quick Action Navigation Cards — Ventas primero */}
      <div>
        <h3 className="font-archivo text-sm uppercase tracking-wider text-[#605246] mb-3">
          Accesos Rápidos de Operación
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            href="/admin/pos"
            className="group bg-white hover:border-[#5E1C23] border border-[#B1C7D4]/60 p-4 rounded transition-all flex flex-col justify-between shadow-xs"
          >
            <div>
              <Store className="w-5 h-5 text-[#5E1C23] mb-2" />
              <h4 className="font-archivo text-xs text-[#605246] uppercase tracking-wider">
                Venta Directa (POS)
              </h4>
              <p className="text-[11px] text-[#849AAD] mt-1">
                Mostrador, cotizaciones PDF y WhatsApp en 1 clic.
              </p>
            </div>
            <div className="mt-3 pt-2.5 border-t border-[#B1C7D4]/30 flex items-center justify-between text-[11px] font-bold text-[#5E1C23]">
              <span>Abrir POS</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            href="/admin/orders"
            className="group bg-white hover:border-[#5E1C23] border border-[#B1C7D4]/60 p-4 rounded transition-all flex flex-col justify-between shadow-xs"
          >
            <div>
              <TrendingUp className="w-5 h-5 text-[#5E1C23] mb-2" />
              <h4 className="font-archivo text-xs text-[#605246] uppercase tracking-wider">
                Pedidos & Envíos
              </h4>
              <p className="text-[11px] text-[#849AAD] mt-1">
                Compras en línea, comprobantes SPEI y guías.
              </p>
            </div>
            <div className="mt-3 pt-2.5 border-t border-[#B1C7D4]/30 flex items-center justify-between text-[11px] font-bold text-[#5E1C23]">
              <span>Revisar Órdenes</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            href="/admin/products"
            className="group bg-white hover:border-[#5E1C23] border border-[#B1C7D4]/60 p-4 rounded transition-all flex flex-col justify-between shadow-xs"
          >
            <div>
              <ShoppingBag className="w-5 h-5 text-[#5E1C23] mb-2" />
              <h4 className="font-archivo text-xs text-[#605246] uppercase tracking-wider">
                Catálogo de Modelos
              </h4>
              <p className="text-[11px] text-[#849AAD] mt-1">
                Búsqueda al teclear, precios masivos y fotos.
              </p>
            </div>
            <div className="mt-3 pt-2.5 border-t border-[#B1C7D4]/30 flex items-center justify-between text-[11px] font-bold text-[#5E1C23]">
              <span>Gestionar Catálogo</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>

          <Link
            href="/admin/inventory"
            className="group bg-white hover:border-[#5E1C23] border border-[#B1C7D4]/60 p-4 rounded transition-all flex flex-col justify-between shadow-xs"
          >
            <div>
              <Boxes className="w-5 h-5 text-[#5E1C23] mb-2" />
              <h4 className="font-archivo text-xs text-[#605246] uppercase tracking-wider">
                Inventario & Kárdex
              </h4>
              <p className="text-[11px] text-[#849AAD] mt-1">
                Existencias por talla y entradas de taller.
              </p>
            </div>
            <div className="mt-3 pt-2.5 border-t border-[#B1C7D4]/30 flex items-center justify-between text-[11px] font-bold text-[#5E1C23]">
              <span>Ver Almacén</span>
              <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
            </div>
          </Link>
        </div>
      </div>

      {/* Audit & Activity */}
      <div className="bg-white border border-[#B1C7D4]/60 p-5 rounded shadow-xs">
        <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-[#B1C7D4]/30">
          <div className="flex items-center gap-2">
            <ShieldCheck size={16} className="text-[#5E1C23]" />
            <h3 className="font-archivo text-xs uppercase text-[#605246]">
              Actividad Reciente de Auditoría
            </h3>
          </div>
          <Link href="/admin/audit" className="text-[11px] text-[#5E1C23] font-bold hover:underline">
            Ver registro completo →
          </Link>
        </div>

        <div className="divide-y divide-[#B1C7D4]/20 text-xs">
          {auditLogs.map((log) => (
            <div key={log.id} className="py-2 flex items-center justify-between gap-2">
              <div className="truncate">
                <span className="font-bold text-[#605246]">{log.action}</span>
                <span className="text-[#849AAD] ml-2">por {log.userEmail || log.user}</span>
              </div>
              <span className="text-[#849AAD] text-[10px] font-mono flex-shrink-0">
                {new Date(log.timestamp).toLocaleTimeString("es-MX")}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
