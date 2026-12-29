"use client";

import React, { useState, useEffect } from "react";
import {
  Search,
  CheckCircle2,
  Check,
  X,
  Ban,
} from "lucide-react";
import { InventoryRecord } from "@/lib/types";
import { CruzDeHierro } from "@/components/ui/BravioLogo";

const ALL_SIZES = ["22", "22.5", "23", "23.5", "24", "24.5", "25", "25.5", "26", "26.5", "27", "27.5", "28", "28.5", "29", "29.5", "30"];

export default function AdminInventoryPage() {
  const [inventory, setInventory] = useState<InventoryRecord[]>([]);
  const [query, setQuery] = useState("");
  const [editingCell, setEditingCell] = useState<{ sku: string; size: string; val: number } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const fetchInventory = async () => {
    try {
      const res = await fetch("/api/admin/inventory");
      const data = await res.json();
      if (data.inventory) setInventory(data.inventory);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchInventory();
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  const handleSaveStock = async (overrideVal?: number) => {
    if (!editingCell) return;
    const finalVal = overrideVal !== undefined ? overrideVal : editingCell.val;
    try {
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku: editingCell.sku,
          size: editingCell.size,
          newPhysical: Math.max(0, finalVal),
          reason:
            finalVal === 0
              ? "Marcado sin existencia desde matriz de inventario"
              : "Ajuste manual desde matriz de inventario",
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(
          finalVal === 0
            ? `${editingCell.sku} talla ${editingCell.size} MX marcada SIN EXISTENCIA.`
            : `Stock de ${editingCell.sku} (${editingCell.size} MX) ajustado a ${finalVal} pares.`
        );
        setEditingCell(null);
        fetchInventory();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkModelOutOfStock = async (item: InventoryRecord) => {
    const sizesMap: Record<string, number> = {};
    Object.keys(item.sizes).forEach((sz) => {
      sizesMap[sz] = 0;
    });
    try {
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku: item.sku,
          sizesMap,
          reason: "Modelo completo marcado sin existencia",
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`${item.sku} marcado completamente SIN EXISTENCIA en todas sus medidas.`);
        fetchInventory();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const filtered = inventory.filter((item) => {
    return (
      item.sku.toLowerCase().includes(query.toLowerCase()) ||
      item.productName.toLowerCase().includes(query.toLowerCase()) ||
      item.leatherType.toLowerCase().includes(query.toLowerCase())
    );
  });

  // Only render size columns that exist across the filtered inventory
  const visibleSizes = ALL_SIZES.filter((sz) =>
    filtered.some((item) => item.sizes[sz] !== undefined)
  );
  const columns = visibleSizes.length > 0 ? visibleSizes : ["25", "25.5", "26", "26.5", "27", "27.5", "28", "28.5", "29", "30"];

  return (
    <div className="space-y-8 font-[SpaceGrotesk] text-[#605246]">
      {/* Toast Alert */}
      {toast && (
        <div className="fixed top-6 right-6 z-50 bg-white border-2 border-emerald-500 text-emerald-800 px-5 py-3 shadow-2xl flex items-center gap-3 text-xs font-bold">
          <CheckCircle2 size={18} className="text-emerald-600" />
          <span>{toast}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#B1C7D4]/40 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <CruzDeHierro size={14} color="#5E1C23" />
            <span className="text-[10px] tracking-[0.2em] text-[#849AAD] uppercase font-bold">
              Control de Almacén · Sincronizado con Tienda
            </span>
          </div>
          <h1 className="font-archivo text-2xl sm:text-3xl text-[#605246] uppercase tracking-wide">
            MATRIZ DE INVENTARIO
          </h1>
        </div>

        <div className="flex items-center gap-4 text-xs text-[#849AAD] font-bold">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            <span>Disponible</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <span>Stock Bajo (&lt; 3 pares)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500" />
            <span>Sin Existencia (0)</span>
          </div>
        </div>
      </div>

      {/* Search Input */}
      <div className="relative max-w-md">
        <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#849AAD]" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar por modelo o SKU..."
          className="w-full bg-white border border-[#B1C7D4] pl-10 pr-4 py-2.5 text-xs text-[#605246] placeholder-[#849AAD] focus:outline-none focus:border-[#5E1C23] shadow-xs"
        />
      </div>

      {/* Matrix Table */}
      <div className="bg-white border border-[#B1C7D4]/60 overflow-x-auto shadow-xs rounded">
        <table className="w-full text-center text-xs">
          <thead className="bg-[#F4F7F9] border-b border-[#B1C7D4]/40 text-[#849AAD] uppercase tracking-wider text-[10px] font-bold">
            <tr>
              <th className="p-3 text-left">SKU / Modelo</th>
              <th className="p-3">Total</th>
              {columns.map((sz) => (
                <th key={sz} className="p-2.5 font-mono">{sz}</th>
              ))}
              <th className="p-3">Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#B1C7D4]/20 text-[#605246]">
            {filtered.map((item) => (
              <tr key={item.sku} className="hover:bg-[#F4F7F9]/50 transition-colors">
                <td className="p-3 text-left min-w-[200px]">
                  <span className="font-mono text-[#5E1C23] text-[10px] block font-bold">{item.sku}</span>
                  <span className="font-archivo text-xs uppercase text-[#605246] block">{item.productName}</span>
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
                  const isEditing = editingCell?.sku === item.sku && editingCell?.size === sz;
                  const isLow = sizeData.physical > 0 && sizeData.physical < 3;
                  const isZero = sizeData.physical === 0;

                  return (
                    <td key={sz} className="p-1.5 border-l border-[#B1C7D4]/30">
                      {isEditing ? (
                        <div className="flex flex-col items-center gap-1">
                          <input
                            type="number"
                            min="0"
                            value={editingCell.val}
                            onChange={(e) => setEditingCell({ ...editingCell, val: Number(e.target.value) })}
                            className="w-12 bg-white border border-[#5E1C23] text-center font-mono text-xs text-[#605246] p-1 font-bold"
                            autoFocus
                          />
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleSaveStock()}
                              className="p-0.5 text-emerald-700 hover:text-emerald-900"
                              title="Guardar"
                            >
                              <Check size={13} />
                            </button>
                            <button
                              onClick={() => handleSaveStock(0)}
                              className="px-1 text-[9px] font-bold bg-red-50 text-red-600 border border-red-200 rounded"
                              title="Marcar 0 (Sin existencia)"
                            >
                              0
                            </button>
                            <button
                              onClick={() => setEditingCell(null)}
                              className="p-0.5 text-gray-500 hover:text-gray-800"
                              title="Cancelar"
                            >
                              <X size={13} />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          onClick={() => setEditingCell({ sku: item.sku, size: sz, val: sizeData.physical })}
                          className={`w-full py-1.5 px-1 rounded font-mono text-xs flex flex-col items-center hover:bg-[#5E1C23]/10 transition-colors cursor-pointer ${
                            isZero
                              ? "bg-red-50 text-red-600 font-bold"
                              : isLow
                              ? "bg-amber-50 text-amber-700 font-bold"
                              : "text-[#605246]"
                          }`}
                          title={
                            isZero
                              ? "Sin existencia (0) · Click para reponer"
                              : `Disponible: ${sizeData.physical} · Click para editar o marcar 0`
                          }
                        >
                          <span className="font-bold">{sizeData.physical}</span>
                        </button>
                      )}
                    </td>
                  );
                })}

                <td className="p-2 border-l border-[#B1C7D4]/30">
                  <button
                    onClick={() => handleMarkModelOutOfStock(item)}
                    disabled={item.totalPhysical === 0}
                    className="px-2 py-1 bg-red-50 hover:bg-red-100 disabled:opacity-40 border border-red-200 text-red-700 text-[9px] font-bold uppercase tracking-wider inline-flex items-center gap-1 whitespace-nowrap"
                    title="Poner todas las tallas en 0 (Sin existencia)"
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

      <p className="text-[11px] text-[#849AAD]">
        ✦ <strong>Sincronización en vivo:</strong> Cualquier talla marcada en <strong>0</strong> aparece automáticamente como <em>Agotado</em> en la página del producto en tienda y bloquea la compra en esa medida.
      </p>
    </div>
  );
}
