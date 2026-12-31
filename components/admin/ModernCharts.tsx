"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  PieChart as PieIcon,
  BarChart3,
  Wallet,
  Sparkles,
  PackageCheck,
  Handshake,
  Eye,
  TrendingUp,
} from "lucide-react";
import { InventoryRecord, Order } from "@/lib/types";

export interface MonthlyFinancePoint {
  month: string;
  label: string;
  income: number;
  expenses: number;
  net: number;
}

export interface ExpenseCategoryPoint {
  category: string;
  label: string;
  total: number;
  share: number;
}

export interface ProductInterestPoint {
  sku: string;
  name: string;
  views: number;
  addToCarts: number;
  unitsSold: number;
  interestScore: number;
}

export interface ConsignmentDashboardSummary {
  totalDeliveredPairs: number;
  totalSoldPairs: number;
  totalDeliveredValue: number;
  totalCollectedValue: number;
  activePartners: number;
}

interface ModernChartsProps {
  orders?: Order[];
  inventory?: InventoryRecord[];
  financialSeries?: MonthlyFinancePoint[];
  expensesByCategory?: ExpenseCategoryPoint[];
  topProductsInterest?: ProductInterestPoint[];
  consignmentSummary?: ConsignmentDashboardSummary;
  trafficSummary?: {
    weeklySessions: number;
    uniqueVisitors: number;
    pageViews: number;
    avgDuration: string;
  };
}

const CHART_SIZES = ["25", "25.5", "26", "26.5", "27", "27.5", "28", "28.5", "29", "29.5", "30"];

