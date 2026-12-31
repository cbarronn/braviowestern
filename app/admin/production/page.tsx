"use client";

import React, { useState, useEffect } from "react";
import {
  Hammer,
  Plus,
  CheckCircle2,
  AlertCircle,
  DollarSign,
  TrendingUp,
  Save,
  X,
  Factory,
  ArrowRight,
  Search,
  Printer,
} from "lucide-react";
import { Product, ProductionOrder, ProductionStage } from "@/lib/types";
import ModelSearchPicker from "@/components/admin/ModelSearchPicker";
import { printProductionOrderPdf } from "@/lib/print/pdf-formats";

interface CostingRow {
  sku: string;
  name: string;
  leatherType: string;
  price: number;
  featuredImage: string;
  isCustomCost: boolean;
  leatherCost: number;
  workshopCost: number;
  packagingCost: number;
  shippingCost: number;
  otherCost: number;
  totalUnitCost: number;
  unitProfit: number;
  marginPercent: number;
  unitsSold: number;
  totalRevenue: number;
  realizedProfit: number;
}

const STAGES: { id: ProductionStage; label: string; color: string }[] = [
  { id: "corte", label: "1. Corte", color: "bg-slate-100 text-slate-800 border-slate-300" },
  { id: "pespunte", label: "2. Pespunte", color: "bg-sky-50 text-sky-800 border-sky-300" },
  { id: "montado", label: "3. Montado", color: "bg-amber-50 text-amber-800 border-amber-300" },
  { id: "adorno", label: "4. Adorno", color: "bg-purple-50 text-purple-800 border-purple-300" },
  { id: "terminado", label: "5. Terminado (En Kárdex)", color: "bg-emerald-50 text-emerald-800 border-emerald-300" },
  { id: "cancelado", label: "Cancelada", color: "bg-red-50 text-red-700 border-red-200" },
];

