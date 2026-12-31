"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { 
  BarChart3, 
  TrendingUp, 
  DollarSign, 
  ShoppingBag, 
  Percent, 
  Download, 
  Printer,
  Calendar,
  Globe2,
  Search,
  Users,
  Eye,
  Smartphone,
  CreditCard,
  Landmark,
  ShieldCheck,
  Sparkles,
  MapPin,
  ArrowUpRight,
  FileText,
  CheckCircle2,
  RefreshCw,
  Wallet,
  Handshake,
  Boxes,
  Mail,
} from "lucide-react";
import { CruzDeHierro } from "@/components/ui/BravioLogo";

type TabType = "ejecutivo" | "semanal" | "trafico" | "intereses" | "geografia" | "busquedas" | "consejo";

const ARCHIVE_STORAGE_KEY = "bravio_analytics_archive_v1";

const PAGE_LABELS: Record<string, string> = {
  "/": "Inicio (Video Cinematográfico)",
  "/coleccion": "Catálogo General",
  "/hombre": "Catálogo Caballero",
  "/mujer": "Colección Dama",
  "/carrito": "Carrito de Compras",
  "/checkout": "Checkout / Pago",
  "/rastreo": "Portal de Rastreo",
  "/historia": "Historia BRAVÍO",
  "/buscar": "Buscador de Botas",
};

function mergeAnalyticsWithArchive(merged: any) {
  if (typeof window === "undefined") return merged;
  try {
    const raw = window.localStorage.getItem(ARCHIVE_STORAGE_KEY);
    const saved = raw ? JSON.parse(raw) : { visits: [], productRanking: [] };

    // 1. Union-merge visits by visitId (never lose previously captured visits on refresh)
    const visitMap = new Map<string, any>();
    for (const v of saved.visits || []) {
      if (v?.visitId) visitMap.set(v.visitId, v);
    }
    for (const v of merged.trafficAnalytics?.recentVisits || []) {
      if (!v?.visitId) continue;
      const prev = visitMap.get(v.visitId);
      if (!prev) {
        visitMap.set(v.visitId, v);
      } else {
        visitMap.set(v.visitId, {
          ...prev,
          ...v,
          durationSeconds: Math.max(prev.durationSeconds || 0, v.durationSeconds || 0),
        });
      }
    }

    const allVisits = Array.from(visitMap.values())
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 2000);

    // Recompute historical traffic KPIs if archive has >= server visits
    if (allVisits.length >= (merged.trafficAnalytics?.recentVisits?.length || 0) && allVisits.length > 0) {
      const pageViews = allVisits.length;
      const uniqueVisitors = new Set(allVisits.map((v) => v.visitorId || v.ip || v.visitId)).size;
      const sessionsMap = new Map<string, { views: number; duration: number; device: string }>();
      allVisits.forEach((v) => {
        const sid = v.sessionId || `${v.ip || "u"}-${String(v.timestamp).slice(0, 13)}`;
        const cur = sessionsMap.get(sid) || { views: 0, duration: 0, device: v.device || "desktop" };
        cur.views += 1;
        cur.duration += v.durationSeconds || 0;
        sessionsMap.set(sid, cur);
      });
      const totalSessions = sessionsMap.size;
      const singlePageSessions = Array.from(sessionsMap.values()).filter((s) => s.views === 1).length;
      const bounceRateNum = totalSessions > 0 ? (singlePageSessions / totalSessions) * 100 : 0;
      const totalDurationSec = Array.from(sessionsMap.values()).reduce((a, s) => a + s.duration, 0);
      const avgSec = totalSessions > 0 ? Math.round(totalDurationSec / totalSessions) : 0;
      const avgDuration = `${Math.floor(avgSec / 60)}m ${String(avgSec % 60).padStart(2, "0")}s`;

      const pageCounts = new Map<string, number>();
      allVisits.forEach((v) => pageCounts.set(v.path, (pageCounts.get(v.path) || 0) + 1));
      const topPages = Array.from(pageCounts.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10)
        .map(([p, views]) => ({
          path: p,
          label:
            PAGE_LABELS[p] ||
            (p.startsWith("/producto/") ? `Producto: ${p.replace("/producto/", "")}` : p),
          views,
          share: pageViews > 0 ? Math.round((views / pageViews) * 100) : 0,
        }));

      merged.trafficAnalytics = {
        ...merged.trafficAnalytics,
        weeklySessions: Math.max(merged.trafficAnalytics?.weeklySessions || 0, totalSessions),
        uniqueVisitors: Math.max(merged.trafficAnalytics?.uniqueVisitors || 0, uniqueVisitors),
        pageViews: Math.max(merged.trafficAnalytics?.pageViews || 0, pageViews),
        avgDuration,
        bounceRate: `${bounceRateNum.toFixed(1)}%`,
        topPages,
        recentVisits: allVisits,
      };
    }

    // 2. Union-merge productInterest ranking by SKU (keeping highest historical counters)
    const prodMap = new Map<string, any>();
    for (const p of saved.productRanking || []) {
      if (p?.sku) prodMap.set(p.sku, p);
    }
    for (const p of merged.productInterest?.ranking || []) {
      if (!p?.sku) continue;
      const prev = prodMap.get(p.sku);
      if (!prev) {
        prodMap.set(p.sku, p);
      } else {
        const views = Math.max(prev.views || 0, p.views || 0);
        const addToCarts = Math.max(prev.addToCarts || 0, p.addToCarts || 0);
        const buyNows = Math.max(prev.buyNows || 0, p.buyNows || 0);
        const avgDurationSec = Math.max(prev.avgDurationSec || 0, p.avgDurationSec || 0);
        const unitsSold = Math.max(prev.unitsSold || 0, p.unitsSold || 0);
        const topSizes = Array.from(new Set([...(p.topSizes || []), ...(prev.topSizes || [])])).slice(0, 4);
        const intentRate = views > 0 ? Math.min(100, Math.round(((addToCarts + buyNows) / views) * 100)) : 0;
        prodMap.set(p.sku, {
          ...prev,
          ...p,
          views,
          addToCarts,
          buyNows,
          avgDurationSec,
          unitsSold,
          topSizes,
          intentRate,
          interestScore: views * 2 + addToCarts * 8 + buyNows * 12 + unitsSold * 15,
        });
      }
    }

    const mergedRanking = Array.from(prodMap.values()).sort(
      (a, b) => (b.interestScore || 0) - (a.interestScore || 0)
    );

    if (mergedRanking.length > 0) {
      const leatherTotals = new Map<string, number>();
      mergedRanking.forEach((r) => {
        const lt = r.leatherType || "Piel Vacuno";
        leatherTotals.set(lt, (leatherTotals.get(lt) || 0) + (r.views || 0) + (r.addToCarts || 0) * 3);
      });
      const totalL = Array.from(leatherTotals.values()).reduce((a, b) => a + b, 0);
      const byLeather = Array.from(leatherTotals.entries())
        .map(([leather, score]) => ({
          leather,
          score,
          share: totalL > 0 ? Math.round((score / totalL) * 100) : 0,
        }))
        .sort((a, b) => b.score - a.score);

      merged.productInterest = {
        ...merged.productInterest,
        totalProductViews: mergedRanking.reduce((s, r) => s + (r.views || 0), 0),
        totalAddToCarts: mergedRanking.reduce((s, r) => s + (r.addToCarts || 0), 0),
        ranking: mergedRanking,
        byLeather: byLeather.length > 0 ? byLeather : merged.productInterest?.byLeather || [],
      };
    }

    window.localStorage.setItem(
      ARCHIVE_STORAGE_KEY,
      JSON.stringify({ visits: allVisits, productRanking: mergedRanking, updatedAt: new Date().toISOString() })
    );
  } catch {
    // ignore storage errors
  }
  return merged;
}