export default function ModernCharts({
  orders = [],
  inventory = [],
  financialSeries = [],
  expensesByCategory = [],
  topProductsInterest = [],
  consignmentSummary,
  trafficSummary,
}: ModernChartsProps) {
  const [period, setPeriod] = useState<"7d" | "30d" | "2026">("7d");
  const [hoveredPoint, setHoveredPoint] = useState<number | null>(null);
  const [activeCategory, setActiveCategory] = useState<number | null>(null);

  const activeOrders = orders.filter((o) => o.status !== "cancelled");
  const totalOrdersCount = activeOrders.length;
  const totalRevenue = activeOrders.reduce((acc, o) => acc + o.total, 0);

  // 1. DYNAMIC TIMELINE DATA COMPUTED STRICTLY FROM REAL ORDERS
  const dayNames = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
  const last7Days = dayNames.map((d) => ({ label: d, revenue: 0, orders: 0 }));

  const last30Days = [
    { label: "Sem 1", revenue: 0, orders: 0 },
    { label: "Sem 2", revenue: 0, orders: 0 },
    { label: "Sem 3", revenue: 0, orders: 0 },
    { label: "Sem 4", revenue: 0, orders: 0 },
  ];

  const year2026Months = [
    { label: "Ene", revenue: 0, orders: 0 },
    { label: "Feb", revenue: 0, orders: 0 },
    { label: "Mar", revenue: 0, orders: 0 },
    { label: "Abr", revenue: 0, orders: 0 },
    { label: "May", revenue: 0, orders: 0 },
    { label: "Jun", revenue: 0, orders: 0 },
    { label: "Jul", revenue: 0, orders: 0 },
    { label: "Ago", revenue: 0, orders: 0 },
    { label: "Sep", revenue: 0, orders: 0 },
    { label: "Oct", revenue: 0, orders: 0 },
    { label: "Nov", revenue: 0, orders: 0 },
    { label: "Dic", revenue: 0, orders: 0 },
  ];

  const nowMs = Date.now();
  activeOrders.forEach((o) => {
    const orderDate = new Date(o.createdAt);
    if (Number.isNaN(orderDate.getTime())) return;

    const dayIdx = (orderDate.getDay() + 6) % 7;
    if (last7Days[dayIdx]) {
      last7Days[dayIdx].revenue += o.total;
      last7Days[dayIdx].orders += 1;
    }

    const daysAgo = Math.floor((nowMs - orderDate.getTime()) / 86_400_000);
    if (daysAgo >= 0 && daysAgo < 28) {
      const weekBucket = Math.max(0, Math.min(3, 3 - Math.floor(daysAgo / 7)));
      last30Days[weekBucket].revenue += o.total;
      last30Days[weekBucket].orders += 1;
    }

    const monthIdx = orderDate.getMonth();
    if (year2026Months[monthIdx]) {
      year2026Months[monthIdx].revenue += o.total;
      year2026Months[monthIdx].orders += 1;
    }
  });

  const timelineMap = { "7d": last7Days, "30d": last30Days, "2026": year2026Months };
  const currentData = timelineMap[period];
  const maxDataRevenue = Math.max(...currentData.map((d) => d.revenue));
  const maxRevenue = maxDataRevenue > 0 ? maxDataRevenue : 10000;

  const svgWidth = 700;
  const svgHeight = 220;
  const paddingX = 44;
  const paddingY = 26;
  const chartW = svgWidth - paddingX * 2;
  const chartH = svgHeight - paddingY * 2;

  const points = currentData.map((d, i) => {
    const x = paddingX + (i / Math.max(currentData.length - 1, 1)) * chartW;
    const y =
      maxDataRevenue > 0
        ? paddingY + chartH - (d.revenue / maxRevenue) * chartH
        : paddingY + chartH;
    return { x, y, ...d };
  });

  const pathD = points.reduce((acc, p, i, arr) => {
    if (i === 0) return `M ${p.x} ${p.y}`;
    const prev = arr[i - 1];
    const cp1x = prev.x + (p.x - prev.x) / 2;
    const cp2x = prev.x + (p.x - prev.x) / 2;
    return `${acc} C ${cp1x} ${prev.y}, ${cp2x} ${p.y}, ${p.x} ${p.y}`;
  }, "");

  const areaD = `${pathD} L ${points[points.length - 1].x} ${paddingY + chartH} L ${points[0].x} ${paddingY + chartH} Z`;

  // 2. DYNAMIC LEATHER DISTRIBUTION FROM REAL ORDERS
  let gamuzaRev = 0;
  let vacunoRev = 0;
  let exoticosRev = 0;

  activeOrders.forEach((o) => {
    (o.items || []).forEach((item) => {
      const name = (item.name || "").toLowerCase();
      const price = (item.price || 0) * (item.quantity || 1);
      if (name.includes("gamuza") || name.includes("arena") || name.includes("miel")) {
        gamuzaRev += price;
      } else if (
        name.includes("piton") ||
        name.includes("pitón") ||
        name.includes("avestruz") ||
        name.includes("caiman") ||
        name.includes("caimán") ||
        name.includes("alligator") ||
        name.includes("mantarraya")
      ) {
        exoticosRev += price;
      } else {
        vacunoRev += price;
      }
    });
  });

  const totalLeatherRev = gamuzaRev + vacunoRev + exoticosRev;
  const gamuzaPct = totalLeatherRev > 0 ? Math.round((gamuzaRev / totalLeatherRev) * 100) : 0;
  const vacunoPct = totalLeatherRev > 0 ? Math.round((vacunoRev / totalLeatherRev) * 100) : 0;
  const exoticosPct = totalLeatherRev > 0 ? Math.round((exoticosRev / totalLeatherRev) * 100) : 0;

  const leatherDistribution = [
    { name: "Gamuza de Res", percentage: gamuzaPct, revenue: gamuzaRev, color: "#849AAD", models: "Arena / Miel" },
    { name: "Res Flor Entera", percentage: vacunoPct, revenue: vacunoRev, color: "#605246", models: "Negro / Café / Marrón" },
    { name: "Pieles Exóticas", percentage: exoticosPct, revenue: exoticosRev, color: "#5E1C23", models: "Alligator / Pitón / Caimán" },
  ];

  // 3. 100% REAL STOCK BY SIZE FROM INVENTORY
  const sizeStockData = CHART_SIZES.map((sz) => {
    let stock = 0;
    inventory.forEach((rec) => {
      const cell = rec.sizes?.[sz] || rec.sizes?.[`${sz} MX`];
      if (cell) stock += Number(cell.physical) || 0;
    });
    const status = stock <= 4 ? "critical" : stock <= 12 ? "low" : "optimal";
    return { size: sz, stock, status };
  });
  const maxSizeStock = Math.max(...sizeStockData.map((s) => s.stock), 10);

  // 4. REAL ORDER STATUS FUNNEL
  const statusBuckets = [
    { id: "pending", label: "Pendiente Pago", color: "#D97706", count: 0 },
    { id: "paid", label: "Pagado", color: "#059669", count: 0 },
    { id: "preparing", label: "En Taller / Empaque", color: "#2563EB", count: 0 },
    { id: "shipped", label: "Enviado", color: "#7C3AED", count: 0 },
    { id: "delivered", label: "Entregado", color: "#5E1C23", count: 0 },
    { id: "cancelled", label: "Cancelado", color: "#94A3B8", count: 0 },
  ];
  orders.forEach((o) => {
    const bucket = statusBuckets.find((b) => b.id === o.status);
    if (bucket) bucket.count += 1;
  });
  const maxStatusCount = Math.max(...statusBuckets.map((b) => b.count), 1);

  // 5. REAL FINANCIAL BALANCE (LAST 6 MONTHS)
  const financeMax = Math.max(
    ...financialSeries.flatMap((m) => [m.income, m.expenses]),
    1000
  );
  const totalPeriodIncome = financialSeries.reduce((a, m) => a + m.income, 0);
  const totalPeriodExpenses = financialSeries.reduce((a, m) => a + m.expenses, 0);

  // 6. TOP INTEREST MODELS
  const topInterest = topProductsInterest.slice(0, 5);
  const maxInterestViews = Math.max(...topInterest.map((p) => p.views), 1);

  // 7. CONSIGNMENT EFFICIENCY
  const consigEfficiency =
    consignmentSummary && consignmentSummary.totalDeliveredPairs > 0
      ? Math.round((consignmentSummary.totalSoldPairs / consignmentSummary.totalDeliveredPairs) * 100)
      : 0;

  return (
    <div className="space-y-6 font-[SpaceGrotesk]">
      {/* =========================================================
          1. REVENUE & SALES TIMELINE (SVG AREA CHART)
      ========================================================= */}
      <div className="bg-white border border-[#B1C7D4]/60 p-5 sm:p-6 rounded-lg shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-3 border-b border-[#B1C7D4]/30">
          <div>
            <div className="flex items-center gap-2 mb-0.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  totalOrdersCount > 0 ? "bg-emerald-600 animate-pulse" : "bg-[#5E1C23]"
                }`}
              />
              <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#849AAD]">
                {totalOrdersCount > 0 ? "Rendimiento Comercial en Vivo" : "Base de Datos Real Conectada"}
              </span>
            </div>
            <h3 className="font-archivo text-lg text-[#605246] uppercase tracking-wide">
              Curva de Facturación & Órdenes
            </h3>
          </div>

          <div className="flex items-center bg-[#F4F7F9] p-1 border border-[#B1C7D4]/50 rounded-sm">
            {(["7d", "30d", "2026"] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => {
                  setPeriod(tab);
                  setHoveredPoint(null);
                }}
                className={`px-3 py-1 text-[11px] font-bold uppercase tracking-wider transition-all ${
                  period === tab
                    ? "bg-[#5E1C23] text-white shadow-xs"
                    : "text-[#605246] hover:text-[#5E1C23]"
                }`}
              >
                {tab === "7d" ? "7 Días" : tab === "30d" ? "30 Días" : "Año 2026"}
              </button>
            ))}
          </div>
        </div>

        <div className="relative w-full overflow-hidden">
          <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-auto overflow-visible select-none">
            <defs>
              <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#5E1C23" stopOpacity={maxDataRevenue > 0 ? 0.3 : 0.05} />
                <stop offset="100%" stopColor="#B1C7D4" stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id="strokeGradient" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#849AAD" />
                <stop offset="100%" stopColor="#5E1C23" />
              </linearGradient>
            </defs>

            {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
              const y = paddingY + chartH * ratio;
              const valueLabel =
                maxDataRevenue > 0
                  ? `$${Math.round(((1 - ratio) * maxRevenue) / 1000)}k`
                  : ratio === 1
                  ? "$0"
                  : "";
              return (
                <g key={idx}>
                  <line
                    x1={paddingX}
                    y1={y}
                    x2={paddingX + chartW}
                    y2={y}
                    stroke="#B1C7D4"
                    strokeOpacity="0.35"
                    strokeDasharray="3 3"
                  />
                  <text x={paddingX - 8} y={y + 3} textAnchor="end" fontSize="9" fill="#849AAD" className="font-mono">
                    {valueLabel}
                  </text>
                </g>
              );
            })}

            <path d={areaD} fill="url(#areaGradient)" />
            <path d={pathD} fill="none" stroke="url(#strokeGradient)" strokeWidth="2.5" strokeLinecap="round" />

            {hoveredPoint !== null && (
              <line
                x1={points[hoveredPoint].x}
                y1={paddingY}
                x2={points[hoveredPoint].x}
                y2={paddingY + chartH}
                stroke="#5E1C23"
                strokeWidth="1.5"
                strokeDasharray="4 4"
                strokeOpacity="0.7"
              />
            )}

            {points.map((p, idx) => {
              const isHovered = hoveredPoint === idx;
              return (
                <g key={idx} className="cursor-pointer" onMouseEnter={() => setHoveredPoint(idx)}>
                  {isHovered && (
                    <circle cx={p.x} cy={p.y} r="9" fill="#5E1C23" fillOpacity="0.18" className="animate-ping" />
                  )}
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r={isHovered ? "5.5" : "3.8"}
                    fill={isHovered ? "#5E1C23" : "#FFFFFF"}
                    stroke="#5E1C23"
                    strokeWidth="2"
                  />
                  <text
                    x={p.x}
                    y={paddingY + chartH + 17}
                    textAnchor="middle"
                    fontSize="9.5"
                    fill={isHovered ? "#5E1C23" : "#849AAD"}
                    fontWeight={isHovered ? "bold" : "normal"}
                    className="font-mono"
                  >
                    {p.label}
                  </text>
                </g>
              );
            })}
          </svg>

          {hoveredPoint !== null && (
            <div
              className="absolute pointer-events-none bg-[#605246] text-white p-3 rounded shadow-xl border border-[#B1C7D4]/40 z-20 text-xs"
              style={{
                left: `${Math.min(82, Math.max(12, (points[hoveredPoint].x / svgWidth) * 100))}%`,
                top: "8px",
                transform: "translateX(-50%)",
              }}
            >
              <div className="flex items-center justify-between gap-4 border-b border-white/20 pb-1 mb-1">
                <span className="font-archivo uppercase text-[10px]">{points[hoveredPoint].label}</span>
                <span className="text-[10px] text-[#B1C7D4]">{points[hoveredPoint].orders} pedidos</span>
              </div>
              <div className="font-archivo text-sm text-[#B1C7D4]">
                ${points[hoveredPoint].revenue.toLocaleString("es-MX")} <span className="text-[9px] text-white/70">MXN</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* =========================================================
          2. FINANCIAL BALANCE (INCOME VS EXPENSES) & ORDER STATUS
      ========================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 2A: Ingresos vs Gastos Operativos (6 meses) */}
        <div className="bg-white border border-[#B1C7D4]/60 p-5 sm:p-6 rounded-lg shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#B1C7D4]/30">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-[#5E1C23]" />
                <h4 className="font-archivo text-sm text-[#605246] uppercase tracking-wide">
                  Ingresos vs Gastos (6 Meses)
                </h4>
              </div>
              <Link href="/admin/finance" className="text-[10px] font-bold text-[#5E1C23] hover:underline uppercase">
                Ver Balance →
              </Link>
            </div>

            <div className="flex items-end justify-between gap-3 h-40 pt-4 border-b border-[#B1C7D4]/40 px-2">
              {(financialSeries.length > 0
                ? financialSeries
                : [{ month: "now", label: "Actual", income: totalRevenue, expenses: 0, net: totalRevenue }]
              ).map((m) => {
                const incPct = Math.max(m.income > 0 ? 6 : 0, Math.round((m.income / financeMax) * 100));
                const expPct = Math.max(m.expenses > 0 ? 6 : 0, Math.round((m.expenses / financeMax) * 100));
                return (
                  <div key={m.month} className="flex-1 flex flex-col items-center gap-1.5 group relative">
                    <div className="absolute -top-10 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none bg-[#605246] text-white text-[9px] py-1 px-2 rounded shadow whitespace-nowrap z-10 font-mono">
                      Ing: ${m.income.toLocaleString("es-MX")} · Gto: ${m.expenses.toLocaleString("es-MX")}
                    </div>
                    <div className="w-full h-32 flex items-end justify-center gap-1">
                      <div className="w-5/12 bg-[#F4F7F9] h-full flex items-end rounded-t-xs overflow-hidden">
                        <div
                          className="w-full bg-emerald-600 rounded-t-xs transition-all"
                          style={{ height: `${incPct}%` }}
                        />
                      </div>
                      <div className="w-5/12 bg-[#F4F7F9] h-full flex items-end rounded-t-xs overflow-hidden">
                        <div
                          className="w-full bg-[#5E1C23] rounded-t-xs transition-all"
                          style={{ height: `${expPct}%` }}
                        />
                      </div>
                    </div>
                    <span className="text-[10px] font-mono text-[#605246] uppercase">{m.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 mt-3 border-t border-[#B1C7D4]/30 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <div className="flex items-center gap-4 text-[#849AAD]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600" />
                Ingresos: <strong className="text-[#605246]">${totalPeriodIncome.toLocaleString("es-MX")}</strong>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#5E1C23]" />
                Gastos: <strong className="text-[#605246]">${totalPeriodExpenses.toLocaleString("es-MX")}</strong>
              </span>
            </div>
          </div>
        </div>

        {/* Chart 2B: Estatus de Pedidos & Cartera de Consignación */}
        <div className="bg-white border border-[#B1C7D4]/60 p-5 sm:p-6 rounded-lg shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#B1C7D4]/30">
              <div className="flex items-center gap-2">
                <PackageCheck className="w-4 h-4 text-[#5E1C23]" />
                <h4 className="font-archivo text-sm text-[#605246] uppercase tracking-wide">
                  Embudo de Pedidos & Consignación
                </h4>
              </div>
              <Link href="/admin/orders" className="text-[10px] font-bold text-[#5E1C23] hover:underline uppercase">
                Ver Pedidos →
              </Link>
            </div>

            <div className="space-y-2.5">
              {statusBuckets.map((b) => {
                const pct = Math.round((b.count / maxStatusCount) * 100);
                return (
                  <div key={b.id} className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-[#605246]">{b.label}</span>
                      <span className="font-mono font-bold text-[#605246]">{b.count}</span>
                    </div>
                    <div className="w-full h-2 bg-[#EEF2F6] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${b.count > 0 ? Math.max(pct, 6) : 0}%`, backgroundColor: b.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {consignmentSummary && (
            <div className="pt-3 mt-4 border-t border-[#B1C7D4]/30 flex items-center justify-between text-[11px] bg-[#FAFBFD] -mx-2 px-2 py-2 rounded">
              <div className="flex items-center gap-2">
                <Handshake size={14} className="text-[#5E1C23]" />
                <span className="text-[#605246]">
                  Consignación: <strong>{consignmentSummary.totalSoldPairs}/{consignmentSummary.totalDeliveredPairs}</strong> pares vendidos ({consignmentSummary.activePartners} socios)
                </span>
              </div>
              <span className="font-mono font-bold text-[#5E1C23]">{consigEfficiency}% efic.</span>
            </div>
          )}
        </div>
      </div>

      {/* =========================================================
          3. LEATHER DISTRIBUTION & REAL STOCK BY SIZE
      ========================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 3A: Ventas por Tipo de Piel */}
        <div className="bg-white border border-[#B1C7D4]/60 p-5 sm:p-6 rounded-lg shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#B1C7D4]/30">
              <div className="flex items-center gap-2">
                <PieIcon className="w-4 h-4 text-[#5E1C23]" />
                <h4 className="font-archivo text-sm text-[#605246] uppercase tracking-wide">
                  Ventas por Tipo de Piel
                </h4>
              </div>
              <span className="text-[10px] text-[#849AAD] uppercase font-bold">Real</span>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-6 my-3">
              <div className="relative w-36 h-36 flex-shrink-0 flex items-center justify-center">
                <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                  <circle cx="50" cy="50" r="38" fill="transparent" stroke="#F4F7F9" strokeWidth="14" />
                  {totalLeatherRev > 0 && (
                    <>
                      <circle
                        cx="50" cy="50" r="38" fill="transparent" stroke="#849AAD" strokeWidth="14"
                        strokeDasharray={`${(gamuzaPct / 100) * 238.76} 238.76`}
                        strokeDashoffset="0"
                        onMouseEnter={() => setActiveCategory(0)}
                        onMouseLeave={() => setActiveCategory(null)}
                      />
                      <circle
                        cx="50" cy="50" r="38" fill="transparent" stroke="#605246" strokeWidth="14"
                        strokeDasharray={`${(vacunoPct / 100) * 238.76} 238.76`}
                        strokeDashoffset={`-${(gamuzaPct / 100) * 238.76}`}
                        onMouseEnter={() => setActiveCategory(1)}
                        onMouseLeave={() => setActiveCategory(null)}
                      />
                      <circle
                        cx="50" cy="50" r="38" fill="transparent" stroke="#5E1C23" strokeWidth="14"
                        strokeDasharray={`${(exoticosPct / 100) * 238.76} 238.76`}
                        strokeDashoffset={`-${((gamuzaPct + vacunoPct) / 100) * 238.76}`}
                        onMouseEnter={() => setActiveCategory(2)}
                        onMouseLeave={() => setActiveCategory(null)}
                      />
                    </>
                  )}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
                  <span className="text-[9px] text-[#849AAD] uppercase font-bold">Total</span>
                  <span className="font-archivo text-sm text-[#605246]">
                    ${totalLeatherRev.toLocaleString("es-MX")}
                  </span>
                </div>
              </div>

              <div className="flex-1 w-full space-y-2.5">
                {leatherDistribution.map((item, idx) => (
                  <div
                    key={item.name}
                    onMouseEnter={() => setActiveCategory(idx)}
                    onMouseLeave={() => setActiveCategory(null)}
                    className={`p-2 rounded border transition-all ${
                      activeCategory === idx ? "bg-[#F4F7F9] border-[#605246]" : "border-[#B1C7D4]/40"
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                        <span className="font-bold text-[#605246]">{item.name}</span>
                      </div>
                      <span className="font-archivo text-xs text-[#5E1C23]">{item.percentage}%</span>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-[#849AAD] mt-0.5">
                      <span>{item.models}</span>
                      <span>${item.revenue.toLocaleString("es-MX")} MXN</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Chart 3B: Disponibilidad REAL de Stock por Talla */}
        <div className="bg-white border border-[#B1C7D4]/60 p-5 sm:p-6 rounded-lg shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#B1C7D4]/30">
              <div className="flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-[#5E1C23]" />
                <h4 className="font-archivo text-sm text-[#605246] uppercase tracking-wide">
                  Stock Real por Talla (25 - 30 MX)
                </h4>
              </div>
              <Link href="/admin/inventory" className="text-[10px] font-bold text-[#5E1C23] hover:underline uppercase">
                Ver Matriz →
              </Link>
            </div>

            <div className="flex items-end justify-between gap-1.5 h-40 pt-4 border-b border-[#B1C7D4]/40 px-1">
              {sizeStockData.map((bar) => {
                const heightPct = Math.min(100, Math.round((bar.stock / maxSizeStock) * 100));
                const isCritical = bar.status === "critical";
                const isLow = bar.status === "low";
                return (
                  <div key={bar.size} className="flex-1 flex flex-col items-center gap-1.5 group relative">
                    <div className="absolute -top-8 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none bg-[#605246] text-white text-[10px] py-0.5 px-2 rounded shadow whitespace-nowrap z-10 font-mono">
                      {bar.stock} pares
                    </div>
                    <div className="w-full bg-[#F4F7F9] rounded-t-xs h-32 flex items-end overflow-hidden border border-[#B1C7D4]/30">
                      <div
                        className={`w-full transition-all duration-500 rounded-t-xs ${
                          isCritical
                            ? "bg-[#5E1C23]"
                            : isLow
                            ? "bg-[#849AAD]"
                            : "bg-[#605246] group-hover:bg-[#5E1C23]"
                        }`}
                        style={{ height: `${bar.stock > 0 ? Math.max(heightPct, 6) : 0}%` }}
                      />
                    </div>
                    <span className="text-[9.5px] font-mono text-[#605246]">{bar.size}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 mt-2 flex items-center justify-between text-[10px] text-[#849AAD]">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#605246]" /> Óptimo
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#849AAD]" /> Bajo (≤12)
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#5E1C23]" /> Crítico (≤4)
              </span>
            </div>
            <span className="font-mono font-bold text-[#605246]">
              {sizeStockData.reduce((a, b) => a + b.stock, 0)} pares totales
            </span>
          </div>
        </div>
      </div>

      {/* =========================================================
          4. PRODUCT INTEREST & EXPENSES BY CATEGORY
      ========================================================= */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 4A: Modelos Más Vistos / Interés en Tienda */}
        <div className="bg-white border border-[#B1C7D4]/60 p-5 sm:p-6 rounded-lg shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#B1C7D4]/30">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#5E1C23]" />
                <h4 className="font-archivo text-sm text-[#605246] uppercase tracking-wide">
                  Top Modelos Más Deseados (Vistas & Carrito)
                </h4>
              </div>
              <Link href="/admin/reports?tab=intereses" className="text-[10px] font-bold text-[#5E1C23] hover:underline uppercase">
                Ver Ranking →
              </Link>
            </div>

            {topInterest.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#849AAD]">
                Aún sin vistas registradas en fichas de producto. Se actualizará automáticamente con cada visita en tienda.
              </div>
            ) : (
              <div className="space-y-3">
                {topInterest.map((p, idx) => {
                  const pct = Math.max(8, Math.round((p.views / maxInterestViews) * 100));
                  return (
                    <div key={p.sku} className="space-y-1">
                      <div className="flex items-center justify-between text-xs gap-2">
                        <span className="font-bold text-[#605246] truncate">
                          <span className="text-[#5E1C23] font-mono mr-1.5">#{idx + 1}</span>
                          {p.name}
                        </span>
                        <span className="font-mono text-[10px] text-[#849AAD] flex-shrink-0">
                          <strong className="text-[#605246]">{p.views}</strong> vistas ·{" "}
                          <strong className="text-emerald-700">{p.addToCarts}</strong> carrito
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-[#EEF2F6] rounded-sm overflow-hidden">
                        <div className="h-full bg-[#5E1C23] rounded-sm" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {trafficSummary && (
            <div className="pt-3 mt-4 border-t border-[#B1C7D4]/30 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#849AAD]">
              <span className="inline-flex items-center gap-1.5">
                <Eye size={13} className="text-[#5E1C23]" />
                <strong className="text-[#605246]">{trafficSummary.uniqueVisitors}</strong> visitantes ·{" "}
                <strong className="text-[#605246]">{trafficSummary.pageViews}</strong> vistas
              </span>
              <span className="font-mono">Permanencia prom: {trafficSummary.avgDuration}</span>
            </div>
          )}
        </div>

        {/* Chart 4B: Distribución de Gastos Operativos */}
        <div className="bg-white border border-[#B1C7D4]/60 p-5 sm:p-6 rounded-lg shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#B1C7D4]/30">
              <div className="flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#5E1C23]" />
                <h4 className="font-archivo text-sm text-[#605246] uppercase tracking-wide">
                  Gastos Operativos por Rubro
                </h4>
              </div>
              <Link href="/admin/finance" className="text-[10px] font-bold text-[#5E1C23] hover:underline uppercase">
                Registrar Gasto →
              </Link>
            </div>

            {expensesByCategory.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#849AAD]">
                Sin gastos operativos capturados aún. Registra facturas XML/PDF en <strong>Gastos & Balance</strong> para visualizar la distribución real.
              </div>
            ) : (
              <div className="space-y-3">
                {expensesByCategory.slice(0, 6).map((cat) => (
                  <div key={cat.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-bold text-[#605246]">{cat.label}</span>
                      <span className="font-mono text-[11px] text-[#605246]">
                        ${cat.total.toLocaleString("es-MX")} <span className="text-[#849AAD]">({cat.share}%)</span>
                      </span>
                    </div>
                    <div className="w-full h-2.5 bg-[#EEF2F6] rounded-sm overflow-hidden">
                      <div
                        className="h-full bg-[#605246] rounded-sm"
                        style={{ width: `${Math.max(cat.share, 5)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pt-3 mt-4 border-t border-[#B1C7D4]/30 flex items-center justify-between text-[11px] text-[#849AAD]">
            <span>Control fiscal CFDI 4.0 & recibos</span>
            <Link href="/admin/reports" className="font-bold text-[#5E1C23] hover:underline">
              Ir al Centro de Reportes →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
