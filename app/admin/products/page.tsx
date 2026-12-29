"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import {
  Search,
  Plus,
  Edit3,
  Trash2,
  X,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Download,
  Upload,
  Eye,
  EyeOff,
  FileDown,
  ShieldAlert,
} from "lucide-react";
import { Product } from "@/lib/types";
import { CruzDeHierro } from "@/components/ui/BravioLogo";

interface ImportPreviewRow {
  row: number;
  sku: string;
  name: string;
  price?: number;
  status: string;
  action: "create" | "update" | "error";
  error?: string;
}

interface ImportPreviewData {
  fileName: string;
  totalRows: number;
  toCreate: number;
  toUpdate: number;
  errorCount: number;
  preview: ImportPreviewRow[];
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "draft">("all");
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Create Product Modal
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState({
    sku: "",
    name: "",
    subtitle: "",
    price: "",
    compareAtPrice: "",
    leatherType: "Piel de res 100% genuina",
    color: "",
    gender: "hombre" as Product["gender"],
    collectionId: "sinaloa",
    construction: "Goodyear Welt Tradicional",
    status: "active" as Product["status"],
    featuredImage: "",
    extraImages: "",
    description: "",
  });

  // Edit Product Modal
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    subtitle: "",
    price: 0,
    compareAtPrice: "",
    leatherType: "",
    color: "",
    gender: "hombre" as Product["gender"],
    collectionId: "sinaloa",
    status: "active" as Product["status"],
    featuredImage: "",
    description: "",
  });

  // Delete Confirmation Modal
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);

  // Bulk Import Modal
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPreview, setImportPreview] = useState<ImportPreviewData | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchProducts = async () => {
    try {
      const res = await fetch("/api/admin/products");
      const data = await res.json();
      if (data.products) setProducts(data.products);
    } catch (err) {
      console.error("Error fetching products:", err);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4000);
  };

  // Create single product
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.sku.trim() || !createForm.name.trim() || !createForm.price) {
      showToast("SKU, Nombre y Precio son obligatorios.", "error");
      return;
    }

    setIsSaving(true);
    try {
      const extraImagesArr = createForm.extraImages
        .split(/[|\n,]/)
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...createForm,
          price: Number(createForm.price),
          compareAtPrice: createForm.compareAtPrice ? Number(createForm.compareAtPrice) : undefined,
          images: extraImagesArr,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "No se pudo subir el producto.", "error");
        return;
      }

      showToast(`Producto ${data.product.sku} subido al catálogo.`);
      setIsCreateOpen(false);
      setCreateForm({
        sku: "",
        name: "",
        subtitle: "",
        price: "",
        compareAtPrice: "",
        leatherType: "Piel de res 100% genuina",
        color: "",
        gender: "hombre",
        collectionId: "sinaloa",
        construction: "Goodyear Welt Tradicional",
        status: "active",
        featuredImage: "",
        extraImages: "",
        description: "",
      });
      fetchProducts();
    } catch {
      showToast("Error de conexión al crear producto.", "error");
    } finally {
      setIsSaving(false);
    }
  };

  // Open Edit Modal
  const handleEditClick = (p: Product) => {
    setEditingProduct(p);
    setEditForm({
      name: p.name,
      subtitle: p.subtitle || "",
      price: p.price,
      compareAtPrice: p.compareAtPrice ? String(p.compareAtPrice) : "",
      leatherType: p.leatherType || "",
      color: p.color || "",
      gender: p.gender || "hombre",
      collectionId: p.collectionId || "sinaloa",
      status: p.status || "active",
      featuredImage: p.featuredImage || "",
      description: p.description || "",
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setIsSaving(true);
    try {
      const res = await fetch("/api/admin/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingProduct.id,
          name: editForm.name,
          subtitle: editForm.subtitle,
          price: Number(editForm.price),
          compareAtPrice: editForm.compareAtPrice ? Number(editForm.compareAtPrice) : undefined,
          leatherType: editForm.leatherType,
          color: editForm.color,
          gender: editForm.gender,
          category: editForm.gender,
          collectionId: editForm.collectionId,
          status: editForm.status,
          featuredImage: editForm.featuredImage || editingProduct.featuredImage,
          description: editForm.description,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "Error al actualizar producto.", "error");
        return;
      }

      showToast(`Producto ${editingProduct.sku} actualizado exitosamente.`);
      setEditingProduct(null);
      fetchProducts();
    } catch {
      showToast("Error de red al actualizar producto.", "error");
    } finally {
      setIsSaving(false);
    }
  };

  // Quick toggle active / draft (subir / bajar de tienda)
  const handleToggleProductStatus = async (p: Product) => {
    const nextStatus: Product["status"] = p.status === "active" ? "draft" : "active";
    try {
      const res = await fetch("/api/admin/products", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: p.id, status: nextStatus }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(
          nextStatus === "active"
            ? `${p.sku} publicado y visible en tienda.`
            : `${p.sku} bajado de la tienda (oculto en borrador).`
        );
        fetchProducts();
      }
    } catch {
      showToast("Error al cambiar el estado del producto.", "error");
    }
  };

  // Permanent delete
  const handleConfirmDelete = async () => {
    if (!productToDelete) return;
    setIsSaving(true);
    try {
      const res = await fetch(`/api/admin/products?id=${encodeURIComponent(productToDelete.id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "No se pudo eliminar el producto.", "error");
        return;
      }
      showToast(`Producto ${productToDelete.sku} eliminado del catálogo.`);
      setProductToDelete(null);
      fetchProducts();
    } catch {
      showToast("Error de red al eliminar producto.", "error");
    } finally {
      setIsSaving(false);
    }
  };

  // Download Excel Template or Current Catalog
  const handleDownloadExcel = (mode: "template" | "export") => {
    window.location.href = `/api/admin/products/template?mode=${mode}`;
  };

  // Handle file selection -> automatic dry-run preview
  const handleFileChange = async (file: File | null) => {
    setImportFile(file);
    setImportPreview(null);
    if (!file) return;

    setIsImporting(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/admin/products/import?dryRun=true", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        showToast(data.error || "Error al leer el archivo.", "error");
        setImportFile(null);
        return;
      }

      setImportPreview(data);
    } catch {
      showToast("Error al analizar el archivo Excel/CSV.", "error");
      setImportFile(null);
    } finally {
      setIsImporting(false);
    }
  };

  // Execute actual import
  const handleConfirmImport = async () => {
    if (!importFile) return;
    setIsImporting(true);
    try {
      const formData = new FormData();
      formData.append("file", importFile);

      const res = await fetch("/api/admin/products/import", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        showToast(data.error || "Error al importar productos.", "error");
        return;
      }

      showToast(
        `Importación completada: ${data.created} creados, ${data.updated} actualizados.`
      );
      setIsImportModalOpen(false);
      setImportFile(null);
      setImportPreview(null);
      fetchProducts();
    } catch {
      showToast("Error de conexión al importar catálogo.", "error");
    } finally {
      setIsImporting(false);
    }
  };

  const filtered = products.filter((p) => {
    const matchQuery =
      !query ||
      p.name.toLowerCase().includes(query.toLowerCase()) ||
      p.sku.toLowerCase().includes(query.toLowerCase()) ||
      (p.leatherType || "").toLowerCase().includes(query.toLowerCase());

    const matchCat =
      selectedCategory === "all" ||
      p.gender === selectedCategory ||
      p.collectionId === selectedCategory;

    const matchStatus =
      statusFilter === "all" ||
      (statusFilter === "active" && p.status === "active") ||
      (statusFilter === "draft" && p.status !== "active");

    return matchQuery && matchCat && matchStatus;
  });

  const activeCount = products.filter((p) => p.status === "active").length;
  const hiddenCount = products.length - activeCount;

  return (
    <div className="space-y-8 font-[SpaceGrotesk] text-[#605246]">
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
              Catálogo & Precios Oficiales
            </span>
          </div>
          <h1 className="font-archivo text-2xl sm:text-3xl text-[#605246] uppercase tracking-wide">
            PRODUCTOS OFICIALES
          </h1>
          <p className="text-xs text-[#849AAD] mt-1">
            {products.length} modelos totales · <strong className="text-emerald-700">{activeCount} publicados</strong> ·{" "}
            <strong className="text-amber-700">{hiddenCount} ocultos/baja</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => handleDownloadExcel("template")}
            className="flex items-center gap-2 px-3.5 py-2.5 bg-white border border-[#B1C7D4] hover:bg-[#F4F7F9] text-xs font-bold uppercase tracking-wider text-[#605246] transition-colors shadow-xs"
            title="Descargar plantilla Excel con columnas oficiales"
          >
            <Download size={14} className="text-[#5E1C23]" />
            <span>Bajar Layout</span>
          </button>

          <button
            onClick={() => handleDownloadExcel("export")}
            className="flex items-center gap-2 px-3.5 py-2.5 bg-white border border-[#B1C7D4] hover:bg-[#F4F7F9] text-xs font-bold uppercase tracking-wider text-[#605246] transition-colors shadow-xs"
            title="Descargar todos los productos actuales en Excel"
          >
            <FileDown size={14} className="text-[#5E1C23]" />
            <span>Exportar Catálogo</span>
          </button>

          <button
            onClick={() => {
              setImportFile(null);
              setImportPreview(null);
              setIsImportModalOpen(true);
            }}
            className="flex items-center gap-2 px-3.5 py-2.5 bg-white border border-[#5E1C23] hover:bg-[#5E1C23]/5 text-xs font-bold uppercase tracking-wider text-[#5E1C23] transition-colors shadow-xs"
          >
            <Upload size={14} />
            <span>Importar Masivo</span>
          </button>

          <button
            onClick={() => setIsCreateOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#5E1C23] hover:bg-[#47151a] text-white text-xs font-bold uppercase tracking-wider transition-colors shadow-sm"
          >
            <Plus size={15} />
            <span>Subir Producto</span>
          </button>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative flex-1 min-w-[240px]">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#849AAD]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por SKU, nombre del modelo, tipo de piel..."
            className="w-full bg-white border border-[#B1C7D4] pl-10 pr-4 py-2.5 text-xs text-[#605246] placeholder-[#849AAD] focus:outline-none focus:border-[#5E1C23] shadow-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {["all", "hombre", "mujer"].map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider border transition-colors ${
                selectedCategory === cat
                  ? "bg-[#5E1C23] border-[#5E1C23] text-white shadow-xs"
                  : "bg-white border-[#B1C7D4] text-[#605246] hover:bg-[#F4F7F9]"
              }`}
            >
              {cat === "all" ? "Todos" : cat}
            </button>
          ))}

          <div className="h-5 w-px bg-[#B1C7D4]/60 mx-1 hidden sm:block" />

          {(
            [
              { id: "all", label: "Estado: Todos" },
              { id: "active", label: "Publicados" },
              { id: "draft", label: "Ocultos / Baja" },
            ] as const
          ).map((st) => (
            <button
              key={st.id}
              onClick={() => setStatusFilter(st.id)}
              className={`px-3 py-1.5 text-xs font-bold uppercase tracking-wider border transition-colors ${
                statusFilter === st.id
                  ? "bg-[#605246] border-[#605246] text-white shadow-xs"
                  : "bg-white border-[#B1C7D4] text-[#605246] hover:bg-[#F4F7F9]"
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white border border-[#B1C7D4]/60 overflow-x-auto shadow-xs rounded">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F4F7F9] border-b border-[#B1C7D4]/40 text-[#849AAD] uppercase tracking-wider text-[10px] font-bold">
            <tr>
              <th className="p-4">Foto</th>
              <th className="p-4">SKU / Modelo</th>
              <th className="p-4">Piel & Construcción</th>
              <th className="p-4">Precio (MXN)</th>
              <th className="p-4">Estado</th>
              <th className="p-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#B1C7D4]/20 text-[#605246]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-10 text-center text-xs text-[#849AAD]">
                  No se encontraron productos con los filtros actuales.
                </td>
              </tr>
            ) : (
              filtered.map((p) => (
                <tr key={p.id || p.sku} className="hover:bg-[#F4F7F9]/60 transition-colors">
                  <td className="p-4">
                    <div className="relative w-12 h-14 bg-white border border-[#B1C7D4]/40 p-1 flex items-center justify-center">
                      <Image
                        src={p.featuredImage || "/campaigns/hero-boots.jpg"}
                        alt={p.name}
                        fill
                        sizes="48px"
                        className="object-contain p-1"
                      />
                    </div>
                  </td>
                  <td className="p-4">
                    <span className="font-mono text-[#5E1C23] text-[11px] block font-bold">
                      {p.sku}
                    </span>
                    <span className="font-archivo text-sm text-[#605246] uppercase">{p.name}</span>
                    <span className="block text-[10px] text-[#849AAD] uppercase mt-0.5">
                      {p.gender} · {p.collectionId}
                    </span>
                  </td>
                  <td className="p-4">
                    <span className="block text-[#605246] font-bold">{p.leatherType}</span>
                    <span className="text-[10px] text-[#849AAD]">
                      {p.construction || "Goodyear Welt 360°"} · {p.color}
                    </span>
                  </td>
                  <td className="p-4">
                    <span className="font-archivo text-base text-[#5E1C23] font-bold block">
                      ${p.price.toLocaleString("es-MX")}
                    </span>
                    {p.compareAtPrice && (
                      <span className="text-[10px] text-[#849AAD] line-through">
                        ${p.compareAtPrice.toLocaleString("es-MX")}
                      </span>
                    )}
                  </td>
                  <td className="p-4">
                    <span
                      className={`inline-block px-2.5 py-0.5 text-[9px] uppercase tracking-wider font-bold rounded-sm ${
                        p.status === "active"
                          ? "bg-emerald-50 text-emerald-800 border border-emerald-500/30"
                          : "bg-amber-50 text-amber-800 border border-amber-500/30"
                      }`}
                    >
                      {p.status === "active" ? "Publicado" : p.status === "archived" ? "Archivado" : "Baja / Oculto"}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => handleToggleProductStatus(p)}
                        className={`px-2.5 py-1.5 border text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 transition-colors shadow-2xs ${
                          p.status === "active"
                            ? "bg-amber-50 hover:bg-amber-100 border-amber-300 text-amber-900"
                            : "bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-900"
                        }`}
                        title={
                          p.status === "active"
                            ? "Bajar de la tienda (ocultar sin eliminar)"
                            : "Publicar en la tienda"
                        }
                      >
                        {p.status === "active" ? <EyeOff size={12} /> : <Eye size={12} />}
                        <span>{p.status === "active" ? "Bajar" : "Publicar"}</span>
                      </button>

                      <button
                        onClick={() => handleEditClick(p)}
                        className="p-2 bg-white hover:bg-[#F4F7F9] text-[#605246] hover:text-[#5E1C23] border border-[#B1C7D4] transition-colors shadow-2xs"
                        title="Editar producto"
                      >
                        <Edit3 size={13} />
                      </button>

                      <button
                        onClick={() => setProductToDelete(p)}
                        className="p-2 bg-white hover:bg-red-50 text-red-600 hover:text-red-700 border border-red-200 transition-colors shadow-2xs"
                        title="Eliminar permanentemente del catálogo"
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

      {/* MODAL: SUBIR NUEVO PRODUCTO */}
      {isCreateOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#B1C7D4] w-full max-w-2xl p-6 space-y-5 shadow-2xl my-8">
            <div className="flex justify-between items-center border-b border-[#B1C7D4]/40 pb-3">
              <div className="flex items-center gap-2">
                <Plus size={18} className="text-[#5E1C23]" />
                <h3 className="font-archivo text-lg text-[#605246] uppercase">
                  Subir Nuevo Producto al Catálogo
                </h3>
              </div>
              <button onClick={() => setIsCreateOpen(false)} className="text-[#849AAD] hover:text-[#605246]">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">SKU *</label>
                  <input
                    type="text"
                    required
                    placeholder="BW-SIN-RES-NEG"
                    value={createForm.sku}
                    onChange={(e) => setCreateForm({ ...createForm, sku: e.target.value.toUpperCase() })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 font-mono focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block uppercase font-bold tracking-wider mb-1">Nombre del Modelo *</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Bota Sinaloa Res Negro"
                    value={createForm.name}
                    onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Precio MXN *</label>
                  <input
                    type="number"
                    required
                    min={0}
                    placeholder="3499"
                    value={createForm.price}
                    onChange={(e) => setCreateForm({ ...createForm, price: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 font-mono focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Precio Anterior</label>
                  <input
                    type="number"
                    min={0}
                    placeholder="Opcional"
                    value={createForm.compareAtPrice}
                    onChange={(e) => setCreateForm({ ...createForm, compareAtPrice: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 font-mono focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Estado</label>
                  <select
                    value={createForm.status}
                    onChange={(e) => setCreateForm({ ...createForm, status: e.target.value as Product["status"] })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 focus:outline-none focus:border-[#5E1C23]"
                  >
                    <option value="active">Publicado (Activo)</option>
                    <option value="draft">Borrador (Oculto)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Tipo de Piel</label>
                  <input
                    type="text"
                    value={createForm.leatherType}
                    onChange={(e) => setCreateForm({ ...createForm, leatherType: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Color</label>
                  <input
                    type="text"
                    placeholder="Ej. Arena, Negro, Coñac"
                    value={createForm.color}
                    onChange={(e) => setCreateForm({ ...createForm, color: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Género</label>
                  <select
                    value={createForm.gender}
                    onChange={(e) => setCreateForm({ ...createForm, gender: e.target.value as Product["gender"] })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 focus:outline-none focus:border-[#5E1C23]"
                  >
                    <option value="hombre">Hombre</option>
                    <option value="mujer">Mujer</option>
                    <option value="unisex">Unisex</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Colección</label>
                  <input
                    type="text"
                    value={createForm.collectionId}
                    onChange={(e) => setCreateForm({ ...createForm, collectionId: e.target.value })}
                    placeholder="sinaloa"
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">URL / Ruta Imagen Principal</label>
                  <input
                    type="text"
                    placeholder="/products/catalogo/..."
                    value={createForm.featuredImage}
                    onChange={(e) => setCreateForm({ ...createForm, featuredImage: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 font-mono focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
              </div>

              <div>
                <label className="block uppercase font-bold tracking-wider mb-1">
                  Imágenes Adicionales para Visor 360° (opcional, separadas por | o salto de línea)
                </label>
                <textarea
                  rows={2}
                  placeholder="/products/catalogo/modelo/foto2.jpg | /products/catalogo/modelo/foto3.jpg"
                  value={createForm.extraImages}
                  onChange={(e) => setCreateForm({ ...createForm, extraImages: e.target.value })}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 font-mono focus:outline-none focus:border-[#5E1C23]"
                />
              </div>

              <div>
                <label className="block uppercase font-bold tracking-wider mb-1">Descripción</label>
                <textarea
                  rows={2}
                  placeholder="Descripción del modelo, materiales y acabado artesanal..."
                  value={createForm.description}
                  onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 focus:outline-none focus:border-[#5E1C23]"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-[#B1C7D4]/40">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2 border border-[#B1C7D4] text-xs text-[#605246] font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider transition-colors shadow-sm"
                >
                  {isSaving ? "Subiendo..." : "Subir Producto"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDITAR PRODUCTO */}
      {editingProduct && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#B1C7D4] w-full max-w-xl p-6 space-y-5 shadow-2xl my-8">
            <div className="flex justify-between items-center border-b border-[#B1C7D4]/40 pb-3">
              <div>
                <span className="text-[10px] font-mono text-[#5E1C23] font-bold">{editingProduct.sku}</span>
                <h3 className="font-archivo text-lg text-[#605246] uppercase">Editar Producto</h3>
              </div>
              <button onClick={() => setEditingProduct(null)} className="text-[#849AAD] hover:text-[#605246]">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4 text-xs">
              <div>
                <label className="block uppercase font-bold tracking-wider mb-1">Nombre del Modelo</label>
                <input
                  type="text"
                  required
                  value={editForm.name}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 focus:outline-none focus:border-[#5E1C23]"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Precio MXN</label>
                  <input
                    type="number"
                    required
                    value={editForm.price}
                    onChange={(e) => setEditForm({ ...editForm, price: Number(e.target.value) })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 font-mono text-sm focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Precio Anterior</label>
                  <input
                    type="number"
                    value={editForm.compareAtPrice}
                    onChange={(e) => setEditForm({ ...editForm, compareAtPrice: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 font-mono text-sm focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Estado en Tienda</label>
                  <select
                    value={editForm.status}
                    onChange={(e) => setEditForm({ ...editForm, status: e.target.value as Product["status"] })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 focus:outline-none focus:border-[#5E1C23]"
                  >
                    <option value="active">Publicado (Activo)</option>
                    <option value="draft">Baja / Borrador (Oculto)</option>
                    <option value="archived">Archivado</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Tipo de Piel</label>
                  <input
                    type="text"
                    value={editForm.leatherType}
                    onChange={(e) => setEditForm({ ...editForm, leatherType: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Color</label>
                  <input
                    type="text"
                    value={editForm.color}
                    onChange={(e) => setEditForm({ ...editForm, color: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Género</label>
                  <select
                    value={editForm.gender}
                    onChange={(e) => setEditForm({ ...editForm, gender: e.target.value as Product["gender"] })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 focus:outline-none focus:border-[#5E1C23]"
                  >
                    <option value="hombre">Hombre</option>
                    <option value="mujer">Mujer</option>
                    <option value="unisex">Unisex</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block uppercase font-bold tracking-wider mb-1">Imagen Principal (URL / Ruta)</label>
                <input
                  type="text"
                  value={editForm.featuredImage}
                  onChange={(e) => setEditForm({ ...editForm, featuredImage: e.target.value })}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 font-mono focus:outline-none focus:border-[#5E1C23]"
                />
              </div>

              <div>
                <label className="block uppercase font-bold tracking-wider mb-1">Descripción</label>
                <textarea
                  rows={2}
                  value={editForm.description}
                  onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 focus:outline-none focus:border-[#5E1C23]"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-[#B1C7D4]/40">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="px-4 py-2 border border-[#B1C7D4] text-xs text-[#605246] font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider transition-colors shadow-sm"
                >
                  {isSaving ? "Guardando..." : "Guardar Cambios"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: IMPORTACIÓN MASIVA EXCEL / CSV */}
      {isImportModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#B1C7D4] w-full max-w-3xl p-6 space-y-5 shadow-2xl my-8">
            <div className="flex justify-between items-center border-b border-[#B1C7D4]/40 pb-3">
              <div className="flex items-center gap-2">
                <FileSpreadsheet className="text-[#5E1C23]" size={20} />
                <div>
                  <h3 className="font-archivo text-lg text-[#605246] uppercase">
                    Importación Masiva de Productos (Excel / CSV)
                  </h3>
                  <p className="text-[11px] text-[#849AAD]">
                    Descarga el layout oficial, llena tus productos y súbelo aquí mismo.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsImportModalOpen(false)}
                className="text-[#849AAD] hover:text-[#605246]"
              >
                <X size={18} />
              </button>
            </div>

            {/* Step 1: Download layout */}
            <div className="p-4 bg-[#F4F7F9] border border-[#B1C7D4]/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs">
                <p className="font-bold text-[#605246] uppercase tracking-wider">
                  Paso 1 · Descargar Layout Oficial
                </p>
                <p className="text-[11px] text-[#849AAD] mt-0.5">
                  Si el SKU ya existe se <strong>actualiza</strong> (sin perder fotos si dejas la columna vacía); si el SKU es nuevo se <strong>crea</strong>.
                </p>
              </div>
              <div className="flex items-center gap-2 flex-shrink-0">
                <button
                  type="button"
                  onClick={() => handleDownloadExcel("template")}
                  className="px-3 py-2 bg-white hover:bg-[#5E1C23] hover:text-white border border-[#5E1C23] text-[#5E1C23] text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors"
                >
                  <Download size={13} />
                  <span>Layout Vacío (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadExcel("export")}
                  className="px-3 py-2 bg-white hover:bg-[#F4F7F9] border border-[#B1C7D4] text-[#605246] text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors"
                >
                  <FileDown size={13} />
                  <span>Catálogo Actual</span>
                </button>
              </div>
            </div>

            {/* Step 2: File Picker */}
            <div>
              <p className="font-bold text-xs text-[#605246] uppercase tracking-wider mb-2">
                Paso 2 · Seleccionar Archivo (.xlsx, .xls o .csv)
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={(e) => handleFileChange(e.target.files?.[0] || null)}
                className="hidden"
              />
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0] || null;
                  if (f) handleFileChange(f);
                }}
                className="border-2 border-dashed border-[#B1C7D4] hover:border-[#5E1C23] bg-[#F8FAFB] p-6 text-center cursor-pointer transition-colors"
              >
                <Upload size={24} className="mx-auto text-[#5E1C23] mb-2" />
                {importFile ? (
                  <div>
                    <p className="text-xs font-bold text-[#605246]">{importFile.name}</p>
                    <p className="text-[11px] text-[#849AAD] mt-0.5">
                      {(importFile.size / 1024).toFixed(1)} KB · Haz clic para cambiar de archivo
                    </p>
                  </div>
                ) : (
                  <div>
                    <p className="text-xs font-bold text-[#605246]">
                      Haz clic para elegir tu archivo o arrástralo aquí
                    </p>
                    <p className="text-[11px] text-[#849AAD] mt-1">
                      Formatos soportados: Excel (.xlsx, .xls) y CSV (.csv)
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Step 3: Dry Run Preview */}
            {isImporting && !importPreview && (
              <div className="p-4 text-center text-xs text-[#849AAD]">
                Analizando archivo y validando SKUs...
              </div>
            )}

            {importPreview && (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-3 text-center text-xs">
                  <div className="p-3 bg-emerald-50 border border-emerald-200">
                    <span className="block text-lg font-archivo text-emerald-700 font-bold">
                      {importPreview.toCreate}
                    </span>
                    <span className="text-[10px] uppercase font-bold text-emerald-800">
                      Productos Nuevos
                    </span>
                  </div>
                  <div className="p-3 bg-blue-50 border border-blue-200">
                    <span className="block text-lg font-archivo text-blue-700 font-bold">
                      {importPreview.toUpdate}
                    </span>
                    <span className="text-[10px] uppercase font-bold text-blue-800">
                      A Actualizar (SKU)
                    </span>
                  </div>
                  <div className="p-3 bg-red-50 border border-red-200">
                    <span className="block text-lg font-archivo text-red-700 font-bold">
                      {importPreview.errorCount}
                    </span>
                    <span className="text-[10px] uppercase font-bold text-red-800">
                      Filas con Error
                    </span>
                  </div>
                </div>

                <div className="max-h-56 overflow-y-auto border border-[#B1C7D4]/60">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-[#F4F7F9] text-[#849AAD] uppercase text-[9px] font-bold sticky top-0">
                      <tr>
                        <th className="p-2">Fila</th>
                        <th className="p-2">SKU</th>
                        <th className="p-2">Nombre</th>
                        <th className="p-2">Precio</th>
                        <th className="p-2">Acción</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#B1C7D4]/30">
                      {importPreview.preview.map((r) => (
                        <tr key={`${r.row}-${r.sku}`}>
                          <td className="p-2 font-mono text-[#849AAD]">{r.row}</td>
                          <td className="p-2 font-mono font-bold text-[#5E1C23]">{r.sku}</td>
                          <td className="p-2">{r.name}</td>
                          <td className="p-2 font-mono">
                            {r.price !== undefined ? `$${r.price.toLocaleString("es-MX")}` : "—"}
                          </td>
                          <td className="p-2">
                            {r.action === "create" && (
                              <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold uppercase">
                                Nuevo
                              </span>
                            )}
                            {r.action === "update" && (
                              <span className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 text-[9px] font-bold uppercase">
                                Actualizar
                              </span>
                            )}
                            {r.action === "error" && (
                              <span className="text-red-600 font-bold">{r.error}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-3 border-t border-[#B1C7D4]/40">
              <button
                type="button"
                onClick={() => setIsImportModalOpen(false)}
                className="px-4 py-2 border border-[#B1C7D4] text-xs text-[#605246] font-bold"
              >
                Cerrar
              </button>
              <button
                type="button"
                disabled={!importPreview || (importPreview.toCreate === 0 && importPreview.toUpdate === 0) || isImporting}
                onClick={handleConfirmImport}
                className="px-5 py-2 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider transition-colors shadow-sm inline-flex items-center gap-2"
              >
                <Upload size={14} />
                <span>
                  {isImporting
                    ? "Importando..."
                    : importPreview
                    ? `Importar ${importPreview.toCreate + importPreview.toUpdate} Producto(s)`
                    : "Confirmar Importación"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: CONFIRMAR ELIMINACIÓN DE PRODUCTO */}
      {productToDelete && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-red-300 w-full max-w-md p-6 space-y-5 shadow-2xl">
            <div className="flex items-center gap-3 text-red-600">
              <ShieldAlert size={24} />
              <h3 className="font-archivo text-base uppercase text-[#605246]">
                Eliminar Producto del Catálogo
              </h3>
            </div>

            <p className="text-xs text-[#605246] leading-relaxed">
              ¿Deseas eliminar permanentemente{" "}
              <strong className="text-red-700">
                {productToDelete.name} ({productToDelete.sku})
              </strong>
              ? Si solo deseas ocultarlo temporalmente de la tienda, usa el botón{" "}
              <strong>Bajar</strong>.
            </p>

            <div className="pt-3 flex justify-end gap-3 border-t border-[#B1C7D4]/40 text-xs">
              <button
                type="button"
                onClick={() => setProductToDelete(null)}
                className="px-4 py-2 bg-white border border-[#B1C7D4] hover:bg-[#F8FAFB] text-[#605246] font-bold uppercase text-[11px]"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold uppercase text-[11px] shadow-sm inline-flex items-center gap-1.5"
              >
                <Trash2 size={13} />
                <span>{isSaving ? "Eliminando..." : "Sí, Eliminar"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
