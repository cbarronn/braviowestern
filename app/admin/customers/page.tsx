"use client";

import React, { useState, useEffect } from "react";
import {
  Users,
  Search,
  Mail,
  Phone,
  MapPin,
  ShoppingBag,
  UserPlus,
  Edit3,
  Trash2,
  X,
  Download,
  CheckCircle2,
  AlertCircle,
  MessageCircle,
  Star,
  Globe,
} from "lucide-react";
import { Customer } from "@/lib/types";
import { CruzDeHierro } from "@/components/ui/BravioLogo";

type SourceFilter = "all" | "tienda_online" | "cautivo";

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [query, setQuery] = useState("");
  const [sourceFilter, setSourceFilter] = useState<SourceFilter>("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    city: "León",
    state: "Guanajuato",
    address: "",
    source: "cautivo" as "tienda_online" | "cautivo",
    preferredSize: "",
    rfc: "",
    ordersCount: "0",
    totalSpent: "0",
    notes: "",
  });

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/customers", { cache: "no-store" });
      const data = await res.json();
      if (data.customers) setCustomers(data.customers);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, []);

  const openNewCaptiveModal = () => {
    setEditingId(null);
    setForm({
      firstName: "",
      lastName: "",
      email: "",
      phone: "",
      city: "León",
      state: "Guanajuato",
      address: "",
      source: "cautivo",
      preferredSize: "",
      rfc: "",
      ordersCount: "0",
      totalSpent: "0",
      notes: "",
    });
    setIsModalOpen(true);
  };

  const openEditModal = (c: Customer) => {
    setEditingId(c.id);
    setForm({
      firstName: c.firstName,
      lastName: c.lastName || "",
      email: c.email,
      phone: c.phone || "",
      city: c.city || "",
      state: c.state || "",
      address: c.address || "",
      source: c.source || "tienda_online",
      preferredSize: c.preferredSize || "",
      rfc: c.rfc || "",
      ordersCount: String(c.ordersCount || 0),
      totalSpent: String(c.totalSpent || 0),
      notes: c.notes || "",
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.firstName.trim() || !form.email.trim()) {
      showToast("Nombre y correo electrónico son requeridos.", "error");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/customers", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          ...form,
          ordersCount: Number(form.ordersCount) || 0,
          totalSpent: Number(form.totalSpent) || 0,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "No se pudo guardar el cliente.", "error");
        return;
      }

      showToast(
        editingId
          ? `Cliente ${data.customer.firstName} actualizado.`
          : `Cliente cautivo ${data.customer.firstName} registrado con éxito.`
      );
      setIsModalOpen(false);
      fetchCustomers();
    } catch {
      showToast("Error de conexión al guardar cliente.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (c: Customer) => {
    if (!confirm(`¿Eliminar al cliente ${c.firstName} ${c.lastName} (${c.email})?`)) return;
    try {
      const res = await fetch(`/api/admin/customers?id=${encodeURIComponent(c.id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "No se pudo eliminar.", "error");
        return;
      }
      showToast(`Cliente ${c.firstName} eliminado.`);
      fetchCustomers();
    } catch {
      showToast("Error de conexión al eliminar.", "error");
    }
  };

  const handleExportCSV = () => {
    const headers = [
      "Nombre",
      "Apellido",
      "Tipo",
      "Correo",
      "Telefono",
      "Ciudad",
      "Estado",
      "Talla Habitual",
      "RFC",
      "Pedidos",
      "Total Comprado MXN",
      "Notas",
      "Fecha Registro",
    ];
    const esc = (v: any) => {
      const s = String(v ?? "");
      return s.includes(",") || s.includes('"') || s.includes("\n")
        ? `"${s.replace(/"/g, '""')}"`
        : s;
    };
    const rows = [
      headers.join(","),
      ...filtered.map((c) =>
        [
          esc(c.firstName),
          esc(c.lastName),
          esc(c.source === "cautivo" ? "Cliente Cautivo" : "Compra en Linea"),
          esc(c.email),
          esc(c.phone),
          esc(c.city),
          esc(c.state),
          esc(c.preferredSize || ""),
          esc(c.rfc || ""),
          c.ordersCount || 0,
          c.totalSpent || 0,
          esc(c.notes || ""),
          esc(new Date(c.createdAt).toLocaleDateString("es-MX")),
        ].join(",")
      ),
    ];
    const blob = new Blob(["\uFEFF" + rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `BRAVIO_Clientes_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const onlineCount = customers.filter((c) => (c.source || "tienda_online") === "tienda_online").length;
  const captiveCount = customers.filter((c) => c.source === "cautivo").length;
  const totalLtv = customers.reduce((s, c) => s + (c.totalSpent || 0), 0);

  const filtered = customers.filter((c) => {
    const src = c.source || "tienda_online";
    if (sourceFilter !== "all" && src !== sourceFilter) return false;
    if (!query.trim()) return true;
    const q = query.toLowerCase();
    return (
      c.firstName.toLowerCase().includes(q) ||
      (c.lastName || "").toLowerCase().includes(q) ||
      c.email.toLowerCase().includes(q) ||
      (c.phone || "").toLowerCase().includes(q) ||
      (c.city || "").toLowerCase().includes(q) ||
      (c.notes || "").toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 font-[SpaceGrotesk] text-[#605246] max-w-7xl mx-auto">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-6 right-6 z-50 bg-white border-2 px-5 py-3 shadow-2xl flex items-center gap-3 text-xs rounded-sm ${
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
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-[#B1C7D4]/40 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <CruzDeHierro size={14} color="#5E1C23" />
            <span className="text-[10px] tracking-[0.2em] text-[#849AAD] uppercase font-bold">
              Directorio Comercial & CRM
            </span>
          </div>
          <h1 className="font-archivo text-2xl sm:text-3xl text-[#605246] uppercase tracking-wide">
            CLIENTES (ONLINE &amp; CAUTIVOS)
          </h1>
          <p className="text-xs text-[#849AAD] mt-1">
            Los clientes de tienda en línea se agregan automáticamente al comprar; aquí también puedes dar de alta y gestionar a tus clientes cautivos (showroom, WhatsApp, VIP).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openNewCaptiveModal}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#5E1C23] hover:bg-[#47151a] text-white text-xs font-bold uppercase tracking-wider rounded-sm shadow-sm transition-colors"
          >
            <UserPlus size={15} />
            <span>Alta Cliente Cautivo</span>
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-3.5 py-2.5 bg-white hover:bg-[#F4F7F9] border border-[#B1C7D4] text-[#605246] text-xs font-bold uppercase tracking-wider rounded-sm transition-colors"
          >
            <Download size={14} />
            <span>Exportar CSV</span>
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#B1C7D4]/60 rounded-sm p-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#849AAD] block">
            Total Cartera
          </span>
          <span className="font-archivo text-2xl text-[#605246] block mt-1">
            {customers.length}
          </span>
          <span className="text-[10px] text-[#849AAD]">Disponibles para Newsletter</span>
        </div>

        <div className="bg-white border border-[#B1C7D4]/60 rounded-sm p-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#849AAD] flex items-center gap-1">
            <Globe size={11} className="text-emerald-600" /> Compra en Línea
          </span>
          <span className="font-archivo text-2xl text-emerald-700 block mt-1">
            {onlineCount}
          </span>
          <span className="text-[10px] text-[#849AAD]">Registro automático en checkout</span>
        </div>

        <div className="bg-white border border-[#B1C7D4]/60 rounded-sm p-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#849AAD] flex items-center gap-1">
            <Star size={11} className="text-amber-600" /> Clientes Cautivos
          </span>
          <span className="font-archivo text-2xl text-[#5E1C23] block mt-1">
            {captiveCount}
          </span>
          <span className="text-[10px] text-[#849AAD]">Showroom, WhatsApp &amp; VIP</span>
        </div>

        <div className="bg-white border border-[#B1C7D4]/60 rounded-sm p-4 shadow-xs">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#849AAD] block">
            Valor Acumulado (LTV)
          </span>
          <span className="font-archivo text-2xl text-[#5E1C23] block mt-1">
            ${totalLtv.toLocaleString("es-MX")}
          </span>
          <span className="text-[10px] text-[#849AAD]">MXN en compras registradas</span>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "all", label: `Todos (${customers.length})` },
            { id: "tienda_online", label: `Compra en Línea (${onlineCount})` },
            { id: "cautivo", label: `Clientes Cautivos (${captiveCount})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSourceFilter(tab.id as SourceFilter)}
              className={`px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider rounded-sm transition-colors ${
                sourceFilter === tab.id
                  ? "bg-[#5E1C23] text-white"
                  : "bg-white border border-[#B1C7D4]/70 text-[#605246] hover:bg-[#F4F7F9]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-80">
          <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#849AAD]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por nombre, correo, teléfono, ciudad..."
            className="w-full bg-white border border-[#B1C7D4] pl-9 pr-4 py-2 text-xs text-[#605246] placeholder-[#849AAD] focus:outline-none focus:border-[#5E1C23] shadow-xs rounded-sm"
          />
        </div>
      </div>

      {/* Customers Table */}
      <div className="bg-white border border-[#B1C7D4]/60 overflow-x-auto shadow-xs rounded-sm">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F4F7F9] border-b border-[#B1C7D4]/40 text-[#849AAD] uppercase tracking-wider text-[10px] font-bold">
            <tr>
              <th className="p-4">Cliente &amp; Origen</th>
              <th className="p-4">Contacto</th>
              <th className="p-4">Ubicación &amp; Notas</th>
              <th className="p-4">Pedidos</th>
              <th className="p-4">Total (LTV)</th>
              <th className="p-4">Registro</th>
              <th className="p-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#B1C7D4]/20 text-[#605246]">
            {loading ? (
              <tr>
                <td colSpan={7} className="p-10 text-center text-xs text-[#849AAD]">
                  Cargando cartera de clientes...
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-12 text-center text-xs text-[#849AAD]">
                  <Users size={28} className="text-[#849AAD]/40 mx-auto mb-3" />
                  <p className="font-bold text-[#605246]">No hay clientes en esta vista.</p>
                  <p className="text-[11px] mt-1">
                    Los compradores en línea se registran solos al hacer checkout, o pulsa{" "}
                    <strong>Alta Cliente Cautivo</strong> para agregar tus clientes directos.
                  </p>
                </td>
              </tr>
            ) : (
              filtered.map((c) => {
                const isCaptive = c.source === "cautivo";
                const waDigits = (c.phone || "").replace(/\D/g, "");
                return (
                  <tr key={c.id} className="hover:bg-[#F4F7F9]/50 transition-colors">
                    <td className="p-4">
                      <span className="font-bold text-sm block">
                        {c.firstName} {c.lastName}
                      </span>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[9px] font-bold uppercase border ${
                            isCaptive
                              ? "bg-amber-50 text-amber-900 border-amber-300"
                              : "bg-emerald-50 text-emerald-800 border-emerald-300"
                          }`}
                        >
                          {isCaptive ? <Star size={9} /> : <Globe size={9} />}
                          {isCaptive ? "Cliente Cautivo" : "Compra en Línea"}
                        </span>
                        {c.preferredSize && (
                          <span className="px-1.5 py-0.5 bg-[#F4F7F9] border border-[#B1C7D4]/60 rounded-sm text-[9px] font-mono font-bold text-[#605246]">
                            Talla {c.preferredSize}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="p-4 space-y-1">
                      <div className="flex items-center gap-1.5 text-xs">
                        <Mail size={12} className="text-[#5E1C23]" />
                        <span>{c.email}</span>
                      </div>
                      {c.phone && (
                        <div className="flex items-center gap-2 text-[11px] text-[#849AAD]">
                          <span className="inline-flex items-center gap-1">
                            <Phone size={11} />
                            {c.phone}
                          </span>
                          {waDigits.length >= 10 && (
                            <a
                              href={`https://wa.me/${waDigits.length === 10 ? `52${waDigits}` : waDigits}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded text-[9px] font-bold"
                              title="Escribir por WhatsApp"
                            >
                              <MessageCircle size={9} /> WA
                            </a>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="p-4">
                      <div className="flex items-center gap-1.5">
                        <MapPin size={12} className="text-[#849AAD]" />
                        <span>
                          {c.city}
                          {c.state ? `, ${c.state}` : ""}
                        </span>
                      </div>
                      {c.address && (
                        <span className="text-[10px] text-[#849AAD] block pl-4">{c.address}</span>
                      )}
                      {c.notes && (
                        <span className="text-[10px] text-[#5E1C23] block pl-4 mt-0.5">
                          Nota: {c.notes}
                        </span>
                      )}
                    </td>
                    <td className="p-4">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F4F7F9] text-[#605246] border border-[#B1C7D4]/60 text-[11px] font-bold">
                        <ShoppingBag size={11} className="text-[#5E1C23]" />
                        {c.ordersCount || 0} {(c.ordersCount || 0) === 1 ? "pedido" : "pedidos"}
                      </span>
                    </td>
                    <td className="p-4 font-archivo text-sm text-[#5E1C23] font-bold whitespace-nowrap">
                      ${(c.totalSpent || 0).toLocaleString("es-MX")} MXN
                    </td>
                    <td className="p-4 text-[11px] text-[#849AAD] whitespace-nowrap">
                      {new Date(c.createdAt).toLocaleDateString("es-MX", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className="p-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(c)}
                          title="Editar cliente"
                          className="p-1.5 bg-white hover:bg-[#F4F7F9] border border-[#B1C7D4]/70 text-[#605246] rounded-sm"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c)}
                          title="Eliminar cliente"
                          className="p-1.5 bg-white hover:bg-red-50 border border-red-200 text-red-600 rounded-sm"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* MODAL: ALTA / EDICIÓN DE CLIENTE CAUTIVO */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#B1C7D4] w-full max-w-2xl rounded-sm shadow-2xl max-h-[92vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#B1C7D4]/40 pb-3">
              <div className="flex items-center gap-2">
                <UserPlus size={18} className="text-[#5E1C23]" />
                <h3 className="font-archivo text-lg text-[#605246] uppercase">
                  {editingId ? "Editar Cliente" : "Alta de Cliente Cautivo"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-[#849AAD] hover:text-[#605246] p-1"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#605246] mb-1">
                    Nombre *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Roberto"
                    value={form.firstName}
                    onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 text-xs text-[#605246] rounded-sm focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#605246] mb-1">
                    Apellido
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Garza"
                    value={form.lastName}
                    onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 text-xs text-[#605246] rounded-sm focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#605246] mb-1">
                    Correo Electrónico *
                  </label>
                  <input
                    type="email"
                    required
                    placeholder="cliente@correo.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 text-xs text-[#605246] rounded-sm focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#605246] mb-1">
                    Teléfono / WhatsApp
                  </label>
                  <input
                    type="tel"
                    placeholder="Ej. 477 123 4567"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 text-xs text-[#605246] rounded-sm focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#605246] mb-1">
                    Ciudad
                  </label>
                  <input
                    type="text"
                    placeholder="León"
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 text-xs text-[#605246] rounded-sm focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#605246] mb-1">
                    Estado
                  </label>
                  <input
                    type="text"
                    placeholder="Guanajuato"
                    value={form.state}
                    onChange={(e) => setForm({ ...form, state: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 text-xs text-[#605246] rounded-sm focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#605246] mb-1">
                    Talla Habitual (MX)
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. 27.5 MX"
                    value={form.preferredSize}
                    onChange={(e) => setForm({ ...form, preferredSize: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 text-xs text-[#605246] rounded-sm focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#605246] mb-1">
                    Dirección de Envío (Opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="Calle, número, colonia..."
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 text-xs text-[#605246] rounded-sm focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#605246] mb-1">
                    RFC (Opcional para Facturación)
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. XAXX010101000"
                    value={form.rfc}
                    onChange={(e) => setForm({ ...form, rfc: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 text-xs font-mono uppercase text-[#605246] rounded-sm focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#605246] mb-1">
                    Origen del Cliente
                  </label>
                  <select
                    value={form.source}
                    onChange={(e) =>
                      setForm({ ...form, source: e.target.value as "tienda_online" | "cautivo" })
                    }
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 text-xs text-[#605246] rounded-sm focus:outline-none focus:border-[#5E1C23]"
                  >
                    <option value="cautivo">Cliente Cautivo (Directo / VIP)</option>
                    <option value="tienda_online">Compra en Línea</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#605246] mb-1">
                    Pedidos Previos
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.ordersCount}
                    onChange={(e) => setForm({ ...form, ordersCount: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 text-xs font-mono text-[#605246] rounded-sm focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#605246] mb-1">
                    Total Comprado Histórico (MXN)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.totalSpent}
                    onChange={(e) => setForm({ ...form, totalSpent: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 text-xs font-mono text-[#605246] rounded-sm focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#605246] mb-1">
                  Notas / Preferencias de Piel o Modelos
                </label>
                <textarea
                  rows={2}
                  placeholder="Ej. Prefiere piel exótica avestruz coñac, compra por WhatsApp, cliente referido..."
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 text-xs text-[#605246] rounded-sm focus:outline-none focus:border-[#5E1C23]"
                />
              </div>

              <div className="pt-3 border-t border-[#B1C7D4]/40 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 bg-white hover:bg-[#F4F7F9] border border-[#B1C7D4] text-[#605246] text-xs font-bold uppercase rounded-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-50 text-white text-xs font-bold uppercase rounded-sm shadow-sm"
                >
                  {saving ? "Guardando..." : editingId ? "Guardar Cambios" : "Registrar Cliente"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
