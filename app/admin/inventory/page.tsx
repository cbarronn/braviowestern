"use client";

import React, { useState, useEffect } from "react";
import {
  Search,
  CheckCircle2,
  AlertCircle,
  X,
  Ban,
  Plus,
  BookOpen,
  Boxes,
  Download,
  ArrowUpRight,
  ArrowDownRight,
  Printer,
} from "lucide-react";
import { InventoryRecord, KardexEntry, KardexMovementType } from "@/lib/types";
import { CruzDeHierro } from "@/components/ui/BravioLogo";
import ModelSearchPicker from "@/components/admin/ModelSearchPicker";
import { printKardexMovementPdf } from "@/lib/print/pdf-formats";

const ALL_SIZES = [
  "22", "22.5", "23", "23.5", "24", "24.5",
  "25", "25.5", "26", "26.5", "27", "27.5",
  "28", "28.5", "29", "29.5", "30",
];

const MOVEMENT_TYPES: {
  id: KardexMovementType;
  label: string;
  direction: "entrada" | "salida";
  badgeClass: string;
  placeholderRef: string;
  placeholderNotes: string;
}[] = [
  {
    id: "produccion",
    label: "Entrada por Producción / Taller (+)",
    direction: "entrada",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-300",
    placeholderRef: "Ej. LOTE-TALLER-042",
    placeholderNotes: "Ej. Entrega de taller León, lote terminado de gamuza",
  },
  {
    id: "venta",
    label: "Salida por Venta Mostrador / Mayoreo (-)",
    direction: "salida",
    badgeClass: "bg-blue-50 text-blue-800 border-blue-300",
    placeholderRef: "Ej. VENTA-SHOWROOM-18",
    placeholderNotes: "Ej. Venta directa en showroom / cliente mayoreo",
  },
  {
    id: "devolucion",
    label: "Entrada por Devolución / Cambio de Talla (+)",
    direction: "entrada",
    badgeClass: "bg-teal-50 text-teal-800 border-teal-300",
    placeholderRef: "Ej. BW-104520",
    placeholderNotes: "Ej. Reingreso en buen estado por cambio de medida",
  },
  {
    id: "ajuste_positivo",
    label: "Ajuste Físico Positivo (+)",
    direction: "entrada",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-300",
    placeholderRef: "Ej. CONTEO-DIC-2026",
    placeholderNotes: "Ej. Sobrante encontrado en conteo físico de almacén",
  },
  {
    id: "ajuste_negativo",
    label: "Ajuste Físico Negativo / Merma / Muestra (-)",
    direction: "salida",
    badgeClass: "bg-orange-50 text-orange-800 border-orange-300",
    placeholderRef: "Ej. MERMA-012",
    placeholderNotes: "Ej. Par enviado a sesión fotográfica / defecto de piel",
  },
  {
    id: "traspaso",
    label: "Traspaso / Consignación (-)",
    direction: "salida",
    badgeClass: "bg-purple-50 text-purple-800 border-purple-300",
    placeholderRef: "Ej. TRASP-MTY-03",
    placeholderNotes: "Ej. Envío a punto de venta / expo western",
  },
  {
    id: "baja_agotado",
    label: "Marcar Sin Existencia (Dejar en 0)",
    direction: "salida",
    badgeClass: "bg-red-50 text-red-700 border-red-300",
    placeholderRef: "Ej. CIERRE-TEMP",
    placeholderNotes: "Ej. Talla agotada en físico, se bloquea venta en tienda",
  },
];

