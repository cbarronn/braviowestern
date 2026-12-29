"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  Folder,
  FolderOpen,
  Upload,
  X,
  Check,
  ChevronRight,
  ArrowLeft,
  Search,
  Image as ImageIcon,
  CheckSquare,
  Cloud,
} from "lucide-react";

interface ExplorerFolder {
  name: string;
  path: string;
  itemCount?: number;
}

interface ExplorerFile {
  name: string;
  url: string;
  sizeBytes?: number;
  folder: string;
}

interface MediaExplorerModalProps {
  isOpen: boolean;
  mode: "single" | "multiple" | "browse";
  initialPath?: string;
  title?: string;
  onClose: () => void;
  onSelect?: (urls: string[]) => void;
}

const QUICK_ROOTS = [
  { label: "Catálogo Botas", path: "products/catalogo" },
  { label: "Subidas Locales", path: "uploads/products" },
  { label: "Campañas", path: "campaigns" },
  { label: "Marca / Logos", path: "brand/images" },
  { label: "Raíz (public)", path: "" },
];

export default function MediaExplorerModal({
  isOpen,
  mode,
  initialPath = "products/catalogo",
  title = "Explorador de Imágenes del Servidor",
  onClose,
  onSelect,
}: MediaExplorerModalProps) {
  const [currentPath, setCurrentPath] = useState(initialPath);
  const [folders, setFolders] = useState<ExplorerFolder[]>([]);
  const [files, setFiles] = useState<ExplorerFile[]>([]);
  const [hasCloudStorage, setHasCloudStorage] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedUrls, setSelectedUrls] = useState<string[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const loadFolder = async (targetPath: string) => {
    setLoading(true);
    setStatusMsg(null);
    try {
      const res = await fetch(
        `/api/admin/media/explorer?path=${encodeURIComponent(targetPath)}`
      );
      const data = await res.json();
      if (data.success) {
        setCurrentPath(data.currentPath ?? targetPath);
        setFolders(data.folders || []);
        setFiles(data.files || []);
        setHasCloudStorage(Boolean(data.hasCloudStorage));
      } else {
        setStatusMsg(data.error || "No se pudo abrir la carpeta.");
      }
    } catch {
      setStatusMsg("Error de conexión al explorar archivos.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setSelectedUrls([]);
      setSearch("");
      loadFolder(initialPath);
    }
  }, [isOpen, initialPath]);

  if (!isOpen) return null;

  const breadcrumbs = currentPath ? currentPath.split("/").filter(Boolean) : [];

  const goUp = () => {
    if (breadcrumbs.length === 0) return;
    const parent = breadcrumbs.slice(0, -1).join("/");
    loadFolder(parent);
  };

  const toggleSelect = (url: string) => {
    if (mode === "browse") {
      navigator.clipboard?.writeText(url).catch(() => {});
      setStatusMsg(`Ruta copiada: ${url}`);
      return;
    }
    if (mode === "single") {
      setSelectedUrls([url]);
      return;
    }
    setSelectedUrls((prev) =>
      prev.includes(url) ? prev.filter((u) => u !== url) : [...prev, url]
    );
  };

  const handleSelectAllInFolder = () => {
    const visibleUrls = filteredFiles.map((f) => f.url);
    if (visibleUrls.length === 0) return;
    const allSelected = visibleUrls.every((u) => selectedUrls.includes(u));
    if (allSelected) {
      setSelectedUrls((prev) => prev.filter((u) => !visibleUrls.includes(u)));
    } else {
      setSelectedUrls((prev) => Array.from(new Set([...prev, ...visibleUrls])));
    }
  };

  const handleUploadFromDevice = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    setStatusMsg(null);
    try {
      const formData = new FormData();
      Array.from(fileList).forEach((f) => formData.append("files", f));
      const res = await fetch("/api/admin/products/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setStatusMsg(data.error || "Error al subir imágenes.");
        return;
      }

      const uploaded: string[] = data.urls || [];
      setStatusMsg(`${uploaded.length} imagen(es) subida(s) correctamente.`);

      if (mode === "single" && uploaded[0]) {
        setSelectedUrls([uploaded[0]]);
      } else if (mode === "multiple") {
        setSelectedUrls((prev) => Array.from(new Set([...prev, ...uploaded])));
      }

      // Refresh uploads folder so user sees newly uploaded files
      loadFolder(hasCloudStorage ? "cloud-uploads" : "uploads/products");
    } catch {
      setStatusMsg("Error de red al subir imágenes.");
    } finally {
      setUploading(false);
    }
  };

  const filteredFolders = folders.filter(
    (f) => !search || f.name.toLowerCase().includes(search.toLowerCase())
  );
  const filteredFiles = files.filter(
    (f) => !search || f.name.toLowerCase().includes(search.toLowerCase())
  );

  const formatBytes = (b?: number) => {
    if (!b) return "";
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`;
    return `${(b / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6">
      <div className="bg-white border border-[#B1C7D4] w-full max-w-5xl h-[85vh] flex flex-col shadow-2xl overflow-hidden font-[SpaceGrotesk] text-[#605246]">
        {/* Top Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#B1C7D4]/50 bg-[#F8FAFB]">
          <div className="flex items-center gap-2.5">
            <FolderOpen size={20} className="text-[#5E1C23]" />
            <div>
              <h3 className="font-archivo text-base sm:text-lg uppercase text-[#605246]">
                {title}
              </h3>
              <p className="text-[11px] text-[#849AAD]">
                {mode === "single"
                  ? "Haz clic en una imagen para seleccionarla como foto principal (o sube una desde tu equipo)."
                  : mode === "multiple"
                  ? "Selecciona una o varias fotos para el visor 360°, o usa 'Seleccionar toda la carpeta'."
                  : "Navega las carpetas donde están almacenadas las fotos del catálogo o sube nuevas."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={uploadInputRef}
              type="file"
              multiple={mode !== "single"}
              accept="image/jpeg,image/png,image/webp,image/avif"
              className="hidden"
              onChange={(e) => {
                handleUploadFromDevice(e.target.files);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => uploadInputRef.current?.click()}
              className="px-3.5 py-2 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-50 text-white text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 shadow-xs"
            >
              <Upload size={13} />
              <span>{uploading ? "Subiendo..." : "Subir de mi equipo"}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#849AAD] hover:text-[#605246]"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Body: Left Sidebar + Main Explorer Area */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* Quick Folders Sidebar */}
          <aside className="hidden md:flex flex-col w-52 border-r border-[#B1C7D4]/50 bg-[#F4F7F9] p-3 space-y-1 flex-shrink-0">
            <span className="text-[10px] font-bold uppercase tracking-widest text-[#849AAD] px-2 py-1">
              Ubicaciones
            </span>
            {QUICK_ROOTS.map((r) => {
              const active = currentPath === r.path;
              return (
                <button
                  key={r.path}
                  type="button"
                  onClick={() => loadFolder(r.path)}
                  className={`flex items-center gap-2 px-2.5 py-2 text-left text-xs font-bold rounded-sm transition-colors ${
                    active
                      ? "bg-[#5E1C23] text-white"
                      : "text-[#605246] hover:bg-white"
                  }`}
                >
                  <Folder size={14} />
                  <span className="truncate">{r.label}</span>
                </button>
              );
            })}
            {hasCloudStorage && (
              <button
                type="button"
                onClick={() => loadFolder("cloud-uploads")}
                className={`flex items-center gap-2 px-2.5 py-2 text-left text-xs font-bold rounded-sm transition-colors ${
                  currentPath === "cloud-uploads"
                    ? "bg-[#5E1C23] text-white"
                    : "text-[#605246] hover:bg-white"
                }`}
              >
                <Cloud size={14} />
                <span className="truncate">Nube (Vercel Blob)</span>
              </button>
            )}
          </aside>

          {/* Main Content */}
          <div className="flex-1 flex flex-col min-w-0">
            {/* Path Breadcrumb + Search Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-[#B1C7D4]/40 bg-white">
              <div className="flex items-center gap-1 text-xs font-mono overflow-x-auto">
                <button
                  type="button"
                  onClick={goUp}
                  disabled={breadcrumbs.length === 0}
                  className="p-1.5 border border-[#B1C7D4]/60 hover:bg-[#F4F7F9] disabled:opacity-30 mr-1"
                  title="Subir un nivel"
                >
                  <ArrowLeft size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => loadFolder("")}
                  className="px-1.5 py-0.5 hover:bg-[#F4F7F9] font-bold text-[#5E1C23]"
                >
                  public
                </button>
                {breadcrumbs.map((seg, i) => {
                  const segPath = breadcrumbs.slice(0, i + 1).join("/");
                  return (
                    <React.Fragment key={segPath}>
                      <ChevronRight size={12} className="text-[#849AAD]" />
                      <button
                        type="button"
                        onClick={() => loadFolder(segPath)}
                        className="px-1.5 py-0.5 hover:bg-[#F4F7F9] font-bold text-[#605246]"
                      >
                        {seg}
                      </button>
                    </React.Fragment>
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                {mode === "multiple" && filteredFiles.length > 0 && (
                  <button
                    type="button"
                    onClick={handleSelectAllInFolder}
                    className="px-2.5 py-1.5 bg-[#F4F7F9] hover:bg-[#5E1C23] hover:text-white border border-[#B1C7D4] text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 transition-colors"
                  >
                    <CheckSquare size={12} />
                    <span>Toda la carpeta ({filteredFiles.length})</span>
                  </button>
                )}

                <div className="relative">
                  <Search
                    size={13}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#849AAD]"
                  />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Filtrar carpeta o foto..."
                    className="bg-[#F4F7F9] border border-[#B1C7D4] pl-8 pr-3 py-1.5 text-xs focus:outline-none focus:border-[#5E1C23] w-44 sm:w-56"
                  />
                </div>
              </div>
            </div>

            {statusMsg && (
              <div className="px-4 py-2 bg-emerald-50 border-b border-emerald-200 text-emerald-800 text-xs font-bold">
                {statusMsg}
              </div>
            )}

            {/* Folders & Images Grid */}
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {loading ? (
                <div className="h-full flex items-center justify-center text-xs text-[#849AAD]">
                  Cargando carpeta...
                </div>
              ) : filteredFolders.length === 0 && filteredFiles.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-xs text-[#849AAD] space-y-2 py-12">
                  <ImageIcon size={32} className="opacity-40" />
                  <p>No hay carpetas ni imágenes en esta ubicación.</p>
                  <button
                    type="button"
                    onClick={() => uploadInputRef.current?.click()}
                    className="px-3.5 py-2 bg-[#5E1C23] text-white font-bold uppercase text-[10px] tracking-wider"
                  >
                    Subir imagen desde mi equipo
                  </button>
                </div>
              ) : (
                <>
                  {/* Subfolders */}
                  {filteredFolders.length > 0 && (
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-[#849AAD] mb-2">
                        Carpetas ({filteredFolders.length})
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                        {filteredFolders.map((folder) => (
                          <button
                            key={folder.path}
                            type="button"
                            onClick={() => loadFolder(folder.path)}
                            className="flex items-center gap-2.5 p-3 bg-[#F8FAFB] hover:bg-[#5E1C23]/5 border border-[#B1C7D4]/60 hover:border-[#5E1C23] text-left transition-colors group"
                          >
                            <Folder
                              size={20}
                              className="text-amber-600 group-hover:text-[#5E1C23] flex-shrink-0"
                            />
                            <div className="min-w-0">
                              <span className="block text-xs font-bold text-[#605246] truncate">
                                {folder.name}
                              </span>
                              {folder.itemCount !== undefined && (
                                <span className="block text-[10px] text-[#849AAD]">
                                  {folder.itemCount} elemento(s)
                                </span>
                              )}
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Image Files */}
                  {filteredFiles.length > 0 && (
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest text-[#849AAD] mb-2">
                        Imágenes ({filteredFiles.length})
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                        {filteredFiles.map((file) => {
                          const isSelected = selectedUrls.includes(file.url);
                          return (
                            <button
                              key={file.url}
                              type="button"
                              onClick={() => toggleSelect(file.url)}
                              onDoubleClick={() => {
                                if (mode === "single" && onSelect) {
                                  onSelect([file.url]);
                                  onClose();
                                }
                              }}
                              className={`relative group flex flex-col bg-white border-2 p-2 text-left transition-all ${
                                isSelected
                                  ? "border-[#5E1C23] ring-2 ring-[#5E1C23]/20 shadow-md"
                                  : "border-[#B1C7D4]/50 hover:border-[#605246]"
                              }`}
                            >
                              {isSelected && (
                                <span className="absolute top-2 right-2 z-10 w-5 h-5 rounded-full bg-[#5E1C23] text-white flex items-center justify-center shadow">
                                  <Check size={12} />
                                </span>
                              )}
                              <div className="relative w-full aspect-square bg-[#F8FAFB] flex items-center justify-center overflow-hidden mb-2">
                                <img
                                  src={file.url}
                                  alt={file.name}
                                  loading="lazy"
                                  className="w-full h-full object-contain p-1 group-hover:scale-105 transition-transform"
                                />
                              </div>
                              <span
                                className="text-[10px] font-mono font-bold text-[#605246] truncate w-full"
                                title={file.name}
                              >
                                {file.name}
                              </span>
                              {file.sizeBytes !== undefined && (
                                <span className="text-[9px] text-[#849AAD]">
                                  {formatBytes(file.sizeBytes)}
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Bottom Action Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-t border-[#B1C7D4]/50 bg-[#F8FAFB] text-xs">
          <div className="text-[#849AAD]">
            {mode === "browse" ? (
              <span>Haz clic en cualquier foto para copiar su ruta.</span>
            ) : (
              <span>
                <strong className="text-[#5E1C23]">{selectedUrls.length}</strong> imagen(es)
                seleccionada(s)
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white border border-[#B1C7D4] hover:bg-[#F4F7F9] text-[#605246] font-bold uppercase text-[11px]"
            >
              Cerrar
            </button>
            {mode !== "browse" && (
              <button
                type="button"
                disabled={selectedUrls.length === 0}
                onClick={() => {
                  if (onSelect && selectedUrls.length > 0) {
                    onSelect(selectedUrls);
                  }
                  onClose();
                }}
                className="px-5 py-2 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-40 text-white font-bold uppercase tracking-wider text-[11px] shadow-sm inline-flex items-center gap-1.5"
              >
                <Check size={14} />
                <span>
                  {mode === "single"
                    ? "Usar Imagen Seleccionada"
                    : `Agregar ${selectedUrls.length} Imagen(es)`}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
