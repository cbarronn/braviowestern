"use client";

import React, { useState, useMemo, useRef, useEffect } from "react";
import { Search, X, Check, Filter } from "lucide-react";

export interface PickerProduct {
  id?: string;
  sku: string;
  name: string;
  price?: number;
  leatherType?: string;
  color?: string;
  gender?: string;
  collectionId?: string;
  featuredImage?: string;
  variants?: { size: string; stock: number }[];
}

interface ModelSearchPickerProps {
  products: PickerProduct[];
  value: string; // selected SKU
  onChange: (sku: string, product?: PickerProduct) => void;
  placeholder?: string;
  showPrice?: boolean;
  showStock?: boolean;
  showFilters?: boolean;
  compact?: boolean;
  className?: string;
}

export default function ModelSearchPicker({
  products,
  value,
  onChange,
  placeholder = "Teclea modelo, SKU, piel o color para buscar...",
  showPrice = true,
  showStock = true,
  showFilters = true,
  compact = false,
  className = "",
}: ModelSearchPickerProps) {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [genderFilter, setGenderFilter] = useState<string>("all");
  const [leatherFilter, setLeatherFilter] = useState<string>("all");
  const [highlightIndex, setHighlightIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selectedProduct = useMemo(
    () => products.find((p) => p.sku === value) || null,
    [products, value]
  );

  // Extract distinct leather families for quick filtering
  const leatherOptions = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.leatherType) set.add(p.leatherType);
    });
    return Array.from(set).sort();
  }, [products]);

  const hasActiveFilter = query.trim().length > 0 || genderFilter !== "all" || leatherFilter !== "all";

  // Search-as-you-type: only list results when typing or when a filter chip is active
  const matches = useMemo(() => {
    if (!hasActiveFilter) return [];
    const q = query.trim().toLowerCase();
    return products
      .filter((p) => {
        if (genderFilter !== "all" && (p.gender || "").toLowerCase() !== genderFilter) {
          return false;
        }
        if (leatherFilter !== "all" && (p.leatherType || "") !== leatherFilter) {
          return false;
        }
        if (!q) return true;
        return (
          p.name.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          (p.leatherType || "").toLowerCase().includes(q) ||
          (p.color || "").toLowerCase().includes(q) ||
          (p.collectionId || "").toLowerCase().includes(q)
        );
      })
      .slice(0, 12);
  }, [products, query, genderFilter, leatherFilter, hasActiveFilter]);

  useEffect(() => {
    setHighlightIndex(0);
  }, [query, genderFilter, leatherFilter]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelect = (p: PickerProduct) => {
    onChange(p.sku, p);
    setQuery("");
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen) {
      if (e.key === "ArrowDown" || e.key === "Enter") setIsOpen(true);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIndex((i) => Math.min(i + 1, Math.max(matches.length - 1, 0)));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && matches[highlightIndex]) {
      e.preventDefault();
      handleSelect(matches[highlightIndex]);
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  const getTotalStock = (p: PickerProduct) =>
    (p.variants || []).reduce((acc, v) => acc + (Number(v.stock) || 0), 0);

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {/* Selected badge + Search input */}
      <div className="relative">
        <Search
          size={compact ? 12 : 14}
          className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#849AAD] pointer-events-none"
        />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            if (!isOpen) setIsOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={
            selectedProduct
              ? `${selectedProduct.sku} · ${selectedProduct.name} (teclea para cambiar)`
              : placeholder
          }
          className={`w-full bg-[#F4F7F9] border border-[#B1C7D4] focus:border-[#5E1C23] focus:bg-white rounded-sm outline-none text-[#605246] placeholder-[#605246]/70 transition-colors ${
            compact ? "pl-7 pr-7 py-1.5 text-[11px]" : "pl-8 pr-8 py-2 text-xs"
          } ${selectedProduct && !query ? "font-bold" : ""}`}
        />
        {(query || (selectedProduct && isOpen)) && (
          <button
            type="button"
            onClick={() => {
              setQuery("");
              setGenderFilter("all");
              setLeatherFilter("all");
              inputRef.current?.focus();
            }}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-[#849AAD] hover:text-[#5E1C23]"
            title="Limpiar búsqueda"
          >
            <X size={13} />
          </button>
        )}
      </div>

      {/* Selected summary pill when closed */}
      {selectedProduct && !isOpen && !compact && (
        <div className="mt-1 flex items-center justify-between gap-2 text-[10px] text-[#849AAD] px-0.5">
          <span className="truncate">
            <strong className="font-mono text-[#5E1C23]">{selectedProduct.sku}</strong>
            {selectedProduct.leatherType ? ` · ${selectedProduct.leatherType}` : ""}
          </span>
          {showPrice && typeof selectedProduct.price === "number" && (
            <span className="font-mono font-bold text-[#605246] flex-shrink-0">
              ${selectedProduct.price.toLocaleString("es-MX")}
            </span>
          )}
        </div>
      )}

      {/* Search-as-you-type Floating Panel */}
      {isOpen && (
        <div className="absolute left-0 right-0 mt-1 bg-white border border-[#5E1C23]/40 rounded-sm shadow-2xl z-50 overflow-hidden min-w-[260px]">
          {showFilters && (
            <div className="px-2.5 py-2 bg-[#F8FAFB] border-b border-[#B1C7D4]/50 flex flex-wrap items-center gap-1.5 text-[10px]">
              <Filter size={11} className="text-[#849AAD] flex-shrink-0" />
              {[
                { id: "all", label: "Todos" },
                { id: "hombre", label: "Hombre" },
                { id: "mujer", label: "Mujer" },
              ].map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setGenderFilter(g.id)}
                  className={`px-2 py-0.5 rounded-sm font-bold uppercase transition-colors ${
                    genderFilter === g.id
                      ? "bg-[#5E1C23] text-white"
                      : "bg-white border border-[#B1C7D4]/70 text-[#605246] hover:border-[#5E1C23]"
                  }`}
                >
                  {g.label}
                </button>
              ))}

              {leatherOptions.length > 0 && (
                <select
                  value={leatherFilter}
                  onChange={(e) => setLeatherFilter(e.target.value)}
                  className="ml-auto bg-white border border-[#B1C7D4] rounded-sm px-1.5 py-0.5 text-[10px] text-[#605246] max-w-[140px]"
                  aria-label="Filtrar por piel"
                >
                  <option value="all">Todas las pieles</option>
                  {leatherOptions.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {/* Results area */}
          {!hasActiveFilter ? (
            <div className="px-3 py-4 text-center text-[11px] text-[#849AAD]">
              <p className="font-bold text-[#605246]">
                Escribe para buscar entre {products.length} modelos
              </p>
              <p className="text-[10px] mt-0.5">
                Busca por nombre, SKU, piel o color — o elige un filtro arriba.
              </p>
            </div>
          ) : matches.length === 0 ? (
            <div className="px-3 py-4 text-center text-[11px] text-[#849AAD]">
              Sin coincidencias para &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <ul className="max-h-60 overflow-y-auto divide-y divide-[#B1C7D4]/30">
              {matches.map((p, idx) => {
                const isSelected = p.sku === value;
                const isHighlighted = idx === highlightIndex;
                const stock = getTotalStock(p);
                return (
                  <li key={p.sku}>
                    <button
                      type="button"
                      onMouseEnter={() => setHighlightIndex(idx)}
                      onClick={() => handleSelect(p)}
                      className={`w-full text-left px-3 py-2 flex items-center justify-between gap-2 transition-colors ${
                        isHighlighted
                          ? "bg-[#FAF5F5]"
                          : isSelected
                          ? "bg-[#F4F7F9]"
                          : "hover:bg-[#F8FAFB]"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[10px] font-bold text-[#5E1C23]">
                            {p.sku}
                          </span>
                          <span className="text-xs font-bold text-[#605246] truncate">
                            {p.name}
                          </span>
                          {isSelected && (
                            <Check size={12} className="text-emerald-600 flex-shrink-0" />
                          )}
                        </div>
                        <div className="text-[10px] text-[#849AAD] truncate">
                          {p.leatherType || "Piel genuina"}
                          {p.color ? ` · ${p.color}` : ""}
                          {showStock && p.variants ? ` · ${stock} pares` : ""}
                        </div>
                      </div>
                      {showPrice && typeof p.price === "number" && (
                        <span className="font-mono text-[11px] font-bold text-[#605246] flex-shrink-0">
                          ${p.price.toLocaleString("es-MX")}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
