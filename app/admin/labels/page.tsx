"use client";

import React, { useState, useEffect } from "react";
import {
  QrCode,
  Printer,
  Mail,
  Send,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
} from "lucide-react";
import { Product } from "@/lib/types";
import { CruzDeHierro } from "@/components/ui/BravioLogo";

interface LabelItem {
  sku: string;
  name: string;
  slug: string;
  leatherType: string;
  color: string;
  size: string;
  qty: number;
}

export default function AdminLabelsDigestPage() {
  const [tab, setTab] = useState<"labels" | "digest">("labels");
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedSku, setSelectedSku] = useState("");
  const [selectedSize, setSelectedSize] = useState("27 MX");
  const [copies, setCopies] = useState("2");
  const [queue, setQueue] = useState<LabelItem[]>([]);

  // Weekly digest state
  const [digestData, setDigestData] = useState<any>(null);
  const [recipients, setRecipients] = useState<{ name: string; email: string; role: string }[]>([]);
  const [selectedEmails, setSelectedEmails] = useState<string[]>([]);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4500);
  };

  useEffect(() => {
    fetch("/api/admin/products", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.products?.length > 0) {
          setProducts(d.products);
          setSelectedSku(d.products[0].sku);
          setSelectedSize(d.products[0].variants?.[0]?.size || "27 MX");
        }
      })
      .catch(() => {});

    fetch("/api/admin/weekly-digest", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => {
        if (d.success) {
          setDigestData(d.digest);
          setRecipients(d.recipients || []);
          setSelectedEmails(
            (d.recipients || [])
              .filter((u: any) => u.role === "superadmin")
              .map((u: any) => u.email)
          );
        }
      })
      .catch(() => {});
  }, []);

  const currentProd = products.find((p) => p.sku === selectedSku);

  const handleAddLabels = () => {
    if (!currentProd) return;
    setQueue((prev) => [
      ...prev,
      {
        sku: currentProd.sku,
        name: currentProd.name,
        slug: currentProd.slug,
        leatherType: currentProd.leatherType,
        color: currentProd.color,
        size: selectedSize,
        qty: Math.max(1, Number(copies) || 1),
      },
    ]);
  };

  const expandedLabels: LabelItem[] = [];
  for (const item of queue) {
    for (let i = 0; i < item.qty; i++) {
      expandedLabels.push(item);
    }
  }

  const handleSendDigest = async () => {
    if (selectedEmails.length === 0) {
      showToast("Selecciona al menos un destinatario.", "error");
      return;
    }
    setSending(true);
    try {
      const res = await fetch("/api/admin/weekly-digest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emails: selectedEmails }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Resumen Semanal Directivo enviado a ${data.sent} destinatario(s).`);
      } else {
        showToast(data.error || "Error enviando correo.", "error");
      }
    } catch {
      showToast("Error de conexión.", "error");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto text-[#605246]">
      {toast && (
        <div
          className={`fixed top-6 right-6 z-50 bg-white border-2 px-5 py-3 shadow-2xl flex items-center gap-3 text-xs rounded-sm print:hidden ${
            toast.type === "success" ? "border-emerald-500 text-emerald-800" : "border-red-500 text-red-800"
          }`}
        >
          {toast.type === "success" ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-[#B1C7D4]/50 pb-5 print:hidden">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <QrCode size={16} className="text-[#5E1C23]" />
            <span className="text-[10px] font-bold tracking-[0.2em] text-[#849AAD] uppercase">
              Logística de Almacén &amp; Dirección
            </span>
          </div>
          <h1 className="font-archivo text-2xl sm:text-3xl uppercase tracking-wider">
            ETIQUETAS QR DE CAJAS &amp; RESUMEN DIRECTIVO
          </h1>
          <p className="text-xs text-[#849AAD] mt-1">
            Imprime etiquetas profesionales con código QR para cajas de botas y envía el corte semanal directivo por correo.
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-[#B1C7D4]/50 pb-1 text-xs print:hidden">
        <button
          type="button"
          onClick={() => setTab("labels")}
          className={`px-4 py-2 font-bold uppercase tracking-wider border-b-2 flex items-center gap-2 ${
            tab === "labels"
              ? "border-[#5E1C23] text-[#5E1C23] bg-[#5E1C23]/5"
              : "border-transparent text-[#849AAD]"
          }`}
        >
          <QrCode size={14} /> Etiquetas QR para Cajas ({expandedLabels.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("digest")}
          className={`px-4 py-2 font-bold uppercase tracking-wider border-b-2 flex items-center gap-2 ${
            tab === "digest"
              ? "border-[#5E1C23] text-[#5E1C23] bg-[#5E1C23]/5"
              : "border-transparent text-[#849AAD]"
          }`}
        >
          <Mail size={14} /> Resumen Semanal Directivo
        </button>
      </div>

      {tab === "labels" ? (
        <div className="space-y-6">
          {/* Controls */}
          <div className="bg-white border border-[#B1C7D4]/60 rounded-sm p-5 space-y-4 print:hidden">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs items-end">
              <div className="sm:col-span-5">
                <label className="block text-[10px] font-bold uppercase text-[#849AAD] mb-1">
                  Modelo / SKU
                </label>
                <select
                  value={selectedSku}
                  onChange={(e) => {
                    const next = e.target.value;
                    setSelectedSku(next);
                    const p = products.find((x) => x.sku === next);
                    setSelectedSize(p?.variants?.[0]?.size || "27 MX");
                  }}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 rounded-sm"
                >
                  {products.map((p) => (
                    <option key={p.sku} value={p.sku}>
                      {p.name} ({p.sku})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[10px] font-bold uppercase text-[#849AAD] mb-1">
                  Talla MX
                </label>
                <select
                  value={selectedSize}
                  onChange={(e) => setSelectedSize(e.target.value)}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 rounded-sm"
                >
                  {(currentProd?.variants || []).map((v) => (
                    <option key={v.size} value={v.size}>
                      {v.size}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold uppercase text-[#849AAD] mb-1">
                  Cantidad
                </label>
                <input
                  type="number"
                  min="1"
                  max="50"
                  value={copies}
                  onChange={(e) => setCopies(e.target.value)}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 font-mono text-center rounded-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={handleAddLabels}
                  className="w-full py-2 bg-[#5E1C23] hover:bg-[#47151a] text-white font-bold uppercase text-[11px] rounded-sm flex items-center justify-center gap-1"
                >
                  <Plus size={14} /> Agregar
                </button>
              </div>
            </div>

            {queue.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#B1C7D4]/40">
                <div className="flex flex-wrap gap-2">
                  {queue.map((q, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#F8FAFB] border border-[#B1C7D4] rounded text-[11px]"
                    >
                      <strong>{q.sku}</strong> · {q.size} (×{q.qty})
                      <button
                        type="button"
                        onClick={() => setQueue((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-red-600"
                      >
                        <Trash2 size={11} />
                      </button>
                    </span>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-[#5E1C23] hover:bg-[#47151a] text-white text-xs font-bold uppercase rounded-sm inline-flex items-center gap-1.5"
                >
                  <Printer size={14} /> Imprimir {expandedLabels.length} Etiqueta(s)
                </button>
              </div>
            )}
          </div>

          {/* Printable Labels Grid */}
          {expandedLabels.length === 0 ? (
            <div className="bg-white border border-dashed border-[#B1C7D4] p-12 text-center text-xs text-[#849AAD] print:hidden">
              Agrega modelos y tallas arriba para previsualizar e imprimir tus etiquetas con código QR para cajas.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 print:grid-cols-2 print:gap-3">
              {expandedLabels.map((lbl, idx) => {
                const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=130x130&data=${encodeURIComponent(
                  `https://www.braviowestern.com.mx/producto/${lbl.slug}?sku=${lbl.sku}&size=${lbl.size}`
                )}`;
                return (
                  <div
                    key={idx}
                    className="bg-white border-2 border-[#605246] p-4 rounded-sm flex items-center justify-between gap-3 break-inside-avoid"
                  >
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <CruzDeHierro size={14} color="#5E1C23" />
                        <span className="font-archivo text-xs tracking-widest uppercase text-[#5E1C23]">
                          BRAVÍO WESTERN
                        </span>
                      </div>
                      <div className="font-archivo text-sm uppercase text-[#605246] leading-tight">
                        {lbl.name}
                      </div>
                      <div className="text-[10px] text-[#849AAD]">
                        {lbl.leatherType} · {lbl.color}
                      </div>
                      <div className="flex items-center gap-2 pt-1.5">
                        <span className="px-2 py-0.5 bg-[#5E1C23] text-white font-archivo text-sm">
                          {lbl.size}
                        </span>
                        <span className="font-mono text-[10px] font-bold text-[#605246]">
                          {lbl.sku}
                        </span>
                      </div>
                      <div className="text-[9px] text-[#849AAD] uppercase tracking-wider pt-0.5">
                        Goodyear Welt · León, Gto. México
                      </div>
                    </div>
                    <div className="flex-shrink-0 border border-[#B1C7D4] p-1 bg-white">
                      <img src={qrUrl} alt={`QR ${lbl.sku}`} className="w-24 h-24 object-contain" />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* TAB 2: WEEKLY EXECUTIVE DIGEST */
        <div className="bg-white border border-[#B1C7D4]/60 rounded-sm p-6 space-y-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#B1C7D4]/40 pb-4">
            <div>
              <h2 className="font-archivo text-base uppercase text-[#5E1C23]">
                Resumen Semanal Directivo (Automático los Lunes 8:00 AM + Envío Manual)
              </h2>
              <p className="text-xs text-[#849AAD] mt-0.5">
                Envía a dirección el corte real de ingresos, gastos, utilidad neta, stock crítico, consignaciones por vencer y top modelos deseados.
              </p>
            </div>
            <button
              type="button"
              disabled={sending}
              onClick={handleSendDigest}
              className="px-4 py-2.5 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider rounded-sm inline-flex items-center gap-2"
            >
              <Send size={14} /> {sending ? "Enviando..." : "Enviar Resumen Ahora"}
            </button>
          </div>

          <div className="space-y-2 text-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#849AAD] block">
              Destinatarios del Resumen Directivo:
            </span>
            <div className="flex flex-wrap gap-2">
              {recipients.map((u) => {
                const checked = selectedEmails.includes(u.email);
                return (
                  <label
                    key={u.email}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 border rounded-sm cursor-pointer text-xs ${
                      checked
                        ? "bg-[#5E1C23]/5 border-[#5E1C23] font-bold"
                        : "bg-[#F8FAFB] border-[#B1C7D4]"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedEmails((p) => [...p, u.email]);
                        else setSelectedEmails((p) => p.filter((x) => x !== u.email));
                      }}
                      className="accent-[#5E1C23]"
                    />
                    <span>{u.name}</span>
                    <span className="font-mono text-[10px] text-[#849AAD]">({u.email})</span>
                  </label>
                );
              })}
            </div>
          </div>

          {digestData && (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs pt-2">
              <div className="p-4 bg-[#F8FAFB] border border-[#B1C7D4]/50 rounded-sm">
                <div className="text-[10px] uppercase text-[#849AAD] font-bold">Ingresos (30d)</div>
                <div className="font-archivo text-xl text-emerald-700 mt-1">
                  ${Math.round(digestData.balance.totalRevenue || 0).toLocaleString("es-MX")}
                </div>
              </div>
              <div className="p-4 bg-[#F8FAFB] border border-[#B1C7D4]/50 rounded-sm">
                <div className="text-[10px] uppercase text-[#849AAD] font-bold">Gastos (30d)</div>
                <div className="font-archivo text-xl text-rose-700 mt-1">
                  ${Math.round(digestData.balance.totalExpenses || 0).toLocaleString("es-MX")}
                </div>
              </div>
              <div className="p-4 bg-[#F8FAFB] border border-[#B1C7D4]/50 rounded-sm">
                <div className="text-[10px] uppercase text-[#849AAD] font-bold">Stock Crítico (≤2)</div>
                <div className="font-archivo text-xl text-amber-700 mt-1">
                  {digestData.lowStockCount} tallas
                </div>
              </div>
              <div className="p-4 bg-[#F8FAFB] border border-[#B1C7D4]/50 rounded-sm">
                <div className="text-[10px] uppercase text-[#849AAD] font-bold">Carritos Abandonados</div>
                <div className="font-archivo text-xl text-[#5E1C23] mt-1">
                  {digestData.abandonedCount}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