export default function AdminProductionPage() {
  const [tab, setTab] = useState<"orders" | "costing">("orders");
  const [orders, setOrders] = useState<ProductionOrder[]>([]);
  const [costing, setCosting] = useState<CostingRow[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Create Production Order modal
  const [showModal, setShowModal] = useState(false);
  const [sku, setSku] = useState("");
  const [workshopName, setWorkshopName] = useState("Taller Matriz León, Gto.");
  const [promisedDate, setPromisedDate] = useState(
    new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10)
  );
  const [unitCost, setUnitCost] = useState("");
  const [autoAddExpense, setAutoAddExpense] = useState(true);
  const [notes, setNotes] = useState("");
  const [sizeQuantities, setSizeQuantities] = useState<Record<string, number>>({});

  // Costing search & filter (search-first, don't dump all models)
  const [costingQuery, setCostingQuery] = useState("");
  const [costingLeather, setCostingLeather] = useState("all");
  const [showAllCosting, setShowAllCosting] = useState(false);

  // Costing inline edits
  const [editingSku, setEditingSku] = useState<string | null>(null);
  const [costDraft, setCostDraft] = useState({
    leatherCost: 0,
    workshopCost: 0,
    packagingCost: 95,
    shippingCost: 185,
    otherCost: 50,
  });

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4500);
  };

  const loadData = async () => {
    try {
      const res = await fetch("/api/admin/production", { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setOrders(data.orders || []);
        setCosting(data.costing || []);
        setProducts(data.products || []);
        if (!sku && data.products?.length > 0) setSku(data.products[0].sku);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const selectedProduct = products.find((p) => p.sku === sku);

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    const items = Object.entries(sizeQuantities)
      .filter(([, q]) => Number(q) > 0)
      .map(([size, q]) => ({ size, qty: Number(q) }));
    if (items.length === 0) {
      showToast("Indica al menos 1 par en alguna talla.", "error");
      return;
    }

    try {
      const res = await fetch("/api/admin/production", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku,
          items,
          unitCost: unitCost ? Number(unitCost) : undefined,
          workshopName,
          promisedDate,
          autoAddExpense,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "Error creando orden.", "error");
        return;
      }
      showToast(`Orden de producción ${data.order.folio} enviada a taller.`);
      setShowModal(false);
      setSizeQuantities({});
      setUnitCost("");
      setNotes("");
      loadData();
    } catch {
      showToast("Error de conexión.", "error");
    }
  };

  const handleStageChange = async (id: string, nextStage: ProductionStage) => {
    if (
      nextStage === "terminado" &&
      !confirm(
        "¿Marcar como TERMINADO? Los pares ingresarán automáticamente al Inventario/Kárdex (y se registrará el costo en Gastos si está activado)."
      )
    ) {
      return;
    }
    try {
      const res = await fetch("/api/admin/production", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, stage: nextStage }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(
          nextStage === "terminado"
            ? `Orden ${data.order.folio} terminada: stock ingresado al Kárdex.`
            : `Orden ${data.order.folio} movida a ${nextStage}.`
        );
        loadData();
      }
    } catch {
      showToast("Error actualizando etapa.", "error");
    }
  };

  const handleSaveCost = async (targetSku: string) => {
    try {
      const res = await fetch("/api/admin/production", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "save_costing",
          sku: targetSku,
          ...costDraft,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Costeo unitario de ${targetSku} actualizado.`);
        setEditingSku(null);
        loadData();
      }
    } catch {
      showToast("Error guardando costeo.", "error");
    }
  };

  const avgMargin =
    costing.length > 0
      ? (costing.reduce((s, c) => s + c.marginPercent, 0) / costing.length).toFixed(1)
      : "0";
  const activeOrders = orders.filter((o) => o.stage !== "terminado" && o.stage !== "cancelado");
  const pairsInWorkshop = activeOrders.reduce((s, o) => s + o.totalPairs, 0);

  return (
    <div className="space-y-6 max-w-7xl mx-auto text-[#605246]">
      {toast && (
        <div
          className={`fixed top-6 right-6 z-50 bg-white border-2 px-5 py-3 shadow-2xl flex items-center gap-3 text-xs rounded-sm ${
            toast.type === "success" ? "border-emerald-500 text-emerald-800" : "border-red-500 text-red-800"
          }`}
        >
          {toast.type === "success" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-[#B1C7D4]/50 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Factory size={16} className="text-[#5E1C23]" />
            <span className="text-[10px] font-bold tracking-[0.2em] text-[#849AAD] uppercase">
              Manufactura Artesanal · León, Guanajuato
            </span>
          </div>
          <h1 className="font-archivo text-2xl sm:text-3xl uppercase tracking-wider">
            TALLER, PRODUCCIÓN &amp; COSTEO UNITARIO
          </h1>
          <p className="text-xs text-[#849AAD] mt-1">
            Controla lotes de fabricación por etapa con ingreso automático a Kárdex y conoce la utilidad neta real de cada modelo.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-[#5E1C23] hover:bg-[#47151a] text-white text-xs font-bold uppercase tracking-wider rounded-sm shadow-sm"
        >
          <Plus size={15} /> Nueva Orden de Producción
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#B1C7D4]/60 p-4 rounded-sm">
          <span className="text-[10px] uppercase font-bold text-[#849AAD]">Órdenes Activas</span>
          <div className="font-archivo text-2xl mt-1">{activeOrders.length}</div>
        </div>
        <div className="bg-white border border-[#B1C7D4]/60 p-4 rounded-sm">
          <span className="text-[10px] uppercase font-bold text-[#849AAD]">Pares en Taller</span>
          <div className="font-archivo text-2xl text-[#5E1C23] mt-1">{pairsInWorkshop}</div>
        </div>
        <div className="bg-white border border-[#B1C7D4]/60 p-4 rounded-sm">
          <span className="text-[10px] uppercase font-bold text-[#849AAD]">Margen Bruto Promedio</span>
          <div className="font-archivo text-2xl text-emerald-700 mt-1">{avgMargin}%</div>
        </div>
        <div className="bg-white border border-[#B1C7D4]/60 p-4 rounded-sm">
          <span className="text-[10px] uppercase font-bold text-[#849AAD]">Lotes Terminados</span>
          <div className="font-archivo text-2xl mt-1">
            {orders.filter((o) => o.stage === "terminado").length}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-[#B1C7D4]/50 pb-1 text-xs">
        <button
          type="button"
          onClick={() => setTab("orders")}
          className={`px-4 py-2 font-bold uppercase tracking-wider border-b-2 flex items-center gap-2 ${
            tab === "orders"
              ? "border-[#5E1C23] text-[#5E1C23] bg-[#5E1C23]/5"
              : "border-transparent text-[#849AAD]"
          }`}
        >
          <Hammer size={14} /> Órdenes de Producción ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("costing")}
          className={`px-4 py-2 font-bold uppercase tracking-wider border-b-2 flex items-center gap-2 ${
            tab === "costing"
              ? "border-[#5E1C23] text-[#5E1C23] bg-[#5E1C23]/5"
              : "border-transparent text-[#849AAD]"
          }`}
        >
          <TrendingUp size={14} /> Costeo &amp; Rentabilidad por Modelo ({costing.length})
        </button>
      </div>

      {tab === "orders" ? (
        <div className="bg-white border border-[#B1C7D4]/60 rounded-sm overflow-x-auto shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFB] border-b border-[#B1C7D4]/50 text-[10px] uppercase text-[#849AAD]">
              <tr>
                <th className="p-3.5">Folio / Promesa</th>
                <th className="p-3.5">Modelo &amp; Taller</th>
                <th className="p-3.5">Corrida (Tallas)</th>
                <th className="p-3.5 text-right">Costo Lote</th>
                <th className="p-3.5">Etapa Actual</th>
                <th className="p-3.5 text-right">Avanzar Etapa</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#B1C7D4]/30">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-10 text-center text-[#849AAD]">
                    No hay órdenes de producción registradas. Pulsa <strong>Nueva Orden de Producción</strong> para enviar un lote al taller.
                  </td>
                </tr>
              ) : (
                orders.map((o) => {
                  const stageMeta = STAGES.find((s) => s.id === o.stage) || STAGES[0];
                  const nextMap: Record<string, ProductionStage | null> = {
                    corte: "pespunte",
                    pespunte: "montado",
                    montado: "adorno",
                    adorno: "terminado",
                  };
                  const nextStage = nextMap[o.stage] || null;
                  return (
                    <tr key={o.id} className="hover:bg-[#F8FAFB]">
                      <td className="p-3.5 font-mono text-[11px]">
                        <div className="font-bold text-[#5E1C23]">{o.folio}</div>
                        <div className="text-[#849AAD]">Entrega: {o.promisedDate}</div>
                      </td>
                      <td className="p-3.5">
                        <div className="font-bold">{o.productName}</div>
                        <div className="text-[11px] text-[#849AAD]">
                          {o.sku} · {o.workshopName}
                        </div>
                      </td>
                      <td className="p-3.5">
                        <div className="font-bold mb-1">{o.totalPairs} pares</div>
                        <div className="flex flex-wrap gap-1">
                          {o.items.map((it) => (
                            <span
                              key={it.size}
                              className="px-1.5 py-0.5 bg-[#F4F7F9] border border-[#B1C7D4]/60 rounded text-[10px] font-mono"
                            >
                              {it.size}: <strong>{it.qty}</strong>
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="p-3.5 text-right font-mono">
                        <div className="font-bold">${o.totalCost.toLocaleString("es-MX")}</div>
                        <div className="text-[10px] text-[#849AAD]">${o.unitCost}/par</div>
                      </td>
                      <td className="p-3.5">
                        <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase border ${stageMeta.color}`}>
                          {stageMeta.label}
                        </span>
                      </td>
                      <td className="p-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => printProductionOrderPdf(o)}
                            className="px-2.5 py-1.5 bg-[#FAF5F5] hover:bg-[#5E1C23] hover:text-white border border-[#5E1C23]/40 text-[#5E1C23] text-[10px] font-bold uppercase rounded-sm inline-flex items-center gap-1 transition-colors"
                            title="Imprimir Orden de Producción en PDF"
                          >
                            <Printer size={11} /> PDF
                          </button>
                          {nextStage ? (
                            <button
                              type="button"
                              onClick={() => handleStageChange(o.id, nextStage)}
                              className="px-3 py-1.5 bg-[#5E1C23] hover:bg-[#47151a] text-white text-[10px] font-bold uppercase rounded-sm inline-flex items-center gap-1"
                            >
                              <span>Pasar a {nextStage}</span>
                              <ArrowRight size={11} />
                            </button>
                          ) : (
                            <span className="text-[10px] text-emerald-700 font-bold uppercase">
                              {o.kardexApplied ? "✓ En Kárdex" : o.stage}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      ) : (
        /* TAB 2: COSTING & MARGIN */
        (() => {
          const leatherTypes = Array.from(new Set(costing.map((c) => c.leatherType).filter(Boolean))).sort();
          const hasFilter = costingQuery.trim().length > 0 || costingLeather !== "all";
          const filteredCosting = costing.filter((c) => {
            const q = costingQuery.trim().toLowerCase();
            const matchQ = !q || c.name.toLowerCase().includes(q) || c.sku.toLowerCase().includes(q) || (c.leatherType || "").toLowerCase().includes(q);
            const matchL = costingLeather === "all" || c.leatherType === costingLeather;
            return matchQ && matchL;
          });
          const visibleCosting = hasFilter || showAllCosting ? filteredCosting : [];

          return (
        <div className="space-y-3">
          <div className="bg-white border border-[#B1C7D4]/60 rounded-sm p-3.5 flex flex-wrap items-center gap-3 shadow-xs">
            <div className="relative flex-1 min-w-[220px]">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#849AAD]" />
              <input
                type="text"
                value={costingQuery}
                onChange={(e) => setCostingQuery(e.target.value)}
                placeholder="Teclea modelo, SKU o piel para consultar/editar costeo..."
                className="w-full bg-[#F4F7F9] border border-[#B1C7D4] pl-8 pr-3 py-2 text-xs text-[#605246] focus:outline-none focus:border-[#5E1C23] rounded-sm"
              />
            </div>
            <select
              value={costingLeather}
              onChange={(e) => setCostingLeather(e.target.value)}
              className="bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 text-xs text-[#605246] rounded-sm"
            >
              <option value="all">Todas las pieles</option>
              {leatherTypes.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
            {!hasFilter && (
              <button
                type="button"
                onClick={() => setShowAllCosting((v) => !v)}
                className="px-3 py-2 text-[11px] font-bold uppercase border border-[#B1C7D4] bg-white hover:bg-[#F4F7F9] text-[#605246] rounded-sm"
              >
                {showAllCosting ? "Ocultar lista" : `Ver todos (${costing.length})`}
              </button>
            )}
          </div>

          <div className="bg-white border border-[#B1C7D4]/60 rounded-sm overflow-x-auto shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFB] border-b border-[#B1C7D4]/50 text-[10px] uppercase text-[#849AAD]">
              <tr>
                <th className="p-3">Modelo / SKU</th>
                <th className="p-3 text-right">Precio Venta</th>
                <th className="p-3 text-right">Piel</th>
                <th className="p-3 text-right">Taller</th>
                <th className="p-3 text-right">Caja / Envío / Otros</th>
                <th className="p-3 text-right">Costo Total</th>
                <th className="p-3 text-right">Utilidad / Par</th>
                <th className="p-3 text-center">Margen %</th>
                <th className="p-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#B1C7D4]/30">
              {visibleCosting.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-xs text-[#849AAD]">
                    {hasFilter
                      ? "Sin modelos que coincidan con tu búsqueda."
                      : `Teclea el nombre, SKU o tipo de piel arriba para consultar su costeo (${costing.length} modelos disponibles).`}
                  </td>
                </tr>
              ) : visibleCosting.map((c) => {
                const isEdit = editingSku === c.sku;
                return (
                  <tr key={c.sku} className="hover:bg-[#F8FAFB]">
                    <td className="p-3">
                      <div className="font-bold">{c.name}</div>
                      <div className="text-[10px] font-mono text-[#849AAD]">
                        {c.sku} {c.isCustomCost ? "· Costo real" : "· Estimado"}
                      </div>
                    </td>
                    <td className="p-3 text-right font-mono font-bold">
                      ${c.price.toLocaleString("es-MX")}
                    </td>
                    <td className="p-3 text-right font-mono">
                      {isEdit ? (
                        <input
                          type="number"
                          value={costDraft.leatherCost}
                          onChange={(e) =>
                            setCostDraft({ ...costDraft, leatherCost: Number(e.target.value) })
                          }
                          className="w-20 bg-[#F4F7F9] border border-[#5E1C23] px-1.5 py-1 text-right"
                        />
                      ) : (
                        `$${c.leatherCost}`
                      )}
                    </td>
                    <td className="p-3 text-right font-mono">
                      {isEdit ? (
                        <input
                          type="number"
                          value={costDraft.workshopCost}
                          onChange={(e) =>
                            setCostDraft({ ...costDraft, workshopCost: Number(e.target.value) })
                          }
                          className="w-20 bg-[#F4F7F9] border border-[#5E1C23] px-1.5 py-1 text-right"
                        />
                      ) : (
                        `$${c.workshopCost}`
                      )}
                    </td>
                    <td className="p-3 text-right font-mono text-[11px]">
                      {isEdit ? (
                        <div className="flex gap-1 justify-end">
                          <input
                            type="number"
                            title="Caja/Empaque"
                            value={costDraft.packagingCost}
                            onChange={(e) =>
                              setCostDraft({ ...costDraft, packagingCost: Number(e.target.value) })
                            }
                            className="w-16 bg-[#F4F7F9] border border-[#5E1C23] px-1 py-1 text-right"
                          />
                          <input
                            type="number"
                            title="Envío"
                            value={costDraft.shippingCost}
                            onChange={(e) =>
                              setCostDraft({ ...costDraft, shippingCost: Number(e.target.value) })
                            }
                            className="w-16 bg-[#F4F7F9] border border-[#5E1C23] px-1 py-1 text-right"
                          />
                          <input
                            type="number"
                            title="Otros"
                            value={costDraft.otherCost}
                            onChange={(e) =>
                              setCostDraft({ ...costDraft, otherCost: Number(e.target.value) })
                            }
                            className="w-16 bg-[#F4F7F9] border border-[#5E1C23] px-1 py-1 text-right"
                          />
                        </div>
                      ) : (
                        `$${c.packagingCost} / $${c.shippingCost} / $${c.otherCost}`
                      )}
                    </td>
                    <td className="p-3 text-right font-mono font-bold text-rose-700">
                      ${c.totalUnitCost.toLocaleString("es-MX")}
                    </td>
                    <td className="p-3 text-right font-mono font-bold text-emerald-700">
                      +${c.unitProfit.toLocaleString("es-MX")}
                    </td>
                    <td className="p-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded font-mono font-bold text-[11px] ${
                          c.marginPercent >= 50
                            ? "bg-emerald-50 text-emerald-700"
                            : c.marginPercent >= 35
                            ? "bg-amber-50 text-amber-800"
                            : "bg-red-50 text-red-700"
                        }`}
                      >
                        {c.marginPercent}%
                      </span>
                    </td>
                    <td className="p-3 text-right">
                      {isEdit ? (
                        <div className="inline-flex gap-1">
                          <button
                            type="button"
                            onClick={() => handleSaveCost(c.sku)}
                            className="px-2.5 py-1 bg-[#5E1C23] text-white text-[10px] font-bold uppercase rounded-sm inline-flex items-center gap-1"
                          >
                            <Save size={11} /> Guardar
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingSku(null)}
                            className="px-2 py-1 border border-[#B1C7D4] text-[10px] rounded-sm"
                          >
                            ×
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSku(c.sku);
                            setCostDraft({
                              leatherCost: c.leatherCost,
                              workshopCost: c.workshopCost,
                              packagingCost: c.packagingCost,
                              shippingCost: c.shippingCost,
                              otherCost: c.otherCost,
                            });
                          }}
                          className="px-2.5 py-1 bg-white hover:bg-[#F4F7F9] border border-[#B1C7D4] text-[10px] font-bold uppercase rounded-sm inline-flex items-center gap-1"
                        >
                          <DollarSign size={11} /> Costear
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </div>
        </div>
          );
        })()
      )}

      {/* Modal: New Production Order */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#B1C7D4] w-full max-w-2xl rounded-sm shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center border-b border-[#B1C7D4]/40 pb-3">
              <h3 className="font-archivo text-lg uppercase">Nueva Orden de Producción al Taller</h3>
              <button type="button" onClick={() => setShowModal(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateOrder} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#849AAD] mb-1">
                    Buscar Modelo a Fabricar
                  </label>
                  <ModelSearchPicker
                    products={products}
                    value={sku}
                    onChange={(next) => {
                      setSku(next);
                      setSizeQuantities({});
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#849AAD] mb-1">
                    Taller / Maquilador
                  </label>
                  <input
                    type="text"
                    value={workshopName}
                    onChange={(e) => setWorkshopName(e.target.value)}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 rounded-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-[#849AAD] mb-2">
                  Corrida de Tallas (Pares a producir por talla)
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {(selectedProduct?.variants || []).map((v) => (
                    <div
                      key={v.size}
                      className="p-2 bg-[#F8FAFB] border border-[#B1C7D4]/60 rounded-sm text-center"
                    >
                      <div className="font-mono font-bold text-[11px]">{v.size}</div>
                      <div className="text-[9px] text-[#849AAD] mb-1">Actual: {v.stock}</div>
                      <input
                        type="number"
                        min="0"
                        placeholder="0"
                        value={sizeQuantities[v.size] || ""}
                        onChange={(e) =>
                          setSizeQuantities({
                            ...sizeQuantities,
                            [v.size]: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-full bg-white border border-[#B1C7D4] px-1.5 py-1 text-center font-mono rounded-sm"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#849AAD] mb-1">
                    Costo Unitario Taller (MXN · opcional)
                  </label>
                  <input
                    type="number"
                    min="0"
                    placeholder="Auto desde Costeo Unitario"
                    value={unitCost}
                    onChange={(e) => setUnitCost(e.target.value)}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 font-mono rounded-sm"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#849AAD] mb-1">
                    Fecha Promesa de Entrega
                  </label>
                  <input
                    type="date"
                    value={promisedDate}
                    onChange={(e) => setPromisedDate(e.target.value)}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 rounded-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoAddExpense}
                  onChange={(e) => setAutoAddExpense(e.target.checked)}
                  className="accent-[#5E1C23] w-4 h-4"
                />
                <span>Registrar automáticamente el costo del lote en <strong>Gastos &amp; Balance</strong> al terminar</span>
              </label>

              <textarea
                rows={2}
                placeholder="Especificaciones de piel, suela, horma o acabado..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 rounded-sm"
              />

              <div className="flex justify-end gap-2 pt-3 border-t border-[#B1C7D4]/40">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 border border-[#B1C7D4] rounded-sm text-xs font-bold uppercase"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#5E1C23] hover:bg-[#47151a] text-white rounded-sm text-xs font-bold uppercase"
                >
                  Crear Orden de Producción
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
