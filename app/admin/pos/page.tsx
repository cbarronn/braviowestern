"use client";

import React, { useState, useEffect } from "react";
import {
  Store,
  Plus,
  Trash2,
  Printer,
  MessageCircle,
  CheckCircle2,
  AlertCircle,
  FileText,
  ShoppingCart,
  ArrowRight,
  User,
} from "lucide-react";
import { Customer, DirectQuote, Product } from "@/lib/types";
import { CruzDeHierro } from "@/components/ui/BravioLogo";
import ModelSearchPicker from "@/components/admin/ModelSearchPicker";
import { printQuotePdf } from "@/lib/print/pdf-formats";

interface CartLine {
  sku: string;
  name: string;
  size: string;
  qty: number;
  unitPrice: number;
}

export default function AdminPosPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [quotes, setQuotes] = useState<DirectQuote[]>([]);
  const [spei, setSpei] = useState<any>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Selected customer / form
  const [selectedCustomerId, setSelectedCustomerId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [city, setCity] = useState("León");
  const [stateName, setStateName] = useState("Guanajuato");
  const [address, setAddress] = useState("");

  // Line builder
  const [selectedSku, setSelectedSku] = useState("");
  const [selectedSize, setSelectedSize] = useState("");
  const [qty, setQty] = useState("1");
  const [lines, setLines] = useState<CartLine[]>([]);

  // Totals & payment
  const [discount, setDiscount] = useState("0");
  const [shipping, setShipping] = useState("0");
  const [paymentMethod, setPaymentMethod] = useState<"transferencia" | "tarjeta" | "mercadopago">("transferencia");
  const [markPaid, setMarkPaid] = useState(true);
  const [notes, setNotes] = useState("");

  // Printable quote/receipt
  const [printDoc, setPrintDoc] = useState<{
    title: string;
    folio: string;
    date: string;
    customerName: string;
    customerPhone?: string;
    customerEmail?: string;
    items: CartLine[];
    subtotal: number;
    discount: number;
    shipping: number;
    total: number;
    notes?: string;
  } | null>(null);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4500);
  };

  const loadPos = async () => {
    try {
      const res = await fetch("/api/admin/pos", { cache: "no-store" });
      const data = await res.json();
      if (data.success) {
        setProducts(data.products || []);
        setCustomers(data.customers || []);
        setQuotes(data.quotes || []);
        setSpei(data.spei || null);
        if (!selectedSku && data.products?.length > 0) {
          setSelectedSku(data.products[0].sku);
          setSelectedSize(data.products[0].variants?.[0]?.size || "27 MX");
        }
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadPos();
  }, []);

  const currentProd = products.find((p) => p.sku === selectedSku);

  const handleSelectCustomer = (id: string) => {
    setSelectedCustomerId(id);
    const c = customers.find((x) => x.id === id);
    if (c) {
      setCustomerName(`${c.firstName} ${c.lastName}`.trim());
      setCustomerEmail(c.email);
      setCustomerPhone(c.phone || "");
      setCity(c.city || "León");
      setStateName(c.state || "Guanajuato");
      setAddress(c.address || "");
    }
  };

  const handleAddLine = () => {
    if (!currentProd || !selectedSize) return;
    const count = Math.max(1, Number(qty) || 1);
    setLines((prev) => {
      const idx = prev.findIndex((l) => l.sku === currentProd.sku && l.size === selectedSize);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: copy[idx].qty + count };
        return copy;
      }
      return [
        ...prev,
        {
          sku: currentProd.sku,
          name: currentProd.name,
          size: selectedSize,
          qty: count,
          unitPrice: currentProd.price,
        },
      ];
    });
    setQty("1");
  };

  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
  const discNum = Math.max(0, Number(discount) || 0);
  const shipNum = Math.max(0, Number(shipping) || 0);
  const total = Math.max(0, subtotal - discNum + shipNum);

  const handleSubmit = async (mode: "sale" | "quote") => {
    if (lines.length === 0) {
      showToast("Agrega al menos una bota al carrito de venta.", "error");
      return;
    }
    if (!customerName.trim()) {
      showToast("Ingresa el nombre del cliente.", "error");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/pos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          customerName,
          customerEmail,
          customerPhone,
          city,
          state: stateName,
          address,
          items: lines,
          discount: discNum,
          shipping: shipNum,
          paymentMethod,
          markPaid,
          notes,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "Error registrando operación.", "error");
        return;
      }

      if (mode === "sale" && data.order) {
        showToast(`Venta Directa #${data.order.orderNumber} registrada. Kárdex y Balance actualizados.`);
        setPrintDoc({
          title: "NOTA DE VENTA DIRECTA",
          folio: data.order.orderNumber,
          date: new Date().toLocaleDateString("es-MX"),
          customerName,
          customerPhone,
          customerEmail,
          items: [...lines],
          subtotal,
          discount: discNum,
          shipping: shipNum,
          total,
          notes,
        });
      } else if (mode === "quote" && data.quote) {
        showToast(`Cotización ${data.quote.folio} generada.`);
        setPrintDoc({
          title: "COTIZACIÓN OFICIAL BRAVÍO",
          folio: data.quote.folio,
          date: new Date().toLocaleDateString("es-MX"),
          customerName,
          customerPhone,
          customerEmail,
          items: [...lines],
          subtotal,
          discount: discNum,
          shipping: shipNum,
          total,
          notes,
        });
      }

      setLines([]);
      setDiscount("0");
      setShipping("0");
      setNotes("");
      loadPos();
    } catch {
      showToast("Error de conexión.", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleConvertQuote = async (quoteId: string) => {
    try {
      const res = await fetch("/api/admin/pos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "convert_quote", quoteId, markPaid: true }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Cotización convertida en Pedido #${data.order.orderNumber} (Kárdex descontado).`);
        loadPos();
      } else {
        showToast(data.error || "No se pudo convertir.", "error");
      }
    } catch {
      showToast("Error de conexión.", "error");
    }
  };

  const buildWhatsappLink = (q: {
    folio: string;
    customerName: string;
    customerPhone?: string;
    items: CartLine[];
    total: number;
  }) => {
    const digits = (q.customerPhone || "").replace(/\D/g, "");
    const phone = digits.length === 10 ? `52${digits}` : digits;
    const itemsText = q.items
      .map((i) => `• ${i.name} (Talla ${i.size}) x${i.qty} — $${(i.unitPrice * i.qty).toLocaleString("es-MX")}`)
      .join("\n");
    const speiText = spei?.clabe
      ? `\n\nDatos SPEI (${spei.bankName}):\nCLABE: ${spei.clabe}\nBeneficiario: ${spei.beneficiary}`
      : "";
    const msg = `Hola ${q.customerName}, te comparto tu cotización BRAVÍO Western (${q.folio}):\n\n${itemsText}\n\nTotal: $${q.total.toLocaleString("es-MX")} MXN${speiText}`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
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
            <Store size={16} className="text-[#5E1C23]" />
            <span className="text-[10px] font-bold tracking-[0.2em] text-[#849AAD] uppercase">
              Punto de Venta Showroom &amp; WhatsApp
            </span>
          </div>
          <h1 className="font-archivo text-2xl sm:text-3xl uppercase tracking-wider">
            VENTA DIRECTA (POS) &amp; COTIZADOR
          </h1>
          <p className="text-xs text-[#849AAD] mt-1">
            Cobra a clientes cautivos en persona o por WhatsApp, genera cotizaciones PDF, descuenta Kárdex automático y suma a tu Balance.
          </p>
        </div>
      </div>

      {/* Main POS Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 print:hidden">
        {/* Left: Client & Product Picker (7 cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Customer Box */}
          <div className="bg-white border border-[#B1C7D4]/60 rounded-sm p-5 space-y-4 shadow-xs">
            <div className="flex items-center justify-between border-b border-[#B1C7D4]/40 pb-2.5">
              <span className="text-xs font-bold uppercase tracking-wider flex items-center gap-2">
                <User size={14} className="text-[#5E1C23]" /> 1. Datos del Cliente
              </span>
              <select
                value={selectedCustomerId}
                onChange={(e) => handleSelectCustomer(e.target.value)}
                className="bg-[#F4F7F9] border border-[#B1C7D4] rounded-sm px-2.5 py-1 text-xs max-w-[220px]"
              >
                <option value="">— Elegir cliente existente —</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.firstName} {c.lastName} ({c.source === "cautivo" ? "Cautivo" : "Online"})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <input
                type="text"
                placeholder="Nombre completo *"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                className="bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 rounded-sm"
              />
              <input
                type="tel"
                placeholder="WhatsApp / Teléfono"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                className="bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 rounded-sm"
              />
              <input
                type="email"
                placeholder="Correo (opcional)"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 rounded-sm"
              />
            </div>
          </div>

          {/* Product Picker */}
          <div className="bg-white border border-[#B1C7D4]/60 rounded-sm p-5 space-y-4 shadow-xs">
            <div className="border-b border-[#B1C7D4]/40 pb-2.5 text-xs font-bold uppercase tracking-wider flex items-center gap-2">
              <ShoppingCart size={14} className="text-[#5E1C23]" /> 2. Agregar Botas del Catálogo
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs items-end">
              <div className="sm:col-span-6">
                <label className="block text-[10px] font-bold uppercase text-[#849AAD] mb-1">
                  Buscar Modelo / SKU
                </label>
                <ModelSearchPicker
                  products={products}
                  value={selectedSku}
                  onChange={(next, p) => {
                    setSelectedSku(next);
                    setSelectedSize(p?.variants?.[0]?.size || "27 MX");
                  }}
                />
              </div>

              <div className="sm:col-span-3">
                <label className="block text-[10px] font-bold uppercase text-[#849AAD] mb-1">
                  Talla (Stock)
                </label>
                <select
                  value={selectedSize}
                  onChange={(e) => setSelectedSize(e.target.value)}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-2.5 py-2 rounded-sm"
                >
                  {(currentProd?.variants || []).map((v) => (
                    <option key={v.size} value={v.size}>
                      {v.size} ({v.stock} disp.)
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-1">
                <label className="block text-[10px] font-bold uppercase text-[#849AAD] mb-1">
                  Pares
                </label>
                <input
                  type="number"
                  min="1"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-2 py-2 rounded-sm text-center font-mono"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={handleAddLine}
                  className="w-full py-2 bg-[#5E1C23] hover:bg-[#47151a] text-white font-bold uppercase text-[11px] rounded-sm flex items-center justify-center gap-1"
                >
                  <Plus size={14} /> Agregar
                </button>
              </div>
            </div>

            {/* Cart Lines */}
            {lines.length > 0 && (
              <div className="border border-[#B1C7D4]/50 rounded-sm overflow-hidden mt-3">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#F8FAFB] text-[10px] uppercase text-[#849AAD] border-b border-[#B1C7D4]/40">
                    <tr>
                      <th className="p-2.5">Modelo</th>
                      <th className="p-2.5">Talla</th>
                      <th className="p-2.5 text-center">Cant.</th>
                      <th className="p-2.5 text-right">Subtotal</th>
                      <th className="p-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#B1C7D4]/30">
                    {lines.map((l, idx) => (
                      <tr key={`${l.sku}-${l.size}`}>
                        <td className="p-2.5 font-bold">
                          {l.name}
                          <span className="block text-[10px] font-mono text-[#849AAD]">{l.sku}</span>
                        </td>
                        <td className="p-2.5 font-mono">{l.size}</td>
                        <td className="p-2.5 text-center font-mono">{l.qty}</td>
                        <td className="p-2.5 text-right font-mono font-bold text-[#5E1C23]">
                          ${(l.unitPrice * l.qty).toLocaleString("es-MX")}
                        </td>
                        <td className="p-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => setLines((prev) => prev.filter((_, i) => i !== idx))}
                            className="text-red-600 hover:text-red-800"
                          >
                            <Trash2 size={13} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right: Summary & Actions (5 cols) */}
        <div className="lg:col-span-5 bg-white border border-[#B1C7D4]/60 rounded-sm p-5 space-y-4 shadow-xs h-fit">
          <div className="border-b border-[#B1C7D4]/40 pb-2.5 text-xs font-bold uppercase tracking-wider">
            3. Cobro / Cotización
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#849AAD] mb-1">
                Descuento (MXN)
              </label>
              <input
                type="number"
                min="0"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 font-mono rounded-sm"
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#849AAD] mb-1">
                Envío (MXN)
              </label>
              <input
                type="number"
                min="0"
                value={shipping}
                onChange={(e) => setShipping(e.target.value)}
                className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 font-mono rounded-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs items-center">
            <div>
              <label className="block text-[10px] font-bold uppercase text-[#849AAD] mb-1">
                Método de Pago
              </label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value as any)}
                className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-2.5 py-2 rounded-sm"
              >
                <option value="transferencia">SPEI / Efectivo</option>
                <option value="tarjeta">Tarjeta / Terminal</option>
                <option value="mercadopago">Mercado Pago</option>
              </select>
            </div>
            <label className="flex items-center gap-2 pt-4 cursor-pointer text-xs font-bold">
              <input
                type="checkbox"
                checked={markPaid}
                onChange={(e) => setMarkPaid(e.target.checked)}
                className="accent-[#5E1C23] w-4 h-4"
              />
              <span>Marcar como Pagado</span>
            </label>
          </div>

          <textarea
            rows={2}
            placeholder="Notas de entrega, horma o referencia de pago..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 text-xs rounded-sm"
          />

          <div className="bg-[#F8FAFB] border border-[#B1C7D4]/60 p-4 rounded-sm space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-[#849AAD]">Subtotal:</span>
              <span className="font-mono">${subtotal.toLocaleString("es-MX")}</span>
            </div>
            {discNum > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Descuento:</span>
                <span className="font-mono">-${discNum.toLocaleString("es-MX")}</span>
              </div>
            )}
            {shipNum > 0 && (
              <div className="flex justify-between">
                <span className="text-[#849AAD]">Envío:</span>
                <span className="font-mono">+${shipNum.toLocaleString("es-MX")}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-archivo text-[#5E1C23] pt-2 border-t border-[#B1C7D4]/50">
              <span>TOTAL:</span>
              <span>${total.toLocaleString("es-MX")} MXN</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              disabled={submitting || lines.length === 0}
              onClick={() => handleSubmit("sale")}
              className="py-2.5 px-4 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider rounded-sm shadow-sm"
            >
              Registrar Venta
            </button>
            <button
              type="button"
              disabled={submitting || lines.length === 0}
              onClick={() => handleSubmit("quote")}
              className="py-2.5 px-4 bg-white hover:bg-[#F4F7F9] border border-[#5E1C23] disabled:opacity-50 text-[#5E1C23] text-xs font-bold uppercase tracking-wider rounded-sm"
            >
              Generar Cotización
            </button>
          </div>
        </div>
      </div>

      {/* Quotes History */}
      <div className="bg-white border border-[#B1C7D4]/60 rounded-sm shadow-xs overflow-hidden print:hidden">
        <div className="p-4 border-b border-[#B1C7D4]/50 flex items-center justify-between">
          <h2 className="font-archivo text-sm uppercase tracking-wider flex items-center gap-2">
            <FileText size={15} className="text-[#5E1C23]" /> Cotizaciones Recientes ({quotes.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFB] text-[10px] uppercase text-[#849AAD] border-b border-[#B1C7D4]/40">
              <tr>
                <th className="p-3">Folio / Vigencia</th>
                <th className="p-3">Cliente</th>
                <th className="p-3">Modelos</th>
                <th className="p-3 text-right">Total MXN</th>
                <th className="p-3 text-center">Estado</th>
                <th className="p-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#B1C7D4]/30">
              {quotes.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-[#849AAD]">
                    Aún no hay cotizaciones emitidas.
                  </td>
                </tr>
              ) : (
                quotes.map((q) => (
                  <tr key={q.id} className="hover:bg-[#F8FAFB]">
                    <td className="p-3 font-mono text-[11px]">
                      <div className="font-bold text-[#5E1C23]">{q.folio}</div>
                      <div className="text-[#849AAD]">Vence: {q.validUntil}</div>
                    </td>
                    <td className="p-3">
                      <div className="font-bold">{q.customerName}</div>
                      <div className="text-[11px] text-[#849AAD]">{q.customerPhone || q.customerEmail || "—"}</div>
                    </td>
                    <td className="p-3 text-[11px]">
                      {q.items.map((i, idx) => (
                        <div key={idx}>
                          {i.name} · <strong>{i.size}</strong> (x{i.qty})
                        </div>
                      ))}
                    </td>
                    <td className="p-3 text-right font-mono font-bold text-[#5E1C23]">
                      ${q.total.toLocaleString("es-MX")}
                    </td>
                    <td className="p-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                          q.status === "convertida"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-amber-50 text-amber-800 border border-amber-200"
                        }`}
                      >
                        {q.status}
                      </span>
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => printQuotePdf(q)}
                          className="px-2 py-1 bg-[#FAF5F5] hover:bg-[#5E1C23] hover:text-white text-[#5E1C23] border border-[#5E1C23]/40 rounded text-[10px] font-bold inline-flex items-center gap-1 transition-colors"
                          title="Imprimir / Guardar Cotización en PDF"
                        >
                          <Printer size={11} /> PDF
                        </button>
                        <a
                          href={buildWhatsappLink(q)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded text-[10px] font-bold inline-flex items-center gap-1"
                        >
                          <MessageCircle size={11} /> WA
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setPrintDoc({
                              title: "COTIZACIÓN OFICIAL BRAVÍO",
                              folio: q.folio,
                              date: new Date(q.createdAt).toLocaleDateString("es-MX"),
                              customerName: q.customerName,
                              customerPhone: q.customerPhone,
                              customerEmail: q.customerEmail,
                              items: q.items,
                              subtotal: q.subtotal,
                              discount: q.discount,
                              shipping: q.shipping,
                              total: q.total,
                              notes: q.notes,
                            });
                            setTimeout(() => window.print(), 120);
                          }}
                          className="px-2 py-1 bg-white hover:bg-[#F4F7F9] border border-[#B1C7D4] rounded text-[10px] font-bold inline-flex items-center gap-1"
                        >
                          <Printer size={11} /> PDF
                        </button>
                        {q.status !== "convertida" && (
                          <button
                            type="button"
                            onClick={() => handleConvertQuote(q.id)}
                            className="px-2.5 py-1 bg-[#5E1C23] hover:bg-[#47151a] text-white rounded text-[10px] font-bold inline-flex items-center gap-1"
                          >
                            Convertir <ArrowRight size={10} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Print Preview / PDF Template */}
      {printDoc && (
        <div className="bg-white border-2 border-[#5E1C23] p-6 rounded-sm space-y-5 print:border-0 print:p-0">
          <div className="flex justify-between items-start border-b-2 border-[#5E1C23] pb-4">
            <div className="flex items-center gap-3">
              <CruzDeHierro size={24} color="#5E1C23" />
              <div>
                <h2 className="font-archivo text-xl text-[#5E1C23] uppercase">{printDoc.title}</h2>
                <p className="text-xs text-[#849AAD]">BRAVÍO Western · León, Guanajuato, México</p>
              </div>
            </div>
            <div className="text-right text-xs font-mono">
              <div className="font-bold text-[#5E1C23] text-sm">{printDoc.folio}</div>
              <div className="text-[#849AAD]">Fecha: {printDoc.date}</div>
            </div>
          </div>

          <div className="text-xs">
            <strong>Cliente:</strong> {printDoc.customerName}
            {printDoc.customerPhone ? ` · Tel: ${printDoc.customerPhone}` : ""}
            {printDoc.customerEmail ? ` · ${printDoc.customerEmail}` : ""}
          </div>

          <table className="w-full text-xs border border-[#B1C7D4]">
            <thead className="bg-[#F8FAFB] border-b border-[#B1C7D4]">
              <tr>
                <th className="p-2 text-left">SKU / Modelo</th>
                <th className="p-2 text-center">Talla</th>
                <th className="p-2 text-center">Cant.</th>
                <th className="p-2 text-right">P. Unit.</th>
                <th className="p-2 text-right">Importe</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#B1C7D4]/50">
              {printDoc.items.map((it, idx) => (
                <tr key={idx}>
                  <td className="p-2 font-bold">{it.name} ({it.sku})</td>
                  <td className="p-2 text-center font-mono">{it.size}</td>
                  <td className="p-2 text-center font-mono">{it.qty}</td>
                  <td className="p-2 text-right font-mono">${it.unitPrice.toLocaleString("es-MX")}</td>
                  <td className="p-2 text-right font-mono font-bold">
                    ${(it.unitPrice * it.qty).toLocaleString("es-MX")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="flex justify-between items-end">
            <div className="text-[11px] text-[#849AAD] max-w-md">
              {spei?.clabe && (
                <div>
                  <strong>Transferencia SPEI:</strong> {spei.bankName} · CLABE{" "}
                  <span className="font-mono">{spei.clabe}</span> · {spei.beneficiary}
                </div>
              )}
              {printDoc.notes && <div className="mt-1">Notas: {printDoc.notes}</div>}
            </div>
            <div className="text-right font-archivo text-lg text-[#5E1C23]">
              TOTAL: ${printDoc.total.toLocaleString("es-MX")} MXN
            </div>
          </div>

          <div className="flex justify-end gap-2 print:hidden pt-2 border-t border-[#B1C7D4]/40">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 bg-[#5E1C23] text-white text-xs font-bold uppercase rounded-sm inline-flex items-center gap-1.5"
            >
              <Printer size={13} /> Imprimir / Guardar PDF
            </button>
            <button
              type="button"
              onClick={() => setPrintDoc(null)}
              className="px-3 py-2 bg-white border border-[#B1C7D4] text-xs rounded-sm"
            >
              Cerrar vista
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
