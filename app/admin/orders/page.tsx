"use client";

import React, { useState, useEffect } from "react";
import {
  Truck,
  CheckCircle2,
  AlertCircle,
  Search,
  Printer,
  MessageCircle,
  FileText,
  CreditCard,
  Landmark,
  Check,
} from "lucide-react";
import { Order } from "@/lib/types";
import { printOrderPdf } from "@/lib/print/pdf-formats";
import { CruzDeHierro } from "@/components/ui/BravioLogo";

const STATUS_LABELS: Record<Order["status"], { label: string; badge: string }> = {
  pending_payment: { label: "Pago Pendiente", badge: "bg-amber-100 text-amber-800 border-amber-300" },
  paid: { label: "Pagado", badge: "bg-emerald-100 text-emerald-800 border-emerald-300" },
  preparing: { label: "En Taller / Preparación", badge: "bg-indigo-100 text-indigo-800 border-indigo-300" },
  shipped: { label: "Enviado", badge: "bg-blue-100 text-blue-800 border-blue-300" },
  delivered: { label: "Entregado", badge: "bg-teal-100 text-teal-800 border-teal-300" },
  cancelled: { label: "Cancelado", badge: "bg-red-100 text-red-700 border-red-300" },
};

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [newStatus, setNewStatus] = useState<Order["status"]>("preparing");
  const [carrier, setCarrier] = useState("Estafeta Express");
  const [trackingNumber, setTrackingNumber] = useState("");
  const [notifyCustomer, setNotifyCustomer] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchOrders = async (keepSelectedId?: string) => {
    try {
      const res = await fetch("/api/admin/orders");
      const data = await res.json();
      if (data.success && Array.isArray(data.orders)) {
        setOrders(data.orders);
        const targetId = keepSelectedId || selectedOrder?.id;
        const found = data.orders.find((o: Order) => o.id === targetId) || data.orders[0] || null;
        if (found) {
          setSelectedOrder(found);
          setNewStatus(found.status);
          setCarrier(found.carrier || "Estafeta Express");
          setTrackingNumber(found.trackingNumber || "");
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;

    setIsUpdating(true);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: selectedOrder.id,
          status: newStatus,
          carrier,
          trackingNumber,
          notifyCustomer,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "Error al actualizar pedido.", "error");
        return;
      }

      showToast(
        data.emailSent
          ? `Pedido #${selectedOrder.orderNumber} actualizado y cliente notificado por correo.`
          : `Pedido #${selectedOrder.orderNumber} actualizado correctamente.`
      );
      fetchOrders(selectedOrder.id);
    } catch {
      showToast("Error de conexión al actualizar pedido.", "error");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleQuickConfirmPayment = async (order: Order) => {
    setIsUpdating(true);
    try {
      const res = await fetch("/api/admin/orders", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          status: "paid",
          notifyCustomer: true,
        }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Pago SPEI confirmado para #${order.orderNumber} y correo enviado al cliente.`);
        fetchOrders(order.id);
      }
    } catch {
      showToast("Error al confirmar pago.", "error");
    } finally {
      setIsUpdating(false);
    }
  };

  const buildWhatsAppUrl = (order: Order) => {
    const cleanPhone = (order.customer.phone || "").replace(/\D/g, "");
    const phone = cleanPhone.length === 10 ? `52${cleanPhone}` : cleanPhone;
    const trackUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}/rastreo?orderId=${order.orderNumber}`
        : `https://braviowestern.com.mx/rastreo?orderId=${order.orderNumber}`;

    const text = order.trackingNumber
      ? `Hola ${order.customer.firstName}, te saludamos de BRAVÍO Western. Tu pedido #${order.orderNumber} fue enviado por ${order.carrier || "paquetería"} con guía ${order.trackingNumber}. Puedes rastrearlo aquí: ${trackUrl}`
      : `Hola ${order.customer.firstName}, te saludamos de BRAVÍO Western respecto a tu pedido #${order.orderNumber} por $${order.total.toLocaleString("es-MX")} MXN.`;

    return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  };

  const filteredOrders = orders.filter((o) => {
    const matchStatus = statusFilter === "all" || o.status === statusFilter;
    const q = query.toLowerCase();
    const matchQ =
      !q ||
      o.orderNumber.toLowerCase().includes(q) ||
      o.customer.firstName.toLowerCase().includes(q) ||
      o.customer.lastName.toLowerCase().includes(q) ||
      o.customer.email.toLowerCase().includes(q);
    return matchStatus && matchQ;
  });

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
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#B1C7D4]/40 pb-5 print:hidden">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <CruzDeHierro size={14} color="#5E1C23" />
            <span className="text-[10px] tracking-[0.2em] text-[#849AAD] uppercase font-bold">
              Logística, Cobros SPEI / Mercado Pago & Envíos
            </span>
          </div>
          <h1 className="font-archivo text-2xl sm:text-3xl text-[#605246] uppercase tracking-wide">
            GESTIÓN DE PEDIDOS Y ENVÍOS
          </h1>
          <p className="text-xs text-[#849AAD] mt-1">
            Valida pagos SPEI, asigna guías con notificación automática por correo/WhatsApp e imprime notas de taller.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#849AAD]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar folio, cliente o correo..."
            className="w-full bg-white border border-[#B1C7D4] pl-9 pr-3 py-2 text-xs focus:outline-none focus:border-[#5E1C23]"
          />
        </div>
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2 print:hidden">
        <button
          onClick={() => setStatusFilter("all")}
          className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider border ${
            statusFilter === "all"
              ? "bg-[#5E1C23] border-[#5E1C23] text-white"
              : "bg-white border-[#B1C7D4] text-[#605246]"
          }`}
        >
          Todos ({orders.length})
        </button>
        {(Object.keys(STATUS_LABELS) as Order["status"][]).map((st) => {
          const count = orders.filter((o) => o.status === st).length;
          return (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider border ${
                statusFilter === st
                  ? "bg-[#605246] border-[#605246] text-white"
                  : "bg-white border-[#B1C7D4] text-[#605246]"
              }`}
            >
              {STATUS_LABELS[st].label} ({count})
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Orders List (Left 6 cols) */}
        <div className="lg:col-span-6 bg-white border border-[#B1C7D4]/60 rounded p-5 shadow-xs print:hidden">
          <h3 className="font-archivo text-sm uppercase text-[#605246] mb-4">
            Órdenes Registradas ({filteredOrders.length})
          </h3>

          {filteredOrders.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#849AAD] bg-[#F4F7F9] border border-dashed border-[#B1C7D4]">
              Aún no hay pedidos en esta categoría. Cuando un cliente compre en tienda aparecerán aquí en tiempo real.
            </div>
          ) : (
            <div className="space-y-3">
              {filteredOrders.map((o) => {
                const stMeta = STATUS_LABELS[o.status] || STATUS_LABELS.pending_payment;
                return (
                  <div
                    key={o.id}
                    onClick={() => {
                      setSelectedOrder(o);
                      setNewStatus(o.status);
                      setCarrier(o.carrier || "Estafeta Express");
                      setTrackingNumber(o.trackingNumber || "");
                    }}
                    className={`p-4 rounded border cursor-pointer transition-all ${
                      selectedOrder?.id === o.id
                        ? "bg-[#5E1C23]/5 border-[#5E1C23] ring-1 ring-[#5E1C23]"
                        : "bg-[#F4F7F9] border-[#B1C7D4]/40 hover:border-[#605246]/40"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#5E1C23]">
                          #{o.orderNumber}
                        </span>
                        <span className="text-[10px] text-[#849AAD] inline-flex items-center gap-1 uppercase">
                          {o.paymentMethod === "transferencia" ? (
                            <>
                              <Landmark size={11} /> SPEI
                            </>
                          ) : (
                            <>
                              <CreditCard size={11} /> MP
                            </>
                          )}
                        </span>
                      </div>
                      <span
                        className={`text-[9px] uppercase px-2 py-0.5 rounded border font-bold ${stMeta.badge}`}
                      >
                        {stMeta.label}
                      </span>
                    </div>

                    <div className="text-xs text-[#605246] font-bold mt-2 flex items-center justify-between">
                      <span>
                        {o.customer.firstName} {o.customer.lastName}
                      </span>
                      <span className="font-archivo text-[#5E1C23]">
                        ${o.total.toLocaleString("es-MX")} MXN
                      </span>
                    </div>
                    <div className="text-[10px] text-[#849AAD] mt-1 flex items-center justify-between">
                      <span>
                        {o.items.length} {o.items.length === 1 ? "par" : "pares"} · {o.customer.city}, {o.customer.state}
                      </span>
                      <span>
                        {new Date(o.createdAt).toLocaleDateString("es-MX", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Order Inspector / Printable Remisión (Right 6 cols) */}
        {selectedOrder ? (
          <div className="lg:col-span-6 bg-white border border-[#B1C7D4]/60 rounded p-6 shadow-xs space-y-5 print:col-span-12 print:border-none print:shadow-none">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#849AAD] block">
                  Nota de Remisión / Orden de Taller
                </span>
                <h3 className="font-archivo text-xl text-[#605246] uppercase mt-0.5">
                  #{selectedOrder.orderNumber}
                </h3>
                <span className="text-[11px] text-[#849AAD]">
                  {new Date(selectedOrder.createdAt).toLocaleString("es-MX")}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => printOrderPdf(selectedOrder)}
                  className="px-3 py-1.5 bg-[#FAF5F5] hover:bg-[#5E1C23] hover:text-white border border-[#5E1C23]/40 text-[#5E1C23] text-[10px] font-bold uppercase inline-flex items-center gap-1.5 transition-colors"
                >
                  <Printer size={13} />
                  <span>Imprimir / PDF</span>
                </button>
                {selectedOrder.customer.phone && (
                  <a
                    href={buildWhatsAppUrl(selectedOrder)}
                    target="_blank"
                    rel="noreferrer"
                    className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold uppercase inline-flex items-center gap-1.5"
                  >
                    <MessageCircle size={13} />
                    <span>WhatsApp</span>
                  </a>
                )}
              </div>
            </div>

            {/* Quick SPEI confirmation banner */}
            {selectedOrder.status === "pending_payment" && (
              <div className="p-3.5 bg-amber-50 border border-amber-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs print:hidden">
                <div>
                  <p className="font-bold text-amber-900 uppercase text-[11px]">
                    Pago pendiente de validación ({selectedOrder.paymentMethod === "transferencia" ? "SPEI" : "Mercado Pago"})
                  </p>
                  <p className="text-[11px] text-amber-800">
                    Si ya verificaste el depósito en banco, confirma el pago en 1 clic.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={() => handleQuickConfirmPayment(selectedOrder)}
                  className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 flex-shrink-0"
                >
                  <Check size={13} />
                  <span>Confirmar Pago</span>
                </button>
              </div>
            )}

            {/* Customer & Address */}
            <div className="space-y-2.5 text-xs border-y border-[#B1C7D4]/30 py-4">
              <div>
                <span className="text-[#849AAD] block text-[10px] uppercase font-bold">Cliente:</span>
                <span className="text-[#605246] font-bold">
                  {selectedOrder.customer.firstName} {selectedOrder.customer.lastName}
                </span>
                <span className="text-[#849AAD] block text-[11px]">
                  {selectedOrder.customer.email} · Tel: {selectedOrder.customer.phone}
                </span>
              </div>

              <div>
                <span className="text-[#849AAD] block text-[10px] uppercase font-bold">Dirección de Envío:</span>
                <span className="text-[#605246]">
                  {selectedOrder.customer.address}, {selectedOrder.customer.city},{" "}
                  {selectedOrder.customer.state}, CP {selectedOrder.customer.zipCode}
                </span>
              </div>

              {selectedOrder.customer.requiresInvoice && (
                <div className="p-3 bg-[#F4F7F9] border border-[#B1C7D4]/60 mt-2 space-y-1">
                  <div className="flex items-center gap-1.5 text-[#5E1C23] font-bold uppercase text-[10px]">
                    <FileText size={12} />
                    <span>Datos de Facturación (CFDI)</span>
                  </div>
                  <p className="text-[11px]">
                    <strong>RFC:</strong> <span className="font-mono">{selectedOrder.customer.rfc}</span> ·{" "}
                    <strong>Razón Social:</strong> {selectedOrder.customer.razonSocial}
                  </p>
                  <p className="text-[11px] text-[#849AAD]">
                    Régimen: {selectedOrder.customer.regimenFiscal || "—"} · Uso CFDI: {selectedOrder.customer.usoCfdi || "G03"}
                  </p>
                </div>
              )}
            </div>

            {/* Items */}
            <div className="space-y-2 text-xs">
              <span className="text-[#849AAD] block text-[10px] uppercase font-bold">
                Artículos del Pedido:
              </span>
              <div className="divide-y divide-[#B1C7D4]/30 border border-[#B1C7D4]/40">
                {selectedOrder.items.map((it, idx) => (
                  <div key={idx} className="p-2.5 flex items-center justify-between">
                    <div>
                      <span className="font-bold text-[#605246] block">{it.name}</span>
                      <span className="text-[10px] font-mono text-[#849AAD]">
                        SKU: {it.sku} · Talla: {it.size} · Cant: {it.quantity}
                      </span>
                    </div>
                    <span className="font-mono font-bold text-[#5E1C23]">
                      ${(it.price * it.quantity).toLocaleString("es-MX")}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between items-center pt-2 text-sm font-archivo">
                <span>TOTAL</span>
                <span className="text-[#5E1C23]">
                  ${selectedOrder.total.toLocaleString("es-MX")} MXN
                </span>
              </div>
            </div>

            {/* Update Status & Tracking Form */}
            <form
              onSubmit={handleUpdateStatus}
              className="space-y-3 pt-4 border-t border-[#B1C7D4]/40 text-xs print:hidden"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block uppercase font-bold text-[10px] text-[#849AAD] mb-1">
                    Estado del Pedido
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as Order["status"])}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 focus:outline-none focus:border-[#5E1C23]"
                  >
                    <option value="pending_payment">Pago Pendiente</option>
                    <option value="paid">Pagado</option>
                    <option value="preparing">En Taller / Preparación</option>
                    <option value="shipped">Enviado</option>
                    <option value="delivered">Entregado</option>
                    <option value="cancelled">Cancelado (Reingresa stock a Kárdex)</option>
                  </select>
                </div>
                <div>
                  <label className="block uppercase font-bold text-[10px] text-[#849AAD] mb-1">
                    Paquetería
                  </label>
                  <input
                    type="text"
                    value={carrier}
                    onChange={(e) => setCarrier(e.target.value)}
                    placeholder="Estafeta, DHL, FedEx..."
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
              </div>

              <div>
                <label className="block uppercase font-bold text-[10px] text-[#849AAD] mb-1">
                  Número de Guía de Rastreo
                </label>
                <input
                  type="text"
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="Ej. EST-8849201948"
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 font-mono focus:outline-none focus:border-[#5E1C23]"
                />
              </div>

              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={notifyCustomer}
                  onChange={(e) => setNotifyCustomer(e.target.checked)}
                  className="accent-[#5E1C23] w-4 h-4"
                />
                <span className="text-[11px] text-[#605246]">
                  Enviar correo automático al cliente al confirmar pago, envío o entrega
                </span>
              </label>

              <button
                type="submit"
                disabled={isUpdating}
                className="w-full py-3 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-50 text-white font-bold uppercase tracking-wider text-xs inline-flex items-center justify-center gap-2 shadow-sm"
              >
                <Truck size={15} />
                <span>{isUpdating ? "Actualizando..." : "Guardar Estado y Guía"}</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="lg:col-span-6 bg-white border border-[#B1C7D4]/60 rounded p-10 text-center text-xs text-[#849AAD] print:hidden">
            Selecciona un pedido de la lista para ver su detalle, confirmar pago SPEI, asignar guía o imprimir la orden de taller.
          </div>
        )}
      </div>
    </div>
  );
}
