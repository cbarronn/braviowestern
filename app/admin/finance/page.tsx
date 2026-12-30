"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Wallet,
  Plus,
  Download,
  Printer,
  TrendingUp,
  TrendingDown,
  Search,
  Edit3,
  Trash2,
  X,
  CheckCircle2,
  AlertCircle,
  Megaphone,
  Users,
  Zap,
  Truck,
  Hammer,
  Package,
  Laptop,
  Receipt,
  MoreHorizontal,
  Calendar,
  FileText,
  Upload,
  Paperclip,
  FileCode2,
  Sparkles,
} from "lucide-react";
import {
  ExpenseAttachment,
  ExpenseCategory,
  ExpensePaymentMethod,
  ExpenseRecord,
  ExpenseType,
} from "@/lib/types";

interface BalanceData {
  period: string;
  periodLabel: string;
  onlineRevenue: number;
  confirmedOrdersCount: number;
  pendingRevenue: number;
  pendingOrdersCount: number;
  consignmentRevenue: number;
  totalRevenue: number;
  totalExpenses: number;
  expensesCount: number;
  fixedExpenses: number;
  variableExpenses: number;
  deductibleExpenses: number;
  adsExpenses: number;
  netProfit: number;
  netMarginPercent: number;
  realRoas: number | null;
  byCategory: {
    category: ExpenseCategory;
    count: number;
    amount: number;
    sharePercent: number;
  }[];
  monthlyEvolution: {
    ym: string;
    label: string;
    onlineRevenue: number;
    consignmentRevenue: number;
    totalRevenue: number;
    totalExpenses: number;
    netProfit: number;
  }[];
}

const CATEGORIES: {
  id: ExpenseCategory;
  label: string;
  short: string;
  examples: string;
  icon: React.ElementType;
  color: string;
}[] = [
  {
    id: "publicidad",
    label: "Publicidad & Marketing",
    short: "Publicidad",
    examples: "Meta Ads, Google Ads, TikTok, influencers, sesiones foto",
    icon: Megaphone,
    color: "bg-[#5E1C23]",
  },
  {
    id: "nomina",
    label: "Sueldos, Nómina & Comisiones",
    short: "Sueldos",
    examples: "Sueldos fijos, comisiones de venta, bonos",
    icon: Users,
    color: "bg-indigo-600",
  },
  {
    id: "servicios",
    label: "Luz, Agua, Internet & Renta",
    short: "Luz / Servicios",
    examples: "CFE, Telmex, agua, renta de local o bodega",
    icon: Zap,
    color: "bg-amber-600",
  },
  {
    id: "mensajeria",
    label: "Mensajería & Paquetería",
    short: "Mensajería",
    examples: "DHL, Estafeta, FedEx, guías prepagadas, fletes",
    icon: Truck,
    color: "bg-sky-600",
  },
  {
    id: "produccion",
    label: "Producción, Pieles & Taller",
    short: "Producción",
    examples: "Pieles, suelas, hormas, maquila en León",
    icon: Hammer,
    color: "bg-stone-700",
  },
  {
    id: "empaque",
    label: "Empaque, Cajas & Etiquetas",
    short: "Empaque",
    examples: "Cajas BRAVÍO, papel seda, bolsas, etiquetas",
    icon: Package,
    color: "bg-orange-600",
  },
  {
    id: "software",
    label: "Software, Dominios & Hosting",
    short: "Software",
    examples: "Vercel, dominios, correos, Resend, Canva, ERP",
    icon: Laptop,
    color: "bg-cyan-700",
  },
  {
    id: "impuestos",
    label: "Impuestos, Contador & Comisiones",
    short: "Impuestos",
    examples: "SAT, honorarios contables, comisiones bancarias",
    icon: Receipt,
    color: "bg-rose-700",
  },
  {
    id: "otros",
    label: "Otros Gastos Operativos",
    short: "Otros",
    examples: "Papelería, viáticos, mantenimiento, varios",
    icon: MoreHorizontal,
    color: "bg-slate-600",
  },
];

const PAYMENT_METHODS: { id: ExpensePaymentMethod; label: string }[] = [
  { id: "transferencia", label: "Transferencia SPEI" },
  { id: "tarjeta", label: "Tarjeta Corporativa" },
  { id: "efectivo", label: "Efectivo / Caja Chica" },
  { id: "mercadopago", label: "Mercado Pago" },
  { id: "domiciliado", label: "Cargo Domiciliado" },
];

const PERIODS = [
  { id: "this_month", label: "Este Mes" },
  { id: "last_month", label: "Mes Anterior" },
  { id: "last_30_days", label: "Últimos 30 Días" },
  { id: "this_year", label: "Año Actual" },
  { id: "all", label: "Todo el Histórico" },
];

function getCatMeta(cat: ExpenseCategory) {
  return CATEGORIES.find((c) => c.id === cat) || CATEGORIES[CATEGORIES.length - 1];
}

function fmtMXN(n: number) {
  return `$${Math.round(n || 0).toLocaleString("es-MX")}`;
}

