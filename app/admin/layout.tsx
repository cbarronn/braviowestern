"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Package,
  Boxes,
  ShoppingBag,
  Users,
  Tag,
  BarChart3,
  Image as ImageIcon,
  Music,
  LayoutTemplate,
  Video,
  FolderKanban,
  Megaphone,
  Shield,
  ShieldAlert,
  CreditCard,
  ExternalLink,
  ChevronRight,
  ChevronDown,
  LogOut,
  User,
  Mail,
  Handshake,
  Radio,
  MapPin,
  Monitor,
  Clock,
  Wallet,
  Store,
  Factory,
  RefreshCw,
  QrCode,
  BookOpen,
  Search,
  X,
  FileBarChart2,
  Eye,
  Sparkles,
} from "lucide-react";
import { CruzDeHierro } from "@/components/ui/BravioLogo";

interface OnlineAdminUser {
  email: string;
  name: string;
  role: string;
  currentPath: string;
  sectionLabel: string;
  ip: string;
  browser: string;
  os: string;
  city: string;
  country: string;
  connectedSince: string;
  lastSeen: string;
  secondsAgo: number;
  isOnline: boolean;
}

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  matchPath?: string;
}

interface NavGroup {
  id: string;
  label: string;
  badge?: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: "ventas",
    label: "Ventas & Clientes",
    badge: "PRINCIPAL",
    items: [
      { href: "/admin/pos", label: "Venta Directa (POS)", icon: Store },
      { href: "/admin/orders", label: "Pedidos & Envíos", icon: ShoppingBag },
      { href: "/admin/consignment", label: "Consignación & Socios", icon: Handshake },
      { href: "/admin/postventa", label: "Carritos & Garantías", icon: RefreshCw },
      { href: "/admin/customers", label: "Clientes (CRM)", icon: Users },
    ],
  },
  {
    id: "catalogo",
    label: "Catálogo & Taller",
    items: [
      { href: "/admin/products", label: "Catálogo de Modelos", icon: Package },
      { href: "/admin/inventory", label: "Inventario & Kárdex", icon: Boxes },
      { href: "/admin/production", label: "Taller & Costeo", icon: Factory },
      { href: "/admin/labels", label: "Etiquetas QR Cajas", icon: QrCode },
    ],
  },
  {
    id: "sitio",
    label: "Sitio Web & Marketing",
    items: [
      { href: "/admin/media", label: "Multimedia (Fotos/Videos)", icon: ImageIcon },
      { href: "/admin/content/home", label: "Editor del Home", icon: LayoutTemplate },
      { href: "/admin/content/intro", label: "Intro Cinematográfica", icon: Video },
      { href: "/admin/collections", label: "Colecciones", icon: FolderKanban },
      { href: "/admin/campaigns", label: "Campañas (Mujer 2026)", icon: Megaphone },
      { href: "/admin/media/audio", label: "Audio Ambiental", icon: Music },
      { href: "/admin/promotions", label: "Promociones & Cupones", icon: Tag },
      { href: "/admin/newsletter", label: "Newsletter & Envíos", icon: Mail },
    ],
  },
  {
    id: "sistema",
    label: "Sistema & Seguridad",
    items: [
      { href: "/admin/settings/payments", label: "Métodos de Pago & SPEI", icon: CreditCard },
      { href: "/admin/users", label: "Usuarios & Roles", icon: Shield },
      { href: "/admin/audit", label: "Seguridad & Auditoría", icon: ShieldAlert },
    ],
  },
  {
    id: "reportes",
    label: "Solo Reportes",
    badge: "BI",
    items: [
      { href: "/admin/reports", label: "Centro de Reportes", icon: FileBarChart2, matchPath: "/admin/reports" },
      { href: "/admin/reports?tab=trafico", label: "Tráfico & Visitas Web", icon: Eye, matchPath: "/admin/reports?tab=trafico" },
      { href: "/admin/reports?tab=intereses", label: "Interés por Modelo", icon: Sparkles, matchPath: "/admin/reports?tab=intereses" },
      { href: "/admin/finance", label: "Gastos & Balance P&L", icon: Wallet, matchPath: "/admin/finance" },
      { href: "/admin/labels?tab=digest", label: "Resumen Semanal Correo", icon: Mail, matchPath: "/admin/labels?tab=digest" },
    ],
  },
];