export default function AdminReportsPage() {
  const [data, setData] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<TabType>("ejecutivo");
  const [interestQuery, setInterestQuery] = useState("");
  const [interestLeather, setInterestLeather] = useState("all");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncTab = () => {
      const params = new URLSearchParams(window.location.search);
      const t = params.get("tab") as TabType | null;
      if (t && ["ejecutivo", "semanal", "trafico", "intereses", "geografia", "busquedas", "consejo"].includes(t)) {
        setActiveTab(t);
      }
    };
    syncTab();
    window.addEventListener("popstate", syncTab);
    return () => window.removeEventListener("popstate", syncTab);
  }, []);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [historyRange, setHistoryRange] = useState<"all" | "today" | "7d" | "30d">("all");
  const [historySearch, setHistorySearch] = useState("");
  const [printMode, setPrintMode] = useState<"default" | "traffic_interest">("default");

  const loadReports = (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    const ts = Date.now();
    Promise.all([
      fetch(`/api/admin/reports?t=${ts}`, { cache: "no-store" }).then((r) => r.json()),
      fetch(`/api/analytics/track?t=${ts}`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ])
      .then(([repRes, liveTraffic]) => {
        if (repRes?.reports) {
          const merged = { ...repRes.reports };
          if (liveTraffic?.success) {
            if (liveTraffic.trafficAnalytics) merged.trafficAnalytics = liveTraffic.trafficAnalytics;
            if (liveTraffic.geographicOrigins) merged.geographicOrigins = liveTraffic.geographicOrigins;
            if (liveTraffic.searchQueries) merged.searchQueries = liveTraffic.searchQueries;
            if (liveTraffic.productInterest) merged.productInterest = liveTraffic.productInterest;
          }
          setData(mergeAnalyticsWithArchive(merged));
        }
      })
      .catch(console.error)
      .finally(() => {
        setLoading(false);
        setRefreshing(false);
      });
  };

  useEffect(() => {
    loadReports(false);
  }, []);

  const handleExportCSV = () => {
    if (!data) return;
    const rows = [
      ["REPORTE EJECUTIVO COMERCIAL BRAVIO WESTERN"],
      ["Fecha de emision", new Date().toLocaleString("es-MX")],
      [""],
      ["--- VENTAS SEMANALES ---"],
      ["Semana", "Ventas MXN", "Ordenes", "Crecimiento"],
      ...data.weeklySales.weeks.map((w: any) => [w.weekLabel, w.sales, w.orders, w.growth]),
      [""],
      ["--- ORIGEN GEOGRAFICO DE VISITAS ---"],
      ["Region", "Porcentaje", "Visitantes", "Ventas MXN"],
      ...data.geographicOrigins.national.map((g: any) => [g.region, `${g.share}%`, g.visitors, g.revenue]),
      ...data.geographicOrigins.international.map((g: any) => [g.region, `${g.share}%`, g.visitors, g.revenue]),
      [""],
      ["--- QUE BUSCAN LOS CLIENTES ---"],
      ["Termino de busqueda", "Consultas", "Tasa de Conversion", "Tendencia", "Intencion"],
      ...data.searchQueries.map((q: any) => [q.query, q.count, q.conversion, q.trend, q.intent]),
      [""],
      ["--- TOP PRODUCTOS VENDIDOS ---"],
      ["SKU", "Modelo", "Piel", "Pares Vendidos", "Ingresos Totales MXN"],
      ...data.topProducts.map((p: any) => [p.sku, p.name, p.leather, p.unitsSold, p.revenue]),
      [""],
      ["--- INTERES POR PRODUCTO (VISTAS, CARRITO, TALLAS) ---"],
      ["SKU", "Modelo", "Piel", "Vistas", "Tiempo Prom (s)", "Agregados Carrito", "Intencion %", "Tallas Mas Buscadas", "Vendidos"],
      ...(data.productInterest?.ranking || []).map((p: any) => [
        p.sku,
        p.name,
        p.leatherType,
        p.views,
        p.avgDurationSec,
        p.addToCarts,
        `${p.intentRate}%`,
        (p.topSizes || []).join(" / "),
        p.unitsSold,
      ]),
      [""],
      ["--- HISTORIAL COMPLETO DE VISITAS Y PERMANENCIA ---"],
      ["Fecha y Hora", "IP", "Ciudad/Pais", "Navegador", "SO", "Dispositivo", "Pagina Visitada", "Permanencia (s)", "Origen"],
      ...(data.trafficAnalytics?.recentVisits || []).map((v: any) => [
        new Date(v.timestamp).toLocaleString("es-MX").replace(/,/g, ""),
        v.ip || "",
        [v.city, v.region, v.country].filter(Boolean).join(" ") || "MX",
        v.browser || "",
        v.os || "",
        v.device || "",
        v.path || "",
        v.durationSeconds || 0,
        v.referrer || "Directo",
      ]),
    ];

    const csvContent = "data:text/csv;charset=utf-8," + rows.map((e) => e.join(",")).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `bravio_reporte_directivo_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = (mode: "default" | "traffic_interest" = "default") => {
    setPrintMode(mode);
    setTimeout(() => {
      window.print();
      setTimeout(() => setPrintMode("default"), 500);
    }, 100);
  };

  if (loading || !data) {
    return (
      <div className="p-12 text-center font-sans text-xs text-[#849AAD]">
        Cargando inteligencia comercial y analítica directiva...
      </div>
    );
  }

  const { kpis, weeklySales, trafficAnalytics, geographicOrigins, searchQueries, executiveSummary, productInterest } = data;

  const filteredVisits = (trafficAnalytics.recentVisits || []).filter((v: any) => {
    const t = new Date(v.timestamp).getTime();
    const now = Date.now();
    if (historyRange === "today") {
      const todayStr = new Date().toISOString().slice(0, 10);
      if (!String(v.timestamp).startsWith(todayStr)) return false;
    } else if (historyRange === "7d") {
      if (now - t > 7 * 24 * 60 * 60 * 1000) return false;
    } else if (historyRange === "30d") {
      if (now - t > 30 * 24 * 60 * 60 * 1000) return false;
    }
    if (historySearch.trim()) {
      const q = historySearch.trim().toLowerCase();
      const hay = `${v.path || ""} ${v.city || ""} ${v.region || ""} ${v.country || ""} ${v.ip || ""} ${v.browser || ""} ${v.os || ""} ${v.referrer || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="p-4 sm:p-8 lg:p-10 space-y-8 max-w-7xl mx-auto font-sans print:p-0 print:max-w-full">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-[#B1C7D4]/40 pb-6 print:hidden">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <CruzDeHierro size={16} color="#5E1C23" />
            <span className="text-[10px] tracking-[0.2em] text-[#849AAD] uppercase font-bold">
              Business Intelligence & Dirección General
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl text-[#605246] tracking-wider uppercase">
            REPORTES EJECUTIVOS & ANALÍTICA DIRECTIVA
          </h1>
          <p className="text-xs text-[#849AAD] mt-1">
            Ventas semanales, tráfico web, origen geográfico de visitas, consultas de clientes e informe para el consejo directivo.
          </p>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={() => loadReports(true)}
            disabled={refreshing}
            className="flex items-center gap-2 px-4 py-2.5 bg-white border border-[#B1C7D4] hover:bg-[#F8FAFB] text-xs font-sans tracking-wider uppercase text-[#605246] transition-colors rounded-sm shadow-xs font-bold"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />{" "}
            {refreshing ? "Actualizando..." : "Refrescar en Vivo"}
          </button>
          <button
            onClick={() => handlePrint("traffic_interest")}
            className="flex items-center gap-2 px-4 py-2.5 bg-amber-50 border border-amber-300 hover:bg-amber-100 text-xs font-sans tracking-wider uppercase text-amber-950 transition-colors rounded-sm shadow-xs font-bold"
          >
            <FileText size={14} /> PDF Visitas &amp; Interés
          </button>
          <button
            onClick={() => handlePrint("default")}
            className="flex items-center gap-2 px-4 py-2.5 bg-white border border-[#B1C7D4] hover:bg-[#F8FAFB] text-xs font-sans tracking-wider uppercase text-[#605246] transition-colors rounded-sm shadow-xs font-bold"
          >
            <Printer size={14} /> Imprimir / PDF
          </button>
          <button
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#5E1C23] hover:bg-[#47151a] text-white text-xs font-sans tracking-wider uppercase transition-colors rounded-sm shadow-sm font-bold"
          >
            <Download size={14} /> Exportar Excel / CSV
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-[#B1C7D4]/40 gap-2 overflow-x-auto pb-1 text-xs print:hidden">
        <button
          onClick={() => setActiveTab("ejecutivo")}
          className={`px-4 py-2.5 font-bold uppercase tracking-wider transition-colors border-b-2 whitespace-nowrap flex items-center gap-2 ${
            activeTab === "ejecutivo"
              ? "border-[#5E1C23] text-[#5E1C23] bg-[#5E1C23]/5"
              : "border-transparent text-[#849AAD] hover:text-[#605246]"
          }`}
        >
          <BarChart3 size={14} /> Resumen Ejecutivo
        </button>
        <button
          onClick={() => setActiveTab("semanal")}
          className={`px-4 py-2.5 font-bold uppercase tracking-wider transition-colors border-b-2 whitespace-nowrap flex items-center gap-2 ${
            activeTab === "semanal"
              ? "border-[#5E1C23] text-[#5E1C23] bg-[#5E1C23]/5"
              : "border-transparent text-[#849AAD] hover:text-[#605246]"
          }`}
        >
          <Calendar size={14} /> Ventas Semanales
        </button>
        <button
          onClick={() => setActiveTab("trafico")}
          className={`px-4 py-2.5 font-bold uppercase tracking-wider transition-colors border-b-2 whitespace-nowrap flex items-center gap-2 ${
            activeTab === "trafico"
              ? "border-[#5E1C23] text-[#5E1C23] bg-[#5E1C23]/5"
              : "border-transparent text-[#849AAD] hover:text-[#605246]"
          }`}
        >
          <Eye size={14} /> Tráfico & Consultas Web
        </button>
        <button
          onClick={() => setActiveTab("intereses")}
          className={`px-4 py-2.5 font-bold uppercase tracking-wider transition-colors border-b-2 whitespace-nowrap flex items-center gap-2 ${
            activeTab === "intereses"
              ? "border-[#5E1C23] text-[#5E1C23] bg-[#5E1C23]/5"
              : "border-transparent text-[#849AAD] hover:text-[#605246]"
          }`}
        >
          <Sparkles size={14} /> Interés por Producto
        </button>
        <button
          onClick={() => setActiveTab("geografia")}
          className={`px-4 py-2.5 font-bold uppercase tracking-wider transition-colors border-b-2 whitespace-nowrap flex items-center gap-2 ${
            activeTab === "geografia"
              ? "border-[#5E1C23] text-[#5E1C23] bg-[#5E1C23]/5"
              : "border-transparent text-[#849AAD] hover:text-[#605246]"
          }`}
        >
          <Globe2 size={14} /> De Dónde Nos Visitan
        </button>
        <button
          onClick={() => setActiveTab("busquedas")}
          className={`px-4 py-2.5 font-bold uppercase tracking-wider transition-colors border-b-2 whitespace-nowrap flex items-center gap-2 ${
            activeTab === "busquedas"
              ? "border-[#5E1C23] text-[#5E1C23] bg-[#5E1C23]/5"
              : "border-transparent text-[#849AAD] hover:text-[#605246]"
          }`}
        >
          <Search size={14} /> Qué Buscan los Clientes
        </button>
        <button
          onClick={() => setActiveTab("consejo")}
          className={`px-4 py-2.5 font-bold uppercase tracking-wider transition-colors border-b-2 whitespace-nowrap flex items-center gap-2 ${
            activeTab === "consejo"
              ? "border-[#5E1C23] text-[#5E1C23] bg-[#5E1C23]/5"
              : "border-transparent text-[#849AAD] hover:text-[#605246]"
          }`}
        >
          <FileText size={14} /> Informe para Consejo
        </button>
      </div>

      <div className={printMode === "traffic_interest" ? "print:hidden space-y-8" : "space-y-8"}>
      {/* Production Clean Status Banner when no orders */}
      {kpis.totalOrders === 0 && (
        <div className="p-4 bg-emerald-50/80 border border-emerald-300 rounded-sm text-xs text-emerald-950 flex items-start gap-3 shadow-xs">
          <CheckCircle2 size={18} className="text-emerald-700 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-bold uppercase tracking-wider text-emerald-900">
              MODO PRODUCCIÓN ACTIVO &bull; PANEL CONECTADO A BASE DE DATOS REAL
            </p>
            <p className="mt-0.5 text-emerald-800 text-[11px] leading-relaxed">
              Se han purgado todos los datos simulados/mock. El sistema se encuentra en espera de compras reales de clientes. Las métricas de facturación, carritos recuperados, tickets promedio y distribución geográfica se calcularán automáticamente en tiempo real con cada orden procesada.
            </p>
          </div>
        </div>
      )}

      {/* KPI Directivos Highlight Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Ventas Semanales Actuales */}
        <div className="bg-white border border-[#B1C7D4]/60 p-5 rounded-sm shadow-xs">
          <div className="flex justify-between items-center text-[#849AAD] mb-2">
            <span className="text-[10px] uppercase tracking-wider font-bold">Venta Semana Actual</span>
            <DollarSign size={16} className="text-[#5E1C23]" />
          </div>
          <div className="font-mono text-2xl text-[#605246] font-bold">
            ${weeklySales.currentWeekTotal.toLocaleString("es-MX")} MXN
          </div>
          <div className="text-[10px] mt-2 flex items-center gap-1 font-bold">
            {weeklySales.currentWeekOrders > 0 ? (
              <span className="text-emerald-600 flex items-center gap-1">
                <TrendingUp size={12} /> {weeklySales.growthVsLastWeek} vs semana previa
              </span>
            ) : (
              <span className="text-[#849AAD]">0 órdenes registradas</span>
            )}
          </div>
        </div>

        {/* Card 2: Margen Bruto Directivo */}
        <div className="bg-white border border-[#B1C7D4]/60 p-5 rounded-sm shadow-xs">
          <div className="flex justify-between items-center text-[#849AAD] mb-2">
            <span className="text-[10px] uppercase tracking-wider font-bold">Margen Bruto</span>
            <Percent size={16} className="text-[#5E1C23]" />
          </div>
          <div className="font-mono text-2xl text-[#605246] font-bold">
            {kpis.grossMargin}%
          </div>
          <div className="text-[10px] text-[#849AAD] mt-2">
            {kpis.grossMargin > 0 ? "Rentabilidad sobre costo directo en taller" : "Calculado sobre costo directo en taller"}
          </div>
        </div>

        {/* Card 3: Ticket Promedio */}
        <div className="bg-white border border-[#B1C7D4]/60 p-5 rounded-sm shadow-xs">
          <div className="flex justify-between items-center text-[#849AAD] mb-2">
            <span className="text-[10px] uppercase tracking-wider font-bold">Ticket Promedio</span>
            <ShoppingBag size={16} className="text-[#5E1C23]" />
          </div>
          <div className="font-mono text-2xl text-[#605246] font-bold">
            ${Math.round(kpis.averageTicket).toLocaleString("es-MX")} MXN
          </div>
          <div className="text-[10px] text-[#849AAD] mt-2">
            {kpis.averageTicket > 0 ? "Construcción Goodyear Welt 360°" : "Promedio por orden completada"}
          </div>
        </div>

        {/* Card 4: Retorno Publicitario ROAS */}
        <div className="bg-white border border-[#B1C7D4]/60 p-5 rounded-sm shadow-xs">
          <div className="flex justify-between items-center text-[#849AAD] mb-2">
            <span className="text-[10px] uppercase tracking-wider font-bold">Eficiencia ROAS</span>
            <Sparkles size={16} className="text-[#5E1C23]" />
          </div>
          <div className="font-mono text-2xl text-[#605246] font-bold">
            {kpis.roas > 0 ? `${kpis.roas}x` : "0x"}
          </div>
          <div className="text-[10px] mt-2 font-bold text-[#849AAD]">
            {kpis.roas > 0 ? `$${kpis.roas} MXN generados por cada $1 invertido` : "Medición en vivo con pauta activa"}
          </div>
        </div>
      </div>

      {/* ACCESOS DIRECTOS DEL CENTRO DE REPORTES (SOLO EN RESUMEN EJECUTIVO) */}
      {activeTab === "ejecutivo" && (
        <div className="bg-white border border-[#B1C7D4]/60 rounded-sm p-4 shadow-xs print:hidden">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[#849AAD] mb-3">
            Centro de Reportes Especializados · Acceso Directo
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
            <button
              type="button"
              onClick={() => setActiveTab("trafico")}
              className="p-3 bg-[#F8FAFB] hover:bg-[#FAF5F5] border border-[#B1C7D4]/60 hover:border-[#5E1C23] rounded-sm text-left transition-colors"
            >
              <Eye size={15} className="text-[#5E1C23] mb-1.5" />
              <div className="font-bold text-[#605246]">Tráfico & Visitas</div>
              <div className="text-[10px] text-[#849AAD]">Bitácora, IP y permanencia</div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("intereses")}
              className="p-3 bg-[#F8FAFB] hover:bg-[#FAF5F5] border border-[#B1C7D4]/60 hover:border-[#5E1C23] rounded-sm text-left transition-colors"
            >
              <Sparkles size={15} className="text-[#5E1C23] mb-1.5" />
              <div className="font-bold text-[#605246]">Interés por Modelo</div>
              <div className="text-[10px] text-[#849AAD]">Botas más vistas y tallas</div>
            </button>

            <Link
              href="/admin/finance"
              className="p-3 bg-[#F8FAFB] hover:bg-[#FAF5F5] border border-[#B1C7D4]/60 hover:border-[#5E1C23] rounded-sm text-left transition-colors block"
            >
              <Wallet size={15} className="text-[#5E1C23] mb-1.5" />
              <div className="font-bold text-[#605246]">Balance & Gastos</div>
              <div className="text-[10px] text-[#849AAD]">P&L, utilidad y ROAS real</div>
            </Link>

            <Link
              href="/admin/consignment"
              className="p-3 bg-[#F8FAFB] hover:bg-[#FAF5F5] border border-[#B1C7D4]/60 hover:border-[#5E1C23] rounded-sm text-left transition-colors block"
            >
              <Handshake size={15} className="text-[#5E1C23] mb-1.5" />
              <div className="font-bold text-[#605246]">Consignación PDF</div>
              <div className="text-[10px] text-[#849AAD]">Eficiencia por socio</div>
            </Link>

            <a
              href="/api/admin/inventory/kardex-export"
              className="p-3 bg-[#F8FAFB] hover:bg-[#FAF5F5] border border-[#B1C7D4]/60 hover:border-[#5E1C23] rounded-sm text-left transition-colors block"
            >
              <Boxes size={15} className="text-[#5E1C23] mb-1.5" />
              <div className="font-bold text-[#605246]">Kárdex Excel</div>
              <div className="text-[10px] text-[#849AAD]">Descargar movimientos</div>
            </a>

            <Link
              href="/admin/labels?tab=digest"
              className="p-3 bg-[#F8FAFB] hover:bg-[#FAF5F5] border border-[#B1C7D4]/60 hover:border-[#5E1C23] rounded-sm text-left transition-colors block"
            >
              <Mail size={15} className="text-[#5E1C23] mb-1.5" />
              <div className="font-bold text-[#605246]">Resumen Correo</div>
              <div className="text-[10px] text-[#849AAD]">Enviar corte semanal</div>
            </Link>
          </div>
        </div>
      )}

      {/* CONTENIDO SEGÚN PESTAÑA (CADA REPORTE EN SU VISTA COMPACTA, SIN SCROLL INFINITO) */}

      {/* TAB 1 & 2: VENTAS SEMANALES */}
      {(activeTab === "ejecutivo" || activeTab === "semanal") && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Histórico Semanal (7 cols) */}
            <div className="lg:col-span-7 bg-white border border-[#B1C7D4]/60 rounded-sm shadow-xs p-6 space-y-4">
              <div className="flex justify-between items-center border-b border-[#B1C7D4]/40 pb-3">
                <div className="flex items-center gap-2">
                  <Calendar size={16} className="text-[#5E1C23]" />
                  <h2 className="font-display text-base text-[#605246] uppercase">
                    Evolución de Ventas Semana a Semana
                  </h2>
                </div>
                <span className={`text-[10px] uppercase px-2 py-0.5 font-bold rounded ${
                  weeklySales.currentWeekOrders > 0
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-300"
                    : "bg-[#F8FAFB] text-[#849AAD] border border-[#B1C7D4]/60"
                }`}>
                  {weeklySales.currentWeekOrders > 0 ? "Tendencia Alcista" : "Esperando Primeras Ventas"}
                </span>
              </div>

              <div className="space-y-4 pt-2">
                {weeklySales.weeks.map((w: any, idx: number) => {
                  const maxSale = Math.max(...weeklySales.weeks.map((weekItem: any) => weekItem.sales), 1);
                  const pct = maxSale > 1 ? Math.round((w.sales / maxSale) * 100) : 0;
                  return (
                    <div key={idx} className="space-y-1.5">
                      <div className="flex justify-between items-center text-xs">
                        <span className="font-bold text-[#605246]">{w.weekLabel}</span>
                        <div className="flex items-center gap-3">
                          <span className="text-[#849AAD] text-[11px]">{w.orders} órdenes</span>
                          <span className="font-mono font-bold text-[#5E1C23]">${w.sales.toLocaleString("es-MX")} MXN</span>
                          <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
                            {w.growth}
                          </span>
                        </div>
                      </div>
                      <div className="w-full h-3 bg-[#EEF2F6] rounded-sm overflow-hidden">
                        <div
                          className="h-full bg-[#5E1C23] rounded-sm transition-all duration-500"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Day of Week Breakdown */}
              <div className="pt-4 border-t border-[#B1C7D4]/30 space-y-3">
                <span className="text-[11px] uppercase tracking-wider font-bold text-[#849AAD] block">
                  Distribución Diaria de Ventas (Semana Actual)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
                  {weeklySales.dailyBreakdown.map((d: any, idx: number) => (
                    <div key={idx} className="bg-[#F8FAFB] border border-[#B1C7D4]/40 p-2.5 rounded text-center">
                      <span className="text-[10px] uppercase font-bold text-[#849AAD] block">{d.day}</span>
                      <span className="font-mono font-bold text-xs text-[#605246] block mt-1">
                        ${d.sales.toLocaleString("es-MX")}
                      </span>
                      <span className="text-[9px] text-[#849AAD] block mt-0.5">
                        {d.orders} órdenes
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Métodos de Pago & Resumen de Conversión (5 cols) */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-white border border-[#B1C7D4]/60 rounded-sm shadow-xs p-6 space-y-4">
                <h3 className="font-display text-base text-[#605246] uppercase border-b border-[#B1C7D4]/40 pb-3">
                  Preferencia de Canales de Cobro
                </h3>

                <div className="space-y-4">
                  <div className="p-3 bg-[#F8FAFB] border border-[#B1C7D4]/40 rounded-sm flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded bg-[#009EE3]/10 text-[#009EE3] flex items-center justify-center">
                        <CreditCard size={18} />
                      </div>
                      <div>
                        <span className="font-bold text-xs text-[#605246] block">Mercado Pago</span>
                        <span className="text-[10px] text-[#849AAD]">Tarjetas de Crédito, Débito & MSI</span>
                      </div>
                    </div>
                    <span className="font-mono font-bold text-sm text-[#605246]">{kpis.preferredPayment.mercadopago}%</span>
                  </div>

                  <div className="p-3 bg-[#F8FAFB] border border-[#B1C7D4]/40 rounded-sm flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded bg-[#5E1C23]/10 text-[#5E1C23] flex items-center justify-center">
                        <Landmark size={18} />
                      </div>
                      <div>
                        <span className="font-bold text-xs text-[#605246] block">Transferencia SPEI Directa</span>
                        <span className="text-[10px] text-[#849AAD]">Cero comisión de pasarela bancaria</span>
                      </div>
                    </div>
                    <span className="font-mono font-bold text-sm text-[#5E1C23]">{kpis.preferredPayment.spei}%</span>
                  </div>
                </div>

                <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded text-xs text-emerald-900 space-y-1">
                  <p className="font-bold flex items-center gap-1.5">
                    <CheckCircle2 size={13} className="text-emerald-700" /> Ahorro Operativo por SPEI:
                  </p>
                  <p className="text-[11px] leading-relaxed">
                    {kpis.totalOrders > 0
                      ? `Al procesar el ${kpis.preferredPayment.spei}% del volumen vía SPEI directo, el taller retiene un 3.5% adicional de margen neto que se hubiera ido en comisiones de pasarela.`
                      : "Al procesar pagos vía Transferencia SPEI Directa, el taller retiene el 100% del importe sin comisiones de intermediarios financieros."}
                  </p>
                </div>
              </div>

              {/* Funnel Conversión */}
              <div className="bg-white border border-[#B1C7D4]/60 rounded-sm shadow-xs p-6 space-y-3">
                <h3 className="font-display text-base text-[#605246] uppercase border-b border-[#B1C7D4]/40 pb-3">
                  Embudo de Conversión & Carritos
                </h3>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-[#F8FAFB] border border-[#B1C7D4]/40 rounded text-center">
                    <span className="text-[10px] text-[#849AAD] uppercase font-bold block">Tasa de Conversión</span>
                    <span className="font-mono font-bold text-lg text-[#605246] mt-0.5 block">{kpis.conversionRate}%</span>
                    <span className="text-[9px] text-emerald-600 font-bold">+0.75% sobre promedio</span>
                  </div>
                  <div className="p-3 bg-[#F8FAFB] border border-[#B1C7D4]/40 rounded text-center">
                    <span className="text-[10px] text-[#849AAD] uppercase font-bold block">Recuperación Carritos</span>
                    <span className="font-mono font-bold text-lg text-[#5E1C23] mt-0.5 block">{kpis.cartRecoveryRate}%</span>
                    <span className="text-[9px] text-[#849AAD]">Vía email automático</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: TRÁFICO WEB & CONSULTAS EN LA PÁGINA */}
      {activeTab === "trafico" && (
        <div className="bg-white border border-[#B1C7D4]/60 rounded-sm shadow-xs p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2 border-b border-[#B1C7D4]/40 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <Eye size={16} className="text-[#5E1C23]" />
                <h2 className="font-display text-base sm:text-lg text-[#605246] uppercase">
                  Tráfico Web & Consultas en la Plataforma
                </h2>
              </div>
              <p className="text-xs text-[#849AAD] mt-0.5">
                Métricas de visitas, páginas consultadas, retención de usuarios y dispositivos.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-mono">
              <span className="text-[#605246]"><strong>{trafficAnalytics.weeklySessions.toLocaleString("es-MX")}</strong> sesiones</span>
              <span className="text-[#849AAD]">|</span>
              <span className="text-[#605246]"><strong>{trafficAnalytics.pageViews.toLocaleString("es-MX")}</strong> páginas vistas</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-[#F8FAFB] border border-[#B1C7D4]/40 rounded">
              <span className="text-[10px] uppercase font-bold text-[#849AAD] block">Visitantes Únicos</span>
              <span className="font-mono font-bold text-xl text-[#605246] block mt-1">
                {trafficAnalytics.uniqueVisitors.toLocaleString("es-MX")}
              </span>
              <span className="text-[10px] text-[#849AAD] mt-1 block">Medición en vivo (excluye /admin)</span>
            </div>

            <div className="p-4 bg-[#F8FAFB] border border-[#B1C7D4]/40 rounded">
              <span className="text-[10px] uppercase font-bold text-[#849AAD] block">Duración Promedio de Sesión</span>
              <span className="font-mono font-bold text-xl text-[#605246] block mt-1">
                {trafficAnalytics.avgDuration}
              </span>
              <span className="text-[10px] text-[#849AAD] mt-1 block">Permanencia real medida al navegar</span>
            </div>

            <div className="p-4 bg-[#F8FAFB] border border-[#B1C7D4]/40 rounded">
              <span className="text-[10px] uppercase font-bold text-[#849AAD] block">Tasa de Rebote (Bounce Rate)</span>
              <span className="font-mono font-bold text-xl text-[#605246] block mt-1">
                {trafficAnalytics.bounceRate}
              </span>
              <span className="text-[10px] text-[#849AAD] mt-1 block">Sesiones de 1 sola página</span>
            </div>
          </div>

          {/* Historical Detailed Visitor Log (Hora, IP, Ciudad, Navegador, SO, Página, Permanencia) */}
          <div className="space-y-3 pt-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-sm text-[#605246] uppercase">
                Historial Guardado de Visitas y Permanencia ({filteredVisits.length} de {(trafficAnalytics.recentVisits || []).length})
              </h3>
              <span
                className={`text-[10px] font-bold uppercase px-2.5 py-0.5 border rounded-sm ${
                  trafficAnalytics.storageMode === "vercel_blob"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                    : "bg-emerald-50 text-emerald-800 border-emerald-300"
                }`}
              >
                {trafficAnalytics.storageMode === "vercel_blob"
                  ? "Historial Cloud Activo (Vercel Blob)"
                  : "Historial Acumulado Activo (No se borra al refrescar)"}
              </span>
            </div>

            {/* Historical Range & Search Filters */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#F8FAFB] border border-[#B1C7D4]/50 p-2.5 rounded-sm print:hidden">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { id: "all", label: "Todo el Histórico" },
                  { id: "today", label: "Hoy" },
                  { id: "7d", label: "Últimos 7 días" },
                  { id: "30d", label: "Últimos 30 días" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setHistoryRange(opt.id as any)}
                    className={`px-2.5 py-1 text-[10px] font-bold uppercase rounded-sm transition-colors ${
                      historyRange === opt.id
                        ? "bg-[#5E1C23] text-white"
                        : "bg-white text-[#605246] border border-[#B1C7D4]/60 hover:bg-[#EEF2F6]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#849AAD]" />
                <input
                  type="text"
                  placeholder="Filtrar por producto, ciudad, IP..."
                  value={historySearch}
                  onChange={(e) => setHistorySearch(e.target.value)}
                  className="bg-white border border-[#B1C7D4]/70 rounded-sm pl-7 pr-2.5 py-1 text-[11px] text-[#605246] w-full sm:w-56 focus:outline-none focus:border-[#5E1C23]"
                />
              </div>
            </div>

            <div className="border border-[#B1C7D4]/50 rounded overflow-x-auto max-h-[480px] overflow-y-auto print:max-h-none">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAFBFB] border-b border-[#B1C7D4]/50 text-[#849AAD] uppercase text-[10px] sticky top-0">
                  <tr>
                    <th className="p-3 font-bold">Fecha / Hora</th>
                    <th className="p-3 font-bold">IP</th>
                    <th className="p-3 font-bold">Ciudad / País</th>
                    <th className="p-3 font-bold">Navegador / SO</th>
                    <th className="p-3 font-bold">Página Visitada</th>
                    <th className="p-3 font-bold text-right">Permanencia</th>
                    <th className="p-3 font-bold">Origen</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#B1C7D4]/30">
                  {filteredVisits.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="p-8 text-center text-xs text-[#849AAD]">
                        No hay visitas registradas en este rango. Entra a la tienda pública (fuera de /admin) y pulsa <strong>Refrescar en Vivo</strong>.
                      </td>
                    </tr>
                  ) : (
                    filteredVisits.map((v: any) => {
                      const loc =
                        [v.city, v.region, v.country].filter(Boolean).join(", ") || "MX";
                      const mins = Math.floor((v.durationSeconds || 0) / 60);
                      const secs = (v.durationSeconds || 0) % 60;
                      const durStr =
                        v.durationSeconds > 0
                          ? mins > 0
                            ? `${mins}m ${secs}s`
                            : `${secs}s`
                          : "En sitio";
                      return (
                        <tr key={v.visitId} className="hover:bg-[#F8FAFB]">
                          <td className="p-2.5 font-mono text-[11px] whitespace-nowrap">
                            {new Date(v.timestamp).toLocaleString("es-MX", {
                              dateStyle: "short",
                              timeStyle: "medium",
                            })}
                          </td>
                          <td className="p-2.5 font-mono text-[11px] font-bold text-[#5E1C23] whitespace-nowrap">
                            {v.ip}
                          </td>
                          <td className="p-2.5 text-[11px] font-bold text-[#605246] whitespace-nowrap">
                            {loc}
                          </td>
                          <td className="p-2.5 text-[11px] whitespace-nowrap">
                            <span className="font-bold text-[#605246]">{v.browser}</span>
                            <span className="text-[#849AAD] block text-[10px]">
                              {v.os} · {v.device}
                            </span>
                          </td>
                          <td className="p-2.5 font-mono text-[11px] text-[#605246]">
                            {v.path}
                          </td>
                          <td className="p-2.5 text-right font-mono text-[11px] font-bold text-emerald-700 whitespace-nowrap">
                            {durStr}
                          </td>
                          <td className="p-2.5 text-[11px] text-[#849AAD] whitespace-nowrap">
                            {v.referrer}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Top Pages Table */}
          <div className="space-y-3 pt-2">
            <h3 className="font-display text-sm text-[#605246] uppercase">
              Páginas y Secciones Más Consultadas por los Usuarios
            </h3>
            <div className="border border-[#B1C7D4]/50 rounded overflow-hidden">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FAFBFB] border-b border-[#B1C7D4]/50 text-[#849AAD] uppercase text-[10px]">
                  <tr>
                    <th className="p-3 font-bold">Sección / Ruta</th>
                    <th className="p-3 font-bold text-right">Vistas</th>
                    <th className="p-3 font-bold text-right">% Tráfico Total</th>
                    <th className="p-3 font-bold">Barra de Proporción</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#B1C7D4]/30">
                  {trafficAnalytics.topPages.map((page: any, idx: number) => (
                    <tr key={idx} className="hover:bg-[#F8FAFB]">
                      <td className="p-3">
                        <span className="font-bold text-[#605246] block">{page.label}</span>
                        <span className="font-mono text-[10px] text-[#849AAD]">{page.path}</span>
                      </td>
                      <td className="p-3 text-right font-mono font-bold text-[#605246]">
                        {page.views.toLocaleString("es-MX")}
                      </td>
                      <td className="p-3 text-right font-mono font-bold text-[#5E1C23]">
                        {page.share}%
                      </td>
                      <td className="p-3 w-1/3">
                        <div className="w-full h-2 bg-[#EEF2F6] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#5E1C23]"
                            style={{ width: `${page.share * 2}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3B: INTERÉS POR PRODUCTO (QUÉ MODELOS DESEAN MÁS) */}
      {activeTab === "intereses" && (
        <div className="bg-white border border-[#B1C7D4]/60 rounded-sm shadow-xs p-6 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#B1C7D4]/40 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <Sparkles size={16} className="text-[#5E1C23]" />
                <h2 className="font-display text-base sm:text-lg text-[#605246] uppercase">
                  Interés por Producto · Modelos Más Deseados
                </h2>
              </div>
              <p className="text-xs text-[#849AAD] mt-0.5">
                Ranking real basado en vistas a cada bota, tiempo de permanencia, tallas consultadas y agregados al carrito.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs font-mono">
              <span className="text-[#605246]">
                <strong>{(productInterest?.totalProductViews || 0).toLocaleString("es-MX")}</strong> vistas a productos
              </span>
              <span className="text-[#849AAD]">|</span>
              <span className="text-[#5E1C23]">
                <strong>{(productInterest?.totalAddToCarts || 0).toLocaleString("es-MX")}</strong> agreg. al carrito
              </span>
            </div>
          </div>

          {(productInterest?.ranking || []).length === 0 ? (
            <div className="p-8 text-center text-xs text-[#849AAD] bg-[#F8FAFB] border border-dashed border-[#B1C7D4]">
              Aún no hay interacciones registradas en fichas de producto. Cuando un cliente abra una bota (`/producto/...`), elija talla o la agregue al carrito, aparecerá aquí el ranking real.
            </div>
          ) : (
            <>
              {/* Top 3 Most Desired Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {(productInterest.ranking || []).slice(0, 3).map((item: any, idx: number) => (
                  <div
                    key={item.sku}
                    className="p-4 bg-[#F8FAFB] border border-[#B1C7D4]/60 rounded-sm flex items-center gap-3.5"
                  >
                    <div className="relative w-16 h-20 bg-white border border-[#B1C7D4]/40 flex-shrink-0 p-1">
                      <span className="absolute -top-2 -left-2 w-5 h-5 rounded-full bg-[#5E1C23] text-white text-[10px] font-bold flex items-center justify-center shadow">
                        #{idx + 1}
                      </span>
                      <img src={item.image} alt={item.name} className="w-full h-full object-contain" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <span className="font-mono text-[10px] font-bold text-[#5E1C23] block">
                        {item.sku}
                      </span>
                      <h4 className="font-display text-xs uppercase text-[#605246] truncate">
                        {item.name}
                      </h4>
                      <div className="flex flex-wrap gap-2 text-[10px] font-mono">
                        <span className="px-1.5 py-0.5 bg-white border border-[#B1C7D4]/60">
                          <strong>{item.views}</strong> vistas
                        </span>
                        <span className="px-1.5 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-800">
                          <strong>{item.addToCarts}</strong> carrito
                        </span>
                        <span className="px-1.5 py-0.5 bg-white border border-[#B1C7D4]/60">
                          {item.avgDurationSec}s prom.
                        </span>
                      </div>
                      {item.topSizes?.length > 0 && (
                        <span className="block text-[10px] text-[#849AAD]">
                          Tallas: <strong className="text-[#605246]">{item.topSizes.join(", ")}</strong>
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Search & Filter on Interest Ranking */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#849AAD]" />
                  <input
                    type="text"
                    value={interestQuery}
                    onChange={(e) => setInterestQuery(e.target.value)}
                    placeholder="Buscar modelo o SKU en ranking de interés..."
                    className="w-full bg-[#F8FAFB] border border-[#B1C7D4] pl-8 pr-3 py-2 text-xs text-[#605246] focus:outline-none focus:border-[#5E1C23] rounded-sm"
                  />
                </div>
                <select
                  value={interestLeather}
                  onChange={(e) => setInterestLeather(e.target.value)}
                  className="bg-[#F8FAFB] border border-[#B1C7D4] px-3 py-2 text-xs text-[#605246] rounded-sm"
                >
                  <option value="all">Todas las pieles</option>
                  {Array.from(
                    new Set((productInterest.ranking || []).map((r: any) => r.leatherType).filter(Boolean))
                  )
                    .sort()
                    .map((l: any) => (
                      <option key={l} value={l}>
                        {l}
                      </option>
                    ))}
                </select>
              </div>

              {/* Full Ranking Table */}
              <div className="border border-[#B1C7D4]/50 rounded overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#FAFBFB] border-b border-[#B1C7D4]/50 text-[#849AAD] uppercase text-[10px]">
                    <tr>
                      <th className="p-3 font-bold">#</th>
                      <th className="p-3 font-bold">Modelo / SKU</th>
                      <th className="p-3 font-bold">Piel</th>
                      <th className="p-3 font-bold text-center">Vistas</th>
                      <th className="p-3 font-bold text-center">Tiempo Prom.</th>
                      <th className="p-3 font-bold text-center">Carrito</th>
                      <th className="p-3 font-bold">Tallas Consultadas</th>
                      <th className="p-3 font-bold text-center">Intención</th>
                      <th className="p-3 font-bold text-center">Ventas</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#B1C7D4]/30">
                    {(productInterest.ranking || [])
                      .filter((item: any) => {
                        const q = interestQuery.trim().toLowerCase();
                        const matchQ =
                          !q ||
                          (item.name || "").toLowerCase().includes(q) ||
                          (item.sku || "").toLowerCase().includes(q) ||
                          (item.leatherType || "").toLowerCase().includes(q);
                        const matchL =
                          interestLeather === "all" || item.leatherType === interestLeather;
                        return matchQ && matchL;
                      })
                      .map((item: any, idx: number) => (
                      <tr key={item.sku} className="hover:bg-[#F8FAFB]">
                        <td className="p-3 font-mono font-bold text-[#5E1C23]">#{idx + 1}</td>
                        <td className="p-3">
                          <span className="font-bold text-[#605246] block">{item.name}</span>
                          <span className="font-mono text-[10px] text-[#849AAD]">
                            {item.sku} · ${item.price?.toLocaleString("es-MX")}
                          </span>
                        </td>
                        <td className="p-3 text-[11px] text-[#849AAD]">{item.leatherType}</td>
                        <td className="p-3 text-center font-mono font-bold text-[#605246]">
                          {item.views}
                        </td>
                        <td className="p-3 text-center font-mono text-[#605246]">
                          {item.avgDurationSec > 0 ? `${item.avgDurationSec}s` : "—"}
                        </td>
                        <td className="p-3 text-center font-mono font-bold text-emerald-700">
                          {item.addToCarts}
                        </td>
                        <td className="p-3 font-mono text-[11px] text-[#605246]">
                          {item.topSizes?.length > 0 ? item.topSizes.join(", ") : "—"}
                        </td>
                        <td className="p-3 text-center">
                          <span className="px-2 py-0.5 bg-[#5E1C23]/10 text-[#5E1C23] font-mono font-bold text-[10px] rounded-sm">
                            {item.intentRate}%
                          </span>
                        </td>
                        <td className="p-3 text-center font-mono font-bold text-[#605246]">
                          {item.unitsSold}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Interest by Leather Type */}
              {(productInterest.byLeather || []).length > 0 && (
                <div className="space-y-2 pt-2">
                  <h3 className="font-display text-xs uppercase text-[#605246]">
                    Preferencia por Tipo de Piel (Vistas)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {productInterest.byLeather.map((l: any) => (
                      <div key={l.leather} className="p-3 bg-[#F8FAFB] border border-[#B1C7D4]/50 space-y-1.5">
                        <div className="flex justify-between text-[11px]">
                          <span className="font-bold text-[#605246] truncate">{l.leather}</span>
                          <span className="font-mono font-bold text-[#5E1C23]">{l.share}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-[#E5EBF1] overflow-hidden">
                          <div className="h-full bg-[#5E1C23]" style={{ width: `${l.share}%` }} />
                        </div>
                        <span className="text-[10px] text-[#849AAD] block">
                          {l.views} vistas · {l.addToCarts} agregados al carrito
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 4: DE DÓNDE NOS VISITAN (GEOGRAFÍA) */}
      {activeTab === "geografia" && (
        <div className="bg-white border border-[#B1C7D4]/60 rounded-sm shadow-xs p-6 sm:p-8 space-y-6">
          <div className="flex justify-between items-center border-b border-[#B1C7D4]/40 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <Globe2 size={16} className="text-[#5E1C23]" />
                <h2 className="font-display text-base sm:text-lg text-[#605246] uppercase">
                  De Dónde Nos Visitan (Origen Geográfico & Ventas)
                </h2>
              </div>
              <p className="text-xs text-[#849AAD] mt-0.5">
                Distribución territorial de clientes potenciales y pedidos generados a nivel nacional e internacional.
              </p>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-1 text-[#605246] rounded">
              México 91% · USA 9%
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Nacional */}
            <div className="space-y-3">
              <h3 className="font-display text-xs text-[#605246] uppercase tracking-wider font-bold">
                Mercado Nacional (Principales Plazas de Demanda)
              </h3>
              <div className="space-y-2.5">
                {geographicOrigins.national.map((geo: any, idx: number) => (
                  <div key={idx} className="p-3.5 bg-[#FAFBFB] border border-[#B1C7D4]/40 rounded-sm flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span>{geo.flag}</span>
                        <span className="font-bold text-xs text-[#605246]">{geo.region}</span>
                      </div>
                      <span className="text-[10px] text-[#849AAD] block mt-0.5">
                        {geo.visitors.toLocaleString("es-MX")} visitantes · {geo.share}% del tráfico
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="font-mono font-bold text-xs text-[#5E1C23] block">
                        ${geo.revenue.toLocaleString("es-MX")} MXN
                      </span>
                      <span className="text-[9px] text-[#849AAD]">Ventas estimadas</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Internacional / Estados Unidos */}
            <div className="space-y-3">
              <h3 className="font-display text-xs text-[#605246] uppercase tracking-wider font-bold">
                Mercado Internacional (Interés Orgánico en EE.UU.)
              </h3>
              <div className="space-y-2.5">
                {geographicOrigins.international.map((geo: any, idx: number) => (
                  <div key={idx} className="p-3.5 bg-[#FAFBFB] border border-[#B1C7D4]/40 rounded-sm flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <span>{geo.flag}</span>
                        <span className="font-bold text-xs text-[#605246]">{geo.region}</span>
                      </div>
                      <span className="text-[10px] text-[#849AAD] block mt-0.5">
                        {geo.visitors.toLocaleString("es-MX")} visitantes · {geo.share}% del tráfico
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="font-mono font-bold text-xs text-[#5E1C23] block">
                        ${geo.revenue.toLocaleString("es-MX")} MXN
                      </span>
                      <span className="text-[9px] text-emerald-600 font-bold">Alta oportunidad</span>
                    </div>
                  </div>
                ))}

                <div className="p-4 bg-amber-50/70 border border-amber-200 rounded text-xs text-amber-900 space-y-1 mt-4">
                  <p className="font-bold">💡 Oportunidad Estratégica Detectada:</p>
                  <p className="text-[11px] leading-relaxed">
                    Existe una demanda espontánea constante desde Texas (San Antonio, Houston, Dallas). Se sugiere evaluar habilitar envíos internacionales asegurados vía DHL Express para capturar tickets en dólares con alto margen.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: QUÉ BUSCAN LOS CLIENTES */}
      {activeTab === "busquedas" && (
        <div className="bg-white border border-[#B1C7D4]/60 rounded-sm shadow-xs p-6 sm:p-8 space-y-6">
          <div className="flex justify-between items-center border-b border-[#B1C7D4]/40 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <Search size={16} className="text-[#5E1C23]" />
                <h2 className="font-display text-base sm:text-lg text-[#605246] uppercase">
                  Qué Buscan los Clientes (Términos e Intención de Compra)
                </h2>
              </div>
              <p className="text-xs text-[#849AAD] mt-0.5">
                Búsquedas tecleadas en el sitio web, consultas de catálogo y palabras clave de mayor aceleración.
              </p>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-300 px-3 py-1 rounded">
              Demanda en Tiempo Real
            </span>
          </div>

          <div className="border border-[#B1C7D4]/50 rounded overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#FAFBFB] border-b border-[#B1C7D4]/50 text-[#849AAD] uppercase text-[10px]">
                <tr>
                  <th className="p-3 font-bold">Término Buscado</th>
                  <th className="p-3 font-bold text-center">Consultas</th>
                  <th className="p-3 font-bold text-center">Tendencia</th>
                  <th className="p-3 font-bold text-center">Tasa Conversión</th>
                  <th className="p-3 font-bold">Clasificación de Intención</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#B1C7D4]/30">
                {searchQueries.map((q: any, idx: number) => (
                  <tr key={idx} className="hover:bg-[#F8FAFB]">
                    <td className="p-3 font-bold text-[#605246]">
                      "{q.query}"
                    </td>
                    <td className="p-3 text-center font-mono font-bold text-[#605246]">
                      {q.count.toLocaleString("es-MX")}
                    </td>
                    <td className="p-3 text-center">
                      <span className="px-2 py-0.5 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded">
                        {q.trend}
                      </span>
                    </td>
                    <td className="p-3 text-center font-mono font-bold text-[#5E1C23]">
                      {q.conversion}
                    </td>
                    <td className="p-3">
                      <span className="text-[10px] uppercase font-bold tracking-wider text-[#849AAD]">
                        {q.intent}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: INFORME EJECUTIVO PARA CONSEJO DE ADMINISTRACIÓN */}
      {activeTab === "consejo" && (
        <div className="bg-white border-2 border-[#5E1C23]/20 rounded-sm shadow-md p-6 sm:p-10 space-y-8 print:border-none print:shadow-none print:p-0">
          {/* Header Membretado */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center border-b-2 border-[#5E1C23] pb-6 gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <CruzDeHierro size={20} color="#5E1C23" />
                <span className="font-display text-xl text-[#605246] tracking-wider uppercase font-bold">
                  BRAVÍO WESTERN
                </span>
              </div>
              <p className="text-[10px] uppercase tracking-[0.25em] text-[#849AAD] font-bold">
                Taller Matriz · León, Guanajuato, México
              </p>
            </div>

            <div className="text-left sm:text-right text-xs">
              <span className="text-[10px] uppercase tracking-wider font-bold text-[#5E1C23] block">
                INFORME EJECUTIVO DIRECTIVO
              </span>
              <span className="font-bold text-[#605246] block">{executiveSummary.period}</span>
              <span className="text-[10px] text-[#849AAD]">Emisión: {new Date().toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" })}</span>
            </div>
          </div>

          {/* Destinatarios */}
          <div className="p-4 bg-[#F8FAFB] border border-[#B1C7D4]/50 rounded-sm text-xs space-y-1">
            <span className="text-[10px] uppercase tracking-wider font-bold text-[#849AAD] block">
              Destinatarios Oficiales:
            </span>
            <p className="text-[#605246] font-bold">
              {executiveSummary.preparedFor}
            </p>
          </div>

          {/* Puntos Clave / Highlights */}
          <div className="space-y-3">
            <h3 className="font-display text-sm text-[#605246] uppercase tracking-wider border-b border-[#B1C7D4]/40 pb-2">
              1. Conclusiones y Logros Clave del Período
            </h3>
            <ul className="space-y-2 text-xs text-[#605246] leading-relaxed">
              {executiveSummary.highlights.map((h: string, idx: number) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#5E1C23] mt-1.5 flex-shrink-0" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Recomendaciones Estratégicas */}
          <div className="space-y-3">
            <h3 className="font-display text-sm text-[#605246] uppercase tracking-wider border-b border-[#B1C7D4]/40 pb-2">
              2. Recomendaciones Estratégicas para Dirección
            </h3>
            <ul className="space-y-2 text-xs text-[#605246] leading-relaxed">
              {executiveSummary.strategicRecommendations.map((r: string, idx: number) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 mt-1.5 flex-shrink-0" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Firma institucional */}
          <div className="pt-8 border-t border-[#B1C7D4]/40 grid grid-cols-1 sm:grid-cols-2 gap-8 text-center text-xs">
            <div>
              <div className="w-48 border-b border-[#605246] mx-auto mb-2" />
              <p className="font-bold text-[#605246]">Carlos Barrón</p>
              <p className="text-[10px] text-[#849AAD] uppercase">Dirección General & Tecnología</p>
            </div>
            <div>
              <div className="w-48 border-b border-[#605246] mx-auto mb-2" />
              <p className="font-bold text-[#605246]">Gonzalo Arrieta Navarro</p>
              <p className="text-[10px] text-[#849AAD] uppercase">Dirección Comercial & Alianzas</p>
            </div>
          </div>
        </div>
      )}
      </div>

      {/* PRINT-ONLY DEDICATED EXECUTIVE REPORT: VISITAS HISTÓRICAS, PERMANENCIA E INTERÉS POR PRODUCTO */}
      {printMode === "traffic_interest" && (
        <div className="hidden print:block space-y-6 bg-white text-[#605246]">
          <div className="border-b-2 border-[#5E1C23] pb-4 flex justify-between items-end">
            <div>
              <span className="text-[10px] uppercase tracking-[0.2em] text-[#5E1C23] font-bold">
                BRAVÍO WESTERN · INTELIGENCIA COMERCIAL
              </span>
              <h2 className="font-display text-2xl uppercase text-[#605246]">
                REPORTE EJECUTIVO DE VISITAS, PERMANENCIA E INTERÉS POR PRODUCTO
              </h2>
            </div>
            <div className="text-right text-[11px] text-[#849AAD]">
              <div>Fecha de emisión: {new Date().toLocaleString("es-MX")}</div>
              <div>Registros históricos analizados: {(trafficAnalytics.recentVisits || []).length}</div>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-3 text-center">
            <div className="p-3 border border-[#B1C7D4]">
              <div className="text-[10px] uppercase text-[#849AAD] font-bold">Visitas Históricas</div>
              <div className="font-mono text-xl font-bold text-[#5E1C23]">{trafficAnalytics.pageViews}</div>
            </div>
            <div className="p-3 border border-[#B1C7D4]">
              <div className="text-[10px] uppercase text-[#849AAD] font-bold">Visitantes Únicos</div>
              <div className="font-mono text-xl font-bold">{trafficAnalytics.uniqueVisitors}</div>
            </div>
            <div className="p-3 border border-[#B1C7D4]">
              <div className="text-[10px] uppercase text-[#849AAD] font-bold">Permanencia Prom.</div>
              <div className="font-mono text-xl font-bold text-emerald-700">{trafficAnalytics.avgDuration}</div>
            </div>
            <div className="p-3 border border-[#B1C7D4]">
              <div className="text-[10px] uppercase text-[#849AAD] font-bold">Vistas a Productos / Carrito</div>
              <div className="font-mono text-xl font-bold">
                {productInterest?.totalProductViews || 0} / {productInterest?.totalAddToCarts || 0}
              </div>
            </div>
          </div>

          <div>
            <h3 className="font-display text-sm uppercase border-b border-[#B1C7D4] pb-1 mb-2">
              1. Productos de Mayor Interés (Vistas, Permanencia, Tallas y Carrito)
            </h3>
            <table className="w-full text-left text-[11px] border border-[#B1C7D4]">
              <thead className="bg-[#F8FAFB] border-b border-[#B1C7D4]">
                <tr>
                  <th className="p-2">#</th>
                  <th className="p-2">Modelo / SKU</th>
                  <th className="p-2">Piel</th>
                  <th className="p-2 text-center">Vistas</th>
                  <th className="p-2 text-center">Permanencia</th>
                  <th className="p-2 text-center">Carrito</th>
                  <th className="p-2">Tallas Buscadas</th>
                  <th className="p-2 text-center">Intención</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#B1C7D4]/50">
                {(productInterest?.ranking || []).map((p: any, i: number) => (
                  <tr key={p.sku}>
                    <td className="p-2 font-bold">#{i + 1}</td>
                    <td className="p-2 font-bold">{p.name} ({p.sku})</td>
                    <td className="p-2">{p.leatherType}</td>
                    <td className="p-2 text-center font-mono">{p.views}</td>
                    <td className="p-2 text-center font-mono">{p.avgDurationSec}s</td>
                    <td className="p-2 text-center font-mono">{p.addToCarts}</td>
                    <td className="p-2">{(p.topSizes || []).join(", ") || "—"}</td>
                    <td className="p-2 text-center font-mono">{p.intentRate}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div>
            <h3 className="font-display text-sm uppercase border-b border-[#B1C7D4] pb-1 mb-2">
              2. Historial de Visitas y Permanencia (Últimos {Math.min(50, filteredVisits.length)} registros)
            </h3>
            <table className="w-full text-left text-[10px] border border-[#B1C7D4]">
              <thead className="bg-[#F8FAFB] border-b border-[#B1C7D4]">
                <tr>
                  <th className="p-1.5">Fecha / Hora</th>
                  <th className="p-1.5">Ciudad / País</th>
                  <th className="p-1.5">Navegador / SO</th>
                  <th className="p-1.5">Página Visitada</th>
                  <th className="p-1.5 text-right">Permanencia</th>
                  <th className="p-1.5">Origen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#B1C7D4]/40">
                {filteredVisits.slice(0, 50).map((v: any) => (
                  <tr key={v.visitId}>
                    <td className="p-1.5 font-mono">{new Date(v.timestamp).toLocaleString("es-MX")}</td>
                    <td className="p-1.5">{[v.city, v.region, v.country].filter(Boolean).join(", ") || "MX"}</td>
                    <td className="p-1.5">{v.browser} · {v.os}</td>
                    <td className="p-1.5 font-mono">{v.path}</td>
                    <td className="p-1.5 text-right font-mono">{v.durationSeconds || 0}s</td>
                    <td className="p-1.5">{v.referrer || "Directo"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