function guessCategoryFromText(text: string): {
  category: ExpenseCategory;
  expenseType: ExpenseType;
} {
  const t = text.toUpperCase();
  if (/META|FACEBOOK|INSTAGRAM|GOOGLE\s*ADS|TIKTOK|PUBLICIDAD|MARKETING|PAUTA|FOTOGRAF/.test(t)) {
    return { category: "publicidad", expenseType: "variable" };
  }
  if (/CFE|COMISION FEDERAL DE ELECTRICIDAD|TELMEX|TELCEL|TOTALPLAY|IZZI|AGUA|SAPAL|RENTA|ARRENDAMIENTO|LUZ|INTERNET/.test(t)) {
    return { category: "servicios", expenseType: "fijo" };
  }
  if (/DHL|ESTAFETA|FEDEX|UPS|PAQUETEXPRESS|REDPACK|ENVIOCLICK|SKYDROPX|MENSAJERIA|PAQUETERIA|FLETE|GUIA/.test(t)) {
    return { category: "mensajeria", expenseType: "variable" };
  }
  if (/NOMINA|SUELDO|SALARIO|AGUINALDO|HONORARIOS\s*VENTAS/.test(t)) {
    return { category: "nomina", expenseType: "fijo" };
  }
  if (/PIEL|CUERO|CURTIDUR|SUELA|HORMA|TALLER|MAQUILA|CALZADO|BOTA|HERRAJE/.test(t)) {
    return { category: "produccion", expenseType: "variable" };
  }
  if (/CAJA|CARTON|EMPAQUE|ETIQUETA|BOLSA|PAPEL\s*SEDA/.test(t)) {
    return { category: "empaque", expenseType: "variable" };
  }
  if (/VERCEL|MICROSOFT|ADOBE|CANVA|GOOGLE\s*WORKSPACE|AMAZON\s*WEB|DOMINIO|HOSTING|SOFTWARE|SUSCRIPCION/.test(t)) {
    return { category: "software", expenseType: "fijo" };
  }
  if (/SAT|IMPUESTO|CONTADOR|CONTABILIDAD|COMISION\s*BANCARIA|MERCADOPAGO/.test(t)) {
    return { category: "impuestos", expenseType: "variable" };
  }
  return { category: "otros", expenseType: "variable" };
}

function mapSatFormaPago(code: string): ExpensePaymentMethod {
  const c = (code || "").trim();
  if (c === "01") return "efectivo";
  if (c === "03") return "transferencia";
  if (c === "04" || c === "28" || c === "29") return "tarjeta";
  return "transferencia";
}

function findXmlEl(doc: Document, localName: string): Element | null {
  const all = doc.getElementsByTagName("*");
  const target = localName.toLowerCase();
  for (let i = 0; i < all.length; i++) {
    const ln = (all[i].localName || all[i].nodeName.split(":").pop() || "").toLowerCase();
    if (ln === target) return all[i];
  }
  return null;
}

function findAllXmlEls(doc: Document, localName: string): Element[] {
  const res: Element[] = [];
  const all = doc.getElementsByTagName("*");
  const target = localName.toLowerCase();
  for (let i = 0; i < all.length; i++) {
    const ln = (all[i].localName || all[i].nodeName.split(":").pop() || "").toLowerCase();
    if (ln === target) res.push(all[i]);
  }
  return res;
}

function parseCfdiXml(xmlText: string) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, "text/xml");
  if (doc.getElementsByTagName("parsererror").length > 0) {
    return null;
  }

  const comp = findXmlEl(doc, "Comprobante");
  if (!comp) return null;

  const emisor = findXmlEl(doc, "Emisor");
  const timbre = findXmlEl(doc, "TimbreFiscalDigital");
  const conceptos = findAllXmlEls(doc, "Concepto");
  const impuestosEls = findAllXmlEls(doc, "Impuestos");

  const fechaRaw = comp.getAttribute("Fecha") || comp.getAttribute("fecha") || "";
  const date = /^\d{4}-\d{2}-\d{2}/.test(fechaRaw)
    ? fechaRaw.slice(0, 10)
    : new Date().toISOString().slice(0, 10);

  const total = Number(comp.getAttribute("Total") || comp.getAttribute("total") || 0);
  const subtotal = Number(comp.getAttribute("SubTotal") || comp.getAttribute("subTotal") || 0);
  const serie = comp.getAttribute("Serie") || comp.getAttribute("serie") || "";
  const folio = comp.getAttribute("Folio") || comp.getAttribute("folio") || "";
  const formaPago = comp.getAttribute("FormaPago") || comp.getAttribute("formaPago") || "";

  let iva = 0;
  for (const imp of impuestosEls) {
    const tras = imp.getAttribute("TotalImpuestosTrasladados");
    if (tras) {
      iva = Number(tras) || 0;
    }
  }

  const vendor = emisor?.getAttribute("Nombre") || emisor?.getAttribute("nombre") || "";
  const vendorRfc = emisor?.getAttribute("Rfc") || emisor?.getAttribute("rfc") || "";
  const uuid = timbre?.getAttribute("UUID") || timbre?.getAttribute("uuid") || "";

  const descriptions = conceptos
    .map((c) => c.getAttribute("Descripcion") || c.getAttribute("descripcion") || "")
    .filter(Boolean);
  const concept =
    descriptions.length === 0
      ? vendor
        ? `Factura ${vendor}`
        : "Factura CFDI"
      : descriptions.length === 1
      ? descriptions[0].slice(0, 140)
      : `${descriptions[0].slice(0, 90)} (+${descriptions.length - 1} conceptos)`;

  const invoiceRef =
    [serie, folio].filter(Boolean).join("-") ||
    (uuid ? uuid.slice(0, 8).toUpperCase() : "");

  const { category, expenseType } = guessCategoryFromText(`${vendor} ${descriptions.join(" ")}`);

  return {
    date,
    amount: total > 0 ? total : subtotal,
    subtotal: subtotal > 0 ? subtotal : undefined,
    iva: iva > 0 ? iva : undefined,
    vendor: vendor || vendorRfc || "Emisor CFDI",
    vendorRfc,
    concept,
    invoiceRef,
    uuid,
    paymentMethod: mapSatFormaPago(formaPago),
    category,
    expenseType,
  };
}

