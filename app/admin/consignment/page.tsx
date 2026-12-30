"use client";

import React, { useState, useEffect } from "react";
import {
  Handshake,
  Plus,
  Download,
  Printer,
  MessageCircle,
  CheckCircle2,
  AlertCircle,
  X,
  Trash2,
  RotateCcw,
  DollarSign,
  Users,
  FileText,
  BarChart3,
  Edit3,
} from "lucide-react";
import { ConsignmentPartner, ConsignmentRecord, Product } from "@/lib/types";
import { CruzDeHierro } from "@/components/ui/BravioLogo";

const STATUS_BADGES: Record<ConsignmentRecord["status"], { label: string; cls: string }> = {
  en_consignacion: { label: "En Consignación", cls: "bg-amber-50 text-amber-800 border-amber-300" },
  parcial: { label: "Liquidación Parcial", cls: "bg-blue-50 text-blue-800 border-blue-300" },
  liquidado: { label: "Liquidado", cls: "bg-emerald-50 text-emerald-800 border-emerald-300" },
  devuelto: { label: "Devuelto", cls: "bg-gray-100 text-gray-700 border-gray-300" },
};

export default function AdminConsignmentPage() {
  const [activeTab, setActiveTab] = useState<"deliveries" | "partners" | "report">("deliveries");
  const [partners, setPartners] = useState<ConsignmentPartner[]>([]);
  const [records, setRecords] = useState<ConsignmentRecord[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedRecord, setSelectedRecord] = useState<ConsignmentRecord | null>(null);
  const [partnerFilter, setPartnerFilter] = useState<string>("all");
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [saving, setSaving] = useState(false);

  // Partner Modal (Create / Edit)
  const [isPartnerModalOpen, setIsPartnerModalOpen] = useState(false);
  const [editingPartnerId, setEditingPartnerId] = useState<string | null>(null);
  const [partnerForm, setPartnerForm] = useState({
    businessName: "",
    contactName: "",
    phone: "",
    email: "",
    address: "",
    city: "",
    state: "Guanajuato",
    rfc: "",
    commissionPercent: "20",
    settlementDays: "30",
    notes: "",
  });

  // Delivery Modal
  const [isDeliveryModalOpen, setIsDeliveryModalOpen] = useState(false);
  const [deliveryPartnerMode, setDeliveryPartnerMode] = useState<"existing" | "new">("existing");
  const [quickPartner, setQuickPartner] = useState({
    businessName: "",
    contactName: "",
    phone: "",
    city: "",
    rfc: "",
  });
  const [deliveryForm, setDeliveryForm] = useState<{
    partnerId: string;
    dueDate: string;
    commissionPercent: string;
    notes: string;
    items: { sku: string; size: string; qty: number }[];
  }>({
    partnerId: "",
    dueDate: "",
    commissionPercent: "20",
    notes: "",
    items: [{ sku: "", size: "27 MX", qty: 1 }],
  });

  // Executive PDF Preview Modal (single delivery agreement)
  const [pdfPreviewRecord, setPdfPreviewRecord] = useState<ConsignmentRecord | null>(null);

  // Executive Performance & Efficiency PDF Modal ("all" or specific partnerId)
  const [execReportTarget, setExecReportTarget] = useState<"all" | string | null>(null);

  // Payment input for selected delivery
  const [paymentAmount, setPaymentAmount] = useState("");

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchAll = async (keepRecordId?: string) => {
    try {
      const res = await fetch("/api/admin/consignment");
      const data = await res.json();
      if (data.success) {
        setPartners(data.partners || []);
        setRecords(data.records || []);
        setProducts(data.products || []);
        const targetId = keepRecordId || selectedRecord?.id;
        const found =
          (data.records || []).find((r: ConsignmentRecord) => r.id === targetId) ||
          (data.records || [])[0] ||
          null;
        setSelectedRecord(found);
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  // Partner CRUD
  const openCreatePartner = () => {
    setEditingPartnerId(null);
    setPartnerForm({
      businessName: "",
      contactName: "",
      phone: "",
      email: "",
      address: "",
      city: "",
      state: "Guanajuato",
      rfc: "",
      commissionPercent: "20",
      settlementDays: "30",
      notes: "",
    });
    setIsPartnerModalOpen(true);
  };

  const openEditPartner = (p: ConsignmentPartner) => {
    setEditingPartnerId(p.id);
    setPartnerForm({
      businessName: p.businessName,
      contactName: p.contactName,
      phone: p.phone,
      email: p.email || "",
      address: p.address || "",
      city: p.city || "",
      state: p.state || "",
      rfc: p.rfc || "",
      commissionPercent: String(p.commissionPercent),
      settlementDays: String(p.settlementDays),
      notes: p.notes || "",
    });
    setIsPartnerModalOpen(true);
  };

  const handleSavePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/consignment", {
        method: editingPartnerId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editingPartnerId
            ? {
                action: "update_partner",
                id: editingPartnerId,
                updates: {
                  ...partnerForm,
                  commissionPercent: Number(partnerForm.commissionPercent),
                  settlementDays: Number(partnerForm.settlementDays),
                },
              }
            : {
                entity: "partner",
                ...partnerForm,
                commissionPercent: Number(partnerForm.commissionPercent),
                settlementDays: Number(partnerForm.settlementDays),
              }
        ),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "Error al guardar socio.", "error");
        return;
      }
      showToast(
        editingPartnerId
          ? "Datos del socio actualizados."
          : `Socio ${data.partner.businessName} agregado al catálogo.`
      );
      setIsPartnerModalOpen(false);
      fetchAll();
    } catch {
      showToast("Error de conexión.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePartner = async (p: ConsignmentPartner) => {
    if (!confirm(`¿Eliminar al socio ${p.businessName}?`)) return;
    try {
      const res = await fetch(`/api/admin/consignment?id=${encodeURIComponent(p.id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "No se pudo eliminar.", "error");
        return;
      }
      showToast(`Socio ${p.businessName} eliminado.`);
      fetchAll();
    } catch {
      showToast("Error de conexión.", "error");
    }
  };

  // New Delivery Modal (ALWAYS opens delivery directly, with optional inline partner creation)
  const openDeliveryModal = (preselectedPartnerId?: string) => {
    const targetPartner =
      (preselectedPartnerId ? partners.find((p) => p.id === preselectedPartnerId) : partners[0]) ||
      null;
    const firstProduct = products[0];
    const due = new Date(Date.now() + (targetPartner?.settlementDays || 30) * 86400000)
      .toISOString()
      .slice(0, 10);

    setDeliveryPartnerMode(targetPartner ? "existing" : "new");
    setQuickPartner({
      businessName: "",
      contactName: "",
      phone: "",
      city: "",
      rfc: "",
    });
    setDeliveryForm({
      partnerId: targetPartner?.id || "",
      dueDate: due,
      commissionPercent: String(targetPartner?.commissionPercent ?? 20),
      notes: "",
      items: [
        {
          sku: firstProduct?.sku || "",
          size: firstProduct?.variants?.[0]?.size || "27 MX",
          qty: 1,
        },
      ],
    });
    setIsDeliveryModalOpen(true);
  };

  const handleCreateDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = deliveryForm.items.filter((it) => it.sku && it.size && it.qty > 0);
    if (validItems.length === 0) {
      showToast("Agrega al menos un modelo, talla y cantidad.", "error");
      return;
    }
    if (deliveryPartnerMode === "existing" && !deliveryForm.partnerId) {
      showToast("Selecciona un socio o cambia a '+ Nuevo Socio Rápido'.", "error");
      return;
    }
    if (
      deliveryPartnerMode === "new" &&
      (!quickPartner.businessName.trim() || !quickPartner.contactName.trim() || !quickPartner.phone.trim())
    ) {
      showToast("Completa el nombre de la tienda, responsable y teléfono del socio.", "error");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/consignment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entity: "delivery",
          partnerId: deliveryPartnerMode === "existing" ? deliveryForm.partnerId : undefined,
          newPartner: deliveryPartnerMode === "new" ? quickPartner : undefined,
          dueDate: deliveryForm.dueDate,
          commissionPercent: Number(deliveryForm.commissionPercent),
          notes: deliveryForm.notes,
          items: validItems,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "Error al registrar entrega.", "error");
        return;
      }
      showToast(
        `Remisión ${data.record.folio} creada. Stock descontado y registrado en Kárdex.`
      );
      setIsDeliveryModalOpen(false);
      setActiveTab("deliveries");
      fetchAll(data.record.id);
    } catch {
      showToast("Error de conexión.", "error");
    } finally {
      setSaving(false);
    }
  };

  // Sell or Return 1+ pairs on an item
  const handleItemAction = async (
    rec: ConsignmentRecord,
    sku: string,
    size: string,
    action: "sell" | "return",
    qty = 1
  ) => {
    setSaving(true);
    try {
      const res = await fetch("/api/admin/consignment", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          recordId: rec.id,
          sku,
          size,
          qty,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "Error al actualizar partida.", "error");
        return;
      }
      showToast(
        action === "sell"
          ? `Venta registrada (+${qty} par) en ${rec.folio}.`
          : `Devolución registrada (+${qty} par reingresado al inventario y Kárdex).`
      );
      fetchAll(rec.id);
    } catch {
      showToast("Error de conexión.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleRegisterPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecord || !paymentAmount || Number(paymentAmount) <= 0) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/consignment", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "payment",
          recordId: selectedRecord.id,
          amount: Number(paymentAmount),
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Abono de $${Number(paymentAmount).toLocaleString("es-MX")} MXN registrado.`);
        setPaymentAmount("");
        fetchAll(selectedRecord.id);
      }
    } finally {
      setSaving(false);
    }
  };

  // Compute Global KPIs & Partner Statement
  const partnerSummaries = partners.map((p) => {
    const pRecs = records.filter((r) => r.partnerId === p.id);
    let delivered = 0;
    let sold = 0;
    let returned = 0;
    let pendingValue = 0;
    let soldNet = 0;
    let paid = 0;

    for (const r of pRecs) {
      paid += r.amountPaid || 0;
      const factor = 1 - (r.commissionPercent || 0) / 100;
      for (const it of r.items) {
        const pend = Math.max(0, it.deliveredQty - it.soldQty - it.returnedQty);
        delivered += it.deliveredQty;
        sold += it.soldQty;
        returned += it.returnedQty;
        pendingValue += pend * it.unitPrice * factor;
        soldNet += it.soldQty * it.unitPrice * factor;
      }
    }
    const pendingPairs = Math.max(0, delivered - sold - returned);
    const balanceDue = Math.max(0, Math.round(soldNet - paid));
    const sellThroughPct = delivered > 0 ? Math.round((sold / delivered) * 100) : 0;
    const returnPct = delivered > 0 ? Math.round((returned / delivered) * 100) : 0;
    const collectionPct = soldNet > 0 ? Math.min(100, Math.round((paid / soldNet) * 100)) : 0;

    return {
      partner: p,
      delivered,
      sold,
      returned,
      pendingPairs,
      pendingValue: Math.round(pendingValue),
      soldNet: Math.round(soldNet),
      paid: Math.round(paid),
      balanceDue,
      sellThroughPct,
      returnPct,
      collectionPct,
    };
  });

  const totalPendingPairs = partnerSummaries.reduce((a, s) => a + s.pendingPairs, 0);
  const totalPendingValue = partnerSummaries.reduce((a, s) => a + s.pendingValue, 0);
  const totalBalanceDue = partnerSummaries.reduce((a, s) => a + s.balanceDue, 0);
  const activePartnersWithStock = partnerSummaries.filter((s) => s.pendingPairs > 0).length;

  const filteredRecords = records.filter(
    (r) => partnerFilter === "all" || r.partnerId === partnerFilter
  );

  const selectedPartnerObj = selectedRecord
    ? partners.find((p) => p.id === selectedRecord.partnerId)
    : null;

  const calcRecordTotals = (rec: ConsignmentRecord) => {
    const factor = 1 - (rec.commissionPercent || 0) / 100;
    let pendingPairs = 0;
    let pendingNet = 0;
    let soldNet = 0;
    for (const it of rec.items) {
      const pend = Math.max(0, it.deliveredQty - it.soldQty - it.returnedQty);
      pendingPairs += pend;
      pendingNet += pend * it.unitPrice * factor;
      soldNet += it.soldQty * it.unitPrice * factor;
    }
    return {
      pendingPairs,
      pendingNet: Math.round(pendingNet),
      soldNet: Math.round(soldNet),
      due: Math.max(0, Math.round(soldNet - (rec.amountPaid || 0))),
    };
  };

  return (
    <div className="space-y-6 max-w-7xl font-[SpaceGrotesk] text-[#605246]">
      {toast && (
        <div
          className={`fixed top-6 right-6 z-50 bg-white border-2 px-5 py-3 shadow-2xl flex items-center gap-3 text-xs font-bold print:hidden ${
            toast.type === "success"
              ? "border-emerald-500 text-emerald-800"
              : "border-red-500 text-red-800"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 size={18} className="text-emerald-600" />
          ) : (
            <AlertCircle size={18} className="text-red-600" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-[#B1C7D4]/40 pb-5 print:hidden">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <CruzDeHierro size={14} color="#5E1C23" />
            <span className="text-[10px] tracking-[0.2em] text-[#849AAD] uppercase font-bold">
              Boutiques, Distribuidores & Showrooms · Ligado a Kárdex
            </span>
          </div>
          <h1 className="font-archivo text-2xl sm:text-3xl text-[#605246] uppercase tracking-wide">
            CONSIGNACIÓN & SOCIOS
          </h1>
          <p className="text-xs text-[#849AAD] mt-1">
            Controla qué pares dejaste en cada tienda, registra ventas/devoluciones con reingreso automático al Kárdex y exporta estados de cuenta.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setExecReportTarget("all")}
            className="px-3.5 py-2.5 bg-amber-50 border border-amber-300 hover:bg-amber-100 text-amber-900 text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5"
            title="Abrir reporte PDF ejecutivo consolidado de todos los socios"
          >
            <Printer size={14} />
            <span>PDF Ejecutivo</span>
          </button>

          <button
            onClick={() => (window.location.href = "/api/admin/consignment/export")}
            className="px-3.5 py-2.5 bg-white border border-[#B1C7D4] hover:bg-[#F4F7F9] text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5"
          >
            <Download size={14} className="text-[#5E1C23]" />
            <span>Reporte Excel</span>
          </button>

          <button
            onClick={openCreatePartner}
            className="px-3.5 py-2.5 bg-white border border-[#5E1C23] hover:bg-[#5E1C23]/5 text-[#5E1C23] text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5"
          >
            <Users size={14} />
            <span>+ Nuevo Socio</span>
          </button>

          <button
            onClick={() => openDeliveryModal()}
            className="px-4 py-2.5 bg-[#5E1C23] hover:bg-[#47151a] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 shadow-sm"
          >
            <Plus size={15} />
            <span>Entregar Producto</span>
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 print:hidden">
        <div className="bg-white border border-[#B1C7D4]/60 p-4 rounded-sm shadow-xs">
          <span className="text-[10px] uppercase tracking-wider text-[#849AAD] font-bold block">
            Pares Afuera (En Tiendas)
          </span>
          <span className="font-archivo text-2xl text-[#5E1C23] mt-1 block">
            {totalPendingPairs}
          </span>
        </div>
        <div className="bg-white border border-[#B1C7D4]/60 p-4 rounded-sm shadow-xs">
          <span className="text-[10px] uppercase tracking-wider text-[#849AAD] font-bold block">
            Valor Mercancía Afuera
          </span>
          <span className="font-archivo text-2xl text-[#605246] mt-1 block">
            ${totalPendingValue.toLocaleString("es-MX")}
          </span>
        </div>
        <div className="bg-white border border-[#B1C7D4]/60 p-4 rounded-sm shadow-xs">
          <span className="text-[10px] uppercase tracking-wider text-[#849AAD] font-bold block">
            Saldo por Cobrar (Vendidos)
          </span>
          <span className="font-archivo text-2xl text-emerald-700 mt-1 block">
            ${totalBalanceDue.toLocaleString("es-MX")}
          </span>
        </div>
        <div className="bg-white border border-[#B1C7D4]/60 p-4 rounded-sm shadow-xs">
          <span className="text-[10px] uppercase tracking-wider text-[#849AAD] font-bold block">
            Socios con Mercancía
          </span>
          <span className="font-archivo text-2xl text-[#605246] mt-1 block">
            {activePartnersWithStock} / {partners.length}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#B1C7D4]/40 pb-3 print:hidden">
        <div className="flex gap-2">
          <button
            onClick={() => setActiveTab("deliveries")}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider border inline-flex items-center gap-1.5 ${
              activeTab === "deliveries"
                ? "bg-[#5E1C23] border-[#5E1C23] text-white"
                : "bg-white border-[#B1C7D4] text-[#605246]"
            }`}
          >
            <FileText size={14} />
            <span>Entregas & Remisiones ({records.length})</span>
          </button>
          <button
            onClick={() => setActiveTab("partners")}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider border inline-flex items-center gap-1.5 ${
              activeTab === "partners"
                ? "bg-[#5E1C23] border-[#5E1C23] text-white"
                : "bg-white border-[#B1C7D4] text-[#605246]"
            }`}
          >
            <Users size={14} />
            <span>Catálogo de Socios ({partners.length})</span>
          </button>
          <button
            onClick={() => setActiveTab("report")}
            className={`px-4 py-2 text-xs font-bold uppercase tracking-wider border inline-flex items-center gap-1.5 ${
              activeTab === "report"
                ? "bg-[#5E1C23] border-[#5E1C23] text-white"
                : "bg-white border-[#B1C7D4] text-[#605246]"
            }`}
          >
            <BarChart3 size={14} />
            <span>Estado de Cuenta</span>
          </button>
        </div>

        {activeTab === "deliveries" && partners.length > 0 && (
          <select
            value={partnerFilter}
            onChange={(e) => setPartnerFilter(e.target.value)}
            className="bg-white border border-[#B1C7D4] px-3 py-2 text-xs focus:outline-none focus:border-[#5E1C23]"
          >
            <option value="all">Todos los socios</option>
            {partners.map((p) => (
              <option key={p.id} value={p.id}>
                {p.businessName}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* TAB 1: ENTREGAS & REMISIONES */}
      {activeTab === "deliveries" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* List */}
          <div className="lg:col-span-5 bg-white border border-[#B1C7D4]/60 p-5 rounded-sm space-y-3 print:hidden">
            <h3 className="font-archivo text-sm uppercase text-[#605246]">
              Remisiones de Consignación ({filteredRecords.length})
            </h3>
            {filteredRecords.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#849AAD] bg-[#F4F7F9] border border-dashed border-[#B1C7D4] space-y-3">
                <p>Aún no has entregado producto a consignación.</p>
                <button
                  onClick={() => openDeliveryModal()}
                  className="px-4 py-2 bg-[#5E1C23] text-white font-bold uppercase text-[10px]"
                >
                  + Registrar Primera Entrega
                </button>
              </div>
            ) : (
              filteredRecords.map((r) => {
                const st = STATUS_BADGES[r.status];
                const t = calcRecordTotals(r);
                return (
                  <div
                    key={r.id}
                    onClick={() => setSelectedRecord(r)}
                    className={`p-3.5 border rounded-sm cursor-pointer transition-all ${
                      selectedRecord?.id === r.id
                        ? "bg-[#5E1C23]/5 border-[#5E1C23] ring-1 ring-[#5E1C23]"
                        : "bg-[#F8FAFB] border-[#B1C7D4]/40 hover:border-[#605246]/40"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-[#5E1C23]">{r.folio}</span>
                      <span className={`px-2 py-0.5 border text-[9px] font-bold uppercase ${st.cls}`}>
                        {st.label}
                      </span>
                    </div>
                    <p className="font-bold text-xs text-[#605246] mt-1.5">{r.partnerName}</p>
                    <div className="flex items-center justify-between text-[11px] text-[#849AAD] mt-1">
                      <span>{t.pendingPairs} par(es) en tienda</span>
                      <span>Corte: {r.dueDate}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Detail & Printable Remisión */}
          <div className="lg:col-span-7 bg-white border border-[#B1C7D4]/60 p-6 rounded-sm space-y-5 print:col-span-12 print:border-none">
            {selectedRecord ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#B1C7D4]/40 pb-4">
                  <div>
                    <span className="text-[10px] uppercase tracking-widest text-[#849AAD] font-bold block">
                      Remisión de Mercancía a Consignación · BRAVÍO Western
                    </span>
                    <h3 className="font-archivo text-xl text-[#605246] uppercase mt-0.5">
                      {selectedRecord.folio} · {selectedRecord.partnerName}
                    </h3>
                    <p className="text-[11px] text-[#849AAD] mt-0.5">
                      Entrega: {new Date(selectedRecord.deliveredAt).toLocaleDateString("es-MX")} · Corte:{" "}
                      <strong>{selectedRecord.dueDate}</strong> · Comisión acordada:{" "}
                      <strong>{selectedRecord.commissionPercent}%</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-2 print:hidden">
                    <button
                      onClick={() => setPdfPreviewRecord(selectedRecord)}
                      className="px-3 py-1.5 bg-[#5E1C23] hover:bg-[#47151a] text-white text-[10px] font-bold uppercase inline-flex items-center gap-1.5 shadow-xs"
                    >
                      <Printer size={13} /> Reporte PDF Ejecutivo
                    </button>
                    {selectedPartnerObj?.phone && (
                      <a
                        href={`https://wa.me/${
                          selectedPartnerObj.phone.replace(/\D/g, "").length === 10
                            ? "52" + selectedPartnerObj.phone.replace(/\D/g, "")
                            : selectedPartnerObj.phone.replace(/\D/g, "")
                        }?text=${encodeURIComponent(
                          `Hola ${selectedPartnerObj.contactName}, te comparto el estatus de la consignación ${selectedRecord.folio} (${selectedRecord.partnerName}). Pares pendientes en tienda: ${calcRecordTotals(selectedRecord).pendingPairs}. Fecha de corte: ${selectedRecord.dueDate}.`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold uppercase inline-flex items-center gap-1"
                      >
                        <MessageCircle size={13} /> WhatsApp
                      </a>
                    )}
                  </div>
                </div>

                {/* Items table */}
                <div className="overflow-x-auto border border-[#B1C7D4]/50">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[#F4F7F9] text-[#849AAD] uppercase text-[9px] font-bold">
                      <tr>
                        <th className="p-2.5">Modelo / Talla</th>
                        <th className="p-2.5 text-center">Entreg.</th>
                        <th className="p-2.5 text-center">Vend.</th>
                        <th className="p-2.5 text-center">Dev.</th>
                        <th className="p-2.5 text-center">En Tienda</th>
                        <th className="p-2.5 text-right print:hidden">Registrar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#B1C7D4]/30">
                      {selectedRecord.items.map((it, idx) => {
                        const pend = Math.max(0, it.deliveredQty - it.soldQty - it.returnedQty);
                        return (
                          <tr key={`${it.sku}-${it.size}-${idx}`}>
                            <td className="p-2.5">
                              <span className="font-mono font-bold text-[#5E1C23] block text-[10px]">
                                {it.sku} · Talla {it.size}
                              </span>
                              <span className="font-bold text-[#605246]">{it.productName}</span>
                              <span className="block text-[10px] text-[#849AAD]">
                                ${it.unitPrice.toLocaleString("es-MX")} público
                              </span>
                            </td>
                            <td className="p-2.5 text-center font-mono">{it.deliveredQty}</td>
                            <td className="p-2.5 text-center font-mono text-emerald-700 font-bold">
                              {it.soldQty}
                            </td>
                            <td className="p-2.5 text-center font-mono text-[#849AAD]">
                              {it.returnedQty}
                            </td>
                            <td className="p-2.5 text-center font-mono font-bold text-[#5E1C23]">
                              {pend}
                            </td>
                            <td className="p-2.5 text-right print:hidden">
                              {pend > 0 ? (
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    disabled={saving}
                                    onClick={() =>
                                      handleItemAction(selectedRecord, it.sku, it.size, "sell", 1)
                                    }
                                    className="px-2 py-1 bg-emerald-50 hover:bg-emerald-600 hover:text-white border border-emerald-300 text-emerald-800 text-[9px] font-bold uppercase"
                                    title="Registrar 1 par vendido"
                                  >
                                    +1 Venta
                                  </button>
                                  <button
                                    disabled={saving}
                                    onClick={() =>
                                      handleItemAction(selectedRecord, it.sku, it.size, "return", 1)
                                    }
                                    className="px-2 py-1 bg-amber-50 hover:bg-amber-600 hover:text-white border border-amber-300 text-amber-800 text-[9px] font-bold uppercase inline-flex items-center gap-0.5"
                                    title="Regresar 1 par a bodega (reingresa al Kárdex)"
                                  >
                                    <RotateCcw size={10} /> +1 Dev.
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[10px] text-emerald-700 font-bold uppercase">
                                  Cerrado
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Financials & Payment registration */}
                {(() => {
                  const t = calcRecordTotals(selectedRecord);
                  return (
                    <div className="grid grid-cols-3 gap-3 p-3.5 bg-[#F4F7F9] border border-[#B1C7D4]/50 text-center text-xs">
                      <div>
                        <span className="text-[9px] uppercase font-bold text-[#849AAD] block">
                          Vendido Neto (-{selectedRecord.commissionPercent}%)
                        </span>
                        <span className="font-mono font-bold text-sm text-[#605246]">
                          ${t.soldNet.toLocaleString("es-MX")}
                        </span>
                      </div>
                      <div>
                        <span className="text-[9px] uppercase font-bold text-[#849AAD] block">
                          Pagado / Abonado
                        </span>
                        <span className="font-mono font-bold text-sm text-emerald-700">
                          ${(selectedRecord.amountPaid || 0).toLocaleString("es-MX")}
                        </span>
                      </div>
                      <div>
                        <span className="text-[9px] uppercase font-bold text-[#849AAD] block">
                          Saldo por Cobrar
                        </span>
                        <span className="font-mono font-bold text-sm text-[#5E1C23]">
                          ${t.due.toLocaleString("es-MX")}
                        </span>
                      </div>
                    </div>
                  );
                })()}

                <form
                  onSubmit={handleRegisterPayment}
                  className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#B1C7D4]/40 print:hidden"
                >
                  <DollarSign size={15} className="text-[#5E1C23]" />
                  <input
                    type="number"
                    min={1}
                    step="any"
                    value={paymentAmount}
                    onChange={(e) => setPaymentAmount(e.target.value)}
                    placeholder="Monto recibido del socio ($ MXN)"
                    className="flex-1 min-w-[180px] bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 text-xs font-mono"
                  />
                  <button
                    type="submit"
                    disabled={saving || !paymentAmount}
                    className="px-4 py-2 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-40 text-white text-xs font-bold uppercase"
                  >
                    Registrar Pago
                  </button>
                </form>

                {/* Signature block for Print / PDF */}
                <div className="hidden print:grid grid-cols-2 gap-12 pt-16 text-center text-xs">
                  <div className="border-t border-black pt-2">
                    <strong>Entrega · Taller BRAVÍO Western</strong>
                    <span className="block text-[10px]">León, Guanajuato</span>
                  </div>
                  <div className="border-t border-black pt-2">
                    <strong>Recibe a Consignación · {selectedRecord.partnerName}</strong>
                    <span className="block text-[10px]">
                      Nombre y Firma de conformidad ({selectedPartnerObj?.contactName || ""})
                    </span>
                  </div>
                </div>
              </>
            ) : (
              <div className="p-10 text-center text-xs text-[#849AAD]">
                Selecciona una remisión para ver el detalle de pares en tienda, registrar ventas, devoluciones o imprimir el comprobante.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: CATÁLOGO DE SOCIOS */}
      {activeTab === "partners" && (
        <div className="bg-white border border-[#B1C7D4]/60 overflow-x-auto rounded-sm shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F4F7F9] border-b border-[#B1C7D4]/40 text-[#849AAD] uppercase text-[10px] font-bold">
              <tr>
                <th className="p-4">Tienda / Socio</th>
                <th className="p-4">Contacto & Teléfono</th>
                <th className="p-4">Ubicación & RFC</th>
                <th className="p-4 text-center">Comisión / Corte</th>
                <th className="p-4 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#B1C7D4]/20">
              {partners.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-10 text-center text-xs text-[#849AAD]">
                    No hay socios a consignación dados de alta aún. Haz clic en <strong>+ Nuevo Socio</strong>.
                  </td>
                </tr>
              ) : (
                partners.map((p) => (
                  <tr key={p.id} className="hover:bg-[#F4F7F9]/60">
                    <td className="p-4">
                      <span className="font-archivo text-sm text-[#605246] uppercase block">
                        {p.businessName}
                      </span>
                      {p.notes && <span className="text-[10px] text-[#849AAD]">{p.notes}</span>}
                    </td>
                    <td className="p-4">
                      <span className="font-bold block">{p.contactName}</span>
                      <span className="text-[11px] font-mono text-[#5E1C23] block">{p.phone}</span>
                      {p.email && <span className="text-[10px] text-[#849AAD]">{p.email}</span>}
                    </td>
                    <td className="p-4">
                      <span className="block">
                        {p.city}, {p.state}
                      </span>
                      {p.address && <span className="text-[10px] text-[#849AAD] block">{p.address}</span>}
                      {p.rfc && <span className="text-[10px] font-mono font-bold">RFC: {p.rfc}</span>}
                    </td>
                    <td className="p-4 text-center font-mono">
                      <span className="font-bold text-[#5E1C23] block">{p.commissionPercent}%</span>
                      <span className="text-[10px] text-[#849AAD]">Corte c/{p.settlementDays} días</span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => openDeliveryModal(p.id)}
                          className="px-2.5 py-1.5 bg-[#5E1C23] hover:bg-[#47151a] text-white text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1"
                          title="Entregar producto a este socio"
                        >
                          <Plus size={12} />
                          <span>Entregar</span>
                        </button>
                        <button
                          onClick={() => setExecReportTarget(p.id)}
                          className="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1"
                          title="Ver Reporte PDF Ejecutivo individual de este socio"
                        >
                          <Printer size={12} />
                          <span>PDF</span>
                        </button>
                        <button
                          onClick={() => openEditPartner(p)}
                          className="p-2 bg-white border border-[#B1C7D4] hover:bg-[#F4F7F9]"
                          title="Editar socio"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          onClick={() => handleDeletePartner(p)}
                          className="p-2 bg-white border border-red-200 text-red-600 hover:bg-red-50"
                          title="Eliminar socio"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: REPORTE / ESTADO DE CUENTA POR SOCIO */}
      {activeTab === "report" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#F4F7F9] border border-[#B1C7D4]/60 p-4 text-xs">
            <div>
              <strong className="uppercase text-[#605246] block">
                Reporte de Desempeño y Eficiencia por Socio
              </strong>
              <span className="text-[11px] text-[#849AAD]">
                Genera el PDF ejecutivo consolidado de toda tu red o descarga el reporte individual de cada socio.
              </span>
            </div>
            <button
              onClick={() => setExecReportTarget("all")}
              className="px-4 py-2 bg-[#5E1C23] hover:bg-[#47151a] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 shadow-xs"
            >
              <Printer size={14} />
              <span>PDF Ejecutivo Consolidado</span>
            </button>
          </div>

          <div className="bg-white border border-[#B1C7D4]/60 overflow-x-auto rounded-sm shadow-xs">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F7F9] border-b border-[#B1C7D4]/40 text-[#849AAD] uppercase text-[10px] font-bold">
                <tr>
                  <th className="p-3.5">Tienda / Socio</th>
                  <th className="p-3.5 text-center">Entreg.</th>
                  <th className="p-3.5 text-center">Vend.</th>
                  <th className="p-3.5 text-center">Dev.</th>
                  <th className="p-3.5 text-center">En Tienda</th>
                  <th className="p-3.5 text-center">Eficiencia</th>
                  <th className="p-3.5 text-right">Valor Afuera</th>
                  <th className="p-3.5 text-right">Vendido Neto</th>
                  <th className="p-3.5 text-right">Por Cobrar</th>
                  <th className="p-3.5 text-right">Reporte</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#B1C7D4]/20 font-mono">
                {partnerSummaries.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="p-10 text-center font-sans text-xs text-[#849AAD]">
                      Sin datos aún. Registra socios y entregas para ver el estado de cuenta consolidado.
                    </td>
                  </tr>
                ) : (
                  partnerSummaries.map((s) => (
                    <tr key={s.partner.id} className="hover:bg-[#F4F7F9]/60">
                      <td className="p-3.5 font-sans">
                        <span className="font-bold text-[#605246] block">{s.partner.businessName}</span>
                        <span className="text-[10px] text-[#849AAD]">
                          {s.partner.city} · Com. {s.partner.commissionPercent}%
                        </span>
                      </td>
                      <td className="p-3.5 text-center">{s.delivered}</td>
                      <td className="p-3.5 text-center text-emerald-700 font-bold">{s.sold}</td>
                      <td className="p-3.5 text-center text-[#849AAD]">{s.returned}</td>
                      <td className="p-3.5 text-center font-bold text-[#5E1C23]">{s.pendingPairs}</td>
                      <td className="p-3.5 text-center">
                        <span
                          className={`inline-block px-2 py-0.5 border text-[10px] font-bold rounded-sm ${
                            s.sellThroughPct >= 70
                              ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                              : s.sellThroughPct >= 40
                              ? "bg-amber-50 text-amber-800 border-amber-300"
                              : "bg-red-50 text-red-700 border-red-200"
                          }`}
                        >
                          {s.sellThroughPct}%
                        </span>
                      </td>
                      <td className="p-3.5 text-right">${s.pendingValue.toLocaleString("es-MX")}</td>
                      <td className="p-3.5 text-right">${s.soldNet.toLocaleString("es-MX")}</td>
                      <td className="p-3.5 text-right font-bold text-[#5E1C23]">
                        ${s.balanceDue.toLocaleString("es-MX")}
                      </td>
                      <td className="p-3.5 text-right font-sans">
                        <button
                          onClick={() => setExecReportTarget(s.partner.id)}
                          className="px-2.5 py-1 bg-white hover:bg-[#5E1C23] hover:text-white border border-[#5E1C23] text-[#5E1C23] text-[10px] font-bold uppercase inline-flex items-center gap-1 transition-colors"
                        >
                          <Printer size={11} />
                          <span>PDF Socio</span>
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL: ALTA / EDICIÓN DE SOCIO */}
      {isPartnerModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#B1C7D4] w-full max-w-xl p-6 space-y-5 shadow-2xl my-8">
            <div className="flex justify-between items-center border-b border-[#B1C7D4]/40 pb-3">
              <div className="flex items-center gap-2">
                <Handshake size={18} className="text-[#5E1C23]" />
                <h3 className="font-archivo text-lg uppercase text-[#605246]">
                  {editingPartnerId ? "Editar Socio a Consignación" : "Nuevo Cliente / Socio a Consignación"}
                </h3>
              </div>
              <button onClick={() => setIsPartnerModalOpen(false)} className="text-[#849AAD]">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSavePartner} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block uppercase font-bold mb-1">Nombre Comercial / Tienda *</label>
                  <input
                    required
                    value={partnerForm.businessName}
                    onChange={(e) => setPartnerForm({ ...partnerForm, businessName: e.target.value })}
                    placeholder="Ej. Boutique Western Monterrey"
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5"
                  />
                </div>
                <div>
                  <label className="block uppercase font-bold mb-1">Responsable / Contacto *</label>
                  <input
                    required
                    value={partnerForm.contactName}
                    onChange={(e) => setPartnerForm({ ...partnerForm, contactName: e.target.value })}
                    placeholder="Nombre completo"
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block uppercase font-bold mb-1">Teléfono / WhatsApp *</label>
                  <input
                    required
                    value={partnerForm.phone}
                    onChange={(e) => setPartnerForm({ ...partnerForm, phone: e.target.value })}
                    placeholder="477 123 4567"
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block uppercase font-bold mb-1">Correo Electrónico</label>
                  <input
                    type="email"
                    value={partnerForm.email}
                    onChange={(e) => setPartnerForm({ ...partnerForm, email: e.target.value })}
                    placeholder="tienda@correo.com"
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block uppercase font-bold mb-1">Ciudad</label>
                  <input
                    value={partnerForm.city}
                    onChange={(e) => setPartnerForm({ ...partnerForm, city: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5"
                  />
                </div>
                <div>
                  <label className="block uppercase font-bold mb-1">Estado</label>
                  <input
                    value={partnerForm.state}
                    onChange={(e) => setPartnerForm({ ...partnerForm, state: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5"
                  />
                </div>
                <div>
                  <label className="block uppercase font-bold mb-1">RFC (Opcional)</label>
                  <input
                    value={partnerForm.rfc}
                    onChange={(e) => setPartnerForm({ ...partnerForm, rfc: e.target.value.toUpperCase() })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 font-mono uppercase"
                  />
                </div>
              </div>

              <div>
                <label className="block uppercase font-bold mb-1">Dirección de la Tienda</label>
                <input
                  value={partnerForm.address}
                  onChange={(e) => setPartnerForm({ ...partnerForm, address: e.target.value })}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block uppercase font-bold mb-1">Comisión / Descuento (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={80}
                    value={partnerForm.commissionPercent}
                    onChange={(e) => setPartnerForm({ ...partnerForm, commissionPercent: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block uppercase font-bold mb-1">Corte cada (días)</label>
                  <input
                    type="number"
                    min={1}
                    value={partnerForm.settlementDays}
                    onChange={(e) => setPartnerForm({ ...partnerForm, settlementDays: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block uppercase font-bold mb-1">Notas / Condiciones / Contrato</label>
                <textarea
                  rows={2}
                  value={partnerForm.notes}
                  onChange={(e) => setPartnerForm({ ...partnerForm, notes: e.target.value })}
                  placeholder="Ej. Pagaré firmado, corte el día 15 de cada mes..."
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#B1C7D4]/40">
                <button
                  type="button"
                  onClick={() => setIsPartnerModalOpen(false)}
                  className="px-4 py-2 border border-[#B1C7D4] font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#5E1C23] hover:bg-[#47151a] text-white font-bold uppercase text-xs"
                >
                  {saving ? "Guardando..." : "Guardar Socio"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: NUEVA ENTREGA A CONSIGNACIÓN */}
      {isDeliveryModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#B1C7D4] w-full max-w-2xl p-6 space-y-5 shadow-2xl my-8">
            <div className="flex justify-between items-center border-b border-[#B1C7D4]/40 pb-3">
              <div>
                <h3 className="font-archivo text-lg uppercase text-[#605246]">
                  Entrega de Producto a Consignación
                </h3>
                <p className="text-[11px] text-[#849AAD]">
                  Descuenta automáticamente del inventario y registra salida por <strong>Traspaso</strong> en el Kárdex.
                </p>
              </div>
              <button onClick={() => setIsDeliveryModalOpen(false)} className="text-[#849AAD]">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateDelivery} className="space-y-4 text-xs">
              {/* Toggle: Existing Partner vs Quick New Partner */}
              <div className="space-y-3 p-3.5 bg-[#F4F7F9] border border-[#B1C7D4]/60">
                <div className="flex items-center justify-between gap-2">
                  <span className="uppercase font-bold text-[10px] tracking-wider text-[#605246]">
                    Destinatario (Socio / Tienda)
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      disabled={partners.length === 0}
                      onClick={() => setDeliveryPartnerMode("existing")}
                      className={`px-2.5 py-1 text-[10px] font-bold uppercase border ${
                        deliveryPartnerMode === "existing"
                          ? "bg-[#5E1C23] border-[#5E1C23] text-white"
                          : "bg-white border-[#B1C7D4] text-[#605246] disabled:opacity-40"
                      }`}
                    >
                      Socio Existente ({partners.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeliveryPartnerMode("new")}
                      className={`px-2.5 py-1 text-[10px] font-bold uppercase border ${
                        deliveryPartnerMode === "new"
                          ? "bg-[#5E1C23] border-[#5E1C23] text-white"
                          : "bg-white border-[#B1C7D4] text-[#605246]"
                      }`}
                    >
                      + Nuevo Socio Rápido
                    </button>
                  </div>
                </div>

                {deliveryPartnerMode === "existing" && partners.length > 0 ? (
                  <select
                    value={deliveryForm.partnerId}
                    onChange={(e) => {
                      const p = partners.find((x) => x.id === e.target.value);
                      setDeliveryForm((prev) => ({
                        ...prev,
                        partnerId: e.target.value,
                        commissionPercent: p ? String(p.commissionPercent) : prev.commissionPercent,
                      }));
                    }}
                    className="w-full bg-white border border-[#B1C7D4] p-2.5"
                  >
                    {partners.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.businessName} — {p.contactName} ({p.city})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      required
                      placeholder="Nombre Comercial / Tienda *"
                      value={quickPartner.businessName}
                      onChange={(e) =>
                        setQuickPartner({ ...quickPartner, businessName: e.target.value })
                      }
                      className="bg-white border border-[#B1C7D4] p-2"
                    />
                    <input
                      required
                      placeholder="Responsable / Contacto *"
                      value={quickPartner.contactName}
                      onChange={(e) =>
                        setQuickPartner({ ...quickPartner, contactName: e.target.value })
                      }
                      className="bg-white border border-[#B1C7D4] p-2"
                    />
                    <input
                      required
                      placeholder="Teléfono / WhatsApp *"
                      value={quickPartner.phone}
                      onChange={(e) =>
                        setQuickPartner({ ...quickPartner, phone: e.target.value })
                      }
                      className="bg-white border border-[#B1C7D4] p-2 font-mono"
                    />
                    <input
                      placeholder="Ciudad (ej. Monterrey)"
                      value={quickPartner.city}
                      onChange={(e) =>
                        setQuickPartner({ ...quickPartner, city: e.target.value })
                      }
                      className="bg-white border border-[#B1C7D4] p-2"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block uppercase font-bold mb-1">Fecha de Corte / Liquidación</label>
                  <input
                    type="date"
                    value={deliveryForm.dueDate}
                    onChange={(e) => setDeliveryForm({ ...deliveryForm, dueDate: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block uppercase font-bold mb-1">Comisión / Descuento Socio (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={80}
                    value={deliveryForm.commissionPercent}
                    onChange={(e) =>
                      setDeliveryForm({ ...deliveryForm, commissionPercent: e.target.value })
                    }
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 font-mono"
                  />
                </div>
              </div>

              {/* Items rows */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="uppercase font-bold">Modelos y Tallas a Entregar</label>
                  <button
                    type="button"
                    onClick={() =>
                      setDeliveryForm((prev) => ({
                        ...prev,
                        items: [
                          ...prev.items,
                          {
                            sku: products[0]?.sku || "",
                            size: products[0]?.variants?.[0]?.size || "27 MX",
                            qty: 1,
                          },
                        ],
                      }))
                    }
                    className="px-2.5 py-1 bg-[#F4F7F9] border border-[#5E1C23] text-[#5E1C23] font-bold uppercase text-[10px]"
                  >
                    + Agregar Partida
                  </button>
                </div>

                {deliveryForm.items.map((row, idx) => {
                  const prodObj = products.find((p) => p.sku === row.sku);
                  const sizes = prodObj?.variants?.length
                    ? prodObj.variants.map((v) => v.size)
                    : ["25 MX", "26 MX", "27 MX", "28 MX", "29 MX"];

                  return (
                    <div key={idx} className="grid grid-cols-12 gap-2 items-center bg-[#F8FAFB] p-2 border border-[#B1C7D4]/50">
                      <select
                        value={row.sku}
                        onChange={(e) => {
                          const nextSku = e.target.value;
                          const nextP = products.find((p) => p.sku === nextSku);
                          setDeliveryForm((prev) => ({
                            ...prev,
                            items: prev.items.map((it, i) =>
                              i === idx
                                ? { ...it, sku: nextSku, size: nextP?.variants?.[0]?.size || "27 MX" }
                                : it
                            ),
                          }));
                        }}
                        className="col-span-6 bg-white border border-[#B1C7D4] p-2 text-[11px]"
                      >
                        {products.map((p) => (
                          <option key={p.sku} value={p.sku}>
                            {p.sku} — {p.name} (${p.price.toLocaleString("es-MX")})
                          </option>
                        ))}
                      </select>

                      <select
                        value={row.size}
                        onChange={(e) =>
                          setDeliveryForm((prev) => ({
                            ...prev,
                            items: prev.items.map((it, i) =>
                              i === idx ? { ...it, size: e.target.value } : it
                            ),
                          }))
                        }
                        className="col-span-3 bg-white border border-[#B1C7D4] p-2 font-mono text-[11px]"
                      >
                        {sizes.map((sz) => (
                          <option key={sz} value={sz}>
                            {sz}
                          </option>
                        ))}
                      </select>

                      <input
                        type="number"
                        min={1}
                        value={row.qty}
                        onChange={(e) =>
                          setDeliveryForm((prev) => ({
                            ...prev,
                            items: prev.items.map((it, i) =>
                              i === idx ? { ...it, qty: Math.max(1, Number(e.target.value) || 1) } : it
                            ),
                          }))
                        }
                        className="col-span-2 bg-white border border-[#B1C7D4] p-2 font-mono text-center font-bold"
                      />

                      <button
                        type="button"
                        onClick={() =>
                          setDeliveryForm((prev) => ({
                            ...prev,
                            items: prev.items.filter((_, i) => i !== idx),
                          }))
                        }
                        disabled={deliveryForm.items.length === 1}
                        className="col-span-1 p-1.5 text-red-600 disabled:opacity-30"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  );
                })}
              </div>

              {/* Live Delivery Value Preview */}
              {(() => {
                const comm = Number(deliveryForm.commissionPercent) || 0;
                const totalPairs = deliveryForm.items.reduce((a, r) => a + (r.qty || 0), 0);
                const totalPublic = deliveryForm.items.reduce((a, r) => {
                  const p = products.find((x) => x.sku === r.sku);
                  return a + (p?.price || 0) * (r.qty || 0);
                }, 0);
                const totalNet = Math.round(totalPublic * (1 - comm / 100));
                return (
                  <div className="grid grid-cols-3 gap-2 p-3 bg-[#F4F7F9] border border-[#B1C7D4]/60 text-center">
                    <div>
                      <span className="text-[9px] uppercase font-bold text-[#849AAD] block">Total Pares</span>
                      <span className="font-mono font-bold text-sm text-[#605246]">{totalPairs}</span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase font-bold text-[#849AAD] block">Valor Público</span>
                      <span className="font-mono font-bold text-sm text-[#605246]">
                        ${totalPublic.toLocaleString("es-MX")}
                      </span>
                    </div>
                    <div>
                      <span className="text-[9px] uppercase font-bold text-[#849AAD] block">
                        Valor Neto (-{comm}%)
                      </span>
                      <span className="font-mono font-bold text-sm text-[#5E1C23]">
                        ${totalNet.toLocaleString("es-MX")} MXN
                      </span>
                    </div>
                  </div>
                );
              })()}

              <div>
                <label className="block uppercase font-bold mb-1">Observaciones / Condiciones Especiales</label>
                <input
                  value={deliveryForm.notes}
                  onChange={(e) => setDeliveryForm({ ...deliveryForm, notes: e.target.value })}
                  placeholder="Ej. Entregado en caja original con cubrepolvos, exhibición preferente"
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-[#B1C7D4]/40">
                <button
                  type="button"
                  onClick={() => setIsDeliveryModalOpen(false)}
                  className="px-4 py-2 border border-[#B1C7D4] font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#5E1C23] hover:bg-[#47151a] text-white font-bold uppercase text-xs"
                >
                  {saving ? "Generando..." : "Generar Remisión y Descontar Stock"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL: REPORTE PDF EJECUTIVO DE CONSIGNACIÓN (IMPRIMIBLE)
      ========================================================= */}
      {pdfPreviewRecord && (() => {
        const partner = partners.find((p) => p.id === pdfPreviewRecord.partnerId);
        const comm = pdfPreviewRecord.commissionPercent || 0;
        const factor = 1 - comm / 100;
        const totalDelivered = pdfPreviewRecord.items.reduce((a, i) => a + i.deliveredQty, 0);
        const totalPublicValue = pdfPreviewRecord.items.reduce(
          (a, i) => a + i.deliveredQty * i.unitPrice,
          0
        );
        const totalNetValue = Math.round(totalPublicValue * factor);
        const totals = calcRecordTotals(pdfPreviewRecord);

        return (
          <div className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm overflow-y-auto p-3 sm:p-6 print:static print:bg-white print:p-0">
            {/* Top floating bar (hidden on print) */}
            <div className="max-w-4xl mx-auto mb-3 flex items-center justify-between bg-[#605246] text-white px-5 py-3 shadow-lg print:hidden">
              <div className="text-xs">
                <strong className="uppercase tracking-wider">Vista Previa · Reporte Ejecutivo PDF</strong>
                <span className="block text-[10px] text-[#B1C7D4]">
                  En el cuadro de impresión elige &ldquo;Guardar como PDF&rdquo; para descargar el archivo formal.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-[#5E1C23] hover:bg-[#47151a] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5"
                >
                  <Printer size={14} />
                  <span>Imprimir / Guardar PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPdfPreviewRecord(null)}
                  className="px-3 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-bold uppercase"
                >
                  Cerrar
                </button>
              </div>
            </div>

            {/* Printable Executive Document */}
            <div className="max-w-4xl mx-auto bg-white border border-[#B1C7D4] p-8 sm:p-12 shadow-2xl space-y-6 text-[#605246] print:border-none print:shadow-none print:p-6">
              {/* Document Header */}
              <div className="flex items-start justify-between border-b-2 border-[#5E1C23] pb-5">
                <div className="flex items-center gap-3">
                  <CruzDeHierro size={28} color="#5E1C23" />
                  <div>
                    <h1 className="font-archivo text-2xl tracking-wider uppercase text-[#605246]">
                      BRAVÍO WESTERN
                    </h1>
                    <p className="text-[10px] uppercase tracking-[0.2em] text-[#849AAD] font-bold">
                      Taller Artesanal · León, Guanajuato, México · hola@braviowestern.com.mx
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-[10px] uppercase tracking-widest text-[#849AAD] font-bold block">
                    REMISIÓN Y ACUERDO DE CONSIGNACIÓN
                  </span>
                  <span className="font-mono text-lg font-bold text-[#5E1C23] block">
                    {pdfPreviewRecord.folio}
                  </span>
                  <span className="text-[11px] text-[#605246] block">
                    Emisión: {new Date(pdfPreviewRecord.deliveredAt).toLocaleDateString("es-MX")}
                  </span>
                </div>
              </div>

              {/* Partner & Conditions Summary */}
              <div className="grid grid-cols-2 gap-6 bg-[#F8FAFB] border border-[#B1C7D4]/60 p-4 text-xs">
                <div className="space-y-1">
                  <span className="text-[9px] uppercase tracking-widest text-[#849AAD] font-bold block">
                    Datos del Consignatario (Socio / Tienda)
                  </span>
                  <p className="font-archivo text-sm uppercase text-[#605246]">
                    {pdfPreviewRecord.partnerName}
                  </p>
                  {partner && (
                    <>
                      <p>
                        <strong>Responsable:</strong> {partner.contactName}
                      </p>
                      <p>
                        <strong>Tel / Correo:</strong> {partner.phone}
                        {partner.email ? ` · ${partner.email}` : ""}
                      </p>
                      {(partner.address || partner.city) && (
                        <p>
                          <strong>Ubicación:</strong>{" "}
                          {[partner.address, partner.city, partner.state].filter(Boolean).join(", ")}
                        </p>
                      )}
                      {partner.rfc && (
                        <p className="font-mono">
                          <strong>RFC:</strong> {partner.rfc}
                        </p>
                      )}
                    </>
                  )}
                </div>

                <div className="space-y-1 border-l border-[#B1C7D4]/50 pl-5">
                  <span className="text-[9px] uppercase tracking-widest text-[#849AAD] font-bold block">
                    Condiciones Comerciales Acordadas
                  </span>
                  <p>
                    <strong>Fecha de Entrega:</strong>{" "}
                    {new Date(pdfPreviewRecord.deliveredAt).toLocaleDateString("es-MX")}
                  </p>
                  <p>
                    <strong>Fecha Límite de Corte / Liquidación:</strong>{" "}
                    <span className="font-mono font-bold text-[#5E1C23]">
                      {pdfPreviewRecord.dueDate}
                    </span>
                  </p>
                  <p>
                    <strong>Comisión / Margen del Socio:</strong>{" "}
                    <span className="font-mono font-bold">{comm}%</span> sobre precio público
                  </p>
                  <p>
                    <strong>Total de Pares Entregados:</strong>{" "}
                    <span className="font-mono font-bold">{totalDelivered} par(es)</span>
                  </p>
                  <p>
                    <strong>Entregado por:</strong> {pdfPreviewRecord.createdBy}
                  </p>
                </div>
              </div>

              {/* Detailed Table */}
              <div>
                <h2 className="font-archivo text-xs uppercase tracking-wider text-[#605246] mb-2">
                  Detalle de Mercancía Entregada a Consignación
                </h2>
                <table className="w-full text-left text-[11px] border border-[#B1C7D4]/70">
                  <thead className="bg-[#605246] text-white uppercase text-[9px] font-bold">
                    <tr>
                      <th className="p-2.5">SKU</th>
                      <th className="p-2.5">Modelo</th>
                      <th className="p-2.5 text-center">Talla</th>
                      <th className="p-2.5 text-center">Cant.</th>
                      <th className="p-2.5 text-right">Precio Público</th>
                      <th className="p-2.5 text-right">Precio Neto (-{comm}%)</th>
                      <th className="p-2.5 text-right">Subtotal Neto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#B1C7D4]/40">
                    {pdfPreviewRecord.items.map((it, idx) => {
                      const netUnit = Math.round(it.unitPrice * factor);
                      const netSub = netUnit * it.deliveredQty;
                      return (
                        <tr key={`${it.sku}-${it.size}-${idx}`}>
                          <td className="p-2.5 font-mono font-bold text-[#5E1C23]">{it.sku}</td>
                          <td className="p-2.5 font-bold">{it.productName}</td>
                          <td className="p-2.5 text-center font-mono">{it.size}</td>
                          <td className="p-2.5 text-center font-mono font-bold">
                            {it.deliveredQty}
                          </td>
                          <td className="p-2.5 text-right font-mono">
                            ${it.unitPrice.toLocaleString("es-MX")}
                          </td>
                          <td className="p-2.5 text-right font-mono">
                            ${netUnit.toLocaleString("es-MX")}
                          </td>
                          <td className="p-2.5 text-right font-mono font-bold text-[#605246]">
                            ${netSub.toLocaleString("es-MX")}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Financial Totals Box */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-start">
                <div className="text-[11px] bg-[#F8FAFB] border border-[#B1C7D4]/50 p-3.5 space-y-1">
                  <span className="font-bold uppercase text-[10px] text-[#5E1C23] block">
                    Observaciones de la Remisión
                  </span>
                  <p className="text-[#605246]">
                    {pdfPreviewRecord.notes ||
                      "Mercancía entregada en cajas originales BRAVÍO Western, inspeccionada y en perfectas condiciones de piel y suela."}
                  </p>
                </div>

                <div className="border border-[#B1C7D4] divide-y divide-[#B1C7D4]/40 text-xs font-mono">
                  <div className="p-2.5 flex justify-between">
                    <span className="font-sans text-[#849AAD] uppercase font-bold text-[10px]">
                      Valor Total Precio Público:
                    </span>
                    <span className="font-bold">
                      ${totalPublicValue.toLocaleString("es-MX")} MXN
                    </span>
                  </div>
                  <div className="p-2.5 flex justify-between bg-[#5E1C23]/5">
                    <span className="font-sans text-[#5E1C23] uppercase font-bold text-[10px]">
                      Valor Total Neto Consignación (-{comm}%):
                    </span>
                    <span className="font-bold text-[#5E1C23] text-sm">
                      ${totalNetValue.toLocaleString("es-MX")} MXN
                    </span>
                  </div>
                  <div className="p-2.5 flex justify-between">
                    <span className="font-sans text-[#849AAD] uppercase font-bold text-[10px]">
                      Abonado / Liquidado a la Fecha:
                    </span>
                    <span className="text-emerald-700 font-bold">
                      ${(pdfPreviewRecord.amountPaid || 0).toLocaleString("es-MX")} MXN
                    </span>
                  </div>
                  <div className="p-2.5 flex justify-between">
                    <span className="font-sans text-[#605246] uppercase font-bold text-[10px]">
                      Pares Actualmente en Tienda:
                    </span>
                    <span className="font-bold">{totals.pendingPairs} par(es)</span>
                  </div>
                </div>
              </div>

              {/* Terms & Conditions */}
              <div className="border-t border-[#B1C7D4]/60 pt-4 space-y-2">
                <h3 className="font-archivo text-[11px] uppercase tracking-wider text-[#5E1C23]">
                  Términos y Condiciones de Consignación
                </h3>
                <ol className="list-decimal list-inside space-y-1 text-[10px] text-[#605246] leading-relaxed">
                  <li>
                    <strong>Propiedad de la Mercancía:</strong> Las botas y artículos detallados en esta remisión son propiedad exclusiva de <strong>BRAVÍO Western</strong> hasta su total liquidación económica.
                  </li>
                  <li>
                    <strong>Corte y Liquidación:</strong> El Consignatario se compromete a reportar las ventas realizadas y liquidar el importe neto correspondiente (precio público menos el {comm}% de comisión acordada) a más tardar en la fecha de corte indicada ({pdfPreviewRecord.dueDate}), vía transferencia SPEI o depósito bancario.
                  </li>
                  <li>
                    <strong>Conservación y Devoluciones:</strong> Toda devolución de mercancía no vendida deberá entregarse en su caja original, sin signos de uso en suela ni daños en la piel. Cualquier daño, mancha, deterioro o extravío será cubierto por el Consignatario al Valor Neto de Consignación.
                  </li>
                  <li>
                    <strong>Precios de Venta:</strong> El Consignatario respetará los precios oficiales al público establecidos por BRAVÍO Western, salvo autorización por escrito para campañas promocionales.
                  </li>
                </ol>
              </div>

              {/* Formal Signatures */}
              <div className="grid grid-cols-2 gap-12 pt-12 text-center text-xs">
                <div className="border-t border-[#605246] pt-2">
                  <strong className="uppercase block">Entrega · BRAVÍO Western</strong>
                  <span className="text-[10px] text-[#849AAD] block">
                    {pdfPreviewRecord.createdBy} · León, Guanajuato
                  </span>
                </div>
                <div className="border-t border-[#605246] pt-2">
                  <strong className="uppercase block">
                    Recibe a Consignación · {pdfPreviewRecord.partnerName}
                  </strong>
                  <span className="text-[10px] text-[#849AAD] block">
                    Firma de conformidad ({partner?.contactName || "Nombre y Firma"})
                  </span>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* =========================================================
          MODAL: REPORTE PDF EJECUTIVO DE DESEMPEÑO & EFICIENCIA
          (CONSOLIDADO TODOS LOS SOCIOS O INDIVIDUAL UNO POR UNO)
      ========================================================= */}
      {execReportTarget && (() => {
        const isGlobal = execReportTarget === "all";
        const scopedSummaries = isGlobal
          ? [...partnerSummaries].sort((a, b) => b.sellThroughPct - a.sellThroughPct)
          : partnerSummaries.filter((s) => s.partner.id === execReportTarget);

        const singleSummary = !isGlobal ? scopedSummaries[0] : null;
        const scopedRecords = isGlobal
          ? records
          : records.filter((r) => r.partnerId === execReportTarget);

        const totDelivered = scopedSummaries.reduce((a, s) => a + s.delivered, 0);
        const totSold = scopedSummaries.reduce((a, s) => a + s.sold, 0);
        const totReturned = scopedSummaries.reduce((a, s) => a + s.returned, 0);
        const totPending = scopedSummaries.reduce((a, s) => a + s.pendingPairs, 0);
        const totPendingVal = scopedSummaries.reduce((a, s) => a + s.pendingValue, 0);
        const totSoldNet = scopedSummaries.reduce((a, s) => a + s.soldNet, 0);
        const totPaid = scopedSummaries.reduce((a, s) => a + s.paid, 0);
        const totDue = scopedSummaries.reduce((a, s) => a + s.balanceDue, 0);

        const effSellThrough = totDelivered > 0 ? Math.round((totSold / totDelivered) * 100) : 0;
        const effReturn = totDelivered > 0 ? Math.round((totReturned / totDelivered) * 100) : 0;
        const effCollection = totSoldNet > 0 ? Math.min(100, Math.round((totPaid / totSoldNet) * 100)) : 0;

        const diagnosis =
          totDelivered === 0
            ? "Aún no se registran entregas de mercancía para este alcance."
            : effSellThrough >= 70
            ? `Desempeño Sobresaliente (${effSellThrough}% de rotación). Canal de alta eficiencia comercial; recomendado ampliar asignación de corridas y nuevos modelos.`
            : effSellThrough >= 40
            ? `Desempeño Saludable (${effSellThrough}% de rotación). Flujo constante de ventas; revisar tallas rezagadas en próximo corte.`
            : `Rotación en Desarrollo (${effSellThrough}% de rotación). Se sugiere revisar exhibición en punto de venta, rotar modelos o ajustar mezcla de tallas.`;

        return (
          <div className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-sm overflow-y-auto p-3 sm:p-6 print:static print:bg-white print:p-0">
            {/* Top Bar (hidden on print) */}
            <div className="max-w-5xl mx-auto mb-3 flex flex-wrap items-center justify-between gap-3 bg-[#605246] text-white px-5 py-3 shadow-lg print:hidden">
              <div className="flex items-center gap-3 text-xs">
                <strong className="uppercase tracking-wider">
                  Reporte Ejecutivo de Eficiencia · PDF
                </strong>
                <select
                  value={execReportTarget}
                  onChange={(e) => setExecReportTarget(e.target.value)}
                  className="bg-white/15 border border-white/30 text-white px-2.5 py-1 text-xs rounded-sm focus:outline-none"
                >
                  <option value="all" className="text-black">
                    Consolidado: Todos los Socios ({partners.length})
                  </option>
                  {partners.map((p) => (
                    <option key={p.id} value={p.id} className="text-black">
                      Individual: {p.businessName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 bg-[#5E1C23] hover:bg-[#47151a] text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5"
                >
                  <Printer size={14} />
                  <span>Imprimir / Guardar PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExecReportTarget(null)}
                  className="px-3 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-bold uppercase"
                >
                  Cerrar
                </button>
              </div>
            </div>

            {/* Printable Executive Report */}
            <div className="max-w-5xl mx-auto bg-white border border-[#B1C7D4] p-8 sm:p-10 shadow-2xl space-y-6 text-[#605246] print:border-none print:shadow-none print:p-5">
              {/* Header */}
              <div className="flex items-start justify-between border-b-2 border-[#5E1C23] pb-5">
                <div className="flex items-center gap-3">
                  <CruzDeHierro size={28} color="#5E1C23" />
                  <div>
                    <h1 className="font-archivo text-2xl uppercase tracking-wider text-[#605246]">
                      BRAVÍO WESTERN
                    </h1>
                    <p className="text-[10px] uppercase tracking-[0.2em] text-[#849AAD] font-bold">
                      Reporte Ejecutivo de Consignación, Ventas y Eficiencia
                    </p>
                  </div>
                </div>
                <div className="text-right text-xs">
                  <span className="text-[10px] uppercase tracking-widest text-[#5E1C23] font-bold block">
                    {isGlobal ? "CONSOLIDADO DE RED" : "REPORTE INDIVIDUAL DE SOCIO"}
                  </span>
                  <span className="font-archivo text-base uppercase block">
                    {isGlobal ? `Todos los Socios (${partners.length})` : singleSummary?.partner.businessName}
                  </span>
                  <span className="text-[10px] text-[#849AAD] block">
                    Corte emitido: {new Date().toLocaleString("es-MX")}
                  </span>
                </div>
              </div>

              {/* Single Partner Profile Box */}
              {singleSummary && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 bg-[#F8FAFB] border border-[#B1C7D4]/60 p-4 text-xs">
                  <div>
                    <span className="text-[9px] uppercase font-bold text-[#849AAD] block">Responsable</span>
                    <span className="font-bold">{singleSummary.partner.contactName}</span>
                  </div>
                  <div>
                    <span className="text-[9px] uppercase font-bold text-[#849AAD] block">Teléfono / Ciudad</span>
                    <span className="font-mono">
                      {singleSummary.partner.phone} · {singleSummary.partner.city}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] uppercase font-bold text-[#849AAD] block">Comisión / Corte</span>
                    <span className="font-mono font-bold text-[#5E1C23]">
                      {singleSummary.partner.commissionPercent}% · c/{singleSummary.partner.settlementDays} días
                    </span>
                  </div>
                  <div>
                    <span className="text-[9px] uppercase font-bold text-[#849AAD] block">RFC</span>
                    <span className="font-mono">{singleSummary.partner.rfc || "No registrado"}</span>
                  </div>
                </div>
              )}

              {/* Executive KPIs Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-3.5 bg-[#F8FAFB] border border-[#B1C7D4]/60">
                  <span className="text-[9px] uppercase font-bold text-[#849AAD] block">
                    Entregados / Vendidos
                  </span>
                  <span className="font-archivo text-xl text-[#605246] block mt-1">
                    {totDelivered} / <span className="text-emerald-700">{totSold}</span>
                  </span>
                  <span className="text-[10px] text-[#849AAD]">
                    Devueltos: {totReturned} · En tienda: {totPending}
                  </span>
                </div>

                <div className="p-3.5 bg-[#5E1C23]/5 border border-[#5E1C23]/40">
                  <span className="text-[9px] uppercase font-bold text-[#5E1C23] block">
                    Eficiencia Venta (Sell-Through)
                  </span>
                  <span className="font-archivo text-2xl text-[#5E1C23] block mt-1">
                    {effSellThrough}%
                  </span>
                  <span className="text-[10px] text-[#849AAD]">Tasa devolución: {effReturn}%</span>
                </div>

                <div className="p-3.5 bg-[#F8FAFB] border border-[#B1C7D4]/60">
                  <span className="text-[9px] uppercase font-bold text-[#849AAD] block">
                    Vendido Neto / Cobrado
                  </span>
                  <span className="font-mono font-bold text-base text-emerald-700 block mt-1">
                    ${totSoldNet.toLocaleString("es-MX")}
                  </span>
                  <span className="text-[10px] text-[#849AAD]">
                    Cobranza: {effCollection}% (${totPaid.toLocaleString("es-MX")})
                  </span>
                </div>

                <div className="p-3.5 bg-[#F8FAFB] border border-[#B1C7D4]/60">
                  <span className="text-[9px] uppercase font-bold text-[#849AAD] block">
                    Valor Afuera / Por Cobrar
                  </span>
                  <span className="font-mono font-bold text-base text-[#5E1C23] block mt-1">
                    ${totPendingVal.toLocaleString("es-MX")}
                  </span>
                  <span className="text-[10px] font-bold text-red-700">
                    Por cobrar: ${totDue.toLocaleString("es-MX")}
                  </span>
                </div>
              </div>

              {/* Automatic Executive Diagnosis */}
              <div className="p-4 bg-[#F4F7F9] border-l-4 border-[#5E1C23] text-xs">
                <span className="text-[10px] uppercase font-bold tracking-wider text-[#5E1C23] block mb-1">
                  Diagnóstico Ejecutivo de Eficiencia
                </span>
                <p className="text-[#605246] leading-relaxed">{diagnosis}</p>
              </div>

              {/* Table: Global Partner Ranking OR Individual Item Breakdown */}
              {isGlobal ? (
                <div>
                  <h2 className="font-archivo text-xs uppercase tracking-wider text-[#605246] mb-2">
                    Comparativo y Ranking de Eficiencia por Socio
                  </h2>
                  <table className="w-full text-left text-[11px] border border-[#B1C7D4]/70">
                    <thead className="bg-[#605246] text-white uppercase text-[9px] font-bold">
                      <tr>
                        <th className="p-2.5">Tienda / Socio</th>
                        <th className="p-2.5 text-center">Entreg.</th>
                        <th className="p-2.5 text-center">Vend.</th>
                        <th className="p-2.5 text-center">Dev.</th>
                        <th className="p-2.5 text-center">En Tienda</th>
                        <th className="p-2.5 text-center">Eficiencia</th>
                        <th className="p-2.5 text-center">Cobranza</th>
                        <th className="p-2.5 text-right">Valor Afuera</th>
                        <th className="p-2.5 text-right">Vendido Neto</th>
                        <th className="p-2.5 text-right">Por Cobrar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#B1C7D4]/40 font-mono">
                      {scopedSummaries.map((s) => (
                        <tr key={s.partner.id}>
                          <td className="p-2.5 font-sans">
                            <strong className="block text-[#605246]">{s.partner.businessName}</strong>
                            <span className="text-[9px] text-[#849AAD]">
                              {s.partner.city} · Com. {s.partner.commissionPercent}%
                            </span>
                          </td>
                          <td className="p-2.5 text-center">{s.delivered}</td>
                          <td className="p-2.5 text-center text-emerald-700 font-bold">{s.sold}</td>
                          <td className="p-2.5 text-center text-[#849AAD]">{s.returned}</td>
                          <td className="p-2.5 text-center font-bold">{s.pendingPairs}</td>
                          <td className="p-2.5 text-center font-bold text-[#5E1C23]">
                            {s.sellThroughPct}%
                          </td>
                          <td className="p-2.5 text-center">{s.collectionPct}%</td>
                          <td className="p-2.5 text-right">${s.pendingValue.toLocaleString("es-MX")}</td>
                          <td className="p-2.5 text-right">${s.soldNet.toLocaleString("es-MX")}</td>
                          <td className="p-2.5 text-right font-bold text-[#5E1C23]">
                            ${s.balanceDue.toLocaleString("es-MX")}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div>
                  <h2 className="font-archivo text-xs uppercase tracking-wider text-[#605246] mb-2">
                    Desglose Histórico de Todo el Producto Entregado y Rotación por Modelo
                  </h2>
                  <table className="w-full text-left text-[11px] border border-[#B1C7D4]/70">
                    <thead className="bg-[#605246] text-white uppercase text-[9px] font-bold">
                      <tr>
                        <th className="p-2.5">Folio / Fecha</th>
                        <th className="p-2.5">SKU / Modelo</th>
                        <th className="p-2.5 text-center">Talla</th>
                        <th className="p-2.5 text-center">Entreg.</th>
                        <th className="p-2.5 text-center">Vend.</th>
                        <th className="p-2.5 text-center">Dev.</th>
                        <th className="p-2.5 text-center">En Tienda</th>
                        <th className="p-2.5 text-center">Eficiencia</th>
                        <th className="p-2.5 text-right">Vendido Neto</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#B1C7D4]/40 font-mono">
                      {scopedRecords.flatMap((rec) => {
                        const f = 1 - (rec.commissionPercent || 0) / 100;
                        return rec.items.map((it, idx) => {
                          const pend = Math.max(0, it.deliveredQty - it.soldQty - it.returnedQty);
                          const eff =
                            it.deliveredQty > 0
                              ? Math.round((it.soldQty / it.deliveredQty) * 100)
                              : 0;
                          const soldNet = Math.round(it.soldQty * it.unitPrice * f);
                          return (
                            <tr key={`${rec.id}-${it.sku}-${it.size}-${idx}`}>
                              <td className="p-2.5">
                                <span className="font-bold text-[#5E1C23] block">{rec.folio}</span>
                                <span className="text-[9px] text-[#849AAD]">
                                  {new Date(rec.deliveredAt).toLocaleDateString("es-MX")}
                                </span>
                              </td>
                              <td className="p-2.5 font-sans">
                                <span className="font-mono text-[10px] text-[#849AAD] block">{it.sku}</span>
                                <strong>{it.productName}</strong>
                              </td>
                              <td className="p-2.5 text-center">{it.size}</td>
                              <td className="p-2.5 text-center">{it.deliveredQty}</td>
                              <td className="p-2.5 text-center text-emerald-700 font-bold">{it.soldQty}</td>
                              <td className="p-2.5 text-center text-[#849AAD]">{it.returnedQty}</td>
                              <td className="p-2.5 text-center font-bold text-[#5E1C23]">{pend}</td>
                              <td className="p-2.5 text-center font-bold">{eff}%</td>
                              <td className="p-2.5 text-right font-bold">
                                ${soldNet.toLocaleString("es-MX")}
                              </td>
                            </tr>
                          );
                        });
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="border-t border-[#B1C7D4]/50 pt-4 flex items-center justify-between text-[10px] text-[#849AAD]">
                <span>BRAVÍO Western · Dirección Comercial & Control de Almacén · León, Gto.</span>
                <span>Documento generado desde BRAVÍO Control</span>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