function findGroupForPath(pathname: string): string {
  for (const group of NAV_GROUPS) {
    if (group.items.some((i) => i.href.split("?")[0] === pathname)) {
      return group.id;
    }
  }
  return "ventas";
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<{ name: string; email: string; role: string } | null>(null);
  const [onlineAdmins, setOnlineAdmins] = useState<OnlineAdminUser[]>([]);
  const [presenceOpen, setPresenceOpen] = useState(false);
  const [menuQuery, setMenuQuery] = useState("");
  const [openGroup, setOpenGroup] = useState<string>(() => findGroupForPath(pathname));
  const presenceRef = useRef<HTMLDivElement | null>(null);

  // Auto-open only the active section's group when navigating (keeps sidebar short)
  useEffect(() => {
    if (pathname !== "/admin" && pathname !== "/admin/login") {
      setOpenGroup(findGroupForPath(pathname));
    }
  }, [pathname]);

  useEffect(() => {
    if (pathname === "/admin/login") return;

    fetch("/api/admin/auth/session")
      .then((res) => {
        if (!res.ok) throw new Error("Unauthenticated");
        return res.json();
      })
      .then((data) => {
        if (data.authenticated && data.user) {
          setCurrentUser(data.user);
        } else {
          router.push("/admin/login");
        }
      })
      .catch(() => {
        router.push("/admin/login");
      });
  }, [pathname, router]);

  // Real-time Admin Presence heartbeat
  useEffect(() => {
    if (pathname === "/admin/login" || !currentUser) return;

    let cancelled = false;
    const sendHeartbeat = async () => {
      if (typeof document !== "undefined" && document.hidden) return;
      try {
        const res = await fetch("/api/admin/presence", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ path: pathname }),
          cache: "no-store",
        });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && Array.isArray(data.online)) {
          setOnlineAdmins(data.online);
        }
      } catch {
        // ignore network hiccups
      }
    };

    sendHeartbeat();
    const timer = setInterval(sendHeartbeat, 45_000);

    const handlePageHide = () => {
      try {
        const blob = new Blob([JSON.stringify({ action: "offline" })], {
          type: "application/json",
        });
        navigator.sendBeacon("/api/admin/presence", blob);
      } catch {}
    };
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [pathname, currentUser]);

  // Close presence popover on outside click
  useEffect(() => {
    if (!presenceOpen) return;
    const onClick = (e: MouseEvent) => {
      if (presenceRef.current && !presenceRef.current.contains(e.target as Node)) {
        setPresenceOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [presenceOpen]);

  const handleLogout = async () => {
    try {
      await fetch("/api/admin/auth/logout", { method: "POST" });
      router.push("/admin/login");
      router.refresh();
    } catch (err) {
      console.error(err);
      router.push("/admin/login");
    }
  };

  // Filtered flat menu results when searching in sidebar
  const menuMatches = useMemo(() => {
    const q = menuQuery.trim().toLowerCase();
    if (!q) return [];
    const all: (NavItem & { groupLabel: string })[] = [
      { href: "/admin", label: "Dashboard Principal", icon: LayoutDashboard, groupLabel: "Inicio" },
    ];
    NAV_GROUPS.forEach((g) => {
      g.items.forEach((item) => {
        all.push({ ...item, groupLabel: g.label });
      });
    });
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(q) || item.groupLabel.toLowerCase().includes(q)
    );
  }, [menuQuery]);

  // If on login page, render clean canvas without admin shell
  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#605246] flex flex-col md:flex-row font-[SpaceGrotesk]">
      {/* Compact Sticky Sidebar (fits viewport height without long scrolling) */}
      <aside className="w-full md:w-64 md:h-screen md:sticky md:top-0 bg-white border-r border-[#B1C7D4]/50 flex-shrink-0 flex flex-col justify-between shadow-xs print:hidden">
        <div className="flex flex-col min-h-0 flex-1">
          {/* Brand header */}
          <div className="px-5 py-4 border-b border-[#B1C7D4]/40 flex items-center justify-between flex-shrink-0">
            <Link href="/admin" className="flex items-center gap-2.5">
              <CruzDeHierro size={17} color="#5E1C23" />
              <div>
                <span className="text-[9px] tracking-[0.2em] text-[#849AAD] font-bold block uppercase">
                  ADMINISTRACIÓN
                </span>
                <h2 className="font-archivo text-base text-[#605246] tracking-wider uppercase leading-tight">
                  BRAVÍO
                </h2>
              </div>
            </Link>
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" title="Sistema Activo" />
          </div>

          {/* Quick Menu Search */}
          <div className="px-3 pt-3 pb-2 flex-shrink-0">
            <div className="relative">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#849AAD]" />
              <input
                type="text"
                value={menuQuery}
                onChange={(e) => setMenuQuery(e.target.value)}
                placeholder="Ir a módulo o reporte..."
                className="w-full bg-[#F4F7F9] border border-[#B1C7D4]/70 focus:border-[#5E1C23] focus:bg-white rounded pl-7 pr-6 py-1.5 text-[11px] text-[#605246] placeholder-[#849AAD] outline-none"
              />
              {menuQuery && (
                <button
                  type="button"
                  onClick={() => setMenuQuery("")}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#849AAD] hover:text-[#5E1C23]"
                >
                  <X size={12} />
                </button>
              )}
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="px-3 pb-3 space-y-1.5 overflow-y-auto flex-1">
            {menuQuery.trim() ? (
              <div className="space-y-1 pt-1">
                {menuMatches.length === 0 ? (
                  <p className="text-[11px] text-[#849AAD] text-center py-4">
                    Sin coincidencias en menú.
                  </p>
                ) : (
                  menuMatches.map((item) => {
                    const Icon = item.icon;
                    const isActive = pathname === item.href.split("?")[0];
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMenuQuery("")}
                        className={`flex items-center justify-between px-2.5 py-2 rounded text-xs font-bold transition-colors ${
                          isActive
                            ? "bg-[#5E1C23] text-white"
                            : "text-[#605246] hover:bg-[#F4F7F9] hover:text-[#5E1C23]"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                          <div className="truncate">
                            <span className="block truncate">{item.label}</span>
                            <span className="text-[9px] font-normal opacity-75 block">
                              {item.groupLabel}
                            </span>
                          </div>
                        </div>
                      </Link>
                    );
                  })
                )}
              </div>
            ) : (
              <>
                {/* Always-visible Top Shortcuts: Dashboard & Solo Reportes */}
                <Link
                  href="/admin"
                  className={`flex items-center justify-between px-3 py-2 rounded text-xs font-bold tracking-wider transition-colors ${
                    pathname === "/admin"
                      ? "bg-[#5E1C23] text-white shadow-xs"
                      : "text-[#605246] hover:bg-[#F4F7F9] hover:text-[#5E1C23]"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <LayoutDashboard className="w-4 h-4 flex-shrink-0" />
                    <span>Dashboard</span>
                  </div>
                  {pathname === "/admin" && <ChevronRight className="w-3.5 h-3.5 text-white/80" />}
                </Link>

                {/* Collapsible Accordion Groups (1 open at a time = zero long vertical sidebar) */}
                {NAV_GROUPS.map((group) => {
                  const isOpen = openGroup === group.id;
                  const hasActiveChild = group.items.some(
                    (i) => i.href.split("?")[0] === pathname
                  );

                  return (
                    <div
                      key={group.id}
                      className={`rounded border transition-colors ${
                        isOpen || hasActiveChild
                          ? "border-[#B1C7D4]/60 bg-[#FAFBFD]"
                          : "border-transparent"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setOpenGroup(isOpen ? "" : group.id)}
                        className={`w-full flex items-center justify-between px-2.5 py-2 text-[10px] font-bold uppercase tracking-[0.14em] rounded transition-colors ${
                          hasActiveChild
                            ? "text-[#5E1C23]"
                            : "text-[#849AAD] hover:text-[#605246] hover:bg-[#F4F7F9]"
                        }`}
                      >
                        <span className="flex items-center gap-1.5">
                          {group.id === "reportes" && (
                            <BarChart3 className="w-3.5 h-3.5 text-[#5E1C23]" />
                          )}
                          <span>{group.label}</span>
                          {group.badge && (
                            <span className="px-1.5 py-0.2 bg-[#5E1C23]/10 text-[#5E1C23] rounded text-[9px] font-mono">
                              {group.badge}
                            </span>
                          )}
                        </span>
                        {isOpen ? (
                          <ChevronDown className="w-3.5 h-3.5" />
                        ) : (
                          <ChevronRight className="w-3.5 h-3.5" />
                        )}
                      </button>

                      {isOpen && (
                        <div className="px-1.5 pb-1.5 space-y-0.5">
                          {group.items.map((item) => {
                            const Icon = item.icon;
                            const isActive =
                              !item.href.includes("?") && pathname === item.href;

                            return (
                              <Link
                                key={item.href}
                                href={item.href}
                                className={`flex items-center justify-between px-2.5 py-1.5 rounded text-[11px] font-bold tracking-wide transition-colors ${
                                  isActive
                                    ? "bg-[#5E1C23] text-white shadow-xs"
                                    : "text-[#605246] hover:bg-white hover:text-[#5E1C23]"
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                                  <span className="truncate">{item.label}</span>
                                </div>
                                {isActive && (
                                  <ChevronRight className="w-3 h-3 text-white/80 flex-shrink-0" />
                                )}
                              </Link>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </>
            )}
          </nav>
        </div>

        {/* Compact Bottom Actions & User info */}
        <div className="p-3 border-t border-[#B1C7D4]/40 space-y-1.5 flex-shrink-0 bg-white">
          {currentUser && (
            <div className="px-2 py-1 bg-[#F4F7F9] border border-[#B1C7D4]/40 rounded text-[11px]">
              <div className="flex items-center gap-1.5">
                <User size={11} className="text-[#5E1C23] flex-shrink-0" />
                <span className="font-bold text-[#605246] truncate">{currentUser.name}</span>
                <span className="ml-auto text-[9px] text-[#849AAD] uppercase">{currentUser.role}</span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-1.5">
            <a
              href="/api/admin/manual"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1 py-1.5 px-2 bg-[#FAF5F5] hover:bg-[#5E1C23] hover:text-white border border-[#5E1C23]/40 text-[10px] text-[#5E1C23] font-bold rounded transition-colors"
              title="Manual del Sistema (PDF)"
            >
              <BookOpen className="w-3 h-3" />
              <span>Manual PDF</span>
            </a>

            <Link
              href="/"
              target="_blank"
              className="flex items-center justify-center gap-1 py-1.5 px-2 bg-white hover:bg-[#F4F7F9] border border-[#B1C7D4] text-[10px] text-[#605246] font-bold rounded transition-colors"
            >
              <span>Tienda</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>

          <button
            onClick={handleLogout}
            className="flex items-center justify-center gap-1.5 w-full py-1.5 px-2 bg-red-50 hover:bg-red-100 border border-red-200 text-[10px] text-red-700 font-bold rounded transition-colors"
          >
            <LogOut className="w-3 h-3" />
            <span>Cerrar Sesión</span>
          </button>
        </div>
      </aside>

      {/* Main Admin Content Canvas */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-white border-b border-[#B1C7D4]/40 flex items-center justify-between px-6 shadow-2xs print:hidden">
          <div className="text-xs text-[#849AAD]">
            Usuario activo:{" "}
            <span className="text-[#605246] font-bold">
              {currentUser ? `${currentUser.name} (${currentUser.role})` : "Superadmin Autenticado"}
            </span>
          </div>
          <div className="flex items-center gap-3">
            {/* Quick jump to Reports Hub */}
            <Link
              href="/admin/reports"
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#FAF5F5] hover:bg-[#5E1C23] hover:text-white border border-[#5E1C23]/40 text-[#5E1C23] rounded text-[11px] font-bold transition-colors"
            >
              <BarChart3 size={12} />
              <span>Reportes</span>
            </Link>

            {/* Live Online Admins Pill + Popover */}
            <div className="relative" ref={presenceRef}>
              <button
                type="button"
                onClick={() => setPresenceOpen((v) => !v)}
                className="flex items-center gap-2 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-800 rounded text-[11px] font-bold transition-colors"
                title="Ver usuarios conectados al panel en tiempo real"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>
                  {onlineAdmins.length > 0 ? onlineAdmins.length : 1}{" "}
                  {(onlineAdmins.length || 1) === 1 ? "conectado" : "conectados"}
                </span>
              </button>

              {presenceOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-[#B1C7D4] rounded-sm shadow-2xl z-50 overflow-hidden">
                  <div className="px-4 py-3 bg-[#F8FAFB] border-b border-[#B1C7D4]/50 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Radio size={14} className="text-emerald-600 animate-pulse" />
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#605246]">
                        Conectados al Admin Ahora
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-emerald-700 font-bold">
                      {onlineAdmins.length} en línea
                    </span>
                  </div>

                  <div className="max-h-80 overflow-y-auto divide-y divide-[#B1C7D4]/30">
                    {onlineAdmins.length === 0 ? (
                      <div className="p-4 text-xs text-[#849AAD] text-center">
                        Sincronizando presencia en vivo...
                      </div>
                    ) : (
                      onlineAdmins.map((u) => {
                        const isMe =
                          currentUser?.email?.toLowerCase() === u.email.toLowerCase();
                        return (
                          <div key={u.email} className="p-3.5 hover:bg-[#F8FAFB] space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="w-2 h-2 rounded-full bg-emerald-500 flex-shrink-0" />
                                <span className="text-xs font-bold text-[#605246] truncate">
                                  {u.name}
                                  {isMe && (
                                    <span className="ml-1.5 text-[10px] font-normal text-[#849AAD]">
                                      (Tú)
                                    </span>
                                  )}
                                </span>
                              </div>
                              <span className="text-[9px] uppercase font-bold px-1.5 py-0.5 rounded bg-[#F4F7F9] border border-[#B1C7D4]/50 text-[#605246] flex-shrink-0">
                                {u.role}
                              </span>
                            </div>

                            <div className="text-[11px] text-[#5E1C23] font-bold pl-4">
                              Viendo: {u.sectionLabel}
                            </div>

                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-4 text-[10px] text-[#849AAD] font-mono">
                              <span className="inline-flex items-center gap-1">
                                <Monitor size={10} />
                                {u.browser} / {u.os}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <MapPin size={10} />
                                {u.city}, {u.country}
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Clock size={10} />
                                {u.secondsAgo <= 5 ? "ahora" : `hace ${u.secondsAgo}s`}
                              </span>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="px-4 py-2.5 bg-[#F8FAFB] border-t border-[#B1C7D4]/50 flex items-center justify-between">
                    <span className="text-[10px] text-[#849AAD]">
                      Actualización automática cada 45s
                    </span>
                    <Link
                      href="/admin/users"
                      onClick={() => setPresenceOpen(false)}
                      className="text-[10px] font-bold text-[#5E1C23] hover:underline uppercase"
                    >
                      Ver usuarios →
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={handleLogout}
              className="text-xs font-bold text-[#5E1C23] hover:underline flex items-center gap-1.5"
            >
              <LogOut size={13} />
              <span>Salir</span>
            </button>
            <span className="hidden sm:inline-block text-[11px] bg-emerald-50 text-emerald-800 border border-emerald-500/30 px-2.5 py-1 rounded font-bold">
              Sesión Segura TLS
            </span>
          </div>
        </header>

        <main className="flex-1 p-5 md:p-8 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