export default function AdminFinancePage() {
  const [period, setPeriod] = useState<string>("this_month");
  const [customMonth, setCustomMonth] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [search, setSearch] = useState<string>("");

  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [balance, setBalance] = useState<BalanceData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);

  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploadingFiles, setUploadingFiles] = useState(false);
  const [xmlNotice, setXmlNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [form, setForm] = useState({
    date: new Date().toISOString().slice(0, 10),
    category: "publicidad" as ExpenseCategory,
    concept: "",
    vendor: "",
    vendorRfc: "",
    amount: "",
    subtotal: "",
    iva: "",
    paymentMethod: "transferencia" as ExpensePaymentMethod,
    expenseType: "variable" as ExpenseType,
    invoiceRef: "",
    uuid: "",
    isDeductible: true,
    attachments: [] as ExpenseAttachment[],
    notes: "",
  });

  const activePeriod = customMonth || period;

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  const loadFinance = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        period: activePeriod,
        category: categoryFilter,
        search,
      });
      const res = await fetch(`/api/admin/finance?${qs.toString()}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Error cargando datos");
      const data = await res.json();
      setExpenses(data.expenses || []);
      setBalance(data.balance || null);
    } catch (err) {
      console.error(err);
      showToast("No se pudo cargar el balance financiero.", "error");
    } finally {
      setLoading(false);
    }
  }, [activePeriod, categoryFilter, search]);

  useEffect(() => {
    loadFinance();
  }, [loadFinance]);

  const openNewModal = (presetCategory?: ExpenseCategory) => {
    setEditingId(null);
    setXmlNotice(null);
    setForm({
      date: new Date().toISOString().slice(0, 10),
      category: presetCategory || "publicidad",
      concept: "",
      vendor: "",
      vendorRfc: "",
      amount: "",
      subtotal: "",
      iva: "",
      paymentMethod: "transferencia",
      expenseType:
        presetCategory === "nomina" || presetCategory === "servicios" || presetCategory === "software"
          ? "fijo"
          : "variable",
      invoiceRef: "",
      uuid: "",
      isDeductible: true,
      attachments: [],
      notes: "",
    });
    setIsModalOpen(true);
  };

  const openEditModal = (e: ExpenseRecord) => {
    setEditingId(e.id);
    setXmlNotice(null);
    setForm({
      date: e.date,
      category: e.category,
      concept: e.concept,
      vendor: e.vendor,
      vendorRfc: e.vendorRfc || "",
      amount: String(e.amount),
      subtotal: e.subtotal !== undefined ? String(e.subtotal) : "",
      iva: e.iva !== undefined ? String(e.iva) : "",
      paymentMethod: e.paymentMethod,
      expenseType: e.expenseType,
      invoiceRef: e.invoiceRef || "",
      uuid: e.uuid || "",
      isDeductible: e.isDeductible,
      attachments: e.attachments || [],
      notes: e.notes || "",
    });
    setIsModalOpen(true);
  };

  const handleReceiptFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const fileArr = Array.from(files);
    setUploadingFiles(true);

    try {
      // 1. If any file is an XML CFDI, parse it immediately and auto-fill the form!
      const xmlFile = fileArr.find(
        (f) => f.name.toLowerCase().endsWith(".xml") || f.type.includes("xml")
      );
      if (xmlFile) {
        try {
          const xmlText = await xmlFile.text();
          const parsed = parseCfdiXml(xmlText);
          if (parsed) {
            setForm((prev) => ({
              ...prev,
              date: parsed.date || prev.date,
              amount: parsed.amount ? String(parsed.amount) : prev.amount,
              subtotal: parsed.subtotal !== undefined ? String(parsed.subtotal) : prev.subtotal,
              iva: parsed.iva !== undefined ? String(parsed.iva) : prev.iva,
              vendor: parsed.vendor || prev.vendor,
              vendorRfc: parsed.vendorRfc || prev.vendorRfc,
              concept: parsed.concept || prev.concept,
              invoiceRef: parsed.invoiceRef || prev.invoiceRef,
              uuid: parsed.uuid || prev.uuid,
              paymentMethod: parsed.paymentMethod || prev.paymentMethod,
              category: parsed.category || prev.category,
              expenseType: parsed.expenseType || prev.expenseType,
              isDeductible: true,
            }));
            setXmlNotice(
              `XML CFDI leído automáticamente: ${parsed.vendor}${parsed.vendorRfc ? ` (${parsed.vendorRfc})` : ""} · Total ${fmtMXN(parsed.amount)} MXN${parsed.iva ? ` (IVA ${fmtMXN(parsed.iva)})` : ""}`
            );
          } else {
            showToast("El archivo XML se adjuntó pero no corresponde a un CFDI estándar.", "error");
          }
        } catch {
          showToast("No se pudo leer el contenido del XML.", "error");
        }
      }

      // 2. Upload all selected files (XML, PDF, images/receipts) to storage
      const fd = new FormData();
      fileArr.forEach((f) => fd.append("files", f));
      const res = await fetch("/api/admin/finance/upload", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "Error subiendo comprobante.", "error");
        return;
      }

      setForm((prev) => ({
        ...prev,
        attachments: [...prev.attachments, ...(data.attachments || [])],
      }));
      showToast(
        fileArr.length === 1
          ? `Comprobante "${fileArr[0].name}" adjuntado.`
          : `${fileArr.length} comprobantes adjuntados.`
      );
    } catch {
      showToast("Error de conexión al subir comprobantes.", "error");
    } finally {
      setUploadingFiles(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSave = async (ev: React.FormEvent) => {
    ev.preventDefault();
    const numericAmount = Number(form.amount);
    if (!form.concept.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      showToast("Completa el concepto y un monto válido mayor a $0.", "error");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/admin/finance", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          ...form,
          amount: numericAmount,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "Error al guardar el gasto.", "error");
        return;
      }

      showToast(
        editingId
          ? `Gasto ${data.expense.folio} actualizado.`
          : `Gasto ${data.expense.folio} registrado en el balance.`
      );
      setIsModalOpen(false);
      loadFinance();
    } catch {
      showToast("Error de conexión al guardar.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (e: ExpenseRecord) => {
    if (!confirm(`¿Eliminar el gasto ${e.folio} ("${e.concept}" por ${fmtMXN(e.amount)})?`)) {
      return;
    }
    try {
      const res = await fetch(`/api/admin/finance?id=${encodeURIComponent(e.id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "No se pudo eliminar.", "error");
        return;
      }
      showToast(`Gasto ${e.folio} eliminado.`);
      loadFinance();
    } catch {
      showToast("Error de conexión al eliminar.", "error");
    }
  };

  const handleExportCSV = () => {
    window.open(
      `/api/admin/finance/export?period=${encodeURIComponent(activePeriod)}`,
      "_blank"
    );
  };

  const maxMonthlyVal = Math.max(
    1,
    ...(balance?.monthlyEvolution || []).flatMap((m) => [m.totalRevenue, m.totalExpenses])
  );

  const isPositiveBalance = (balance?.netProfit ?? 0) >= 0;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed top-6 right-6 z-50 bg-white border-2 px-5 py-3 shadow-2xl flex items-center gap-3 font-sans text-xs rounded-sm print:hidden ${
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
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 border-b border-[#B1C7D4]/50 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Wallet size={16} className="text-[#5E1C23]" />
            <span className="text-[10px] font-bold tracking-[0.2em] text-[#849AAD] uppercase">
              Finanzas & Estado de Resultados
            </span>
          </div>
          <h1 className="font-archivo text-2xl sm:text-3xl text-[#605246] tracking-wider uppercase">
            GASTOS OPERATIVOS & BALANCE
          </h1>
          <p className="text-xs text-[#849AAD] mt-1">
            Registra publicidad, sueldos, luz, mensajería, taller y servicios para calcular tu utilidad neta real en vivo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 print:hidden">
          <button
            type="button"
            onClick={() => openNewModal()}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#5E1C23] hover:bg-[#47151a] text-white text-xs font-bold uppercase tracking-wider rounded-sm shadow-sm transition-colors"
          >
            <Plus size={15} />
            <span>Registrar Gasto</span>
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="flex items-center gap-2 px-3.5 py-2.5 bg-white hover:bg-[#F4F7F9] border border-[#B1C7D4] text-[#605246] text-xs font-bold uppercase tracking-wider rounded-sm transition-colors"
          >
            <Download size={14} />
            <span>Excel / CSV</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center gap-2 px-3.5 py-2.5 bg-white hover:bg-[#F4F7F9] border border-[#B1C7D4] text-[#605246] text-xs font-bold uppercase tracking-wider rounded-sm transition-colors"
          >
            <Printer size={14} />
            <span>Imprimir / PDF</span>
          </button>
        </div>
      </div>

      {/* Period Bar & Quick Add Shortcuts */}
      <div className="bg-white border border-[#B1C7D4]/60 rounded-sm p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 print:hidden">
        <div className="flex flex-wrap items-center gap-1.5">
          {PERIODS.map((p) => {
            const active = !customMonth && period === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setCustomMonth("");
                  setPeriod(p.id);
                }}
                className={`px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider rounded-sm transition-colors ${
                  active
                    ? "bg-[#5E1C23] text-white"
                    : "bg-[#F4F7F9] text-[#605246] hover:bg-[#E7EFF4]"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <Calendar size={14} className="text-[#849AAD]" />
          <span className="text-[11px] font-bold text-[#849AAD] uppercase">Mes específico:</span>
          <input
            type="month"
            value={customMonth}
            onChange={(e) => setCustomMonth(e.target.value)}
            className="bg-[#F4F7F9] border border-[#B1C7D4] rounded-sm px-2.5 py-1 text-xs text-[#605246] focus:outline-none focus:border-[#5E1C23]"
          />
        </div>
      </div>

      {/* Print Header (only visible in PDF print) */}
      <div className="hidden print:block border-b-2 border-[#5E1C23] pb-3 mb-4">
        <div className="flex justify-between items-end">
          <div>
            <h2 className="font-archivo text-xl text-[#5E1C23] uppercase">
              BRAVÍO WESTERN — ESTADO DE RESULTADOS & BALANCE
            </h2>
            <p className="text-xs text-[#605246]">
              Periodo: <strong>{balance?.periodLabel}</strong>
            </p>
          </div>
          <div className="text-right text-[11px] text-[#849AAD]">
            Emitido: {new Date().toLocaleString("es-MX")}
          </div>
        </div>
      </div>

      {/* 4 EXECUTIVE KPI CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Ingresos */}
        <div className="bg-white border border-[#B1C7D4]/60 rounded-sm p-5 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#849AAD]">
              Ingresos Reales ({balance?.periodLabel || "..."})
            </span>
            <TrendingUp size={16} className="text-emerald-600" />
          </div>
          <div className="font-archivo text-2xl text-[#605246]">
            {fmtMXN(balance?.totalRevenue || 0)}{" "}
            <span className="text-xs font-normal text-[#849AAD]">MXN</span>
          </div>
          <div className="text-[11px] text-[#849AAD] space-y-0.5">
            <div>
              Tienda ({balance?.confirmedOrdersCount || 0} pedidos):{" "}
              <strong className="text-[#605246]">{fmtMXN(balance?.onlineRevenue || 0)}</strong>
            </div>
            <div>
              Consignación liquidada:{" "}
              <strong className="text-[#605246]">{fmtMXN(balance?.consignmentRevenue || 0)}</strong>
            </div>
            {(balance?.pendingRevenue || 0) > 0 && (
              <div className="text-amber-700">
                Por confirmar SPEI ({balance?.pendingOrdersCount}):{" "}
                <strong>{fmtMXN(balance?.pendingRevenue || 0)}</strong>
              </div>
            )}
          </div>
        </div>

        {/* Gastos */}
        <div className="bg-white border border-[#B1C7D4]/60 rounded-sm p-5 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#849AAD]">
              Gastos Totales ({balance?.expensesCount || 0})
            </span>
            <TrendingDown size={16} className="text-rose-600" />
          </div>
          <div className="font-archivo text-2xl text-rose-700">
            {fmtMXN(balance?.totalExpenses || 0)}{" "}
            <span className="text-xs font-normal text-[#849AAD]">MXN</span>
          </div>
          <div className="text-[11px] text-[#849AAD] space-y-0.5">
            <div>
              Fijos: <strong className="text-[#605246]">{fmtMXN(balance?.fixedExpenses || 0)}</strong>{" "}
              · Variables:{" "}
              <strong className="text-[#605246]">{fmtMXN(balance?.variableExpenses || 0)}</strong>
            </div>
            <div>
              Deducibles (con factura):{" "}
              <strong className="text-emerald-700">
                {fmtMXN(balance?.deductibleExpenses || 0)}
              </strong>
            </div>
          </div>
        </div>

        {/* Balance / Utilidad Neta */}
        <div
          className={`rounded-sm p-5 shadow-xs space-y-2 border-2 ${
            isPositiveBalance
              ? "bg-emerald-50/60 border-emerald-400"
              : "bg-rose-50/60 border-rose-400"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#605246]">
              Balance / Utilidad Neta
            </span>
            <Wallet
              size={16}
              className={isPositiveBalance ? "text-emerald-700" : "text-rose-700"}
            />
          </div>
          <div
            className={`font-archivo text-2xl ${
              isPositiveBalance ? "text-emerald-800" : "text-rose-800"
            }`}
          >
            {isPositiveBalance ? "+" : "-"}
            {fmtMXN(Math.abs(balance?.netProfit || 0))}{" "}
            <span className="text-xs font-normal opacity-80">MXN</span>
          </div>
          <div className="text-[11px] font-bold">
            {isPositiveBalance ? (
              <span className="text-emerald-700">Resultado positivo (Ingresos − Gastos)</span>
            ) : (
              <span className="text-rose-700">Gastos superan ingresos en este periodo</span>
            )}
          </div>
        </div>

        {/* Margen Neto & ROAS */}
        <div className="bg-white border border-[#B1C7D4]/60 rounded-sm p-5 shadow-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#849AAD]">
              Margen Neto & ROAS Real
            </span>
            <FileText size={16} className="text-[#5E1C23]" />
          </div>
          <div className="font-archivo text-2xl text-[#605246]">
            {balance?.netMarginPercent ?? 0}%
          </div>
          <div className="text-[11px] text-[#849AAD] space-y-0.5">
            <div>
              Inversión Publicidad:{" "}
              <strong className="text-[#605246]">{fmtMXN(balance?.adsExpenses || 0)}</strong>
            </div>
            <div>
              ROAS Real:{" "}
              <strong className="text-[#5E1C23]">
                {balance?.realRoas !== null && balance?.realRoas !== undefined
                  ? `${balance.realRoas}x`
                  : "Registra gasto en publicidad"}
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Category Shortcut Buttons */}
      <div className="bg-white border border-[#B1C7D4]/60 rounded-sm p-4 print:hidden">
        <div className="text-[10px] font-bold uppercase tracking-wider text-[#849AAD] mb-2.5">
          Registro rápido por categoría:
        </div>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => openNewModal(cat.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F8FAFB] hover:bg-[#5E1C23] hover:text-white border border-[#B1C7D4]/70 text-[#605246] text-[11px] font-bold rounded-sm transition-colors"
              >
                <Icon size={13} />
                <span>+ {cat.short}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Two-column Analytics: Category Breakdown + 6-Month Evolution */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Breakdown by Category */}
        <div className="bg-white border border-[#B1C7D4]/60 rounded-sm p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#B1C7D4]/40 pb-3">
            <h2 className="font-archivo text-sm text-[#605246] uppercase tracking-wider">
              Distribución de Gastos por Categoría
            </h2>
            <span className="text-[11px] font-mono text-[#849AAD]">
              {fmtMXN(balance?.totalExpenses || 0)} MXN
            </span>
          </div>

          {!balance || balance.byCategory.length === 0 ? (
            <div className="py-10 text-center text-xs text-[#849AAD]">
              Aún no hay gastos registrados en este periodo. Pulsa{" "}
              <strong>Registrar Gasto</strong> para comenzar.
            </div>
          ) : (
            <div className="space-y-3">
              {balance.byCategory.map((row) => {
                const meta = getCatMeta(row.category);
                const Icon = meta.icon;
                return (
                  <div key={row.category} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2 font-bold text-[#605246]">
                        <Icon size={13} className="text-[#5E1C23]" />
                        <span>{meta.label}</span>
                        <span className="text-[10px] font-normal text-[#849AAD]">
                          ({row.count})
                        </span>
                      </div>
                      <div className="font-mono text-[#605246]">
                        <strong>{fmtMXN(row.amount)}</strong>{" "}
                        <span className="text-[10px] text-[#849AAD]">({row.sharePercent}%)</span>
                      </div>
                    </div>
                    <div className="w-full h-2 bg-[#F4F7F9] rounded-full overflow-hidden">
                      <div
                        className={`h-full ${meta.color} rounded-full`}
                        style={{ width: `${Math.max(3, row.sharePercent)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 6-Month Evolution */}
        <div className="bg-white border border-[#B1C7D4]/60 rounded-sm p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-[#B1C7D4]/40 pb-3">
            <h2 className="font-archivo text-sm text-[#605246] uppercase tracking-wider">
              Balance Mensual (Últimos 6 Meses)
            </h2>
            <div className="flex items-center gap-3 text-[10px] font-bold uppercase">
              <span className="flex items-center gap-1 text-emerald-700">
                <span className="w-2 h-2 rounded-full bg-emerald-600" /> Ingresos
              </span>
              <span className="flex items-center gap-1 text-rose-700">
                <span className="w-2 h-2 rounded-full bg-rose-600" /> Gastos
              </span>
            </div>
          </div>

          <div className="space-y-3">
            {(balance?.monthlyEvolution || []).map((m) => {
              const revPct = Math.round((m.totalRevenue / maxMonthlyVal) * 100);
              const expPct = Math.round((m.totalExpenses / maxMonthlyVal) * 100);
              const pos = m.netProfit >= 0;
              return (
                <div key={m.ym} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold uppercase text-[#605246] w-16">{m.label}</span>
                    <div className="flex items-center gap-3 font-mono text-[11px]">
                      <span className="text-emerald-700">+{fmtMXN(m.totalRevenue)}</span>
                      <span className="text-rose-700">-{fmtMXN(m.totalExpenses)}</span>
                      <span
                        className={`font-bold px-1.5 py-0.5 rounded text-[10px] ${
                          pos
                            ? "bg-emerald-50 text-emerald-800"
                            : "bg-rose-50 text-rose-800"
                        }`}
                      >
                        {pos ? "+" : "-"}
                        {fmtMXN(Math.abs(m.netProfit))}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="w-full h-1.5 bg-[#F4F7F9] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-emerald-600 rounded-full"
                        style={{ width: `${m.totalRevenue > 0 ? Math.max(2, revPct) : 0}%` }}
                      />
                    </div>
                    <div className="w-full h-1.5 bg-[#F4F7F9] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-rose-600 rounded-full"
                        style={{ width: `${m.totalExpenses > 0 ? Math.max(2, expPct) : 0}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* EXPENSES LEDGER TABLE */}
      <div className="bg-white border border-[#B1C7D4]/60 rounded-sm shadow-xs overflow-hidden">
        <div className="p-4 border-b border-[#B1C7D4]/50 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h2 className="font-archivo text-sm text-[#605246] uppercase tracking-wider">
              Libro de Gastos Registrados ({expenses.length})
            </h2>
            <p className="text-[11px] text-[#849AAD]">
              Detalle auditable con folio secuencial, proveedor, método de pago y deducibilidad fiscal.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="bg-[#F4F7F9] border border-[#B1C7D4] rounded-sm px-2.5 py-1.5 text-xs text-[#605246] focus:outline-none focus:border-[#5E1C23]"
            >
              <option value="all">Todas las categorías</option>
              {CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>

            <div className="relative">
              <Search
                size={13}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#849AAD]"
              />
              <input
                type="text"
                placeholder="Buscar concepto, proveedor, folio..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="bg-[#F4F7F9] border border-[#B1C7D4] rounded-sm pl-8 pr-3 py-1.5 text-xs text-[#605246] w-56 focus:outline-none focus:border-[#5E1C23]"
              />
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F8FAFB] border-b border-[#B1C7D4]/50 text-[#849AAD] uppercase tracking-wider text-[10px]">
              <tr>
                <th className="p-3.5 font-bold">Folio / Fecha</th>
                <th className="p-3.5 font-bold">Categoría</th>
                <th className="p-3.5 font-bold">Concepto & Proveedor</th>
                <th className="p-3.5 font-bold">Tipo / Pago</th>
                <th className="p-3.5 font-bold text-center">Factura</th>
                <th className="p-3.5 font-bold text-right">Monto MXN</th>
                <th className="p-3.5 font-bold text-right print:hidden">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#B1C7D4]/30 text-[#605246]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-[#849AAD]">
                    Cargando balance y gastos...
                  </td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-[#849AAD]">
                    No hay gastos registrados con estos filtros. Usa el botón{" "}
                    <strong>Registrar Gasto</strong> para agregar publicidad, luz, sueldos, mensajería u otros.
                  </td>
                </tr>
              ) : (
                expenses.map((e) => {
                  const meta = getCatMeta(e.category);
                  const Icon = meta.icon;
                  return (
                    <tr key={e.id} className="hover:bg-[#F8FAFB] transition-colors">
                      <td className="p-3.5 font-mono text-[11px] whitespace-nowrap">
                        <div className="font-bold text-[#5E1C23]">{e.folio}</div>
                        <div className="text-[#849AAD]">{e.date}</div>
                      </td>
                      <td className="p-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2 py-1 bg-[#F4F7F9] border border-[#B1C7D4]/60 rounded-sm text-[10px] font-bold uppercase text-[#605246]">
                          <Icon size={12} className="text-[#5E1C23]" />
                          {meta.short}
                        </span>
                      </td>
                      <td className="p-3.5">
                        <div className="font-bold text-[#605246]">{e.concept}</div>
                        <div className="text-[11px] text-[#849AAD]">
                          Proveedor: {e.vendor}
                          {e.notes ? ` · ${e.notes}` : ""}
                        </div>
                      </td>
                      <td className="p-3.5 whitespace-nowrap text-[11px]">
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase mr-1.5 ${
                            e.expenseType === "fijo"
                              ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                              : "bg-amber-50 text-amber-800 border border-amber-200"
                          }`}
                        >
                          {e.expenseType}
                        </span>
                        <span className="text-[#849AAD] capitalize">{e.paymentMethod}</span>
                      </td>
                      <td className="p-3.5 text-center whitespace-nowrap">
                        <div className="flex flex-col items-center gap-1">
                          {e.isDeductible ? (
                            <span className="inline-block px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[9px] font-bold uppercase">
                              Deducible{e.invoiceRef ? ` · ${e.invoiceRef}` : ""}
                            </span>
                          ) : (
                            <span className="text-[10px] text-[#849AAD]">Sin factura</span>
                          )}
                          {e.attachments && e.attachments.length > 0 && (
                            <div className="flex flex-wrap justify-center gap-1">
                              {e.attachments.map((att, idx) => (
                                <a
                                  key={`${e.id}-att-${idx}`}
                                  href={att.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  download={att.url.startsWith("data:") ? att.name : undefined}
                                  title={att.name}
                                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase border transition-colors ${
                                    att.kind === "xml"
                                      ? "bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100"
                                      : att.kind === "pdf"
                                      ? "bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100"
                                      : "bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100"
                                  }`}
                                >
                                  <Paperclip size={9} />
                                  {att.kind === "image" ? "Foto" : att.kind.toUpperCase()}
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="p-3.5 text-right font-mono font-bold text-rose-700 whitespace-nowrap">
                        -{fmtMXN(e.amount)}
                      </td>
                      <td className="p-3.5 text-right whitespace-nowrap print:hidden">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(e)}
                            title="Editar gasto"
                            className="p-1.5 bg-white hover:bg-[#F4F7F9] border border-[#B1C7D4]/70 text-[#605246] rounded-sm"
                          >
                            <Edit3 size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(e)}
                            title="Eliminar gasto"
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
            {expenses.length > 0 && (
              <tfoot className="bg-[#F8FAFB] border-t-2 border-[#B1C7D4]/60">
                <tr>
                  <td colSpan={5} className="p-3.5 text-right text-xs font-bold uppercase text-[#605246]">
                    Total Gastos Mostrados ({expenses.length}):
                  </td>
                  <td className="p-3.5 text-right font-mono font-bold text-sm text-rose-700">
                    -{fmtMXN(expenses.reduce((s, e) => s + e.amount, 0))} MXN
                  </td>
                  <td className="print:hidden" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* MODAL: REGISTRAR / EDITAR GASTO */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 print:hidden">
          <div className="bg-white border border-[#B1C7D4] w-full max-w-2xl rounded-sm shadow-2xl max-h-[92vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#B1C7D4]/40 pb-3">
              <div className="flex items-center gap-2">
                <Wallet size={18} className="text-[#5E1C23]" />
                <h3 className="font-archivo text-lg text-[#605246] uppercase">
                  {editingId ? "Editar Gasto Operativo" : "Registrar Nuevo Gasto"}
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
              {/* XML CFDI / PDF / Receipt Upload Zone */}
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".xml,.pdf,image/*,application/xml,text/xml,application/pdf"
                className="hidden"
                onChange={(e) => handleReceiptFilesSelected(e.target.files)}
              />

              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleReceiptFilesSelected(e.dataTransfer.files);
                }}
                className="border-2 border-dashed border-[#B1C7D4] hover:border-[#5E1C23] bg-[#F8FAFB] rounded-sm p-4 space-y-2.5 transition-colors"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <FileCode2 size={20} className="text-[#5E1C23] flex-shrink-0 mt-0.5" />
                    <div>
                      <div className="font-bold text-[#605246] flex items-center gap-1.5">
                        <span>Subir XML (CFDI), PDF o Foto de Recibo / Nota</span>
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-amber-50 border border-amber-300 text-amber-900 text-[9px] uppercase rounded">
                          <Sparkles size={9} /> Autollenado XML
                        </span>
                      </div>
                      <p className="text-[10px] text-[#849AAD] mt-0.5">
                        Si subes el <strong>.xml</strong> de tu factura del SAT, llenamos automáticamente fecha, proveedor, RFC, concepto, folio y monto.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={uploadingFiles}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-50 text-white text-[11px] font-bold uppercase tracking-wider rounded-sm shadow-xs flex-shrink-0"
                  >
                    <Upload size={13} />
                    <span>{uploadingFiles ? "Leyendo..." : "Examinar mi equipo"}</span>
                  </button>
                </div>

                {xmlNotice && (
                  <div className="p-2.5 bg-emerald-50 border border-emerald-300 text-emerald-900 text-[11px] font-bold rounded-sm flex items-center gap-2">
                    <CheckCircle2 size={14} className="text-emerald-600 flex-shrink-0" />
                    <span>{xmlNotice}</span>
                  </div>
                )}

                {form.attachments.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {form.attachments.map((att, idx) => (
                      <div
                        key={`att-${idx}`}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-[#B1C7D4] rounded-sm text-[11px]"
                      >
                        <Paperclip size={11} className="text-[#5E1C23]" />
                        <a
                          href={att.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          download={att.url.startsWith("data:") ? att.name : undefined}
                          className="font-mono text-[#605246] hover:text-[#5E1C23] max-w-[180px] truncate"
                          title={att.name}
                        >
                          {att.name}
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            setForm((prev) => ({
                              ...prev,
                              attachments: prev.attachments.filter((_, i) => i !== idx),
                            }))
                          }
                          className="text-[#849AAD] hover:text-red-600"
                          title="Quitar adjunto"
                        >
                          <X size={12} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Category Picker */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#849AAD] mb-2">
                  Categoría del Gasto
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {CATEGORIES.map((cat) => {
                    const Icon = cat.icon;
                    const active = form.category === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() =>
                          setForm({
                            ...form,
                            category: cat.id,
                            expenseType:
                              cat.id === "nomina" ||
                              cat.id === "servicios" ||
                              cat.id === "software"
                                ? "fijo"
                                : "variable",
                          })
                        }
                        className={`p-2.5 border rounded-sm text-left transition-colors flex items-center gap-2 ${
                          active
                            ? "bg-[#5E1C23] text-white border-[#5E1C23]"
                            : "bg-[#F8FAFB] text-[#605246] border-[#B1C7D4]/70 hover:border-[#5E1C23]"
                        }`}
                      >
                        <Icon size={14} className="flex-shrink-0" />
                        <span className="font-bold text-[11px] truncate">{cat.short}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10px] text-[#849AAD] mt-1">
                  Ejemplos: {getCatMeta(form.category).examples}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#605246] mb-1">
                    Concepto / Descripción *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Pauta Meta Ads Abril, Recibo CFE, Guías Estafeta"
                    value={form.concept}
                    onChange={(e) => setForm({ ...form, concept: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 text-xs text-[#605246] rounded-sm focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#605246] mb-1">
                    Monto (MXN) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    placeholder="Ej. 4500"
                    value={form.amount}
                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 text-xs font-mono font-bold text-[#605246] rounded-sm focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#605246] mb-1">
                    Fecha del Gasto *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.date}
                    onChange={(e) => setForm({ ...form, date: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 text-xs text-[#605246] rounded-sm focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#605246] mb-1">
                    Proveedor / Beneficiario
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Meta, CFE, DHL, Nómina"
                    value={form.vendor}
                    onChange={(e) => setForm({ ...form, vendor: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 text-xs text-[#605246] rounded-sm focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#605246] mb-1">
                    Método de Pago
                  </label>
                  <select
                    value={form.paymentMethod}
                    onChange={(e) =>
                      setForm({ ...form, paymentMethod: e.target.value as ExpensePaymentMethod })
                    }
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 text-xs text-[#605246] rounded-sm focus:outline-none focus:border-[#5E1C23]"
                  >
                    {PAYMENT_METHODS.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#605246] mb-1">
                    Tipo de Costo
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(["fijo", "variable"] as ExpenseType[]).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setForm({ ...form, expenseType: t })}
                        className={`py-2 text-[11px] font-bold uppercase rounded-sm border ${
                          form.expenseType === t
                            ? "bg-[#5E1C23] text-white border-[#5E1C23]"
                            : "bg-[#F4F7F9] text-[#605246] border-[#B1C7D4]"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[#605246] mb-1">
                    Folio Factura / Referencia
                  </label>
                  <input
                    type="text"
                    placeholder="Opcional (ej. FAC-9021)"
                    value={form.invoiceRef}
                    onChange={(e) => setForm({ ...form, invoiceRef: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2 text-xs font-mono text-[#605246] rounded-sm focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>

                <label className="flex items-center gap-2 py-2 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={form.isDeductible}
                    onChange={(e) => setForm({ ...form, isDeductible: e.target.checked })}
                    className="accent-[#5E1C23] w-4 h-4"
                  />
                  <span className="text-xs font-bold text-[#605246]">Gasto Deducible (CFDI)</span>
                </label>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[#605246] mb-1">
                  Notas Adicionales
                </label>
                <textarea
                  rows={2}
                  placeholder="Comentarios opcionales..."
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
                  {saving ? "Guardando..." : editingId ? "Guardar Cambios" : "Registrar Gasto"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
