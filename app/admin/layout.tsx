"use client";

import React, { useState, useEffect, useRef } from "react";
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

const NAV_ITEMS = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard },
  { href: "/admin/products", label: "Catálogo de Productos", icon: Package },
  { href: "/admin/inventory", label: "Matriz de Inventario", icon: Boxes },
  { href: "/admin/consignment", label: "Consignación & Socios", icon: Handshake },
  { href: "/admin/orders", label: "Pedidos & Envíos", icon: ShoppingBag },
  { href: "/admin/pos", label: "Venta Directa (POS)", icon: Store },
  { href: "/admin/production", label: "Taller & Costeo", icon: Factory },
  { href: "/admin/postventa", label: "Carritos & Garantías", icon: RefreshCw },
  { href: "/admin/labels", label: "Etiquetas QR & Resumen", icon: QrCode },
  { href: "/admin/settings/payments", label: "Métodos de Pago & SPEI", icon: CreditCard },
  { href: "/admin/customers", label: "Clientes", icon: Users },
  { href: "/admin/newsletter", label: "Newsletter & Envíos", icon: Mail },
  { href: "/admin/promotions", label: "Promociones & Cupones", icon: Tag },
  { href: "/admin/reports", label: "Reportes & Ventas", icon: BarChart3 },
  { href: "/admin/finance", label: "Gastos & Balance", icon: Wallet },
  { href: "/admin/media", label: "Multimedia (Fotos/Videos)", icon: ImageIcon },
  { href: "/admin/media/audio", label: "Audio Ambiental", icon: Music },
  { href: "/admin/content/home", label: "Editor del Home", icon: LayoutTemplate },
  { href: "/admin/content/intro", label: "Intro Cinematográfica", icon: Video },
  { href: "/admin/collections", label: "Colecciones", icon: FolderKanban },
  { href: "/admin/campaigns", label: "Campañas (Mujer 2026)", icon: Megaphone },
  { href: "/admin/users", label: "Usuarios & Roles", icon: Shield },
  { href: "/admin/audit", label: "Seguridad & Auditoría", icon: ShieldAlert },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [currentUser, setCurrentUser] = useState<{ name: string; email: string; role: string } | null>(null);
  const [onlineAdmins, setOnlineAdmins] = useState<OnlineAdminUser[]>([]);
  const [presenceOpen, setPresenceOpen] = useState(false);
  const presenceRef = useRef<HTMLDivElement | null>(null);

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

  // Real-time Admin Presence heartbeat (on route change + every 20s)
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

  // If on login page, render clean canvas without admin shell
  if (pathname === "/admin/login") {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#605246] flex flex-col md:flex-row font-[SpaceGrotesk]">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-white border-r border-[#B1C7D4]/50 flex-shrink-0 flex flex-col justify-between shadow-xs print:hidden">
        <div>
          {/* Brand header */}
          <div className="p-6 border-b border-[#B1C7D4]/40 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <CruzDeHierro size={18} color="#5E1C23" />
              <div>
                <span className="text-[10px] tracking-[0.2em] text-[#849AAD] font-bold block uppercase">
                  ADMINISTRACIÓN
                </span>
                <h2 className="font-archivo text-lg text-[#605246] tracking-wider uppercase">
                  BRAVÍO
                </h2>
              </div>
            </div>
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" title="Sistema Activo" />
          </div>

          {/* Navigation Links */}
          <nav className="p-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center justify-between px-3 py-2.5 rounded text-xs font-bold tracking-wider transition-colors ${
                    isActive
                      ? "bg-[#5E1C23] text-white shadow-xs"
                      : "text-[#605246] hover:bg-[#F4F7F9] hover:text-[#5E1C23]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <Icon className="w-4 h-4 flex-shrink-0" />
                    <span>{item.label}</span>
                  </div>
                  {isActive && <ChevronRight className="w-3.5 h-3.5 text-white/80" />}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Bottom Actions & User info */}
        <div className="p-4 border-t border-[#B1C7D4]/40 space-y-2">
          {currentUser && (
            <div className="px-2 py-1.5 bg-[#F4F7F9] border border-[#B1C7D4]/40 rounded text-xs">
              <div className="flex items-center gap-2">
                <User size={12} className="text-[#5E1C23]" />
                <span className="font-bold text-[#605246] truncate">{currentUser.name}</span>
              </div>
              <span className="text-[10px] text-[#849AAD] block uppercase tracking-wider pl-5">
                {currentUser.role}
              </span>
            </div>
          )}

          <a
            href="/api/admin/manual"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center justify-center gap-2 w-full py-2 px-3 bg-[#FAF5F5] hover:bg-[#5E1C23] hover:text-white border border-[#5E1C23]/40 text-xs text-[#5E1C23] font-bold rounded transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Manual del Sistema (PDF)</span>
          </a>

          <Link
            href="/"
            target="_blank"
            className="flex items-center justify-center gap-2 w-full py-2 px-3 bg-white hover:bg-[#F4F7F9] border border-[#B1C7D4] text-xs text-[#605246] font-bold rounded transition-colors"
          >
            <span>Ver Tienda Pública</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>

          <button
            onClick={handleLogout}
            className="flex items-center justify-center gap-2 w-full py-2 px-3 bg-red-50 hover:bg-red-100 border border-red-200 text-xs text-red-700 font-bold rounded transition-colors"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Cerrar Sesión</span>
          </button>
        </div>
      </aside>

      {/* Main Admin Content Canvas */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-[#B1C7D4]/40 flex items-center justify-between px-6 shadow-2xs">
          <div className="text-xs text-[#849AAD]">
            Usuario activo:{" "}
            <span className="text-[#605246] font-bold">
              {currentUser ? `${currentUser.name} (${currentUser.role})` : "Superadmin Autenticado"}
            </span>
          </div>
          <div className="flex items-center gap-3">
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

        <main className="flex-1 p-6 md:p-10 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
