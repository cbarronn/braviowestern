"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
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
  FolderOpen,
  Percent,
  Boxes,
  Ban,
  ImagePlus,
} from "lucide-react";
import { Product } from "@/lib/types";
import { CruzDeHierro } from "@/components/ui/BravioLogo";
import MediaExplorerModal from "@/components/admin/MediaExplorerModal";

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

type BulkPriceMode =
  | "percent_increase"
  | "percent_decrease"
  | "fixed_increase"
  | "fixed_decrease"
  | "set_exact";

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [leatherFilter, setLeatherFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "draft" | "out_of_stock">("all");
  const [showAllProducts, setShowAllProducts] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  // File input refs for "Examinar"
  const createMainImgRef = useRef<HTMLInputElement>(null);
  const createExtraImgsRef = useRef<HTMLInputElement>(null);
  const editMainImgRef = useRef<HTMLInputElement>(null);
  const editExtraImgsRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
    extraImages: [] as string[],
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
    extraImages: [] as string[],
    description: "",
  });

  // Delete Confirmation Modal
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);

  // Bulk Import Modal
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importPreview, setImportPreview] = useState<ImportPreviewData | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  // Bulk Price Modal
  const [isBulkPriceOpen, setIsBulkPriceOpen] = useState(false);
  const [bulkPriceForm, setBulkPriceForm] = useState({
    scope: "all" as "all" | "selected" | "gender" | "collection",
    gender: "hombre",
    collectionId: "sinaloa",
    mode: "percent_increase" as BulkPriceMode,
    value: "10",
    saveCompareAt: true,
    rounding: "none" as "none" | "nearest_10" | "end_99",
  });

  // Stock by Size Modal (Linked to Inventory & Kárdex)
  const [stockModalProduct, setStockModalProduct] = useState<Product | null>(null);
  const [stockSizesMap, setStockSizesMap] = useState<Record<string, number>>({});
  const [stockKardexType, setStockKardexType] = useState<
    "produccion" | "devolucion" | "ajuste_positivo" | "ajuste_negativo" | "baja_agotado"
  >("ajuste_positivo");
  const [stockKardexRef, setStockKardexRef] = useState("");
  const [stockKardexNotes, setStockKardexNotes] = useState("");

  // Media Explorer Modal
  const [explorerState, setExplorerState] = useState<{
    isOpen: boolean;
    mode: "single" | "multiple" | "browse";
    target: "browse" | "create_main" | "create_extra" | "edit_main" | "edit_extra";
    title: string;
  }>({
    isOpen: false,
    mode: "browse",
    target: "browse",
    title: "Explorador de Imágenes del Catálogo",
  });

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

  const getProductTotalStock = (p: Product) =>
    (p.variants || []).reduce((acc, v) => acc + Math.max(0, Number(v.stock) || 0), 0);

  // Upload images via "Examinar"
  const uploadImages = async (files: FileList | null): Promise<string[]> => {
    if (!files || files.length === 0) return [];
    setIsUploadingImage(true);
    try {
      const formData = new FormData();
      Array.from(files).forEach((f) => formData.append("files", f));
      const res = await fetch("/api/admin/products/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "Error al subir la(s) imagen(es).", "error");
        return [];
      }
      showToast(`${data.urls.length} imagen(es) cargada(s) correctamente.`);
      return data.urls as string[];
    } catch {
      showToast("Error de conexión al subir imagen.", "error");
      return [];
    } finally {
      setIsUploadingImage(false);
    }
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
      const res = await fetch("/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...createForm,
          price: Number(createForm.price),
          compareAtPrice: createForm.compareAtPrice ? Number(createForm.compareAtPrice) : undefined,
          images: createForm.extraImages,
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
        extraImages: [],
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
    const extras = (p.images || []).filter((img) => img !== p.featuredImage);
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
      extraImages: extras,
      description: p.description || "",
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    setIsSaving(true);
    try {
      const mainImg = editForm.featuredImage.trim() || editingProduct.featuredImage;
      const mergedImages = Array.from(new Set([mainImg, ...editForm.extraImages].filter(Boolean)));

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
          featuredImage: mainImg,
          images: mergedImages,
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

  // Quick toggle active / draft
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

  // Open Stock by Size Modal
  const openStockModal = (p: Product) => {
    setStockModalProduct(p);
    const defaultSizes =
      p.gender === "mujer"
        ? ["22 MX", "22.5 MX", "23 MX", "23.5 MX", "24 MX", "24.5 MX", "25 MX", "25.5 MX", "26 MX"]
        : ["25 MX", "25.5 MX", "26 MX", "26.5 MX", "27 MX", "27.5 MX", "28 MX", "28.5 MX", "29 MX", "30 MX"];

    const map: Record<string, number> = {};
    if (p.variants && p.variants.length > 0) {
      p.variants.forEach((v) => {
        map[v.size] = Math.max(0, Number(v.stock) || 0);
      });
    } else {
      defaultSizes.forEach((sz) => {
        map[sz] = 0;
      });
    }
    setStockSizesMap(map);
    setStockKardexType("ajuste_positivo");
    setStockKardexRef("");
    setStockKardexNotes("");
  };

  const handleSaveStockBySize = async () => {
    if (!stockModalProduct) return;
    if (!stockKardexNotes.trim()) {
      showToast("Documenta el motivo del ajuste para registrarlo en el Kárdex.", "error");
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/admin/inventory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku: stockModalProduct.sku,
          sizesMap: stockSizesMap,
          type: stockKardexType,
          reference: stockKardexRef.trim() || undefined,
          notes: stockKardexNotes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "Error al guardar existencias.", "error");
        return;
      }
      const total = Object.values(stockSizesMap).reduce((a, b) => a + Math.max(0, b), 0);
      showToast(
        total === 0
          ? `${stockModalProduct.sku} marcado SIN EXISTENCIA y registrado en Kárdex.`
          : `Inventario de ${stockModalProduct.sku} actualizado (${total} pares) y documentado en Kárdex.`
      );
      setStockModalProduct(null);
      fetchProducts();
    } catch {
      showToast("Error de conexión al actualizar inventario.", "error");
    } finally {
      setIsSaving(false);
    }
  };

  // Bulk Price Preview Calculation
  const computePreviewPrice = (oldPrice: number) => {
    const val = Number(bulkPriceForm.value) || 0;
    let next = oldPrice;
    switch (bulkPriceForm.mode) {
      case "percent_increase":
        next = oldPrice * (1 + val / 100);
        break;
      case "percent_decrease":
        next = oldPrice * (1 - val / 100);
        break;
      case "fixed_increase":
        next = oldPrice + val;
        break;
      case "fixed_decrease":
        next = oldPrice - val;
        break;
      case "set_exact":
        next = val;
        break;
    }
    next = Math.max(1, Math.round(next));
    if (bulkPriceForm.rounding === "nearest_10") {
      next = Math.max(10, Math.round(next / 10) * 10);
    } else if (bulkPriceForm.rounding === "end_99") {
      next = Math.max(99, Math.floor(next / 100) * 100 + 99);
    }
    return next;
  };

  const bulkPriceTargets = products.filter((p) => {
    if (bulkPriceForm.scope === "selected") return selectedIds.includes(p.id);
    if (bulkPriceForm.scope === "gender") return p.gender === bulkPriceForm.gender;
    if (bulkPriceForm.scope === "collection") {
      return p.collectionId.toLowerCase() === bulkPriceForm.collectionId.toLowerCase();
    }
    return true;
  });

  const handleApplyBulkPrice = async () => {
    if (bulkPriceTargets.length === 0) {
      showToast("No hay productos que coincidan con el alcance seleccionado.", "error");
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch("/api/admin/products/bulk-price", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...bulkPriceForm,
          ids: selectedIds,
          value: Number(bulkPriceForm.value),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || "Error al aplicar cambio de precios.", "error");
        return;
      }
      showToast(`Precios actualizados en ${data.updatedCount} producto(s).`);
      setIsBulkPriceOpen(false);
      fetchProducts();
    } catch {
      showToast("Error de conexión al actualizar precios.", "error");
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

  const leatherOptions = Array.from(
    new Set(products.map((p) => p.leatherType).filter(Boolean))
  ).sort();

  const hasCatalogFilter =
    query.trim().length > 0 ||
    selectedCategory !== "all" ||
    leatherFilter !== "all" ||
    statusFilter !== "all";

  const filtered = products.filter((p) => {
    const q = query.trim().toLowerCase();
    const matchQuery =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      (p.leatherType || "").toLowerCase().includes(q) ||
      (p.color || "").toLowerCase().includes(q) ||
      (p.collectionId || "").toLowerCase().includes(q);

    const matchCat =
      selectedCategory === "all" ||
      p.gender === selectedCategory ||
      p.collectionId === selectedCategory;

    const matchLeather = leatherFilter === "all" || (p.leatherType || "") === leatherFilter;

    const totalStock = getProductTotalStock(p);
    const matchStatus =
      statusFilter === "all" ||
      (statusFilter === "active" && p.status === "active") ||
      (statusFilter === "draft" && p.status !== "active") ||
      (statusFilter === "out_of_stock" && totalStock === 0);

    return matchQuery && matchCat && matchLeather && matchStatus;
  });

  const PRODUCTS_PAGE_SIZE = 10;
  const totalProductPages = Math.max(1, Math.ceil(filtered.length / PRODUCTS_PAGE_SIZE));
  const safeProductPage = Math.min(currentPage, totalProductPages);
  const visibleProducts =
    hasCatalogFilter || showAllProducts
      ? filtered.slice(
          (safeProductPage - 1) * PRODUCTS_PAGE_SIZE,
          safeProductPage * PRODUCTS_PAGE_SIZE
        )
      : [];

  const allFilteredSelected =
    filtered.length > 0 && filtered.every((p) => selectedIds.includes(p.id));

  const toggleSelectAll = () => {
    if (allFilteredSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filtered.map((p) => p.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const activeCount = products.filter((p) => p.status === "active").length;
  const hiddenCount = products.length - activeCount;
  const outOfStockCount = products.filter((p) => getProductTotalStock(p) === 0).length;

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
      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 border-b border-[#B1C7D4]/40 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <CruzDeHierro size={14} color="#5E1C23" />
            <span className="text-[10px] tracking-[0.2em] text-[#849AAD] uppercase font-bold">
              Catálogo, Precios & Existencias
            </span>
          </div>
          <h1 className="font-archivo text-2xl sm:text-3xl text-[#605246] uppercase tracking-wide">
            PRODUCTOS OFICIALES
          </h1>
          <p className="text-xs text-[#849AAD] mt-1">
            {products.length} modelos · <strong className="text-emerald-700">{activeCount} publicados</strong> ·{" "}
            <strong className="text-amber-700">{hiddenCount} ocultos</strong> ·{" "}
            <strong className="text-red-600">{outOfStockCount} sin existencia</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() =>
              setExplorerState({
                isOpen: true,
                mode: "browse",
                target: "browse",
                title: "Explorador de Imágenes del Servidor",
              })
            }
            className="flex items-center gap-2 px-3.5 py-2.5 bg-white border border-[#B1C7D4] hover:bg-[#F4F7F9] text-xs font-bold uppercase tracking-wider text-[#605246] transition-colors shadow-xs"
            title="Explorar carpetas donde se guardan las fotos del catálogo"
          >
            <FolderOpen size={14} className="text-[#5E1C23]" />
            <span>Explorador Fotos</span>
          </button>

          <button
            onClick={() => {
              setBulkPriceForm((prev) => ({
                ...prev,
                scope: selectedIds.length > 0 ? "selected" : "all",
              }));
              setIsBulkPriceOpen(true);
            }}
            className="flex items-center gap-2 px-3.5 py-2.5 bg-amber-50 border border-amber-300 hover:bg-amber-100 text-xs font-bold uppercase tracking-wider text-amber-900 transition-colors shadow-xs"
          >
            <Percent size={14} />
            <span>
              Precios Masivos{selectedIds.length > 0 ? ` (${selectedIds.length})` : ""}
            </span>
          </button>

          <button
            onClick={() => handleDownloadExcel("template")}
            className="flex items-center gap-2 px-3.5 py-2.5 bg-white border border-[#B1C7D4] hover:bg-[#F4F7F9] text-xs font-bold uppercase tracking-wider text-[#605246] transition-colors shadow-xs"
          >
            <Download size={14} className="text-[#5E1C23]" />
            <span>Bajar Layout</span>
          </button>

          <button
            onClick={() => handleDownloadExcel("export")}
            className="flex items-center gap-2 px-3.5 py-2.5 bg-white border border-[#B1C7D4] hover:bg-[#F4F7F9] text-xs font-bold uppercase tracking-wider text-[#605246] transition-colors shadow-xs"
          >
            <FileDown size={14} className="text-[#5E1C23]" />
            <span>Exportar</span>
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
      <div className="bg-white border border-[#B1C7D4]/60 p-4 rounded shadow-xs space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#849AAD]" />
            <input
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Teclea SKU, nombre del modelo, piel o color para buscar al instante..."
              className="w-full bg-[#F8FAFB] border border-[#B1C7D4] pl-10 pr-8 py-2.5 text-xs text-[#605246] placeholder-[#849AAD] focus:outline-none focus:bg-white focus:border-[#5E1C23]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#849AAD] hover:text-[#5E1C23]"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <select
            value={leatherFilter}
            onChange={(e) => {
              setLeatherFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="bg-[#F8FAFB] border border-[#B1C7D4] px-3 py-2.5 text-xs text-[#605246] focus:outline-none focus:border-[#5E1C23]"
          >
            <option value="all">Todas las pieles</option>
            {leatherOptions.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>

          {!hasCatalogFilter && (
            <button
              type="button"
              onClick={() => {
                setShowAllProducts((v) => !v);
                setCurrentPage(1);
              }}
              className="px-3.5 py-2.5 text-xs font-bold uppercase tracking-wider border border-[#5E1C23] text-[#5E1C23] hover:bg-[#FAF5F5] transition-colors"
            >
              {showAllProducts ? "Ocultar lista" : `Ver catálogo (${products.length})`}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {["all", "hombre", "mujer"].map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  setSelectedCategory(cat);
                  setCurrentPage(1);
                }}
                className={`px-3 py-1 text-[11px] font-bold uppercase tracking-wider border transition-colors ${
                  selectedCategory === cat
                    ? "bg-[#5E1C23] border-[#5E1C23] text-white shadow-xs"
                    : "bg-white border-[#B1C7D4] text-[#605246] hover:bg-[#F4F7F9]"
                }`}
              >
                {cat === "all" ? "Todos" : cat}
              </button>
            ))}

            <div className="h-4 w-px bg-[#B1C7D4]/60 mx-1 hidden sm:block" />

            {(
              [
                { id: "all", label: "Todos" },
                { id: "active", label: "Publicados" },
                { id: "draft", label: "Ocultos" },
                { id: "out_of_stock", label: "Sin Existencia" },
              ] as const
            ).map((st) => (
              <button
                key={st.id}
                onClick={() => {
                  setStatusFilter(st.id);
                  setCurrentPage(1);
                }}
                className={`px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider border transition-colors ${
                  statusFilter === st.id
                    ? "bg-[#605246] border-[#605246] text-white shadow-xs"
                    : "bg-white border-[#B1C7D4] text-[#605246] hover:bg-[#F4F7F9]"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          {(hasCatalogFilter || showAllProducts) && (
            <span className="text-[11px] text-[#849AAD] font-mono">
              Mostrando {visibleProducts.length} de {filtered.length} modelos · Pág. {safeProductPage}/{totalProductPages}
            </span>
          )}
        </div>
      </div>

      {/* Products Table */}
      <div className="bg-white border border-[#B1C7D4]/60 overflow-x-auto shadow-xs rounded">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F4F7F9] border-b border-[#B1C7D4]/40 text-[#849AAD] uppercase tracking-wider text-[10px] font-bold">
            <tr>
              <th className="p-4 w-10">
                <input
                  type="checkbox"
                  checked={allFilteredSelected}
                  onChange={toggleSelectAll}
                  className="accent-[#5E1C23] w-4 h-4 cursor-pointer"
                  title="Seleccionar todos"
                />
              </th>
              <th className="p-4">Foto</th>
              <th className="p-4">SKU / Modelo</th>
              <th className="p-4">Precio (MXN)</th>
              <th className="p-4">Existencias (Tallas)</th>
              <th className="p-4">Estado</th>
              <th className="p-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#B1C7D4]/20 text-[#605246]">
            {visibleProducts.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-10 text-center text-xs text-[#849AAD]">
                  {hasCatalogFilter
                    ? "No se encontraron modelos con los filtros actuales."
                    : `Teclea el nombre, SKU, piel o color arriba — o selecciona un filtro — para localizar modelos al instante (${products.length} modelos en catálogo).`}
                </td>
              </tr>
            ) : (
              visibleProducts.map((p) => {
                const totalStock = getProductTotalStock(p);
                const zeroSizes = (p.variants || []).filter((v) => v.stock <= 0).length;
                const totalSizes = (p.variants || []).length;

                return (
                  <tr key={p.id || p.sku} className="hover:bg-[#F4F7F9]/60 transition-colors">
                    <td className="p-4">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(p.id)}
                        onChange={() => toggleSelectOne(p.id)}
                        className="accent-[#5E1C23] w-4 h-4 cursor-pointer"
                      />
                    </td>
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
                      <span className="block text-[10px] text-[#849AAD]">
                        {p.leatherType} · {p.gender}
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
                      <button
                        onClick={() => openStockModal(p)}
                        className="text-left group"
                        title="Click para editar existencias por medida o marcar sin existencia"
                      >
                        {totalStock === 0 ? (
                          <span className="inline-block px-2 py-0.5 bg-red-50 text-red-700 border border-red-200 text-[10px] font-bold uppercase rounded-sm">
                            Sin Existencia (0)
                          </span>
                        ) : (
                          <span className="font-mono font-bold text-xs text-emerald-700 group-hover:underline block">
                            {totalStock} pares disp.
                          </span>
                        )}
                        {totalSizes > 0 && (
                          <span className="block text-[10px] text-[#849AAD] mt-0.5">
                            {zeroSizes > 0
                              ? `${zeroSizes}/${totalSizes} tallas agotadas`
                              : `${totalSizes} tallas con stock`}
                          </span>
                        )}
                      </button>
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
                          onClick={() => openStockModal(p)}
                          className="px-2.5 py-1.5 bg-[#F4F7F9] hover:bg-[#5E1C23] hover:text-white border border-[#B1C7D4] text-[#605246] text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 transition-colors"
                          title="Gestionar stock por talla o marcar sin existencia"
                        >
                          <Boxes size={12} />
                          <span>Tallas</span>
                        </button>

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
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {(hasCatalogFilter || showAllProducts) && totalProductPages > 1 && (
        <div className="flex items-center justify-between text-xs bg-white border border-[#B1C7D4]/60 px-4 py-2.5 rounded">
          <span className="text-[#849AAD] font-mono">
            Mostrando {visibleProducts.length} de {filtered.length} modelos · Página {safeProductPage} de {totalProductPages}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safeProductPage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1 border border-[#B1C7D4] bg-[#F8FAFB] hover:bg-white disabled:opacity-40 font-bold"
            >
              ← Anterior
            </button>
            <button
              type="button"
              disabled={safeProductPage >= totalProductPages}
              onClick={() => setCurrentPage((p) => Math.min(totalProductPages, p + 1))}
              className="px-3 py-1 border border-[#B1C7D4] bg-[#F8FAFB] hover:bg-white disabled:opacity-40 font-bold"
            >
              Siguiente →
            </button>
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL: EXISTENCIAS POR MEDIDA (LIGADO A INVENTARIO)
      ========================================================= */}
      {stockModalProduct && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#B1C7D4] w-full max-w-2xl p-6 space-y-5 shadow-2xl my-8">
            <div className="flex justify-between items-center border-b border-[#B1C7D4]/40 pb-3">
              <div className="flex items-center gap-2.5">
                <Boxes size={20} className="text-[#5E1C23]" />
                <div>
                  <span className="text-[10px] font-mono text-[#5E1C23] font-bold">
                    {stockModalProduct.sku}
                  </span>
                  <h3 className="font-archivo text-lg text-[#605246] uppercase">
                    Existencias por Medida · {stockModalProduct.name}
                  </h3>
                </div>
              </div>
              <button
                onClick={() => setStockModalProduct(null)}
                className="text-[#849AAD] hover:text-[#605246]"
              >
                <X size={18} />
              </button>
            </div>

            {/* Quick Bulk Size Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-[#F4F7F9] border border-[#B1C7D4]/60 text-xs">
              <span className="text-[11px] text-[#605246]">
                Al poner una talla en <strong>0</strong>, se marca <strong>Agotado</strong> en tienda al instante.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const zeroed: Record<string, number> = {};
                    Object.keys(stockSizesMap).forEach((k) => (zeroed[k] = 0));
                    setStockSizesMap(zeroed);
                  }}
                  className="px-2.5 py-1.5 bg-red-50 hover:bg-red-100 border border-red-300 text-red-700 text-[10px] font-bold uppercase inline-flex items-center gap-1"
                >
                  <Ban size={12} />
                  <span>Agotar Todo (0)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const restored: Record<string, number> = {};
                    Object.keys(stockSizesMap).forEach((k) => (restored[k] = 5));
                    setStockSizesMap(restored);
                  }}
                  className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 text-[10px] font-bold uppercase"
                >
                  Poner 5 c/u
                </button>
              </div>
            </div>

            {/* Sizes Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {Object.entries(stockSizesMap).map(([size, qty]) => {
                const isZero = qty <= 0;
                return (
                  <div
                    key={size}
                    className={`p-3 border rounded-sm space-y-2 ${
                      isZero
                        ? "bg-red-50/70 border-red-200"
                        : qty < 3
                        ? "bg-amber-50/60 border-amber-200"
                        : "bg-white border-[#B1C7D4]/60"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-xs text-[#605246]">{size}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setStockSizesMap((prev) => ({ ...prev, [size]: 0 }))
                        }
                        className="text-[9px] font-bold uppercase px-1.5 py-0.5 bg-white border border-red-200 text-red-600 hover:bg-red-600 hover:text-white transition-colors"
                        title="Marcar sin existencia en esta medida"
                      >
                        Sin stock
                      </button>
                    </div>
                    <input
                      type="number"
                      min={0}
                      value={qty}
                      onChange={(e) =>
                        setStockSizesMap((prev) => ({
                          ...prev,
                          [size]: Math.max(0, Number(e.target.value) || 0),
                        }))
                      }
                      className="w-full bg-white border border-[#B1C7D4] px-2.5 py-1.5 font-mono text-sm font-bold text-center focus:outline-none focus:border-[#5E1C23]"
                    />
                    <span className="block text-center text-[9px] uppercase font-bold text-[#849AAD]">
                      {isZero ? "Agotado en tienda" : `${qty} disponible(s)`}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Kárdex Documentation Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[#B1C7D4]/40 text-xs">
              <div>
                <label className="block uppercase font-bold tracking-wider mb-1">
                  Tipo de Movimiento (Kárdex) *
                </label>
                <select
                  value={stockKardexType}
                  onChange={(e) => setStockKardexType(e.target.value as any)}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2 focus:outline-none focus:border-[#5E1C23]"
                >
                  <option value="produccion">Entrada por Producción / Taller (+)</option>
                  <option value="devolucion">Entrada por Devolución / Cambio (+)</option>
                  <option value="ajuste_positivo">Ajuste de Inventario Positivo (+)</option>
                  <option value="ajuste_negativo">Ajuste Negativo / Merma (-)</option>
                  <option value="baja_agotado">Marcar Sin Existencia (0)</option>
                </select>
              </div>
              <div>
                <label className="block uppercase font-bold tracking-wider mb-1">
                  Referencia / Lote / Folio
                </label>
                <input
                  type="text"
                  placeholder="Ej. LOTE-045, CONTEO-DIC, PED-102"
                  value={stockKardexRef}
                  onChange={(e) => setStockKardexRef(e.target.value)}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2 font-mono focus:outline-none focus:border-[#5E1C23]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block uppercase font-bold tracking-wider mb-1">
                  Motivo / Observaciones para el Kárdex (Obligatorio) *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej. Ingreso de corrida nueva de taller / Conteo físico de bodega"
                  value={stockKardexNotes}
                  onChange={(e) => setStockKardexNotes(e.target.value)}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2 focus:outline-none focus:border-[#5E1C23]"
                />
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[#B1C7D4]/40 text-xs">
              <Link
                href="/admin/inventory"
                className="text-[11px] font-bold text-[#5E1C23] hover:underline"
              >
                Ver Libro Kárdex & Matriz Completa →
              </Link>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStockModalProduct(null)}
                  className="px-4 py-2 border border-[#B1C7D4] text-xs text-[#605246] font-bold"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleSaveStockBySize}
                  className="px-5 py-2 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider shadow-sm"
                >
                  {isSaving ? "Registrando..." : "Registrar en Kárdex"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL: CAMBIO MASIVO DE PRECIOS
      ========================================================= */}
      {isBulkPriceOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#B1C7D4] w-full max-w-3xl p-6 space-y-5 shadow-2xl my-8">
            <div className="flex justify-between items-center border-b border-[#B1C7D4]/40 pb-3">
              <div className="flex items-center gap-2">
                <Percent size={20} className="text-[#5E1C23]" />
                <div>
                  <h3 className="font-archivo text-lg text-[#605246] uppercase">
                    Cambio Masivo de Precios
                  </h3>
                  <p className="text-[11px] text-[#849AAD]">
                    Ajusta precios por porcentaje, monto fijo o valor exacto con vista previa antes de aplicar.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsBulkPriceOpen(false)}
                className="text-[#849AAD] hover:text-[#605246]"
              >
                <X size={18} />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block uppercase font-bold tracking-wider mb-1">
                  Aplicar a
                </label>
                <select
                  value={bulkPriceForm.scope}
                  onChange={(e) =>
                    setBulkPriceForm({ ...bulkPriceForm, scope: e.target.value as any })
                  }
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 focus:outline-none focus:border-[#5E1C23]"
                >
                  <option value="all">Todo el catálogo ({products.length} productos)</option>
                  <option value="selected">
                    Solo seleccionados en tabla ({selectedIds.length} seleccionados)
                  </option>
                  <option value="gender">Filtrar por Género (Hombre / Mujer)</option>
                  <option value="collection">Filtrar por Colección</option>
                </select>
              </div>

              {bulkPriceForm.scope === "gender" && (
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Género</label>
                  <select
                    value={bulkPriceForm.gender}
                    onChange={(e) =>
                      setBulkPriceForm({ ...bulkPriceForm, gender: e.target.value })
                    }
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 focus:outline-none focus:border-[#5E1C23]"
                  >
                    <option value="hombre">Hombre</option>
                    <option value="mujer">Mujer</option>
                    <option value="unisex">Unisex</option>
                  </select>
                </div>
              )}

              {bulkPriceForm.scope === "collection" && (
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Colección</label>
                  <input
                    type="text"
                    value={bulkPriceForm.collectionId}
                    onChange={(e) =>
                      setBulkPriceForm({ ...bulkPriceForm, collectionId: e.target.value })
                    }
                    placeholder="sinaloa"
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
              )}

              <div>
                <label className="block uppercase font-bold tracking-wider mb-1">
                  Tipo de Ajuste
                </label>
                <select
                  value={bulkPriceForm.mode}
                  onChange={(e) =>
                    setBulkPriceForm({ ...bulkPriceForm, mode: e.target.value as BulkPriceMode })
                  }
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 focus:outline-none focus:border-[#5E1C23]"
                >
                  <option value="percent_increase">Aumentar por porcentaje (+%)</option>
                  <option value="percent_decrease">Descontar por porcentaje (-%)</option>
                  <option value="fixed_increase">Sumar monto fijo (+$ MXN)</option>
                  <option value="fixed_decrease">Restar monto fijo (-$ MXN)</option>
                  <option value="set_exact">Fijar precio exacto ($ MXN)</option>
                </select>
              </div>

              <div>
                <label className="block uppercase font-bold tracking-wider mb-1">
                  Valor ({bulkPriceForm.mode.startsWith("percent") ? "%" : "$ MXN"})
                </label>
                <input
                  type="number"
                  min={0}
                  step="any"
                  value={bulkPriceForm.value}
                  onChange={(e) => setBulkPriceForm({ ...bulkPriceForm, value: e.target.value })}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 font-mono text-sm focus:outline-none focus:border-[#5E1C23]"
                />
              </div>

              <div>
                <label className="block uppercase font-bold tracking-wider mb-1">Redondeo</label>
                <select
                  value={bulkPriceForm.rounding}
                  onChange={(e) =>
                    setBulkPriceForm({ ...bulkPriceForm, rounding: e.target.value as any })
                  }
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5 focus:outline-none focus:border-[#5E1C23]"
                >
                  <option value="none">Sin redondeo especial</option>
                  <option value="nearest_10">Múltiplo de $10 (ej. $3,500)</option>
                  <option value="end_99">Terminación en 99 (ej. $3,499)</option>
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs cursor-pointer select-none">
              <input
                type="checkbox"
                checked={bulkPriceForm.saveCompareAt}
                onChange={(e) =>
                  setBulkPriceForm({ ...bulkPriceForm, saveCompareAt: e.target.checked })
                }
                className="accent-[#5E1C23] w-4 h-4"
              />
              <span>
                En descuentos, guardar el precio actual como <strong>Precio Anterior (tachado)</strong>
              </span>
            </label>

            {/* Preview table */}
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#849AAD]">
                Vista previa ({bulkPriceTargets.length} producto(s) afectados):
              </p>
              <div className="max-h-52 overflow-y-auto border border-[#B1C7D4]/60">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-[#F4F7F9] text-[#849AAD] uppercase text-[9px] font-bold sticky top-0">
                    <tr>
                      <th className="p-2">SKU</th>
                      <th className="p-2">Modelo</th>
                      <th className="p-2 text-right">Actual</th>
                      <th className="p-2 text-right">Nuevo</th>
                      <th className="p-2 text-right">Diferencia</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#B1C7D4]/30">
                    {bulkPriceTargets.slice(0, 25).map((p) => {
                      const next = computePreviewPrice(p.price);
                      const diff = next - p.price;
                      return (
                        <tr key={p.id}>
                          <td className="p-2 font-mono font-bold text-[#5E1C23]">{p.sku}</td>
                          <td className="p-2">{p.name}</td>
                          <td className="p-2 text-right font-mono">
                            ${p.price.toLocaleString("es-MX")}
                          </td>
                          <td className="p-2 text-right font-mono font-bold text-[#5E1C23]">
                            ${next.toLocaleString("es-MX")}
                          </td>
                          <td
                            className={`p-2 text-right font-mono font-bold ${
                              diff > 0
                                ? "text-emerald-700"
                                : diff < 0
                                ? "text-red-600"
                                : "text-[#849AAD]"
                            }`}
                          >
                            {diff > 0 ? `+$${diff}` : diff < 0 ? `-$${Math.abs(diff)}` : "$0"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-[#B1C7D4]/40">
              <button
                type="button"
                onClick={() => setIsBulkPriceOpen(false)}
                className="px-4 py-2 border border-[#B1C7D4] text-xs text-[#605246] font-bold"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isSaving || bulkPriceTargets.length === 0}
                onClick={handleApplyBulkPrice}
                className="px-5 py-2 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider shadow-sm"
              >
                {isSaving
                  ? "Aplicando..."
                  : `Aplicar a ${bulkPriceTargets.length} Producto(s)`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL: SUBIR NUEVO PRODUCTO (CON EXAMINAR FOTOS)
      ========================================================= */}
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

              {/* Unified Photo Gallery (Cover + 360° — single toolbar, no duplication) */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="uppercase font-bold tracking-wider block">
                      Galería de Fotos (Portada + Visor 360°)
                    </label>
                    <span className="text-[10px] text-[#849AAD]">
                      La primera foto marcada como <strong>Portada</strong> será la imagen principal; el resto giran en 360°.
                    </span>
                  </div>
                  <input
                    ref={createExtraImgsRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    className="hidden"
                    onChange={async (e) => {
                      const urls = await uploadImages(e.target.files);
                      if (urls.length > 0) {
                        setCreateForm((prev) => {
                          const all = Array.from(
                            new Set([prev.featuredImage, ...prev.extraImages, ...urls].filter(Boolean))
                          );
                          return {
                            ...prev,
                            featuredImage: all[0] || "",
                            extraImages: all.slice(1),
                          };
                        });
                      }
                      e.target.value = "";
                    }}
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isUploadingImage}
                      onClick={() => createExtraImgsRef.current?.click()}
                      className="px-3 py-1.5 bg-[#5E1C23] hover:bg-[#47151a] text-white font-bold uppercase text-[10px] tracking-wider inline-flex items-center gap-1.5"
                    >
                      <ImagePlus size={12} />
                      <span>{isUploadingImage ? "Subiendo..." : "Subir de Mi Equipo"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setExplorerState({
                          isOpen: true,
                          mode: "multiple",
                          target: "create_extra",
                          title: "Seleccionar Fotos del Modelo (Portada + 360°)",
                        })
                      }
                      className="px-3 py-1.5 bg-white hover:bg-[#F4F7F9] border border-[#B1C7D4] text-[#605246] font-bold uppercase text-[10px] tracking-wider inline-flex items-center gap-1.5"
                    >
                      <FolderOpen size={12} className="text-[#5E1C23]" />
                      <span>Explorador</span>
                    </button>
                  </div>
                </div>

                {(() => {
                  const allImgs = [createForm.featuredImage, ...createForm.extraImages].filter(Boolean);
                  if (allImgs.length === 0) {
                    return (
                      <p className="text-[11px] text-[#849AAD] p-3 bg-[#F4F7F9] border border-dashed border-[#B1C7D4]">
                        Sube fotos desde tu equipo o selecciona una carpeta completa desde el Explorador.
                      </p>
                    );
                  }
                  return (
                    <div className="flex flex-wrap gap-2.5 p-3 bg-[#F4F7F9] border border-[#B1C7D4]/60">
                      {allImgs.map((imgUrl, idx) => {
                        const isCover = idx === 0;
                        return (
                          <div
                            key={`${imgUrl}-${idx}`}
                            className={`relative w-16 h-20 bg-white border-2 p-0.5 flex flex-col justify-between ${
                              isCover ? "border-[#5E1C23]" : "border-[#B1C7D4]"
                            }`}
                          >
                            <img src={imgUrl} alt="" className="w-full h-14 object-contain" />
                            {isCover ? (
                              <span className="text-[8px] text-center bg-[#5E1C23] text-white font-bold uppercase py-0.5">
                                Portada
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  const rest = allImgs.filter((_, i) => i !== idx);
                                  setCreateForm((prev) => ({
                                    ...prev,
                                    featuredImage: imgUrl,
                                    extraImages: rest,
                                  }));
                                }}
                                className="text-[8px] text-center bg-[#F4F7F9] hover:bg-[#5E1C23] hover:text-white text-[#605246] font-bold uppercase py-0.5 transition-colors"
                              >
                                Hacer portada
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                const remaining = allImgs.filter((_, i) => i !== idx);
                                setCreateForm((prev) => ({
                                  ...prev,
                                  featuredImage: remaining[0] || "",
                                  extraImages: remaining.slice(1),
                                }));
                              }}
                              className="absolute -top-1.5 -right-1.5 bg-red-600 text-white rounded-full p-0.5 shadow"
                            >
                              <X size={10} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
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
                  disabled={isSaving || isUploadingImage}
                  className="px-5 py-2 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider transition-colors shadow-sm"
                >
                  {isSaving ? "Subiendo..." : "Subir Producto"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL: EDITAR PRODUCTO (CON EXAMINAR FOTOS)
      ========================================================= */}
      {editingProduct && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-[#B1C7D4] w-full max-w-2xl p-6 space-y-5 shadow-2xl my-8">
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

              {/* Unified Edit Photo Gallery (Cover + 360° — single toolbar, no duplication) */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="uppercase font-bold tracking-wider block">
                      Galería de Fotos (Portada + Visor 360°)
                    </label>
                    <span className="text-[10px] text-[#849AAD]">
                      Haz clic en <strong>Hacer portada</strong> en cualquier foto para elegir la imagen principal.
                    </span>
                  </div>
                  <input
                    ref={editExtraImgsRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/avif"
                    className="hidden"
                    onChange={async (e) => {
                      const urls = await uploadImages(e.target.files);
                      if (urls.length > 0) {
                        setEditForm((prev) => {
                          const all = Array.from(
                            new Set([prev.featuredImage, ...prev.extraImages, ...urls].filter(Boolean))
                          );
                          return {
                            ...prev,
                            featuredImage: all[0] || "",
                            extraImages: all.slice(1),
                          };
                        });
                      }
                      e.target.value = "";
                    }}
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isUploadingImage}
                      onClick={() => editExtraImgsRef.current?.click()}
                      className="px-3 py-1.5 bg-[#5E1C23] hover:bg-[#47151a] text-white font-bold uppercase text-[10px] tracking-wider inline-flex items-center gap-1.5"
                    >
                      <ImagePlus size={12} />
                      <span>{isUploadingImage ? "Subiendo..." : "Subir de Mi Equipo"}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setExplorerState({
                          isOpen: true,
                          mode: "multiple",
                          target: "edit_extra",
                          title: "Agregar Fotos del Modelo (Portada + 360°)",
                        })
                      }
                      className="px-3 py-1.5 bg-white hover:bg-[#F4F7F9] border border-[#B1C7D4] text-[#605246] font-bold uppercase text-[10px] tracking-wider inline-flex items-center gap-1.5"
                    >
                      <FolderOpen size={12} className="text-[#5E1C23]" />
                      <span>Explorador</span>
                    </button>
                  </div>
                </div>

                {(() => {
                  const allImgs = [editForm.featuredImage, ...editForm.extraImages].filter(Boolean);
                  if (allImgs.length === 0) {
                    return (
                      <p className="text-[11px] text-[#849AAD] p-3 bg-[#F4F7F9] border border-dashed border-[#B1C7D4]">
                        Sin fotos asignadas. Sube desde tu equipo o selecciona desde el Explorador.
                      </p>
                    );
                  }
                  return (
                    <div className="flex flex-wrap gap-2.5 p-3 bg-[#F4F7F9] border border-[#B1C7D4]/60">
                      {allImgs.map((imgUrl, idx) => {
                        const isCover = idx === 0;
                        return (
                          <div
                            key={`${imgUrl}-${idx}`}
                            className={`relative w-16 h-20 bg-white border-2 p-0.5 flex flex-col justify-between ${
                              isCover ? "border-[#5E1C23]" : "border-[#B1C7D4]"
                            }`}
                          >
                            <img src={imgUrl} alt="" className="w-full h-14 object-contain" />
                            {isCover ? (
                              <span className="text-[8px] text-center bg-[#5E1C23] text-white font-bold uppercase py-0.5">
                                Portada
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  const rest = allImgs.filter((_, i) => i !== idx);
                                  setEditForm((prev) => ({
                                    ...prev,
                                    featuredImage: imgUrl,
                                    extraImages: rest,
                                  }));
                                }}
                                className="text-[8px] text-center bg-[#F4F7F9] hover:bg-[#5E1C23] hover:text-white text-[#605246] font-bold uppercase py-0.5 transition-colors"
                              >
                                Hacer portada
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                const remaining = allImgs.filter((_, i) => i !== idx);
                                setEditForm((prev) => ({
                                  ...prev,
                                  featuredImage: remaining[0] || "",
                                  extraImages: remaining.slice(1),
                                }));
                              }}
                              className="absolute -top-1.5 -right-1.5 bg-red-600 text-white rounded-full p-0.5 shadow"
                            >
                              <X size={10} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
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
                  disabled={isSaving || isUploadingImage}
                  className="px-5 py-2 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-50 text-white text-xs font-bold uppercase tracking-wider transition-colors shadow-sm"
                >
                  {isSaving ? "Guardando..." : "Guardar Cambios"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================
          MODAL: IMPORTACIÓN MASIVA EXCEL / CSV
      ========================================================= */}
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
                    Descarga el layout oficial, llena tus productos (o actualiza precios/stock por SKU) y súbelo aquí.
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
      {/* MODAL: EXPLORADOR DE IMÁGENES DEL SERVIDOR */}
      <MediaExplorerModal
        isOpen={explorerState.isOpen}
        mode={explorerState.mode}
        title={explorerState.title}
        initialPath="products/catalogo"
        onClose={() => setExplorerState((prev) => ({ ...prev, isOpen: false }))}
        onSelect={(urls) => {
          if (urls.length === 0) return;
          if (explorerState.target === "create_extra" || explorerState.target === "create_main") {
            setCreateForm((prev) => {
              const all = Array.from(
                new Set([prev.featuredImage, ...prev.extraImages, ...urls].filter(Boolean))
              );
              return {
                ...prev,
                featuredImage: all[0] || "",
                extraImages: all.slice(1),
              };
            });
          } else if (explorerState.target === "edit_extra" || explorerState.target === "edit_main") {
            setEditForm((prev) => {
              const all = Array.from(
                new Set([prev.featuredImage, ...prev.extraImages, ...urls].filter(Boolean))
              );
              return {
                ...prev,
                featuredImage: all[0] || "",
                extraImages: all.slice(1),
              };
            });
          }
          showToast(`${urls.length} imagen(es) agregada(s) a la galería.`);
        }}
      />
    </div>
  );
}
