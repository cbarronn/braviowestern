"use client";

import React, { useState, useEffect } from "react";
import {
  RefreshCw,
  ShoppingCart,
  ShieldCheck,
  Mail,
  MessageCircle,
  CheckCircle2,
  AlertCircle,
  Plus,
  X,
  Printer,
} from "lucide-react";
import {
  AbandonedCart,
  Coupon,
  Product,
  ReturnTicketStatus,
  ReturnTicketType,
  ReturnWarrantyTicket,
} from "@/lib/types";
import ModelSearchPicker from "@/components/admin/ModelSearchPicker";
import { printReturnWarrantyPdf } from "@/lib/print/pdf-formats";

export default function AdminPostventaPage() {
  const [tab, setTab] = useState<"carts" | "returns">("carts");
  const [carts, setCarts] = useState<AbandonedCart[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [selectedCoupon, setSelectedCoupon] = useState("");
  const [tickets, setTickets] = useState<ReturnWarrantyTicket[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // New return/warranty ticket modal
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState({
    type: "cambio_talla" as ReturnTicketType,
    orderNumber: "",
    customerName: "",
    customerEmail: "",
    customerPhone: "",
    sku: "",
    originalSize: "27 MX",
    requestedSize: "27.5 MX",
    reason: "",
    returnTracking: "",
    notes: "",
  });

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4500);
  };

  const loadAll = async () => {
    try {
      const [cRes, rRes] = await Promise.all([
        fetch("/api/admin/abandoned-carts", { cache: "no-store" }).then((r) => r.json()),
        fetch("/api/admin/returns", { cache: "no-store" }).then((r) => r.json()),
      ]);
      if (cRes.success) {
        setCarts(cRes.carts || []);
        setCoupons(cRes.coupons || []);
      }
      if (rRes.success) {
        setTickets(rRes.tickets || []);
        setProducts(rRes.products || []);
        if (!form.sku && rRes.products?.length > 0) {
          setForm((prev) => ({ ...prev, sku: rRes.products[0].sku }));
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSendCartEmail = async (cartId: string) => {
    try {
      const res = await fetch("/api/admin/abandoned-carts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: cartId,
          action: "send_email",
          couponCode: selectedCoupon || undefined,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("Recordatorio enviado por correo al cliente.");
        loadAll();
      } else {
        showToast(data.error || "No se pudo enviar.", "error");
      }
    } catch {
      showToast("Error de conexión.", "error");
    }
  };

  const handleMarkRecovered = async (cartId: string) => {
    try {
      const res = await fetch("/api/admin/abandoned-carts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: cartId, action: "mark_recovered" }),
      });
      const data = await res.json();
      if (data.success) {
        showToast("Carrito marcado como recuperado.");
        loadAll();
      }
    } catch {
      showToast("Error de conexión.", "error");
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/admin/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "Error registrando ticket.", "error");
        return;
      }
      showToast(`Ticket ${data.ticket.folio} creado.`);
      setShowModal(false);
      setForm((prev) => ({
        ...prev,
        orderNumber: "",
        customerName: "",
        customerEmail: "",
        customerPhone: "",
        reason: "",
        returnTracking: "",
        notes: "",
      }));
      loadAll();
    } catch {
      showToast("Error de conexión.", "error");
    }
  };

  const handleUpdateTicketStatus = async (id: string, status: ReturnTicketStatus) => {
    try {
      const res = await fetch("/api/admin/returns", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(
          status === "completado"
            ? `Ticket ${data.ticket.folio} completado y Kárdex actualizado.`
            : `Ticket ${data.ticket.folio} actualizado a ${status}.`
        );
        loadAll();
      }
    } catch {
      showToast("Error actualizando ticket.", "error");
    }
  };

  const openCarts = carts.filter((c) => c.status !== "recovered");
  const recoverableValue = openCarts.reduce((s, c) => s + (c.total || 0), 0);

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
            <ShieldCheck size={16} className="text-[#5E1C23]" />
            <span className="text-[10px] font-bold tracking-[0.2em] text-[#849AAD] uppercase">
              Recuperación de Ventas &amp; Servicio Postventa
            </span>
          </div>
          <h1 className="font-archivo text-2xl sm:text-3xl uppercase tracking-wider">
            CARRITOS ABANDONADOS &amp; CAMBIOS / GARANTÍAS
          </h1>
          <p className="text-xs text-[#849AAD] mt-1">
            Recupera compras inconclusas por correo o WhatsApp y gestiona cambios de talla Goodyear Welt con ajuste automático al Kárdex.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-[#5E1C23] hover:bg-[#47151a] text-white text-xs font-bold uppercase tracking-wider rounded-sm shadow-sm"
        >
          <Plus size={15} /> Nuevo Cambio / Garantía
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#B1C7D4]/60 p-4 rounded-sm">
          <span className="text-[10px] uppercase font-bold text-[#849AAD]">Carritos Recuperables</span>
          <div className="font-archivo text-2xl text-[#5E1C23] mt-1">{openCarts.length}</div>
        </div>
        <div className="bg-white border border-[#B1C7D4]/60 p-4 rounded-sm">
          <span className="text-[10px] uppercase font-bold text-[#849AAD]">Valor en Riesgo</span>
          <div className="font-archivo text-2xl mt-1">${recoverableValue.toLocaleString("es-MX")}</div>
        </div>
        <div className="bg-white border border-[#B1C7D4]/60 p-4 rounded-sm">
          <span className="text-[10px] uppercase font-bold text-[#849AAD]">Cambios / Garantías</span>
          <div className="font-archivo text-2xl mt-1">{tickets.length}</div>
        </div>
        <div className="bg-white border border-[#B1C7D4]/60 p-4 rounded-sm">
          <span className="text-[10px] uppercase font-bold text-[#849AAD]">Carritos Recuperados</span>
          <div className="font-archivo text-2xl text-emerald-700 mt-1">
            {carts.filter((c) => c.status === "recovered").length}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#B1C7D4]/50 pb-1 text-xs">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTab("carts")}
            className={`px-4 py-2 font-bold uppercase tracking-wider border-b-2 flex items-center gap-2 ${
              tab === "carts"
                ? "border-[#5E1C23] text-[#5E1C23] bg-[#5E1C23]/5"
                : "border-transparent text-[#849AAD]"
            }`}
          >
            <ShoppingCart size={14} /> Carritos Abandonados ({carts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("returns")}
            className={`px-4 py-2 font-bold uppercase tracking-wider border-b-2 flex items-center gap-2 ${
              tab === "returns"
                ? "border-[#5E1C23] text-[#5E1C23] bg-[#5E1C23]/5"
                : "border-transparent text-[#849AAD]"
            }`}
          >
            <RefreshCw size={14} /> Cambios de Talla &amp; Garantías ({tickets.length})
          </button>
        </div>

        {tab === "carts" && coupons.length > 0 && (
          <div className="flex items-center gap-2 text-[11px] pb-1">
            <span className="text-[#849AAD] font-bold uppercase">Cupón al recordar:</span>
            <select
              value={selectedCoupon}
              onChange={(e) => setSelectedCoupon(e.target.value)}
              className="bg-white border border-[#B1C7D4] px-2 py-1 rounded-sm text-xs"
            >
              <option value="">Sin cupón</option>
              {coupons.map((cp) => (
                <option key={cp.id} value={cp.code}>
                  {cp.code} ({cp.discountValue}
                  {cp.discountType === "percentage" ? "%" : " MXN"})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {tab === "carts" ? (
        <div className="bg-white border border-[#B1C7D4]/60 rounded-sm overflow-x-auto shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFB] border-b border-[#B1C7D4]/50 text-[10px] uppercase text-[#849AAD]">
              <tr>
                <th className="p-3.5">Cliente / Contacto</th>
                <th className="p-3.5">Botas Dejadas en Carrito</th>
                <th className="p-3.5 text-right">Monto MXN</th>
                <th className="p-3.5 text-center">Estado</th>
                <th className="p-3.5 text-right">Recuperar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#B1C7D4]/30">
              {carts.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-10 text-center text-[#849AAD]">
                    Aún no hay carritos abandonados registrados. Cuando un cliente ingrese su correo o teléfono en <strong>/checkout</strong> y no termine el pago, aparecerá aquí automáticamente.
                  </td>
                </tr>
              ) : (
                carts.map((c) => {
                  const digits = (c.customerPhone || "").replace(/\D/g, "");
                  const waPhone = digits.length === 10 ? `52${digits}` : digits;
                  const waMsg = `Hola ${c.customerName || ""}, vimos que dejaste tus botas BRAVÍO en tu carrito (${c.items.map((i) => `${i.name} talla ${i.size}`).join(", ")}). ¿Te ayudamos a completar tu pedido?${selectedCoupon ? ` Usa el cupón ${selectedCoupon}.` : ""}`;
                  return (
                    <tr key={c.id} className="hover:bg-[#F8FAFB]">
                      <td className="p-3.5">
                        <div className="font-bold">{c.customerName || "Visitante Checkout"}</div>
                        <div className="text-[11px] font-mono text-[#849AAD]">
                          {c.customerEmail || "—"} {c.customerPhone ? `· ${c.customerPhone}` : ""}
                        </div>
                        <div className="text-[10px] text-[#849AAD]">
                          {new Date(c.updatedAt).toLocaleString("es-MX")}
                        </div>
                      </td>
                      <td className="p-3.5 text-[11px]">
                        {c.items.map((i, idx) => (
                          <div key={idx}>
                            <strong>{i.name}</strong> · Talla {i.size} (x{i.qty})
                          </div>
                        ))}
                      </td>
                      <td className="p-3.5 text-right font-mono font-bold text-[#5E1C23]">
                        ${c.total.toLocaleString("es-MX")}
                      </td>
                      <td className="p-3.5 text-center">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            c.status === "recovered"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : c.status === "contacted"
                              ? "bg-sky-50 text-sky-700 border border-sky-200"
                              : "bg-amber-50 text-amber-800 border border-amber-200"
                          }`}
                        >
                          {c.status} {c.remindersSent > 0 ? `(${c.remindersSent})` : ""}
                        </span>
                      </td>
                      <td className="p-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {c.customerEmail && c.status !== "recovered" && (
                            <button
                              type="button"
                              onClick={() => handleSendCartEmail(c.id)}
                              className="px-2.5 py-1 bg-[#5E1C23] hover:bg-[#47151a] text-white text-[10px] font-bold uppercase rounded-sm inline-flex items-center gap-1"
                            >
                              <Mail size={11} /> Correo
                            </button>
                          )}
                          {waPhone.length >= 10 && c.status !== "recovered" && (
                            <a
                              href={`https://wa.me/${waPhone}?text=${encodeURIComponent(waMsg)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-bold uppercase rounded-sm inline-flex items-center gap-1"
                            >
                              <MessageCircle size={11} /> WA
                            </a>
                          )}
                          {c.status !== "recovered" && (
                            <button
                              type="button"
                              onClick={() => handleMarkRecovered(c.id)}
                              className="px-2 py-1 border border-[#B1C7D4] text-[10px] rounded-sm"
                            >
                              ✓ Recuperado
                            </button>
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
        /* TAB 2: RETURNS & WARRANTIES */
        <div className="bg-white border border-[#B1C7D4]/60 rounded-sm overflow-x-auto shadow-xs">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFB] border-b border-[#B1C7D4]/50 text-[10px] uppercase text-[#849AAD]">
              <tr>
                <th className="p-3.5">Folio / Tipo</th>
                <th className="p-3.5">Cliente &amp; Pedido</th>
                <th className="p-3.5">Modelo &amp; Tallas</th>
                <th className="p-3.5">Motivo</th>
                <th className="p-3.5">Estado (Kárdex auto al completar)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#B1C7D4]/30">
              {tickets.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-10 text-center text-[#849AAD]">
                    No hay solicitudes de cambio de talla o garantía registradas.
                  </td>
                </tr>
              ) : (
                tickets.map((t) => (
                  <tr key={t.id} className="hover:bg-[#F8FAFB]">
                    <td className="p-3.5 font-mono text-[11px]">
                      <div className="font-bold text-[#5E1C23]">{t.folio}</div>
                      <span className="text-[10px] uppercase text-[#849AAD]">
                        {t.type.replace("_", " ")}
                      </span>
                    </td>
                    <td className="p-3.5">
                      <div className="font-bold">{t.customerName}</div>
                      <div className="text-[11px] font-mono text-[#849AAD]">
                        Pedido: #{t.orderNumber}
                      </div>
                    </td>
                    <td className="p-3.5 text-[11px]">
                      <div className="font-bold">{t.productName}</div>
                      <div className="font-mono text-[#5E1C23]">
                        {t.originalSize}
                        {t.requestedSize ? ` → ${t.requestedSize}` : ""}
                      </div>
                    </td>
                    <td className="p-3.5 text-[11px] max-w-xs">{t.reason}</td>
                    <td className="p-3.5">
                      <div className="flex items-center gap-2">
                        <select
                          value={t.status}
                          onChange={(e) =>
                            handleUpdateTicketStatus(t.id, e.target.value as ReturnTicketStatus)
                          }
                          className="bg-[#F4F7F9] border border-[#B1C7D4] px-2 py-1 rounded-sm text-[11px] font-bold uppercase"
                        >
                          <option value="solicitado">Solicitado</option>
                          <option value="aprobado">Aprobado</option>
                          <option value="recibido">Recibido en Taller</option>
                          <option value="completado">Completado (Aplica Kárdex)</option>
                          <option value="rechazado">Rechazado</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => printReturnWarrantyPdf(t)}
                          className="px-2 py-1 bg-[#FAF5F5] hover:bg-[#5E1C23] hover:text-white border border-[#5E1C23]/40 text-[#5E1C23] text-[10px] font-bold uppercase rounded-sm inline-flex items-center gap-1 transition-colors"
                          title="Imprimir Formato de Cambio / Devolución / Garantía en PDF"
                        >
                          <Printer size={11} /> PDF
                        </button>
                        {t.kardexApplied && (
                          <span className="text-[10px] text-emerald-700 font-bold">✓ Kárdex</span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal: New Return / Warranty Ticket */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#B1C7D4] w-full max-w-lg rounded-sm shadow-2xl p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-[#B1C7D4]/40 pb-3">
              <h3 className="font-archivo text-lg uppercase">Registrar Cambio de Talla / Garantía</h3>
              <button type="button" onClick={() => setShowModal(false)}>
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateTicket} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#849AAD] mb-1">
                    Tipo de Solicitud
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) => setForm({ ...form, type: e.target.value as ReturnTicketType })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 rounded-sm"
                  >
                    <option value="cambio_talla">Cambio de Talla (Gratis)</option>
                    <option value="garantia">Garantía Goodyear Welt</option>
                    <option value="devolucion">Devolución</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#849AAD] mb-1">
                    No. de Pedido
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. BW-123456"
                    value={form.orderNumber}
                    onChange={(e) => setForm({ ...form, orderNumber: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 rounded-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  placeholder="Nombre del cliente *"
                  value={form.customerName}
                  onChange={(e) => setForm({ ...form, customerName: e.target.value })}
                  className="bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 rounded-sm"
                />
                <input
                  type="tel"
                  placeholder="Teléfono / WhatsApp"
                  value={form.customerPhone}
                  onChange={(e) => setForm({ ...form, customerPhone: e.target.value })}
                  className="bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 rounded-sm"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase text-[#849AAD] mb-1">
                  Buscar Modelo / SKU
                </label>
                <ModelSearchPicker
                  products={products}
                  value={form.sku}
                  onChange={(next) => setForm({ ...form, sku: next })}
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#849AAD] mb-1">
                    Talla Devuelta *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.originalSize}
                    onChange={(e) => setForm({ ...form, originalSize: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 rounded-sm"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-[#849AAD] mb-1">
                    Nueva Talla Solicitada
                  </label>
                  <input
                    type="text"
                    value={form.requestedSize}
                    onChange={(e) => setForm({ ...form, requestedSize: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 rounded-sm"
                  />
                </div>
              </div>

              <textarea
                rows={2}
                required
                placeholder="Motivo del cambio o detalle de garantía *"
                value={form.reason}
                onChange={(e) => setForm({ ...form, reason: e.target.value })}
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
                  Crear Ticket
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