export default function AdminInventoryPage() {
  const [activeTab, setActiveTab] = useState<"matrix" | "kardex">("matrix");
  const [inventory, setInventory] = useState<InventoryRecord[]>([]);
  const [kardex, setKardex] = useState<KardexEntry[]>([]);
  const [query, setQuery] = useState("");
  const [leatherFilter, setLeatherFilter] = useState<string>("all");
  const [stockFilter, setStockFilter] = useState<"all" | "in_stock" | "low" | "out">("all");
  const [showAllMatrix, setShowAllMatrix] = useState(false);
  const [matrixPage, setMatrixPage] = useState(1);
  const [kardexTypeFilter, setKardexTypeFilter] = useState<string>("all");
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [saving, setSaving] = useState(false);

  // Controlled Movement Modal (replaces loose inline edits)
  const [movementModal, setMovementModal] = useState<{
    isOpen: boolean;
    sku: string;
    productName: string;
    size: string;
    currentStock: number;
    type: KardexMovementType;
    quantity: number;
    reference: string;
    notes: string;
  } | null>(null);

  // Full Model Out-of-Stock Documented Modal
  const [exhaustModel, setExhaustModel] = useState<{
    item: InventoryRecord;
    reference: string;
    notes: string;
  } | null>(null);

  const fetchData = async () => {
    try {
      const res = await fetch("/api/admin/inventory");
      const data = await res.json();
      if (data.inventory) setInventory(data.inventory);
      if (data.kardex) setKardex(data.kardex);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const openMovementModal = (item: InventoryRecord, size: string) => {
    const current = item.sizes[size]?.physical ?? 0;
    setMovementModal({
      isOpen: true,
      sku: item.sku,
      productName: item.productName,
      size,
      currentStock: current,
      type: "produccion",
      quantity: 1,
      reference: "",
      notes: "",
    });
  };

  const openGenericMovementModal = () => {
    const first = inventory[0];
    if (!first) return;
    const firstSize = Object.keys(first.sizes)[0] || "27";
    openMovementModal(first, firstSize);
  };

  const computeProjectedStock = () => {
    if (!movementModal) return 0;
    if (movementModal.type === "baja_agotado") return 0;
    const qty = Math.max(0, Math.floor(Number(movementModal.quantity) || 0));
    const meta = MOVEMENT_TYPES.find((m) => m.id === movementModal.type);
    if (meta?.direction === "entrada") {
      return movementModal.currentStock + qty;
    }
    return Math.max(0, movementModal.currentStock - qty);
  };

  const handleSaveMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!movementModal) return;

    if (!movementModal.notes.trim()) {
      showToast("Documenta el motivo u observación del movimiento.", "error");
      return;
    }
    if (movementModal.type !== "baja_agotado" && movementModal.quantity <= 0) {
      showToast("La cantidad del movimiento debe ser mayor a 0.", "error");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku: movementModal.sku,
          size: movementModal.size,
          type: movementModal.type,
          quantity: movementModal.type === "baja_agotado" ? movementModal.currentStock : Number(movementModal.quantity),
          reference: movementModal.reference.trim(),
          notes: movementModal.notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "Error al registrar movimiento.", "error");
        return;
      }

      showToast(
        `Movimiento ${data.entry?.folio || ""} registrado en Kárdex (${movementModal.sku} · ${movementModal.size} MX).`
      );
      setMovementModal(null);
      fetchData();
    } catch {
      showToast("Error de conexión al registrar movimiento.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmExhaustModel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exhaustModel) return;
    if (!exhaustModel.notes.trim()) {
      showToast("Indica el motivo para marcar sin existencia en el Kárdex.", "error");
      return;
    }

    const sizesMap: Record<string, number> = {};
    Object.keys(exhaustModel.item.sizes).forEach((sz) => {
      sizesMap[sz] = 0;
    });

    setSaving(true);
    try {
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku: exhaustModel.item.sku,
          sizesMap,
          type: "baja_agotado",
          reference: exhaustModel.reference.trim() || "BAJA-MODELO",
          notes: exhaustModel.notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "No se pudo agotar el modelo.", "error");
        return;
      }
      showToast(`${exhaustModel.item.sku} agotado y documentado en Kárdex.`);
      setExhaustModel(null);
      fetchData();
    } catch {
      showToast("Error de conexión.", "error");
    } finally {
      setSaving(false);
    }
  };

  const leatherOptions = Array.from(
    new Set(inventory.map((i) => i.leatherType).filter(Boolean))
  ).sort();

  const hasMatrixFilter =
    query.trim().length > 0 || leatherFilter !== "all" || stockFilter !== "all";

  const filteredInventory = inventory.filter((item) => {
    const q = query.trim().toLowerCase();
    const matchQuery =
      !q ||
      item.sku.toLowerCase().includes(q) ||
      item.productName.toLowerCase().includes(q) ||
      item.leatherType.toLowerCase().includes(q);
    const matchLeather = leatherFilter === "all" || item.leatherType === leatherFilter;
    const matchStock =
      stockFilter === "all" ||
      (stockFilter === "in_stock" && item.totalPhysical > 0) ||
      (stockFilter === "low" && item.totalPhysical > 0 && item.totalPhysical <= 5) ||
      (stockFilter === "out" && item.totalPhysical === 0);
    return matchQuery && matchLeather && matchStock;
  });

  const MATRIX_PAGE_SIZE = 10;
  const totalMatrixPages = Math.max(1, Math.ceil(filteredInventory.length / MATRIX_PAGE_SIZE));
  const safeMatrixPage = Math.min(matrixPage, totalMatrixPages);
  const visibleInventory =
    hasMatrixFilter || showAllMatrix
      ? filteredInventory.slice(
          (safeMatrixPage - 1) * MATRIX_PAGE_SIZE,
          safeMatrixPage * MATRIX_PAGE_SIZE
        )
      : [];

  const pickerProducts = inventory.map((i) => ({
    sku: i.sku,
    name: i.productName,
    leatherType: i.leatherType,
    variants: Object.entries(i.sizes).map(([size, d]) => ({ size, stock: d.physical })),
  }));

  const filteredKardex = kardex.filter((entry) => {
    const matchType = kardexTypeFilter === "all" || entry.type === kardexTypeFilter;
    const q = query.toLowerCase();
    const matchQuery =
      !q ||
      entry.folio.toLowerCase().includes(q) ||
      entry.sku.toLowerCase().includes(q) ||
      entry.productName.toLowerCase().includes(q) ||
      entry.reference.toLowerCase().includes(q) ||
      entry.notes.toLowerCase().includes(q) ||
      entry.user.toLowerCase().includes(q);
    return matchType && matchQuery;
  });

  const visibleSizes = ALL_SIZES.filter((sz) =>
    filteredInventory.some((item) => item.sizes[sz] !== undefined)
  );
  const columns =
    visibleSizes.length > 0
      ? visibleSizes
      : ["25", "25.5", "26", "26.5", "27", "27.5", "28", "28.5", "29", "30"];

  const activeMovementMeta = movementModal
    ? MOVEMENT_TYPES.find((m) => m.id === movementModal.type) || MOVEMENT_TYPES[0]
    : null;

  return (
    <div className="space-y-6 font-[SpaceGrotesk] text-[#605246]">
      {/* Toast Alert */}
      {toast && (
        <div
          className={`fixed top-6 right-6 z-50 bg-white border-2 px-5 py-3 shadow-2xl flex items-center gap-3 text-xs font-bold ${
            toast.type === "success"
              ? "border-emerald-500 text-emerald-800"
              : "border-red-500 text-red-800"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 size={18} className="text-emerald-600 flex-shrink-0" />
          ) : (
            <AlertCircle size={18} className="text-red-600 flex-shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-[#B1C7D4]/40 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <CruzDeHierro size={14} color="#5E1C23" />
            <span className="text-[10px] tracking-[0.2em] text-[#849AAD] uppercase font-bold">
              Control de Almacén & Kárdex Documentado · León Gto
            </span>
          </div>
          <h1 className="font-archivo text-2xl sm:text-3xl text-[#605246] uppercase tracking-wide">
            INVENTARIO & KÁRDEX
          </h1>
          <p className="text-xs text-[#849AAD] mt-1">
            Cada entrada de producción, venta, devolución o ajuste queda registrada con folio, referencia, motivo y usuario.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => (window.location.href = "/api/admin/inventory/kardex-export")}
            className="flex items-center gap-2 px-3.5 py-2.5 bg-white border border-[#B1C7D4] hover:bg-[#F4F7F9] text-xs font-bold uppercase tracking-wider text-[#605246] shadow-xs"
          >
            <Download size={14} className="text-[#5E1C23]" />
            <span>Exportar Kárdex (.xlsx)</span>
          </button>

          <button
            onClick={openGenericMovementModal}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#5E1C23] hover:bg-[#47151a] text-white text-xs font-bold uppercase tracking-wider shadow-sm"
          >
            <Plus size={15} />
            <span>Registrar Movimiento</span>
          </button>
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab("matrix")}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider border inline-flex items-center gap-2 transition-colors ${
              activeTab === "matrix"
                ? "bg-[#5E1C23] border-[#5E1C23] text-white shadow-xs"
                : "bg-white border-[#B1C7D4] text-[#605246] hover:bg-[#F4F7F9]"
            }`}
          >
            <Boxes size={14} />
            <span>Matriz de Existencias</span>
          </button>
          <button
            onClick={() => setActiveTab("kardex")}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider border inline-flex items-center gap-2 transition-colors ${
              activeTab === "kardex"
                ? "bg-[#5E1C23] border-[#5E1C23] text-white shadow-xs"
                : "bg-white border-[#B1C7D4] text-[#605246] hover:bg-[#F4F7F9]"
            }`}
          >
            <BookOpen size={14} />
            <span>Libro Kárdex ({kardex.length})</span>
          </button>
        </div>

        <div className="relative w-full sm:w-80">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#849AAD]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              activeTab === "matrix"
                ? "Buscar modelo o SKU..."
                : "Buscar folio, SKU, referencia o motivo..."
            }
            className="w-full bg-white border border-[#B1C7D4] pl-9 pr-4 py-2 text-xs text-[#605246] placeholder-[#849AAD] focus:outline-none focus:border-[#5E1C23] shadow-xs"
          />
        </div>
      </div>

      {/* TAB 1: MATRIZ DE EXISTENCIAS */}
      {activeTab === "matrix" && (
        <>
          <div className="bg-white border border-[#B1C7D4]/60 p-3.5 rounded flex flex-wrap items-center justify-between gap-3 shadow-xs">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {(
                [
                  { id: "all", label: "Todos" },
                  { id: "in_stock", label: "Con Existencia" },
                  { id: "low", label: "Stock Bajo (≤5)" },
                  { id: "out", label: "Agotados (0)" },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setStockFilter(st.id);
                    setMatrixPage(1);
                  }}
                  className={`px-2.5 py-1 text-[11px] font-bold uppercase border rounded-sm transition-colors ${
                    stockFilter === st.id
                      ? "bg-[#5E1C23] border-[#5E1C23] text-white"
                      : "bg-[#F8FAFB] border-[#B1C7D4] text-[#605246] hover:bg-white"
                  }`}
                >
                  {st.label}
                </button>
              ))}

              <select
                value={leatherFilter}
                onChange={(e) => {
                  setLeatherFilter(e.target.value);
                  setMatrixPage(1);
                }}
                className="bg-[#F8FAFB] border border-[#B1C7D4] px-2.5 py-1 text-[11px] text-[#605246] rounded-sm"
              >
                <option value="all">Todas las pieles</option>
                {leatherOptions.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-3 text-[11px]">
              {!hasMatrixFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setShowAllMatrix((v) => !v);
                    setMatrixPage(1);
                  }}
                  className="px-3 py-1.5 text-[11px] font-bold uppercase border border-[#5E1C23] text-[#5E1C23] hover:bg-[#FAF5F5] rounded-sm"
                >
                  {showAllMatrix ? "Ocultar lista" : `Ver todos (${inventory.length})`}
                </button>
              )}
              <span className="flex items-center gap-1 text-[#849AAD] font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-500" /> Disp.
                <span className="w-2 h-2 rounded-full bg-amber-500 ml-1.5" /> &lt;3
                <span className="w-2 h-2 rounded-full bg-red-500 ml-1.5" /> 0
              </span>
            </div>
          </div>

          <div className="bg-white border border-[#B1C7D4]/60 overflow-x-auto shadow-xs rounded">
            <table className="w-full text-center text-xs">
              <thead className="bg-[#F4F7F9] border-b border-[#B1C7D4]/40 text-[#849AAD] uppercase tracking-wider text-[10px] font-bold">
                <tr>
                  <th className="p-3 text-left">SKU / Modelo</th>
                  <th className="p-3">Total</th>
                  {columns.map((sz) => (
                    <th key={sz} className="p-2.5 font-mono">
                      {sz}
                    </th>
                  ))}
                  <th className="p-3">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#B1C7D4]/20 text-[#605246]">
                {visibleInventory.length === 0 ? (
                  <tr>
                    <td colSpan={columns.length + 3} className="p-8 text-center text-xs text-[#849AAD]">
                      {hasMatrixFilter
                        ? "No se encontraron modelos con ese criterio de búsqueda."
                        : `Teclea un modelo, SKU o piel en el buscador superior — o elige un filtro — para consultar sus tallas (${inventory.length} modelos en inventario).`}
                    </td>
                  </tr>
                ) : visibleInventory.map((item) => (
                  <tr key={item.sku} className="hover:bg-[#F4F7F9]/50 transition-colors">
                    <td className="p-3 text-left min-w-[200px]">
                      <span className="font-mono text-[#5E1C23] text-[10px] block font-bold">
                        {item.sku}
                      </span>
                      <span className="font-archivo text-xs uppercase text-[#605246] block">
                        {item.productName}
                      </span>
                      <span className="text-[10px] text-[#849AAD]">{item.leatherType}</span>
                    </td>
                    <td
                      className={`p-3 font-archivo text-base bg-[#F4F7F9] ${
                        item.totalPhysical === 0 ? "text-red-600" : "text-[#605246]"
                      }`}
                    >
                      {item.totalPhysical}
                    </td>

                    {columns.map((sz) => {
                      const sizeData = item.sizes[sz];
                      if (!sizeData) {
                        return (
                          <td key={sz} className="p-2 border-l border-[#B1C7D4]/20 text-[#849AAD]/40">
                            —
                          </td>
                        );
                      }
                      const isLow = sizeData.physical > 0 && sizeData.physical < 3;
                      const isZero = sizeData.physical === 0;

                      return (
                        <td key={sz} className="p-1.5 border-l border-[#B1C7D4]/30">
                          <button
                            onClick={() => openMovementModal(item, sz)}
                            className={`w-full py-1.5 px-1 rounded font-mono text-xs flex flex-col items-center hover:ring-2 hover:ring-[#5E1C23]/40 transition-all cursor-pointer ${
                              isZero
                                ? "bg-red-50 text-red-600 font-bold"
                                : isLow
                                ? "bg-amber-50 text-amber-700 font-bold"
                                : "text-[#605246] hover:bg-[#5E1C23]/5"
                            }`}
                            title={`Talla ${sz} MX · Stock: ${sizeData.physical} · Click para registrar movimiento de Kárdex`}
                          >
                            <span className="font-bold">{sizeData.physical}</span>
                          </button>
                        </td>
                      );
                    })}

                    <td className="p-2 border-l border-[#B1C7D4]/30">
                      <button
                        onClick={() =>
                          setExhaustModel({
                            item,
                            reference: "",
                            notes: "",
                          })
                        }
                        disabled={item.totalPhysical === 0}
                        className="px-2 py-1 bg-red-50 hover:bg-red-100 disabled:opacity-40 border border-red-200 text-red-700 text-[9px] font-bold uppercase tracking-wider inline-flex items-center gap-1 whitespace-nowrap"
                        title="Documentar baja por agotado en todas las tallas"
                      >
                        <Ban size={11} />
                        <span>Agotar</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {(hasMatrixFilter || showAllMatrix) && totalMatrixPages > 1 && (
            <div className="flex items-center justify-between text-xs bg-white border border-[#B1C7D4]/60 px-4 py-2.5 rounded">
              <span className="text-[#849AAD] font-mono">
                Mostrando {visibleInventory.length} de {filteredInventory.length} modelos · Página {safeMatrixPage} de {totalMatrixPages}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeMatrixPage <= 1}
                  onClick={() => setMatrixPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1 border border-[#B1C7D4] bg-[#F8FAFB] hover:bg-white disabled:opacity-40 font-bold"
                >
                  ← Anterior
                </button>
                <button
                  type="button"
                  disabled={safeMatrixPage >= totalMatrixPages}
                  onClick={() => setMatrixPage((p) => Math.min(totalMatrixPages, p + 1))}
                  className="px-3 py-1 border border-[#B1C7D4] bg-[#F8FAFB] hover:bg-white disabled:opacity-40 font-bold"
                >
                  Siguiente →
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* TAB 2: LIBRO KÁRDEX */}
      {activeTab === "kardex" && (
        <div className="space-y-4">
          {/* Movement Type Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              onClick={() => setKardexTypeFilter("all")}
              className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider border ${
                kardexTypeFilter === "all"
                  ? "bg-[#605246] border-[#605246] text-white"
                  : "bg-white border-[#B1C7D4] text-[#605246] hover:bg-[#F4F7F9]"
              }`}
            >
              Todos ({kardex.length})
            </button>
            {MOVEMENT_TYPES.map((m) => (
              <button
                key={m.id}
                onClick={() => setKardexTypeFilter(m.id)}
                className={`px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider border ${
                  kardexTypeFilter === m.id
                    ? "bg-[#5E1C23] border-[#5E1C23] text-white"
                    : "bg-white border-[#B1C7D4] text-[#605246] hover:bg-[#F4F7F9]"
                }`}
              >
                {m.id.replace("_", " ")}
              </button>
            ))}
          </div>

          <div className="bg-white border border-[#B1C7D4]/60 overflow-x-auto shadow-xs rounded">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F7F9] border-b border-[#B1C7D4]/40 text-[#849AAD] uppercase tracking-wider text-[10px] font-bold">
                <tr>
                  <th className="p-3">Folio / Fecha</th>
                  <th className="p-3">Tipo de Movimiento</th>
                  <th className="p-3">SKU / Talla</th>
                  <th className="p-3 text-center">Anterior</th>
                  <th className="p-3 text-center">Mov.</th>
                  <th className="p-3 text-center">Saldo Final</th>
                  <th className="p-3">Referencia & Motivo</th>
                  <th className="p-3">Usuario</th>
                  <th className="p-3 text-right">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#B1C7D4]/20 text-[#605246]">
                {filteredKardex.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="p-10 text-center text-xs text-[#849AAD]">
                      Aún no hay movimientos registrados en el Kárdex. Haz clic en cualquier talla de la matriz o usa <strong>Registrar Movimiento</strong>.
                    </td>
                  </tr>
                ) : (
                  filteredKardex.map((k) => {
                    const meta = MOVEMENT_TYPES.find((m) => m.id === k.type);
                    const isPositive = k.quantity > 0;
                    return (
                      <tr key={k.id} className="hover:bg-[#F4F7F9]/50">
                        <td className="p-3 whitespace-nowrap">
                          <span className="font-mono font-bold text-[#5E1C23] block text-[11px]">
                            {k.folio}
                          </span>
                          <span className="text-[10px] text-[#849AAD]">
                            {new Date(k.timestamp).toLocaleString("es-MX", {
                              dateStyle: "short",
                              timeStyle: "short",
                            })}
                          </span>
                        </td>
                        <td className="p-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 border text-[9px] font-bold uppercase tracking-wider rounded-sm ${
                              meta?.badgeClass || "bg-gray-100 text-gray-700 border-gray-300"
                            }`}
                          >
                            {isPositive ? (
                              <ArrowUpRight size={11} />
                            ) : (
                              <ArrowDownRight size={11} />
                            )}
                            <span>{meta?.label.split("(")[0].trim() || k.type}</span>
                          </span>
                        </td>
                        <td className="p-3">
                          <span className="font-mono font-bold text-[#605246] block text-[11px]">
                            {k.sku} · <span className="text-[#5E1C23]">{k.size}</span>
                          </span>
                          <span className="text-[10px] text-[#849AAD]">{k.productName}</span>
                        </td>
                        <td className="p-3 text-center font-mono text-[#849AAD]">
                          {k.previousStock}
                        </td>
                        <td
                          className={`p-3 text-center font-mono font-bold ${
                            isPositive
                              ? "text-emerald-700"
                              : k.quantity < 0
                              ? "text-red-600"
                              : "text-[#849AAD]"
                          }`}
                        >
                          {k.quantity > 0 ? `+${k.quantity}` : k.quantity}
                        </td>
                        <td className="p-3 text-center font-mono font-bold text-[#605246]">
                          {k.newStock}
                        </td>
                        <td className="p-3 max-w-xs">
                          <span className="font-mono text-[10px] font-bold text-[#5E1C23] block">
                            Ref: {k.reference}
                          </span>
                          <span className="text-[11px] text-[#605246]">{k.notes}</span>
                        </td>
                        <td className="p-3 text-[11px] text-[#849AAD] whitespace-nowrap">
                          {k.user}
                        </td>
                        <td className="p-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => printKardexMovementPdf(k)}
                            className="px-2 py-1 bg-[#FAF5F5] hover:bg-[#5E1C23] hover:text-white border border-[#5E1C23]/40 text-[#5E1C23] text-[10px] font-bold uppercase rounded-sm inline-flex items-center gap-1 transition-colors"
                            title="Imprimir Vale de Almacén en PDF"
                          >
                            <Printer size={11} /> PDF
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: REGISTRAR MOVIMIENTO DOCUMENTADO DE KÁRDEX */}
      {movementModal && activeMovementMeta && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#B1C7D4] w-full max-w-lg p-6 space-y-5 shadow-2xl my-8">
            <div className="flex justify-between items-center border-b border-[#B1C7D4]/40 pb-3">
              <div>
                <span className="text-[10px] font-mono text-[#5E1C23] font-bold uppercase">
                  Movimiento de Kárdex · Control de Almacén
                </span>
                <h3 className="font-archivo text-lg text-[#605246] uppercase">
                  {movementModal.sku} · Talla {movementModal.size} MX
                </h3>
                <p className="text-[11px] text-[#849AAD]">{movementModal.productName}</p>
              </div>
              <button
                onClick={() => setMovementModal(null)}
                className="text-[#849AAD] hover:text-[#605246]"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveMovement} className="space-y-4 text-xs">
              {/* Allow switching SKU/Size when opened from header button */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Buscar Producto (SKU)</label>
                  <ModelSearchPicker
                    products={pickerProducts}
                    value={movementModal.sku}
                    showPrice={false}
                    compact
                    onChange={(nextSku) => {
                      const nextItem = inventory.find((i) => i.sku === nextSku);
                      if (!nextItem) return;
                      const nextSizes = Object.keys(nextItem.sizes);
                      const chosenSize = nextSizes.includes(movementModal.size)
                        ? movementModal.size
                        : nextSizes[0] || "27";
                      setMovementModal({
                        ...movementModal,
                        sku: nextItem.sku,
                        productName: nextItem.productName,
                        size: chosenSize,
                        currentStock: nextItem.sizes[chosenSize]?.physical ?? 0,
                      });
                    }}
                  />
                </div>
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Talla (MX)</label>
                  <select
                    value={movementModal.size}
                    onChange={(e) => {
                      const item = inventory.find((i) => i.sku === movementModal.sku);
                      const sz = e.target.value;
                      setMovementModal({
                        ...movementModal,
                        size: sz,
                        currentStock: item?.sizes[sz]?.physical ?? 0,
                      });
                    }}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 font-mono focus:outline-none focus:border-[#5E1C23]"
                  >
                    {Object.keys(
                      inventory.find((i) => i.sku === movementModal.sku)?.sizes || { "27": true }
                    ).map((sz) => (
                      <option key={sz} value={sz}>
                        {sz} MX
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block uppercase font-bold tracking-wider mb-1">
                  Tipo de Movimiento *
                </label>
                <select
                  value={movementModal.type}
                  onChange={(e) =>
                    setMovementModal({
                      ...movementModal,
                      type: e.target.value as KardexMovementType,
                    })
                  }
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 font-bold focus:outline-none focus:border-[#5E1C23]"
                >
                  {MOVEMENT_TYPES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              {movementModal.type !== "baja_agotado" && (
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">
                    Cantidad de Pares *
                  </label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={movementModal.quantity}
                    onChange={(e) =>
                      setMovementModal({
                        ...movementModal,
                        quantity: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 font-mono text-base font-bold focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
              )}

              {/* Live Projected Balance */}
              <div className="grid grid-cols-3 gap-2 p-3 bg-[#F4F7F9] border border-[#B1C7D4]/60 text-center">
                <div>
                  <span className="block text-[9px] uppercase font-bold text-[#849AAD]">
                    Saldo Actual
                  </span>
                  <span className="font-mono text-base font-bold text-[#605246]">
                    {movementModal.currentStock}
                  </span>
                </div>
                <div>
                  <span className="block text-[9px] uppercase font-bold text-[#849AAD]">
                    Movimiento
                  </span>
                  <span
                    className={`font-mono text-base font-bold ${
                      activeMovementMeta.direction === "entrada"
                        ? "text-emerald-700"
                        : "text-red-600"
                    }`}
                  >
                    {movementModal.type === "baja_agotado"
                      ? `-${movementModal.currentStock}`
                      : activeMovementMeta.direction === "entrada"
                      ? `+${movementModal.quantity}`
                      : `-${movementModal.quantity}`}
                  </span>
                </div>
                <div>
                  <span className="block text-[9px] uppercase font-bold text-[#849AAD]">
                    Nuevo Saldo
                  </span>
                  <span className="font-mono text-base font-bold text-[#5E1C23]">
                    {computeProjectedStock()}
                  </span>
                </div>
              </div>

              <div>
                <label className="block uppercase font-bold tracking-wider mb-1">
                  Referencia / Folio / Lote
                </label>
                <input
                  type="text"
                  placeholder={activeMovementMeta.placeholderRef}
                  value={movementModal.reference}
                  onChange={(e) =>
                    setMovementModal({ ...movementModal, reference: e.target.value })
                  }
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 font-mono focus:outline-none focus:border-[#5E1C23]"
                />
              </div>

              <div>
                <label className="block uppercase font-bold tracking-wider mb-1">
                  Motivo / Observaciones (Obligatorio) *
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder={activeMovementMeta.placeholderNotes}
                  value={movementModal.notes}
                  onChange={(e) =>
                    setMovementModal({ ...movementModal, notes: e.target.value })
                  }
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 focus:outline-none focus:border-[#5E1C23]"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-[#B1C7D4]/40">
                <button
                  type="button"
                  onClick={() => setMovementModal(null)}
                  className="px-4 py-2 border border-[#B1C7D4] text-xs text-[#605246] font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider shadow-sm"
                >
                  {saving ? "Registrando..." : "Registrar en Kárdex"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: DOCUMENTAR BAJA COMPLETA DE MODELO */}
      {exhaustModel && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-red-300 w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-red-200 pb-3">
              <div className="flex items-center gap-2 text-red-700">
                <Ban size={18} />
                <h3 className="font-archivo text-base uppercase">
                  Agotar Modelo · {exhaustModel.item.sku}
                </h3>
              </div>
              <button onClick={() => setExhaustModel(null)} className="text-[#849AAD]">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConfirmExhaustModel} className="space-y-3 text-xs">
              <p className="text-[#605246]">
                Todas las tallas de <strong>{exhaustModel.item.productName}</strong> pasarán a{" "}
                <strong>0</strong> (Sin Existencia) y se documentará el movimiento en el Kárdex.
              </p>
              <div>
                <label className="block uppercase font-bold tracking-wider mb-1">Referencia</label>
                <input
                  type="text"
                  placeholder="Ej. CIERRE-LOTE-DIC"
                  value={exhaustModel.reference}
                  onChange={(e) =>
                    setExhaustModel({ ...exhaustModel, reference: e.target.value })
                  }
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2 font-mono"
                />
              </div>
              <div>
                <label className="block uppercase font-bold tracking-wider mb-1">
                  Motivo (Obligatorio) *
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder="Ej. Modelo agotado en bodega León, en espera de nueva corrida de producción"
                  value={exhaustModel.notes}
                  onChange={(e) =>
                    setExhaustModel({ ...exhaustModel, notes: e.target.value })
                  }
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#B1C7D4]/40">
                <button
                  type="button"
                  onClick={() => setExhaustModel(null)}
                  className="px-4 py-2 border border-[#B1C7D4] font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold uppercase text-[11px]"
                >
                  {saving ? "Procesando..." : "Confirmar Sin Existencia"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
