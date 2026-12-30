"use client";

import React, { useState, useEffect } from "react";
import {
  Save,
  Check,
  RotateCcw,
  Type,
  Megaphone,
  Quote,
  Sparkles,
  Hammer,
  Film,
  ExternalLink,
  Globe,
  Plus,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { SiteTextsConfig } from "@/lib/types";
import { DEFAULT_SITE_TEXTS } from "@/lib/content/default-site-texts";
import { CruzDeHierro } from "@/components/ui/BravioLogo";

export default function AdminHomeEditorPage() {
  const [texts, setTexts] = useState<SiteTextsConfig>(DEFAULT_SITE_TEXTS);
  const [isSaving, setIsSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [activeBlock, setActiveBlock] = useState<
    "anuncio" | "hero" | "manifiesto" | "universo" | "catalogo" | "filtros" | "artesania" | "footer" | "global"
  >("global");
  const [newRuleOriginal, setNewRuleOriginal] = useState("");
  const [newRuleReplacement, setNewRuleReplacement] = useState("");
  const [newRulePage, setNewRulePage] = useState("*");

  const fetchContent = async () => {
    try {
      const res = await fetch("/api/admin/content/home");
      const data = await res.json();
      if (data.success && data.texts) {
        setTexts({ ...DEFAULT_SITE_TEXTS, ...data.texts });
      }
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    fetchContent();
  }, []);

  const updateField = <K extends keyof SiteTextsConfig>(key: K, value: SiteTextsConfig[K]) => {
    setTexts((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      const res = await fetch("/api/admin/content/home", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texts }),
      });
      const data = await res.json();
      if (data.success && data.texts) {
        setTexts(data.texts);
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 3000);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = async () => {
    if (!confirm("¿Restaurar todas las frases y textos del sitio a los originales?")) return;
    setIsSaving(true);
    try {
      const res = await fetch("/api/admin/content/home", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resetDefaults: true }),
      });
      const data = await res.json();
      if (data.success && data.texts) {
        setTexts(data.texts);
        setSavedNotice(true);
        setTimeout(() => setSavedNotice(false), 3000);
      }
    } finally {
      setIsSaving(false);
    }
  };

  const BLOCKS = [
    { id: "global", label: "Cualquier Texto del Sitio", icon: Globe },
    { id: "anuncio", label: "Barra de Anuncios", icon: Megaphone },
    { id: "hero", label: "Hero / Video Inicial", icon: Film },
    { id: "manifiesto", label: "Manifiesto de Marca", icon: Quote },
    { id: "universo", label: "Colecciones (Hombre / Mujer)", icon: Sparkles },
    { id: "catalogo", label: "Catálogo Destacado (Home)", icon: Type },
    { id: "filtros", label: "Títulos y Filtros de Piel", icon: Type },
    { id: "artesania", label: "Artesanía & Taller León", icon: Hammer },
    { id: "footer", label: "Pie de Página (Footer)", icon: Type },
  ] as const;

  const handleAddGlobalRule = () => {
    if (!newRuleOriginal.trim()) return;
    const rule = {
      id: `ovr-${Date.now()}`,
      original: newRuleOriginal.trim(),
      replacement: newRuleReplacement,
      page: newRulePage.trim() || "*",
    };
    updateField("textOverrides", [...(texts.textOverrides || []), rule]);
    setNewRuleOriginal("");
    setNewRuleReplacement("");
    setNewRulePage("*");
  };

  const handleRemoveGlobalRule = (id: string) => {
    updateField(
      "textOverrides",
      (texts.textOverrides || []).filter((r) => r.id !== id)
    );
  };

  return (
    <div className="space-y-8 max-w-6xl font-[SpaceGrotesk] text-[#605246]">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#B1C7D4]/40 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <CruzDeHierro size={14} color="#5E1C23" />
            <span className="text-[10px] uppercase tracking-[0.2em] text-[#849AAD] font-bold">
              Editor de Textos & Frases del Sitio
            </span>
          </div>
          <h1 className="font-archivo text-2xl sm:text-3xl text-[#605246] uppercase tracking-wide">
            FRASES, TITULARES Y PORTADA
          </h1>
          <p className="text-xs text-[#849AAD] mt-1">
            Modifica cualquier frase, titular, manifiesto, botón o cinta de anuncios del sitio web en vivo sin tocar código.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            href="/"
            target="_blank"
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-white border border-[#B1C7D4] hover:bg-[#F4F7F9] text-xs font-bold uppercase tracking-wider text-[#605246]"
          >
            <ExternalLink size={13} />
            <span>Ver Sitio</span>
          </Link>

          <button
            type="button"
            onClick={handleReset}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 bg-white border border-[#B1C7D4] hover:bg-[#F4F7F9] text-xs font-bold uppercase tracking-wider text-[#605246]"
          >
            <RotateCcw size={13} />
            <span>Restaurar</span>
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-50 text-white text-xs font-bold tracking-widest uppercase transition-colors shadow-sm"
          >
            {savedNotice ? (
              <>
                <Check className="w-4 h-4 text-emerald-300" />
                <span>¡Cambios Publicados!</span>
              </>
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>{isSaving ? "Guardando..." : "Publicar Cambios"}</span>
              </>
            )}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Navigation (4 cols) */}
        <div className="lg:col-span-4 bg-white border border-[#B1C7D4]/60 rounded-sm shadow-xs p-4 space-y-1.5">
          <span className="text-[10px] font-bold uppercase tracking-widest text-[#849AAD] px-2 pb-1 block">
            Secciones Editables
          </span>
          {BLOCKS.map((b) => {
            const Icon = b.icon;
            const active = activeBlock === b.id;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setActiveBlock(b.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-3 text-left text-xs font-bold uppercase tracking-wider transition-colors border ${
                  active
                    ? "bg-[#5E1C23] border-[#5E1C23] text-white shadow-xs"
                    : "bg-[#F8FAFB] border-[#B1C7D4]/40 text-[#605246] hover:bg-[#F4F7F9]"
                }`}
              >
                <Icon size={15} />
                <span>{b.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right Editor Panel (8 cols) */}
        <div className="lg:col-span-8 bg-white border border-[#B1C7D4]/60 rounded-sm shadow-xs p-6 space-y-5 text-xs">
          {activeBlock === "global" && (
            <div className="space-y-5">
              <div className="border-b border-[#B1C7D4]/40 pb-3">
                <h2 className="font-archivo text-base uppercase text-[#605246]">
                  Editor Universal · Cambia Cualquier Texto de Cualquier Página
                </h2>
                <p className="text-[11px] text-[#849AAD] mt-1">
                  Copia cualquier frase, título, botón o párrafo exacto que veas en el sitio (Mujer, Historia, Cruz de Hierro, Cuidados, Envíos, FAQ, Legales, Menú, etc.), escribe el nuevo texto y pulsa <strong>Publicar Cambios</strong>.
                </p>
              </div>

              {/* Add Rule Form */}
              <div className="p-4 bg-[#F4F7F9] border border-[#B1C7D4]/60 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block uppercase font-bold text-[10px] text-[#605246] mb-1">
                      Texto Exacto Actual en el Sitio *
                    </label>
                    <input
                      type="text"
                      value={newRuleOriginal}
                      onChange={(e) => setNewRuleOriginal(e.target.value)}
                      placeholder="Ej. Grabados Exóticos"
                      className="w-full bg-white border border-[#B1C7D4] p-2.5 text-xs focus:outline-none focus:border-[#5E1C23]"
                    />
                  </div>
                  <div>
                    <label className="block uppercase font-bold text-[10px] text-[#605246] mb-1">
                      Nuevo Texto que Quieres Mostrar
                    </label>
                    <input
                      type="text"
                      value={newRuleReplacement}
                      onChange={(e) => setNewRuleReplacement(e.target.value)}
                      placeholder="Ej. Piel Grabada Artesanal"
                      className="w-full bg-white border border-[#B1C7D4] p-2.5 text-xs focus:outline-none focus:border-[#5E1C23]"
                    />
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
                  <div className="flex-1">
                    <label className="block uppercase font-bold text-[10px] text-[#849AAD] mb-1">
                      Aplicar en Página (deja * para todo el sitio, o ej. /mujer, /historia)
                    </label>
                    <input
                      type="text"
                      value={newRulePage}
                      onChange={(e) => setNewRulePage(e.target.value)}
                      placeholder="*"
                      className="w-full bg-white border border-[#B1C7D4] p-2 font-mono text-xs focus:outline-none focus:border-[#5E1C23]"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddGlobalRule}
                    disabled={!newRuleOriginal.trim()}
                    className="px-4 py-2.5 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-40 text-white text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5"
                  >
                    <Plus size={14} />
                    <span>Agregar Cambio</span>
                  </button>
                </div>
              </div>

              {/* Active Rules List */}
              <div className="space-y-2">
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#849AAD] block">
                  Reglas Activas ({(texts.textOverrides || []).length})
                </span>
                {(texts.textOverrides || []).length === 0 ? (
                  <p className="text-xs text-[#849AAD] p-6 text-center bg-[#F8FAFB] border border-dashed border-[#B1C7D4]">
                    Aún no has agregado reemplazos globales. Agrega uno arriba y luego pulsa <strong>Publicar Cambios</strong>.
                  </p>
                ) : (
                  <div className="divide-y divide-[#B1C7D4]/40 border border-[#B1C7D4]/60">
                    {(texts.textOverrides || []).map((rule) => (
                      <div key={rule.id} className="p-3 bg-white flex items-center justify-between gap-3">
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="px-2 py-0.5 bg-red-50 text-red-700 border border-red-200 line-through">
                              {rule.original}
                            </span>
                            <span className="text-[#849AAD] font-bold">→</span>
                            <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
                              {rule.replacement || "(ocultar texto)"}
                            </span>
                          </div>
                          <span className="text-[10px] font-mono text-[#849AAD] block">
                            Alcance: {rule.page === "*" || !rule.page ? "Todo el sitio" : rule.page}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveGlobalRule(rule.id)}
                          className="p-1.5 text-red-600 hover:bg-red-50 border border-red-200"
                          title="Eliminar regla"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeBlock === "footer" && (
            <div className="space-y-4">
              <h2 className="font-archivo text-base uppercase text-[#605246] border-b border-[#B1C7D4]/40 pb-2">
                Pie de Página (Footer Global)
              </h2>
              <div>
                <label className="block uppercase font-bold tracking-wider mb-1.5">
                  Lema Principal
                </label>
                <input
                  type="text"
                  value={texts.footerTagline}
                  onChange={(e) => updateField("footerTagline", e.target.value)}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-3"
                />
              </div>
              <div>
                <label className="block uppercase font-bold tracking-wider mb-1.5">
                  Descripción de Marca en el Footer
                </label>
                <textarea
                  rows={3}
                  value={texts.footerDescription}
                  onChange={(e) => updateField("footerDescription", e.target.value)}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-3"
                />
              </div>
              <div>
                <label className="block uppercase font-bold tracking-wider mb-1.5">
                  Número de WhatsApp (con código país 52)
                </label>
                <input
                  type="text"
                  value={texts.footerWhatsapp}
                  onChange={(e) => updateField("footerWhatsapp", e.target.value)}
                  placeholder="524777296578"
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-3 font-mono"
                />
              </div>
            </div>
          )}

          {activeBlock === "anuncio" && (
            <div className="space-y-4">
              <h2 className="font-archivo text-base uppercase text-[#605246] border-b border-[#B1C7D4]/40 pb-2">
                Barra Superior de Anuncios / Promociones
              </h2>
              <label className="flex items-center gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={texts.announcementEnabled}
                  onChange={(e) => updateField("announcementEnabled", e.target.checked)}
                  className="accent-[#5E1C23] w-4 h-4"
                />
                <span className="font-bold text-[#605246]">
                  Mostrar cintillo de anuncio arriba del video principal
                </span>
              </label>
              <div>
                <label className="block uppercase font-bold tracking-wider mb-1.5">
                  Texto del Cintillo
                </label>
                <input
                  type="text"
                  value={texts.announcementText}
                  onChange={(e) => updateField("announcementText", e.target.value)}
                  placeholder="Ej. Envío gratis a todo México · 10% OFF en tu primera compra"
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-3 focus:outline-none focus:border-[#5E1C23]"
                />
              </div>
              {texts.announcementEnabled && (
                <div className="p-2.5 bg-[#5E1C23] text-white text-center text-[11px] font-bold uppercase tracking-[0.2em]">
                  {texts.announcementText}
                </div>
              )}
            </div>
          )}

          {activeBlock === "hero" && (
            <div className="space-y-4">
              <h2 className="font-archivo text-base uppercase text-[#605246] border-b border-[#B1C7D4]/40 pb-2">
                Hero / Video de Portada
              </h2>
              <div>
                <label className="block uppercase font-bold tracking-wider mb-1.5">
                  Frase Opcional sobre el Video (déjalo vacío para video 100% limpio)
                </label>
                <input
                  type="text"
                  value={texts.heroHeadline}
                  onChange={(e) => updateField("heroHeadline", e.target.value)}
                  placeholder="Opcional: Ej. WESTERN PARA LA VIDA ACTUAL"
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-3 focus:outline-none focus:border-[#5E1C23]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1.5">
                    Texto del Botón Principal
                  </label>
                  <input
                    type="text"
                    value={texts.heroCtaText}
                    onChange={(e) => updateField("heroCtaText", e.target.value)}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-3 focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1.5">
                    Ruta Destino del Botón
                  </label>
                  <input
                    type="text"
                    value={texts.heroCtaLink}
                    onChange={(e) => updateField("heroCtaLink", e.target.value)}
                    placeholder="/coleccion/sinaloa"
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-3 font-mono focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
              </div>
            </div>
          )}

          {activeBlock === "manifiesto" && (
            <div className="space-y-4">
              <h2 className="font-archivo text-base uppercase text-[#605246] border-b border-[#B1C7D4]/40 pb-2">
                Manifiesto de Marca
              </h2>
              <div>
                <label className="block uppercase font-bold tracking-wider mb-1.5">
                  Etiqueta Superior
                </label>
                <input
                  type="text"
                  value={texts.manifestoLabel}
                  onChange={(e) => updateField("manifestoLabel", e.target.value)}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-3 focus:outline-none focus:border-[#5E1C23]"
                />
              </div>
              <div>
                <label className="block uppercase font-bold tracking-wider mb-1.5">
                  Frase Principal del Manifiesto
                </label>
                <textarea
                  rows={4}
                  value={texts.manifestoQuote}
                  onChange={(e) => updateField("manifestoQuote", e.target.value)}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-3 text-sm leading-relaxed focus:outline-none focus:border-[#5E1C23]"
                />
              </div>
              <div>
                <label className="block uppercase font-bold tracking-wider mb-1.5">
                  Pie de Firma
                </label>
                <input
                  type="text"
                  value={texts.manifestoFooter}
                  onChange={(e) => updateField("manifestoFooter", e.target.value)}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-3 focus:outline-none focus:border-[#5E1C23]"
                />
              </div>
            </div>
          )}

          {activeBlock === "universo" && (
            <div className="space-y-5">
              <h2 className="font-archivo text-base uppercase text-[#605246] border-b border-[#B1C7D4]/40 pb-2">
                Sección Colecciones (Hombre / Mujer)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Subtítulo Superior</label>
                  <input
                    type="text"
                    value={texts.universeEyebrow}
                    onChange={(e) => updateField("universeEyebrow", e.target.value)}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5"
                  />
                </div>
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Título de Sección</label>
                  <input
                    type="text"
                    value={texts.universeTitle}
                    onChange={(e) => updateField("universeTitle", e.target.value)}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5"
                  />
                </div>
              </div>

              <div className="p-4 bg-[#F8FAFB] border border-[#B1C7D4]/50 space-y-3">
                <h3 className="font-bold uppercase text-[#5E1C23]">Tarjeta Hombre</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={texts.menTag}
                    onChange={(e) => updateField("menTag", e.target.value)}
                    placeholder="Etiqueta"
                    className="bg-white border border-[#B1C7D4] p-2"
                  />
                  <input
                    type="text"
                    value={texts.menTitle}
                    onChange={(e) => updateField("menTitle", e.target.value)}
                    placeholder="Título"
                    className="bg-white border border-[#B1C7D4] p-2"
                  />
                </div>
                <textarea
                  rows={2}
                  value={texts.menDescription}
                  onChange={(e) => updateField("menDescription", e.target.value)}
                  className="w-full bg-white border border-[#B1C7D4] p-2"
                />
                <input
                  type="text"
                  value={texts.menCta}
                  onChange={(e) => updateField("menCta", e.target.value)}
                  placeholder="Texto del enlace"
                  className="w-full bg-white border border-[#B1C7D4] p-2"
                />
              </div>

              <div className="p-4 bg-[#F8FAFB] border border-[#B1C7D4]/50 space-y-3">
                <h3 className="font-bold uppercase text-[#5E1C23]">Tarjeta Mujer</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={texts.womenTag}
                    onChange={(e) => updateField("womenTag", e.target.value)}
                    placeholder="Etiqueta"
                    className="bg-white border border-[#B1C7D4] p-2"
                  />
                  <input
                    type="text"
                    value={texts.womenTitle}
                    onChange={(e) => updateField("womenTitle", e.target.value)}
                    placeholder="Título"
                    className="bg-white border border-[#B1C7D4] p-2"
                  />
                </div>
                <textarea
                  rows={2}
                  value={texts.womenDescription}
                  onChange={(e) => updateField("womenDescription", e.target.value)}
                  className="w-full bg-white border border-[#B1C7D4] p-2"
                />
                <input
                  type="text"
                  value={texts.womenCta}
                  onChange={(e) => updateField("womenCta", e.target.value)}
                  placeholder="Texto del enlace"
                  className="w-full bg-white border border-[#B1C7D4] p-2"
                />
              </div>
            </div>
          )}

          {activeBlock === "catalogo" && (
            <div className="space-y-4">
              <h2 className="font-archivo text-base uppercase text-[#605246] border-b border-[#B1C7D4]/40 pb-2">
                Encabezado de Catálogo Destacado
              </h2>
              <div>
                <label className="block uppercase font-bold tracking-wider mb-1.5">
                  Subtítulo Superior
                </label>
                <input
                  type="text"
                  value={texts.featuredEyebrow}
                  onChange={(e) => updateField("featuredEyebrow", e.target.value)}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-3"
                />
              </div>
              <div>
                <label className="block uppercase font-bold tracking-wider mb-1.5">
                  Título Principal
                </label>
                <input
                  type="text"
                  value={texts.featuredTitle}
                  onChange={(e) => updateField("featuredTitle", e.target.value)}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-3"
                />
              </div>
            </div>
          )}

          {activeBlock === "filtros" && (
            <div className="space-y-4">
              <h2 className="font-archivo text-base uppercase text-[#605246] border-b border-[#B1C7D4]/40 pb-2">
                Títulos de Colección y Botones de Filtro de Piel (/hombre y /coleccion)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">
                    Etiqueta Superior del Catálogo
                  </label>
                  <input
                    type="text"
                    value={texts.catalogEyebrow}
                    onChange={(e) => updateField("catalogEyebrow", e.target.value)}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5"
                  />
                </div>
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">
                    Etiqueta Barra de Filtros
                  </label>
                  <input
                    type="text"
                    value={texts.filterLabel}
                    onChange={(e) => updateField("filterLabel", e.target.value)}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5"
                  />
                </div>
              </div>

              <div className="p-4 bg-[#F8FAFB] border border-[#B1C7D4]/50 space-y-3">
                <h3 className="font-bold uppercase text-[#5E1C23]">Botones de Filtro de Piel</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-[#849AAD] mb-1">Filtro 1 (Todos)</label>
                    <input
                      type="text"
                      value={texts.filterAll}
                      onChange={(e) => updateField("filterAll", e.target.value)}
                      className="w-full bg-white border border-[#B1C7D4] p-2"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-[#849AAD] mb-1">Filtro 2 (Gamuza)</label>
                    <input
                      type="text"
                      value={texts.filterSuede}
                      onChange={(e) => updateField("filterSuede", e.target.value)}
                      className="w-full bg-white border border-[#B1C7D4] p-2"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-[#849AAD] mb-1">Filtro 3 (Vacuno / Res)</label>
                    <input
                      type="text"
                      value={texts.filterCowhide}
                      onChange={(e) => updateField("filterCowhide", e.target.value)}
                      className="w-full bg-white border border-[#B1C7D4] p-2"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] uppercase font-bold text-[#849AAD] mb-1">Filtro 4 (Grabados / Exóticos)</label>
                    <input
                      type="text"
                      value={texts.filterExotic}
                      onChange={(e) => updateField("filterExotic", e.target.value)}
                      placeholder="Ej. Piel Grabada / Grabados Exóticos"
                      className="w-full bg-white border border-[#5E1C23] p-2 font-bold"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Título Colección Caballero</label>
                  <input
                    type="text"
                    value={texts.catalogMenTitle}
                    onChange={(e) => updateField("catalogMenTitle", e.target.value)}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5"
                  />
                </div>
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Título Colección Dama</label>
                  <input
                    type="text"
                    value={texts.catalogWomenTitle}
                    onChange={(e) => updateField("catalogWomenTitle", e.target.value)}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5"
                  />
                </div>
              </div>
              <div>
                <label className="block uppercase font-bold tracking-wider mb-1">Descripción Colección Caballero</label>
                <textarea
                  rows={2}
                  value={texts.catalogMenSubtitle}
                  onChange={(e) => updateField("catalogMenSubtitle", e.target.value)}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5"
                />
              </div>
            </div>
          )}

          {activeBlock === "artesania" && (
            <div className="space-y-4">
              <h2 className="font-archivo text-base uppercase text-[#605246] border-b border-[#B1C7D4]/40 pb-2">
                Sección Origen Artesanal · León, Guanajuato
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Etiqueta sobre Foto</label>
                  <input
                    type="text"
                    value={texts.craftImageBadge}
                    onChange={(e) => updateField("craftImageBadge", e.target.value)}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5"
                  />
                </div>
                <div>
                  <label className="block uppercase font-bold tracking-wider mb-1">Título sobre Foto</label>
                  <input
                    type="text"
                    value={texts.craftImageTitle}
                    onChange={(e) => updateField("craftImageTitle", e.target.value)}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5"
                  />
                </div>
              </div>
              <div>
                <label className="block uppercase font-bold tracking-wider mb-1">Subtítulo Superior</label>
                <input
                  type="text"
                  value={texts.craftEyebrow}
                  onChange={(e) => updateField("craftEyebrow", e.target.value)}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5"
                />
              </div>
              <div>
                <label className="block uppercase font-bold tracking-wider mb-1">Titular</label>
                <input
                  type="text"
                  value={texts.craftTitle}
                  onChange={(e) => updateField("craftTitle", e.target.value)}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5"
                />
              </div>
              <div>
                <label className="block uppercase font-bold tracking-wider mb-1">Narrativa del Taller</label>
                <textarea
                  rows={3}
                  value={texts.craftDescription}
                  onChange={(e) => updateField("craftDescription", e.target.value)}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-3 bg-[#F8FAFB] border border-[#B1C7D4]/50 space-y-2">
                  <input
                    type="text"
                    value={texts.craftPillar1Title}
                    onChange={(e) => updateField("craftPillar1Title", e.target.value)}
                    className="w-full bg-white border border-[#B1C7D4] p-2 font-bold"
                  />
                  <textarea
                    rows={2}
                    value={texts.craftPillar1Desc}
                    onChange={(e) => updateField("craftPillar1Desc", e.target.value)}
                    className="w-full bg-white border border-[#B1C7D4] p-2"
                  />
                </div>
                <div className="p-3 bg-[#F8FAFB] border border-[#B1C7D4]/50 space-y-2">
                  <input
                    type="text"
                    value={texts.craftPillar2Title}
                    onChange={(e) => updateField("craftPillar2Title", e.target.value)}
                    className="w-full bg-white border border-[#B1C7D4] p-2 font-bold"
                  />
                  <textarea
                    rows={2}
                    value={texts.craftPillar2Desc}
                    onChange={(e) => updateField("craftPillar2Desc", e.target.value)}
                    className="w-full bg-white border border-[#B1C7D4] p-2"
                  />
                </div>
              </div>
              <div>
                <label className="block uppercase font-bold tracking-wider mb-1">Texto del Enlace</label>
                <input
                  type="text"
                  value={texts.craftCta}
                  onChange={(e) => updateField("craftCta", e.target.value)}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] p-2.5"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
