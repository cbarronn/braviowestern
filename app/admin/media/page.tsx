"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Upload,
  Folder,
  FolderOpen,
  Image as ImageIcon,
  Edit2,
  Trash2,
  Check,
  Search,
  Plus,
  Eye,
  X,
  FileCheck,
  Link2,
} from "lucide-react";
import { MediaItem, VirtualFolder, MediaType } from "@/lib/types";
import MediaExplorerModal from "@/components/admin/MediaExplorerModal";

const VIRTUAL_FOLDERS: VirtualFolder[] = [
  "Hombre",
  "Mujer",
  "Productos",
  "Colecciones",
  "Campañas",
  "Hero",
  "Historia",
  "Amuleto",
  "Videos",
  "Música",
];

export default function AdminMediaPage() {
  const [activeFolder, setActiveFolder] = useState<VirtualFolder | "ALL">("ALL");
  const [mediaList, setMediaList] = useState<MediaItem[]>([]);
  const [storageStatus, setStorageStatus] = useState<{
    hasBlobToken: boolean;
    tokenVarName: string | null;
    lastMode: string;
    lastError: string | null;
  } | null>(null);
  const [loadingMedia, setLoadingMedia] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedItem, setSelectedItem] = useState<MediaItem | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

  // New item upload form
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showServerExplorer, setShowServerExplorer] = useState(false);
  const [newFileUrl, setNewFileUrl] = useState("");
  const [extraUploadedUrls, setExtraUploadedUrls] = useState<string[]>([]);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<{ message: string; publicHref?: string } | null>(null);
  const [uploadingFromDevice, setUploadingFromDevice] = useState(false);
  const [newName, setNewName] = useState("");
  const [newAlt, setNewAlt] = useState("");
  const [newFolder, setNewFolder] = useState<VirtualFolder>("Productos");
  const [newCategory, setNewCategory] = useState<MediaType>("product");
  const [newSku, setNewSku] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const fetchMedia = async () => {
    try {
      const res = await fetch("/api/admin/media", { cache: "no-store" });
      const data = await res.json();
      if (data.success && Array.isArray(data.items)) {
        setMediaList(data.items);
      }
      if (data.storage) {
        setStorageStatus(data.storage);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingMedia(false);
    }
  };

  // Load all media ONCE; switching folders filters instantaneously in memory (0ms latency)
  useEffect(() => {
    fetchMedia();
  }, []);

  const handleUpdateMetadata = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedItem) return;

    try {
      const res = await fetch("/api/admin/media", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedItem.id,
          updates: {
            name: selectedItem.name,
            altText: selectedItem.altText,
            relatedSku: selectedItem.relatedSku,
            relatedCollection: selectedItem.relatedCollection,
            virtualFolder: selectedItem.virtualFolder,
            category: selectedItem.category,
          },
        }),
      });
      const data = await res.json();
      if (data.success) {
        setIsEditing(false);
        fetchMedia();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleArchive = async (id: string) => {
    if (!confirm("¿Deseas archivar esta imagen? Dejará de mostrarse públicamente.")) return;
    try {
      await fetch(`/api/admin/media?id=${id}`, { method: "DELETE" });
      setSelectedItem(null);
      fetchMedia();
    } catch (e) {
      console.error(e);
    }
  };

  const compressImageIfNeeded = async (file: File): Promise<File> => {
    // Only compress raster images (PNG/JPG/WEBP); skip SVG and videos
    if (
      !file.type.startsWith("image/") ||
      file.type === "image/svg+xml" ||
      file.type === "image/gif" ||
      file.size <= 220 * 1024
    ) {
      return file;
    }

    return new Promise((resolve) => {
      const img = new Image();
      const objectUrl = URL.createObjectURL(file);
      img.onload = () => {
        try {
          const MAX_DIM = 1600;
          let { width, height } = img;
          if (width > MAX_DIM || height > MAX_DIM) {
            if (width >= height) {
              height = Math.round((height * MAX_DIM) / width);
              width = MAX_DIM;
            } else {
              width = Math.round((width * MAX_DIM) / height);
              height = MAX_DIM;
            }
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            URL.revokeObjectURL(objectUrl);
            resolve(file);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          canvas.toBlob(
            (blob) => {
              URL.revokeObjectURL(objectUrl);
              if (!blob || blob.size >= file.size) {
                resolve(file);
                return;
              }
              const nextName = file.name.replace(/\.[^.]+$/, "") + ".webp";
              resolve(new File([blob], nextName, { type: "image/webp" }));
            },
            "image/webp",
            0.82
          );
        } catch {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      };
      img.src = objectUrl;
    });
  };

  const handleDeviceFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadError(null);
    setUploadingFromDevice(true);
    setUploadProgress(25);

    try {
      const rawFiles = Array.from(files);
      const optimizedFiles = await Promise.all(rawFiles.map(compressImageIfNeeded));

      const formData = new FormData();
      optimizedFiles.forEach((f) => formData.append("files", f));

      const res = await fetch("/api/admin/products/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || !data.success || !data.urls?.length) {
        setUploadError(data.error || `Error del servidor (${res.status}) al subir el archivo.`);
        return;
      }

      setUploadProgress(100);
      const urls: string[] = data.urls;
      setNewFileUrl(urls[0]);
      setExtraUploadedUrls(urls.slice(1));

      if (!newName.trim()) {
        const cleanBase = rawFiles[0].name
          .replace(/\.[^.]+$/, "")
          .replace(/[-_]+/g, " ")
          .trim();
        setNewName(cleanBase.charAt(0).toUpperCase() + cleanBase.slice(1));
      }
      if (!newAlt.trim()) {
        const cleanBase = rawFiles[0].name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").trim();
        setNewAlt(cleanBase);
      }
      if (rawFiles[0].type?.startsWith("video/")) {
        setNewCategory("video");
        setNewFolder("Videos");
      }
    } catch {
      setUploadError("Error de conexión al subir el archivo.");
    } finally {
      setUploadingFromDevice(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSaveUploadedMedia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newFileUrl.trim()) {
      setUploadError("Selecciona una imagen de tu equipo (o pega una ruta) y asigna un nombre.");
      return;
    }

    setIsUploading(true);
    setUploadError(null);
    try {
      const allUrls = [newFileUrl.trim(), ...extraUploadedUrls];
      for (let i = 0; i < allUrls.length; i++) {
        const u = allUrls[i];
        const lower = u.toLowerCase();
        const isVideo = lower.endsWith(".mp4") || lower.endsWith(".webm") || lower.startsWith("data:video/");
        const ext = isVideo
          ? "mp4"
          : lower.endsWith(".png") || lower.startsWith("data:image/png")
          ? "png"
          : lower.endsWith(".webp") || lower.startsWith("data:image/webp")
          ? "webp"
          : lower.endsWith(".svg")
          ? "svg"
          : "jpg";

        const saveRes = await fetch("/api/admin/media", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: allUrls.length > 1 ? `${newName.trim()} (${i + 1})` : newName.trim(),
            url: u,
            storagePath: u,
            fileType: ext,
            mimeType: isVideo ? "video/mp4" : `image/${ext === "jpg" ? "jpeg" : ext}`,
            sizeBytes: 120000,
            virtualFolder: newFolder,
            category: newCategory,
            relatedSku: newSku.trim() || undefined,
            altText: newAlt.trim() || newName.trim(),
            sortOrder: mediaList.length + 1 + i,
            status: "published",
            uploadedBy: "Admin Marketing",
          }),
        });

        if (!saveRes.ok) {
          const errData = await saveRes.json().catch(() => ({}));
          setUploadError(
            errData.error ||
              (saveRes.status === 413
                ? "La imagen excede el tamaño máximo permitido (4.5 MB). Intenta con una foto más ligera o conecta Vercel Blob."
                : `No se pudo guardar en biblioteca (HTTP ${saveRes.status}).`)
          );
          return;
        }
        const savedJson = await saveRes.json().catch(() => null);
        if (savedJson?.storage) setStorageStatus(savedJson.storage);
      }

      const savedFolder = newFolder;
      setShowUploadModal(false);
      setUploadProgress(0);
      setNewName("");
      setNewFileUrl("");
      setExtraUploadedUrls([]);
      setNewAlt("");
      setNewSku("");
      setActiveFolder(savedFolder);
      setUploadSuccess({
        message: `Archivo guardado en la carpeta "${savedFolder}".`,
        publicHref: savedFolder === "Mujer" ? "/mujer" : undefined,
      });
      fetchMedia();
    } catch {
      setUploadError("Error al guardar en la biblioteca multimedia.");
    } finally {
      setIsUploading(false);
    }
  };

  const filtered = mediaList.filter((m) => {
    if (activeFolder !== "ALL" && m.virtualFolder !== activeFolder) return false;
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      m.name.toLowerCase().includes(q) ||
      m.altText.toLowerCase().includes(q) ||
      m.relatedSku?.toLowerCase().includes(q)
    );
  });

  const countByFolder = (folder: VirtualFolder) =>
    mediaList.filter((m) => m.virtualFolder === folder).length;

  return (
    <div className="space-y-8 max-w-7xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#B1C7D4]/40 pb-6">
        <div>
          <span className="text-xs uppercase tracking-widest text-bravio-tsunami font-sans font-bold">
            ALMACENAMIENTO DINÁMICO
          </span>
          <h1 className="font-display text-2xl sm:text-3xl text-bravio-volcanic uppercase tracking-wide mt-1">
            BIBLIOTECA MULTIMEDIA BRAVÍO
          </h1>
          <p className="text-xs text-bravio-tsunami mt-1 font-light">
            Sube, clasifica y actualiza todas las imágenes del sitio sin modificar código ni hacer despliegues.
          </p>
        </div>

        <button
          onClick={() => setShowUploadModal(true)}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-bravio-granate hover:bg-bravio-granate-light text-white text-xs font-sans tracking-widest uppercase rounded-sm transition-colors shadow-sm font-bold"
        >
          <Plus className="w-4 h-4" />
          <span>Subir Nuevo Archivo</span>
        </button>
      </div>

      {/* Live Storage Status Diagnostic Banner */}
      {storageStatus && !storageStatus.hasBlobToken && (
        <div className="p-4 bg-amber-50 border border-amber-300 rounded-sm text-xs text-amber-950 space-y-1">
          <div className="font-bold uppercase tracking-wider">
            ⚠️ Vercel Blob aún no detectado en Production (falta BLOB_READ_WRITE_TOKEN)
          </div>
          <p className="text-[11px] leading-relaxed">
            Mientras Vercel no inyecte <code>BLOB_READ_WRITE_TOKEN</code> en el entorno <strong>Production</strong> de este proyecto, las fotos que subas se borran al refrescar o al cambiar de contenedor. Verifica en <strong>Vercel → Settings → Environment Variables</strong> que el token de tu Blob Store (con acceso <strong>Public</strong>) esté asignado a <strong>Production</strong> y haz <strong>Redeploy</strong>.
          </p>
        </div>
      )}
      {storageStatus && storageStatus.hasBlobToken && storageStatus.lastError && (
        <div className="p-4 bg-red-50 border border-red-300 rounded-sm text-xs text-red-900 space-y-1">
          <div className="font-bold uppercase tracking-wider">
            ⚠️ Error al escribir en Vercel Blob ({storageStatus.tokenVarName})
          </div>
          <p className="text-[11px] font-mono">{storageStatus.lastError}</p>
          <p className="text-[11px]">
            Si el error menciona <strong>private store</strong>, crea un Blob Store con acceso <strong>Public</strong> en Vercel → Storage.
          </p>
        </div>
      )}

      {/* Upload Success Banner */}
      {uploadSuccess && (
        <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-sm flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-900">
          <div className="flex items-center gap-2 font-bold">
            <Check className="w-4 h-4 text-emerald-600" />
            <span>{uploadSuccess.message}</span>
            {uploadSuccess.publicHref && (
              <span className="font-normal text-emerald-800">
                Ya está visible en la galería pública de <strong>{uploadSuccess.publicHref}</strong>.
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            {uploadSuccess.publicHref && (
              <a
                href={uploadSuccess.publicHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1 bg-[#5E1C23] hover:bg-[#47151a] text-white font-bold uppercase text-[10px] tracking-wider rounded-sm"
              >
                Ver en {uploadSuccess.publicHref} →
              </a>
            )}
            <button
              type="button"
              onClick={() => setUploadSuccess(null)}
              className="text-emerald-700 hover:text-emerald-950"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Virtual Folders Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-2 border-b border-[#B1C7D4]/40">
        <button
          onClick={() => setActiveFolder("ALL")}
          className={`px-3 py-1.5 rounded-sm text-xs font-sans tracking-wider whitespace-nowrap transition-colors ${
            activeFolder === "ALL"
              ? "bg-bravio-granate text-white font-bold"
              : "bg-white border border-[#B1C7D4]/60 text-bravio-tsunami hover:text-bravio-volcanic"
          }`}
        >
          Todas las Carpetas ({mediaList.length})
        </button>
        {VIRTUAL_FOLDERS.map((f) => {
          const count = countByFolder(f);
          return (
            <button
              key={f}
              onClick={() => setActiveFolder(f)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-xs font-sans tracking-wider whitespace-nowrap transition-colors ${
                activeFolder === f
                  ? "bg-bravio-granate text-white font-bold"
                  : "bg-white border border-[#B1C7D4]/60 text-bravio-tsunami hover:text-bravio-volcanic"
              }`}
            >
              <Folder className="w-3.5 h-3.5" />
              <span>{f}</span>
              {count > 0 && (
                <span
                  className={`text-[10px] font-mono px-1 rounded ${
                    activeFolder === f ? "bg-white/20 text-white" : "bg-[#F4F7F9] text-[#605246]"
                  }`}
                >
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Search Bar */}
      <div className="max-w-md">
        <div className="relative">
          <Search className="w-4 h-4 text-bravio-tsunami absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar por nombre, SKU o texto alternativo..."
            className="w-full bg-white border border-[#B1C7D4]/60 rounded-sm pl-9 pr-4 py-2 text-xs text-bravio-volcanic focus:outline-none focus:border-bravio-granate shadow-sm"
          />
        </div>
      </div>

      {/* Media Grid & Inspector Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Media Grid (Left 8 cols) */}
        <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {filtered.map((item) => {
            const isSelected = selectedItem?.id === item.id;
            return (
              <div
                key={item.id}
                onClick={() => {
                  setSelectedItem(item);
                  setIsEditing(false);
                }}
                className={`group relative aspect-square bg-white border rounded-sm p-1 overflow-hidden cursor-pointer transition-all shadow-sm ${
                  isSelected
                    ? "border-bravio-granate ring-2 ring-bravio-granate scale-[0.98]"
                    : "border-[#B1C7D4]/60 hover:border-bravio-granate/60"
                }`}
              >
                {item.fileType === "mp4" ? (
                  <video
                    src={item.url}
                    preload="metadata"
                    className="w-full h-full object-cover rounded-sm"
                    muted
                  />
                ) : (
                  <img
                    src={item.url}
                    alt={item.altText}
                    loading="lazy"
                    decoding="async"
                    className="w-full h-full object-contain group-hover:scale-105 transition-transform"
                  />
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity p-2 flex flex-col justify-end">
                  <span className="text-[10px] text-white font-medium truncate">
                    {item.name}
                  </span>
                  <span className="text-[9px] text-[#B1C7D4] truncate font-mono">
                    {item.virtualFolder}
                  </span>
                </div>

                <span className="absolute top-1.5 left-1.5 bg-black/70 text-[9px] font-mono px-1.5 py-0.5 rounded text-white uppercase">
                  {item.fileType}
                </span>
              </div>
            );
          })}
        </div>

        {/* Selected Item Metadata Inspector (Right 4 cols) */}
        <div className="lg:col-span-4 bg-white border border-[#B1C7D4]/60 rounded-sm shadow-sm p-6">
          {selectedItem ? (
            <div className="space-y-6">
              <div className="relative aspect-[4/3] bg-[#F8FAFB] rounded-sm overflow-hidden border border-[#B1C7D4]/40 p-2">
                {selectedItem.fileType === "mp4" ? (
                  <video src={selectedItem.url} controls className="w-full h-full object-cover" />
                ) : (
                  <img
                    src={selectedItem.url}
                    alt={selectedItem.altText}
                    className="w-full h-full object-contain"
                  />
                )}
              </div>

              {!isEditing ? (
                <div className="space-y-4 text-xs">
                  <div>
                    <h3 className="font-display text-sm text-bravio-volcanic uppercase font-bold">
                      {selectedItem.name}
                    </h3>
                    {selectedItem.url.startsWith("data:") ? (
                      <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 px-2 py-1 rounded-sm mt-1.5 font-sans">
                        Imagen cargada desde tu equipo (formato embebido · conecta <strong>Vercel Blob</strong> para URL corta permanente).
                      </p>
                    ) : (
                      <p className="text-[11px] text-bravio-tsunami mt-1 font-mono break-all">
                        {selectedItem.url}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2 py-3 border-y border-[#B1C7D4]/40">
                    <div className="flex justify-between">
                      <span className="text-bravio-tsunami">Carpeta Virtual:</span>
                      <span className="text-bravio-granate font-bold">{selectedItem.virtualFolder}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-bravio-tsunami">Categoría:</span>
                      <span className="text-bravio-volcanic font-bold uppercase">{selectedItem.category}</span>
                    </div>
                    {selectedItem.relatedSku && (
                      <div className="flex justify-between">
                        <span className="text-bravio-tsunami">SKU Asociado:</span>
                        <span className="font-mono text-bravio-granate font-bold">{selectedItem.relatedSku}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-bravio-tsunami">Estado:</span>
                      <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-sm border border-emerald-200 text-[10px] font-bold uppercase">{selectedItem.status}</span>
                    </div>
                  </div>

                  {/* Usage Reference Tracker */}
                  <div>
                    <span className="text-[10px] uppercase font-sans tracking-widest text-bravio-tsunami font-bold block mb-1.5">
                      Dónde se utiliza esta imagen:
                    </span>
                    {selectedItem.usedIn && selectedItem.usedIn.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {selectedItem.usedIn.map((u) => (
                          <span
                            key={u}
                            className="bg-[#F8FAFB] text-bravio-volcanic text-[10px] font-mono px-2 py-0.5 rounded-sm border border-[#B1C7D4]/40 flex items-center gap-1 font-medium"
                          >
                            <Link2 className="w-2.5 h-2.5 text-bravio-granate" />
                            <span>{u}</span>
                          </span>
                        ))}
                      </div>
                    ) : (
                      <span className="text-[11px] text-bravio-tsunami">
                        Disponible en biblioteca (sin enlaces fijos).
                      </span>
                    )}
                  </div>

                  <div className="flex gap-2 pt-4">
                    <button
                      onClick={() => setIsEditing(true)}
                      className="flex-1 py-2 px-3 bg-white hover:bg-[#F8FAFB] border border-[#B1C7D4]/60 text-bravio-volcanic rounded-sm text-xs font-sans tracking-wider flex items-center justify-center gap-1.5 transition-colors font-bold shadow-sm"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Editar Metadatos</span>
                    </button>
                    <button
                      onClick={() => handleArchive(selectedItem.id)}
                      className="p-2 text-bravio-tsunami hover:text-red-500 bg-white border border-[#B1C7D4]/60 rounded-sm transition-colors shadow-sm"
                      title="Archivar archivo"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ) : (
                /* Edit Form */
                <form onSubmit={handleUpdateMetadata} className="space-y-3 text-xs">
                  <div>
                    <label className="block text-bravio-tsunami font-bold mb-1">Nombre Descriptivo</label>
                    <input
                      type="text"
                      value={selectedItem.name}
                      onChange={(e) =>
                        setSelectedItem({ ...selectedItem, name: e.target.value })
                      }
                      className="w-full bg-white border border-[#B1C7D4]/60 rounded-sm px-2.5 py-1.5 text-bravio-volcanic focus:outline-none focus:border-bravio-granate"
                    />
                  </div>

                  <div>
                    <label className="block text-bravio-tsunami font-bold mb-1">Texto Alternativo (SEO / Alt)</label>
                    <input
                      type="text"
                      value={selectedItem.altText}
                      onChange={(e) =>
                        setSelectedItem({ ...selectedItem, altText: e.target.value })
                      }
                      className="w-full bg-white border border-[#B1C7D4]/60 rounded-sm px-2.5 py-1.5 text-bravio-volcanic focus:outline-none focus:border-bravio-granate"
                    />
                  </div>

                  <div>
                    <label className="block text-bravio-tsunami font-bold mb-1">Carpeta Virtual</label>
                    <select
                      value={selectedItem.virtualFolder}
                      onChange={(e) =>
                        setSelectedItem({
                          ...selectedItem,
                          virtualFolder: e.target.value as VirtualFolder,
                        })
                      }
                      className="w-full bg-white border border-[#B1C7D4]/60 rounded-sm px-2.5 py-1.5 text-bravio-volcanic focus:outline-none focus:border-bravio-granate"
                    >
                      {VIRTUAL_FOLDERS.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-bravio-tsunami font-bold mb-1">SKU Relacionado</label>
                    <input
                      type="text"
                      value={selectedItem.relatedSku || ""}
                      onChange={(e) =>
                        setSelectedItem({ ...selectedItem, relatedSku: e.target.value })
                      }
                      placeholder="Ej. BW-SIN-GA-ARE"
                      className="w-full bg-white border border-[#B1C7D4]/60 rounded-sm px-2.5 py-1.5 text-bravio-volcanic focus:outline-none focus:border-bravio-granate"
                    />
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button
                      type="submit"
                      className="flex-1 py-2 bg-bravio-granate hover:bg-bravio-granate-light text-white rounded-sm text-xs font-sans tracking-wider uppercase font-bold shadow-sm"
                    >
                      Guardar Cambios
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsEditing(false)}
                      className="py-2 px-3 bg-white border border-[#B1C7D4]/60 text-bravio-tsunami hover:text-bravio-volcanic rounded-sm text-xs"
                    >
                      Cancelar
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : (
            <div className="py-16 text-center text-bravio-tsunami text-xs">
              <ImageIcon className="w-8 h-8 mx-auto mb-2 opacity-40 text-bravio-tsunami" />
              <span>Selecciona una imagen de la galería para ver o editar sus metadatos.</span>
            </div>
          )}
        </div>
      </div>

      {/* Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white border border-[#B1C7D4]/60 rounded-sm shadow-xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-6 text-xs text-bravio-volcanic space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-[#B1C7D4]/40">
              <h3 className="font-display text-base uppercase text-bravio-volcanic font-bold">
                Subir Archivo a la Biblioteca
              </h3>
              <button
                onClick={() => setShowUploadModal(false)}
                className="text-bravio-tsunami hover:text-bravio-volcanic"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUploadedMedia} className="space-y-4">
              {/* Hidden native file input */}
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,video/mp4,video/webm"
                className="hidden"
                onChange={(e) => handleDeviceFilesSelected(e.target.files)}
              />

              {/* Examinar mi equipo (Drag & Drop + Click) */}
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handleDeviceFilesSelected(e.dataTransfer.files);
                }}
                className="border-2 border-dashed border-[#B1C7D4] hover:border-[#5E1C23] bg-[#F8FAFB] rounded-sm p-4 text-center space-y-2.5 transition-colors"
              >
                {newFileUrl ? (
                  <div className="flex items-center gap-3 text-left bg-white border border-[#B1C7D4]/50 p-2 rounded-sm">
                    <div className="w-16 h-16 bg-[#F4F7F9] border border-[#B1C7D4]/40 flex-shrink-0 overflow-hidden flex items-center justify-center">
                      {newFileUrl.toLowerCase().endsWith(".mp4") ||
                      newFileUrl.toLowerCase().endsWith(".webm") ? (
                        <video src={newFileUrl} className="w-full h-full object-cover" muted />
                      ) : (
                        <img src={newFileUrl} alt="Vista previa" className="w-full h-full object-contain" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-[11px] font-bold text-emerald-700 block">
                        Archivo cargado listo para guardar
                        {extraUploadedUrls.length > 0
                          ? ` (+${extraUploadedUrls.length} más)`
                          : ""}
                      </span>
                      <span className="text-[10px] font-mono text-bravio-tsunami block truncate">
                        {newFileUrl.startsWith("data:")
                          ? "Imagen lista desde tu equipo (formato embebido)"
                          : newFileUrl}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <Upload className="w-6 h-6 mx-auto text-[#5E1C23]" />
                    <p className="text-xs font-bold text-bravio-volcanic">
                      Arrastra tus fotos aquí o examina tu equipo
                    </p>
                    <p className="text-[10px] text-bravio-tsunami">
                      JPG, PNG, WEBP, AVIF, SVG o MP4 (puedes elegir una o varias a la vez)
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={uploadingFromDevice}
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-50 text-white text-[11px] font-bold uppercase tracking-wider rounded-sm shadow-xs"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingFromDevice ? "Subiendo..." : "Examinar mi equipo"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowServerExplorer(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-[#F4F7F9] border border-[#B1C7D4] text-bravio-volcanic text-[11px] font-bold uppercase tracking-wider rounded-sm"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    <span>Explorador Servidor</span>
                  </button>
                </div>
              </div>

              {uploadError && (
                <div className="p-2.5 bg-red-50 border border-red-200 text-red-700 text-[11px] rounded-sm">
                  {uploadError}
                </div>
              )}

              <div>
                <label className="block text-bravio-tsunami font-bold mb-1">Nombre Descriptivo *</label>
                <input
                  required
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ej. Bota Silao Vista Lateral Campaña"
                  className="w-full bg-white border border-[#B1C7D4]/60 rounded-sm px-3 py-2 text-bravio-volcanic focus:outline-none focus:border-bravio-granate"
                />
              </div>

              <div>
                <label className="block text-bravio-tsunami font-bold mb-1">Ruta o URL del Archivo *</label>
                {newFileUrl.startsWith("data:") ? (
                  <div className="flex items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-sm px-3 py-2 text-[11px] text-emerald-800">
                    <span className="font-bold">✓ Archivo cargado desde tu equipo (listo para guardar)</span>
                    <button
                      type="button"
                      onClick={() => setNewFileUrl("")}
                      className="text-[10px] underline text-emerald-900 hover:text-red-700"
                    >
                      Cambiar
                    </button>
                  </div>
                ) : (
                  <input
                    required
                    type="text"
                    value={newFileUrl}
                    onChange={(e) => setNewFileUrl(e.target.value)}
                    placeholder="Se llena automático al subir de tu equipo o pegar URL"
                    className="w-full bg-white border border-[#B1C7D4]/60 rounded-sm px-3 py-2 text-bravio-volcanic font-mono focus:outline-none focus:border-bravio-granate"
                  />
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-bravio-tsunami font-bold mb-1">Carpeta Virtual</label>
                  <select
                    value={newFolder}
                    onChange={(e) => setNewFolder(e.target.value as VirtualFolder)}
                    className="w-full bg-white border border-[#B1C7D4]/60 rounded-sm px-3 py-2 text-bravio-volcanic focus:outline-none focus:border-bravio-granate"
                  >
                    {VIRTUAL_FOLDERS.map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-bravio-tsunami font-bold mb-1">Tipo de Contenido</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as MediaType)}
                    className="w-full bg-white border border-[#B1C7D4]/60 rounded-sm px-3 py-2 text-bravio-volcanic focus:outline-none focus:border-bravio-granate"
                  >
                    <option value="product">Fotografía de Producto</option>
                    <option value="editorial">Fotografía Editorial</option>
                    <option value="hero">Hero Principal</option>
                    <option value="banner">Banner</option>
                    <option value="women">Imagen Mujer</option>
                    <option value="video">Video</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-bravio-tsunami font-bold mb-1">SKU Relacionado (Opcional)</label>
                <input
                  type="text"
                  value={newSku}
                  onChange={(e) => setNewSku(e.target.value)}
                  placeholder="BW-SIN-GA-ARE"
                  className="w-full bg-white border border-[#B1C7D4]/60 rounded-sm px-3 py-2 text-bravio-volcanic focus:outline-none focus:border-bravio-granate"
                />
              </div>

              <div>
                <label className="block text-bravio-tsunami font-bold mb-1">Texto Alternativo (Alt Text)</label>
                <input
                  type="text"
                  value={newAlt}
                  onChange={(e) => setNewAlt(e.target.value)}
                  placeholder="Bota vaquera de gamuza arena elaborada en León Gto"
                  className="w-full bg-white border border-[#B1C7D4]/60 rounded-sm px-3 py-2 text-bravio-volcanic focus:outline-none focus:border-bravio-granate"
                />
              </div>

              {isUploading && (
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-bravio-tsunami font-medium">
                    <span>Subiendo a almacenamiento...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="w-full h-1.5 bg-[#EEF2F6] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-bravio-granate transition-all duration-200"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-[#B1C7D4]/40">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="px-4 py-2 bg-white border border-[#B1C7D4]/60 rounded-sm text-bravio-tsunami hover:text-bravio-volcanic"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isUploading || uploadingFromDevice}
                  className="px-5 py-2 bg-bravio-granate hover:bg-bravio-granate-light disabled:opacity-50 text-white rounded-sm font-sans tracking-wider uppercase font-bold shadow-sm"
                >
                  {isUploading ? "Guardando..." : "Guardar en Biblioteca"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Server Media Explorer Modal */}
      <MediaExplorerModal
        isOpen={showServerExplorer}
        mode="single"
        title="Seleccionar archivo existente del servidor"
        onClose={() => setShowServerExplorer(false)}
        onSelect={(urls) => {
          if (urls && urls.length > 0) {
            setNewFileUrl(urls[0]);
            if (!newName.trim()) {
              const base = urls[0].split("/").pop()?.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ") || "";
              if (base) setNewName(base);
            }
          }
          setShowServerExplorer(false);
        }}
      />
    </div>
  );
}

