"use client";

import React, { useState, useEffect } from "react";
import {
  Shield,
  UserPlus,
  Edit3,
  Trash2,
  CheckCircle2,
  AlertCircle,
  X,
  Mail,
  User,
  ShieldAlert,
  KeyRound,
  Eye,
  EyeOff,
  RefreshCw,
  Copy,
  Check,
  Lock,
  Radio,
  MapPin,
  Monitor,
  Clock,
} from "lucide-react";
import { AdminUser } from "@/lib/types";

interface AdminPresenceInfo {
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

const ROLES: { id: AdminUser["role"]; label: string; desc: string }[] = [
  {
    id: "superadmin",
    label: "Superadministrador",
    desc: "Acceso total a configuración, pagos, auditoría, reportes directivos y usuarios.",
  },
  {
    id: "operations",
    label: "Gerente de Operaciones",
    desc: "Gestión de pedidos, guías de paquetería, validación de transferencias e inventario.",
  },
  {
    id: "content_editor",
    label: "Editor de Contenido",
    desc: "Edición de multimedia, audio ambiental, campañas, historias y catálogo.",
  },
];

function generateClientPassword(length = 12): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*";
  const all = upper + lower + digits + symbols;
  const pick = (str: string) => str[Math.floor(Math.random() * str.length)];
  const chars = [pick(upper), pick(lower), pick(digits), pick(symbols)];
  for (let i = chars.length; i < length; i++) {
    chars.push(pick(all));
  }
  return chars.sort(() => Math.random() - 0.5).join("");
}

export default function AdminUsersPage() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [presenceList, setPresenceList] = useState<AdminPresenceInfo[]>([]);
  const [currentAdminEmail, setCurrentAdminEmail] = useState<string>("");
  const [refreshingPresence, setRefreshingPresence] = useState(false);
  const [toast, setToast] = useState<{ type: "success" | "error"; message: string } | null>(null);
  const [loading, setLoading] = useState(false);

  // Modal states
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [userToDelete, setUserToDelete] = useState<AdminUser | null>(null);
  const [passwordUser, setPasswordUser] = useState<AdminUser | null>(null);

  // Password modal states
  const [passwordTab, setPasswordTab] = useState<"manual" | "auto">("manual");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [sendEmailOnPassword, setSendEmailOnPassword] = useState(true);
  const [generatedTempPassword, setGeneratedTempPassword] = useState<string | null>(null);
  const [copiedPassword, setCopiedPassword] = useState(false);

  // Form states - Create
  const [createForm, setCreateForm] = useState({
    name: "",
    email: "",
    role: "operations" as AdminUser["role"],
    password: "",
    sendWelcomeEmail: true,
  });
  const [showCreatePass, setShowCreatePass] = useState(false);

  // Form states - Edit
  const [editForm, setEditForm] = useState<{
    id: string;
    name: string;
    email: string;
    role: AdminUser["role"];
    isActive: boolean;
    password: string;
    sendEmailNotification: boolean;
  } | null>(null);
  const [showEditPass, setShowEditPass] = useState(false);

  const fetchUsers = async () => {
    try {
      const res = await fetch("/api/admin/users");
      const data = await res.json();
      if (data.users) setUsers(data.users);
    } catch (err) {
      console.error(err);
    }
  };

  const fetchPresence = async (manual = false) => {
    if (manual) setRefreshingPresence(true);
    try {
      const res = await fetch("/api/admin/presence", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.all)) setPresenceList(data.all);
      if (data.currentUserEmail) setCurrentAdminEmail(data.currentUserEmail);
    } catch (err) {
      console.error(err);
    } finally {
      if (manual) setRefreshingPresence(false);
    }
  };

  useEffect(() => {
    fetchUsers();
    fetchPresence();
    const timer = setInterval(() => fetchPresence(false), 15_000);
    return () => clearInterval(timer);
  }, []);

  const onlinePresence = presenceList.filter((p) => p.isOnline);
  const presenceByEmail = new Map(
    presenceList.map((p) => [p.email.toLowerCase(), p])
  );

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4500);
  };

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedPassword(true);
      setTimeout(() => setCopiedPassword(false), 2000);
    } catch {
      showToast("No se pudo copiar al portapapeles.", "error");
    }
  };

  // Crear usuario
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createForm.name || !createForm.email) {
      showToast("Por favor completa el nombre y correo corporativo.", "error");
      return;
    }
    if (createForm.password && createForm.password.trim().length < 6) {
      showToast("La contraseña inicial debe tener al menos 6 caracteres.", "error");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(createForm),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        showToast(data.error || "Error al crear el usuario.", "error");
        return;
      }

      const emailNote = data.emailSent
        ? " y se enviaron sus credenciales por correo."
        : ".";
      showToast(`Usuario ${data.user.name} dado de alta con éxito${emailNote}`);
      setIsCreateOpen(false);
      setCreateForm({
        name: "",
        email: "",
        role: "operations",
        password: "",
        sendWelcomeEmail: true,
      });
      fetchUsers();
    } catch (err) {
      showToast("Error de conexión al crear usuario.", "error");
    } finally {
      setLoading(false);
    }
  };

  // Editar usuario
  const openEditModal = (u: AdminUser) => {
    setEditForm({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      isActive: u.isActive,
      password: "",
      sendEmailNotification: true,
    });
    setShowEditPass(false);
    setIsEditOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editForm) return;

    if (editForm.password && editForm.password.trim().length < 6) {
      showToast("La nueva contraseña debe tener al menos 6 caracteres.", "error");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editForm),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        showToast(data.error || "Error al actualizar el usuario.", "error");
        return;
      }

      const passNote = editForm.password.trim()
        ? data.emailSent
          ? " Contraseña actualizada y notificada por correo."
          : " Contraseña actualizada."
        : "";
      showToast(`Datos de ${data.user.name} actualizados correctamente.${passNote}`);
      setIsEditOpen(false);
      setEditForm(null);
      fetchUsers();
    } catch (err) {
      showToast("Error de red al actualizar usuario.", "error");
    } finally {
      setLoading(false);
    }
  };

  // Abrir modal de contraseña
  const openPasswordModal = (u: AdminUser) => {
    setPasswordUser(u);
    setPasswordTab("manual");
    setNewPassword("");
    setConfirmPassword("");
    setShowPassword(false);
    setSendEmailOnPassword(true);
    setGeneratedTempPassword(null);
    setCopiedPassword(false);
  };

  // Guardar contraseña manual
  const handleManualPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordUser) return;

    if (newPassword.trim().length < 6) {
      showToast("La contraseña debe tener al menos 6 caracteres.", "error");
      return;
    }
    if (newPassword !== confirmPassword) {
      showToast("Las contraseñas no coinciden.", "error");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: passwordUser.id,
          action: "set_password",
          newPassword: newPassword.trim(),
          sendEmailNotification: sendEmailOnPassword,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        showToast(data.error || "No se pudo actualizar la contraseña.", "error");
        return;
      }

      showToast(
        data.emailSent
          ? `Contraseña de ${passwordUser.name} actualizada y enviada a ${passwordUser.email}.`
          : `Contraseña de ${passwordUser.name} actualizada correctamente.`
      );
      setPasswordUser(null);
      fetchUsers();
    } catch {
      showToast("Error de conexión al actualizar la contraseña.", "error");
    } finally {
      setLoading(false);
    }
  };

  // Reseteo rápido automático
  const handleAutoResetPassword = async () => {
    if (!passwordUser) return;

    setLoading(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: passwordUser.id,
          action: "reset_password",
          generateRandom: true,
          sendEmailNotification: sendEmailOnPassword,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        showToast(data.error || "No se pudo resetear la contraseña.", "error");
        return;
      }

      setGeneratedTempPassword(data.temporaryPassword || null);
      showToast(
        data.emailSent
          ? `Contraseña reseteada y enviada por correo a ${passwordUser.email}.`
          : `Contraseña de ${passwordUser.name} reseteada. Cópiala antes de cerrar.`
      );
      fetchUsers();
    } catch {
      showToast("Error de conexión al resetear la contraseña.", "error");
    } finally {
      setLoading(false);
    }
  };

  // Cambiar rol rápido directamente en tabla
  const handleRoleChange = async (id: string, newRole: AdminUser["role"]) => {
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, role: newRole }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Rol de ${data.user.name} actualizado a ${newRole}.`);
        fetchUsers();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Suspender / Activar
  const handleToggleStatus = async (id: string) => {
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, toggleStatus: true }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Estado de ${data.user.name} actualizado.`);
        fetchUsers();
      }
    } catch (err) {
      console.error(err);
    }
  };

  // Eliminar usuario
  const confirmDelete = async () => {
    if (!userToDelete) return;

    setLoading(true);
    try {
      const res = await fetch(`/api/admin/users?id=${userToDelete.id}`, {
        method: "DELETE",
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        showToast(data.error || "No se pudo eliminar el usuario.", "error");
        return;
      }

      showToast(`Usuario ${userToDelete.name} eliminado del sistema.`);
      setUserToDelete(null);
      fetchUsers();
    } catch (err) {
      showToast("Error al eliminar usuario.", "error");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 sm:p-10 space-y-8 max-w-7xl mx-auto">
      {/* Toast Alert */}
      {toast && (
        <div
          className={`fixed top-6 right-6 z-50 bg-white border-2 px-5 py-3 shadow-2xl flex items-center gap-3 font-sans text-xs rounded-sm ${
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
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-[#B1C7D4]/40 pb-6">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Shield size={16} className="text-bravio-granate" />
            <span className="text-[10px] font-sans tracking-widest text-bravio-tsunami uppercase font-bold">
              Control de Accesos (RBAC)
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl text-bravio-volcanic tracking-wider uppercase">
            USUARIOS & PERMISOS
          </h1>
          <p className="text-xs text-bravio-tsunami mt-1 font-sans">
            Alta, edición de datos corporativos, gestión/reseteo de contraseñas, roles y permisos de acceso.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden md:block text-xs font-sans text-bravio-tsunami mr-2">
            Seguridad: <strong className="text-emerald-600">Autenticación Multifactor Activada</strong>
          </div>
          <button
            onClick={() => setIsCreateOpen(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#5E1C23] hover:bg-[#47151a] text-white text-xs font-sans font-bold uppercase tracking-wider transition-colors rounded-sm shadow-sm"
          >
            <UserPlus size={15} />
            <span>Alta de Usuario</span>
          </button>
        </div>
      </div>

      {/* LIVE CONNECTED ADMINS PANEL */}
      <div className="bg-white border border-emerald-300/80 rounded-sm shadow-sm p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#B1C7D4]/40 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <div>
              <h2 className="font-display text-sm sm:text-base text-bravio-volcanic uppercase tracking-wider flex items-center gap-2">
                <span>Conectados al Admin en Tiempo Real</span>
                <span className="px-2 py-0.5 bg-emerald-50 border border-emerald-300 text-emerald-800 text-[10px] font-sans font-bold rounded-sm">
                  {onlinePresence.length} {onlinePresence.length === 1 ? "usuario en línea" : "usuarios en línea"}
                </span>
              </h2>
              <p className="text-[11px] font-sans text-bravio-tsunami">
                Monitoreo en vivo de qué usuario está dentro del panel, qué sección está viendo, IP, dispositivo y ubicación.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => fetchPresence(true)}
            disabled={refreshingPresence}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F4F7F9] hover:bg-emerald-50 border border-[#B1C7D4] text-[11px] font-sans font-bold text-bravio-volcanic uppercase tracking-wider rounded-sm transition-colors self-start sm:self-auto"
          >
            <RefreshCw size={12} className={refreshingPresence ? "animate-spin" : ""} />
            <span>Actualizar ahora</span>
          </button>
        </div>

        {onlinePresence.length === 0 ? (
          <div className="text-xs font-sans text-bravio-tsunami py-3 text-center">
            Sincronizando sesiones activas...
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {onlinePresence.map((p) => {
              const isMe = currentAdminEmail === p.email.toLowerCase();
              return (
                <div
                  key={p.email}
                  className="p-3.5 bg-emerald-50/40 border border-emerald-200 rounded-sm space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Radio size={12} className="text-emerald-600 flex-shrink-0 animate-pulse" />
                        <span className="font-display text-sm text-bravio-volcanic uppercase truncate">
                          {p.name}
                        </span>
                        {isMe && (
                          <span className="px-1.5 py-0.5 bg-white border border-emerald-300 text-emerald-800 text-[9px] font-sans font-bold uppercase rounded">
                            Tú
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-mono text-bravio-tsunami truncate pl-5">
                        {p.email}
                      </p>
                    </div>
                    <span className="text-[9px] font-sans font-bold uppercase px-1.5 py-0.5 bg-white border border-[#B1C7D4]/60 text-bravio-volcanic rounded flex-shrink-0">
                      {p.role}
                    </span>
                  </div>

                  <div className="px-2.5 py-1.5 bg-white border border-emerald-200/80 rounded-sm text-[11px] font-sans text-[#5E1C23] font-bold">
                    Sección actual: {p.sectionLabel}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[10px] font-mono text-bravio-tsunami">
                    <span className="inline-flex items-center gap-1">
                      <Monitor size={11} />
                      {p.browser} · {p.os}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin size={11} />
                      {p.city}, {p.country}
                    </span>
                    <span>IP: {p.ip}</span>
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                      <Clock size={11} />
                      {p.secondsAgo <= 5 ? "Activo ahora" : `Hace ${p.secondsAgo}s`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Users Table */}
      <div className="bg-white border border-[#B1C7D4]/60 rounded-sm shadow-sm overflow-x-auto">
        <table className="w-full text-left font-sans text-xs">
          <thead className="bg-[#F8FAFB] border-b border-[#B1C7D4]/50 text-bravio-tsunami uppercase tracking-wider text-[10px]">
            <tr>
              <th className="p-4 font-bold">Usuario</th>
              <th className="p-4 font-bold">Correo Corporativo</th>
              <th className="p-4 font-bold">Rol Asignado</th>
              <th className="p-4 font-bold">Último Acceso</th>
              <th className="p-4 text-center font-bold">Estado</th>
              <th className="p-4 text-right font-bold">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#B1C7D4]/30 text-bravio-volcanic">
            {users.map((u) => {
              const isPrimary = u.email === "cbarron@ti-boot.com" || u.id === "usr-1";
              const live = presenceByEmail.get(u.email.toLowerCase());
              const isOnlineNow = Boolean(live?.isOnline);
              return (
                <tr key={u.id} className="hover:bg-[#F8FAFB] transition-colors">
                  <td className="p-4 font-display font-medium text-sm text-bravio-volcanic uppercase">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`w-2 h-2 rounded-full flex-shrink-0 ${
                          isOnlineNow ? "bg-emerald-500 animate-pulse" : "bg-slate-300"
                        }`}
                        title={isOnlineNow ? "Conectado ahora" : "Desconectado"}
                      />
                      <span>{u.name}</span>
                      {isPrimary && (
                        <span className="px-1.5 py-0.5 bg-amber-50 border border-amber-300 text-amber-800 text-[9px] font-sans font-bold uppercase rounded">
                          Principal
                        </span>
                      )}
                      {isOnlineNow && (
                        <span className="px-1.5 py-0.5 bg-emerald-50 border border-emerald-300 text-emerald-800 text-[9px] font-sans font-bold uppercase rounded">
                          En Línea · {live?.sectionLabel}
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="p-4 font-mono text-bravio-tsunami">
                    {u.email}
                  </td>
                  <td className="p-4">
                    <select
                      value={u.role}
                      onChange={(e) => handleRoleChange(u.id, e.target.value as any)}
                      className="bg-white border border-[#B1C7D4]/60 rounded-sm p-1.5 text-xs text-bravio-volcanic focus:outline-none focus:border-bravio-granate uppercase cursor-pointer"
                    >
                      {ROLES.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.label}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-4 text-bravio-tsunami font-mono text-[11px]">
                    {new Date(u.lastLogin).toLocaleString("es-MX", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </td>
                  <td className="p-4 text-center">
                    <span
                      className={`inline-block px-2.5 py-0.5 text-[9px] uppercase tracking-wider font-bold rounded-sm ${
                        u.isActive
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-300"
                          : "bg-red-50 text-red-600 border border-red-200"
                      }`}
                    >
                      {u.isActive ? "Activo" : "Suspendido"}
                    </span>
                  </td>
                  <td className="p-4 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => openPasswordModal(u)}
                        title="Cambiar o resetear contraseña"
                        className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-sans font-bold uppercase tracking-wider transition-colors rounded-sm shadow-xs inline-flex items-center gap-1"
                      >
                        <KeyRound size={12} />
                        <span>Contraseña</span>
                      </button>

                      <button
                        onClick={() => openEditModal(u)}
                        title="Editar usuario"
                        className="p-1.5 bg-white hover:bg-slate-100 border border-[#B1C7D4]/60 text-bravio-volcanic transition-colors rounded-sm shadow-xs"
                      >
                        <Edit3 size={13} />
                      </button>

                      <button
                        onClick={() => handleToggleStatus(u.id)}
                        className="px-2.5 py-1 bg-white hover:bg-[#F8FAFB] border border-[#B1C7D4]/60 text-[10px] font-sans uppercase tracking-wider text-bravio-volcanic transition-colors rounded-sm shadow-xs"
                      >
                        {u.isActive ? "Suspender" : "Reactivar"}
                      </button>

                      {!isPrimary && (
                        <button
                          onClick={() => setUserToDelete(u)}
                          title="Eliminar usuario"
                          className="p-1.5 bg-white hover:bg-red-50 border border-red-200 text-red-600 hover:text-red-700 transition-colors rounded-sm shadow-xs"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Role Descriptions Box */}
      <div className="p-6 bg-white border border-[#B1C7D4]/60 rounded-sm shadow-sm space-y-4">
        <h3 className="font-display text-sm text-bravio-volcanic uppercase tracking-wider">
          Descripción de Perfiles de Seguridad
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 font-sans text-xs">
          {ROLES.map((r) => (
            <div key={r.id} className="p-4 bg-[#F8FAFB] border border-[#B1C7D4]/40 rounded-sm">
              <h4 className="font-bold text-bravio-volcanic uppercase mb-1">{r.label}</h4>
              <p className="text-bravio-tsunami leading-relaxed text-[11px]">{r.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* MODAL: CAMBIAR / RESETEAR CONTRASEÑA */}
      {passwordUser && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#B1C7D4] w-full max-w-lg rounded-sm shadow-2xl p-6 sm:p-8 space-y-5">
            <div className="flex justify-between items-center border-b border-[#B1C7D4]/40 pb-4">
              <div className="flex items-center gap-2">
                <KeyRound size={20} className="text-[#5E1C23]" />
                <div>
                  <h3 className="font-display text-lg text-bravio-volcanic uppercase">
                    Gestionar Contraseña
                  </h3>
                  <p className="text-[11px] font-sans text-bravio-tsunami">
                    {passwordUser.name} · <span className="font-mono">{passwordUser.email}</span>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setPasswordUser(null)}
                className="text-bravio-tsunami hover:text-bravio-volcanic p-1"
              >
                <X size={18} />
              </button>
            </div>

            {/* Tabs */}
            <div className="grid grid-cols-2 gap-2 p-1 bg-[#F4F7F9] border border-[#B1C7D4]/60 rounded-sm font-sans text-xs">
              <button
                type="button"
                onClick={() => {
                  setPasswordTab("manual");
                  setGeneratedTempPassword(null);
                }}
                className={`py-2 px-3 font-bold uppercase tracking-wider text-[10px] rounded-sm transition-colors ${
                  passwordTab === "manual"
                    ? "bg-[#5E1C23] text-white shadow-xs"
                    : "text-bravio-volcanic hover:bg-white"
                }`}
              >
                Asignar Contraseña
              </button>
              <button
                type="button"
                onClick={() => setPasswordTab("auto")}
                className={`py-2 px-3 font-bold uppercase tracking-wider text-[10px] rounded-sm transition-colors ${
                  passwordTab === "auto"
                    ? "bg-[#5E1C23] text-white shadow-xs"
                    : "text-bravio-volcanic hover:bg-white"
                }`}
              >
                Resetear Automático
              </button>
            </div>

            {passwordTab === "manual" ? (
              <form onSubmit={handleManualPasswordSubmit} className="space-y-4 font-sans text-xs">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[11px] font-bold uppercase tracking-wider text-bravio-volcanic">
                      Nueva Contraseña
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        const pwd = generateClientPassword(12);
                        setNewPassword(pwd);
                        setConfirmPassword(pwd);
                        setShowPassword(true);
                      }}
                      className="text-[10px] font-bold uppercase tracking-wider text-[#5E1C23] hover:underline inline-flex items-center gap-1"
                    >
                      <RefreshCw size={11} />
                      <span>Generar segura</span>
                    </button>
                  </div>
                  <div className="relative">
                    <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-bravio-tsunami" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      placeholder="Mínimo 6 caracteres"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full bg-[#F4F7F9] border border-[#B1C7D4] pl-9 pr-10 py-2.5 text-xs font-mono text-bravio-volcanic focus:outline-none focus:border-[#5E1C23]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-bravio-tsunami hover:text-bravio-volcanic"
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-bravio-volcanic mb-1.5">
                    Confirmar Contraseña
                  </label>
                  <div className="relative">
                    <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-bravio-tsunami" />
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={6}
                      placeholder="Repite la nueva contraseña"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full bg-[#F4F7F9] border border-[#B1C7D4] pl-9 pr-3 py-2.5 text-xs font-mono text-bravio-volcanic focus:outline-none focus:border-[#5E1C23]"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={sendEmailOnPassword}
                    onChange={(e) => setSendEmailOnPassword(e.target.checked)}
                    className="accent-[#5E1C23] w-4 h-4"
                  />
                  <span className="text-[11px] text-bravio-volcanic">
                    Enviar notificación con la nueva contraseña a <strong>{passwordUser.email}</strong>
                  </span>
                </label>

                <div className="pt-4 flex justify-end gap-3 border-t border-[#B1C7D4]/40">
                  <button
                    type="button"
                    onClick={() => setPasswordUser(null)}
                    className="px-4 py-2.5 bg-white border border-[#B1C7D4] hover:bg-[#F8FAFB] text-bravio-volcanic font-bold uppercase tracking-wider text-[11px] rounded-sm"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-5 py-2.5 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-50 text-white font-bold uppercase tracking-wider text-[11px] rounded-sm shadow-sm flex items-center gap-2"
                  >
                    <KeyRound size={14} />
                    <span>{loading ? "Guardando..." : "Guardar Contraseña"}</span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="space-y-4 font-sans text-xs">
                <p className="text-bravio-volcanic leading-relaxed">
                  Al presionar el botón, el sistema generará una contraseña segura aleatoria de 12 caracteres,
                  invalidará la anterior inmediatamente y te permitirá copiarla o enviarla por correo.
                </p>

                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={sendEmailOnPassword}
                    onChange={(e) => setSendEmailOnPassword(e.target.checked)}
                    className="accent-[#5E1C23] w-4 h-4"
                  />
                  <span className="text-[11px] text-bravio-volcanic">
                    Enviar contraseña temporal automáticamente a <strong>{passwordUser.email}</strong>
                  </span>
                </label>

                {generatedTempPassword && (
                  <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-sm space-y-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                      Nueva Contraseña Generada:
                    </p>
                    <div className="flex items-center justify-between gap-2 bg-white border border-emerald-200 px-3 py-2">
                      <code className="font-mono text-sm font-bold text-[#5E1C23] select-all">
                        {generatedTempPassword}
                      </code>
                      <button
                        type="button"
                        onClick={() => handleCopy(generatedTempPassword)}
                        className="px-2.5 py-1 bg-[#5E1C23] hover:bg-[#47151a] text-white text-[10px] font-bold uppercase rounded-sm inline-flex items-center gap-1"
                      >
                        {copiedPassword ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copiedPassword ? "Copiada" : "Copiar"}</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="pt-4 flex justify-end gap-3 border-t border-[#B1C7D4]/40">
                  <button
                    type="button"
                    onClick={() => setPasswordUser(null)}
                    className="px-4 py-2.5 bg-white border border-[#B1C7D4] hover:bg-[#F8FAFB] text-bravio-volcanic font-bold uppercase tracking-wider text-[11px] rounded-sm"
                  >
                    Cerrar
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={handleAutoResetPassword}
                    className="px-5 py-2.5 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-50 text-white font-bold uppercase tracking-wider text-[11px] rounded-sm shadow-sm flex items-center gap-2"
                  >
                    <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                    <span>{loading ? "Reseteando..." : "Generar y Resetear"}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL: ALTA DE USUARIO */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#B1C7D4] w-full max-w-lg rounded-sm shadow-2xl p-6 sm:p-8 space-y-6">
            <div className="flex justify-between items-center border-b border-[#B1C7D4]/40 pb-4">
              <div className="flex items-center gap-2">
                <UserPlus size={20} className="text-[#5E1C23]" />
                <h3 className="font-display text-lg text-bravio-volcanic uppercase">
                  Alta de Nuevo Usuario
                </h3>
              </div>
              <button
                onClick={() => setIsCreateOpen(false)}
                className="text-bravio-tsunami hover:text-bravio-volcanic p-1"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4 font-sans text-xs">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-bravio-volcanic mb-1.5">
                  Nombre Completo
                </label>
                <div className="relative">
                  <User size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-bravio-tsunami" />
                  <input
                    type="text"
                    required
                    placeholder="Ej. Daniela Arrieta"
                    value={createForm.name}
                    onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] pl-9 pr-3 py-2.5 text-xs text-bravio-volcanic focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-bravio-volcanic mb-1.5">
                  Correo Electrónico Corporativo
                </label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-bravio-tsunami" />
                  <input
                    type="email"
                    required
                    placeholder="usuario@braviowestern.com.mx"
                    value={createForm.email}
                    onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] pl-9 pr-3 py-2.5 text-xs text-bravio-volcanic focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
                <p className="text-[10px] text-bravio-tsunami mt-1">
                  A este correo se enviarán los códigos de verificación de doble factor (2FA) para el acceso.
                </p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-bravio-volcanic">
                    Contraseña Inicial
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setCreateForm({ ...createForm, password: generateClientPassword(12) });
                      setShowCreatePass(true);
                    }}
                    className="text-[10px] font-bold uppercase tracking-wider text-[#5E1C23] hover:underline inline-flex items-center gap-1"
                  >
                    <RefreshCw size={11} />
                    <span>Generar segura</span>
                  </button>
                </div>
                <div className="relative">
                  <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-bravio-tsunami" />
                  <input
                    type={showCreatePass ? "text" : "password"}
                    placeholder="Déjalo vacío para generar una automáticamente"
                    value={createForm.password}
                    onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] pl-9 pr-10 py-2.5 text-xs font-mono text-bravio-volcanic focus:outline-none focus:border-[#5E1C23]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowCreatePass(!showCreatePass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-bravio-tsunami hover:text-bravio-volcanic"
                  >
                    {showCreatePass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-bravio-volcanic mb-1.5">
                  Rol y Permisos
                </label>
                <select
                  value={createForm.role}
                  onChange={(e) => setCreateForm({ ...createForm, role: e.target.value as AdminUser["role"] })}
                  className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2.5 text-xs text-bravio-volcanic focus:outline-none focus:border-[#5E1C23] uppercase"
                >
                  {ROLES.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={createForm.sendWelcomeEmail}
                  onChange={(e) => setCreateForm({ ...createForm, sendWelcomeEmail: e.target.checked })}
                  className="accent-[#5E1C23] w-4 h-4"
                />
                <span className="text-[11px] text-bravio-volcanic">
                  Enviar correo de bienvenida con sus credenciales de acceso
                </span>
              </label>

              <div className="pt-4 flex justify-end gap-3 border-t border-[#B1C7D4]/40">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="px-4 py-2.5 bg-white border border-[#B1C7D4] hover:bg-[#F8FAFB] text-bravio-volcanic font-bold uppercase tracking-wider text-[11px] rounded-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2.5 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-50 text-white font-bold uppercase tracking-wider text-[11px] rounded-sm shadow-sm flex items-center gap-2"
                >
                  <UserPlus size={14} />
                  <span>{loading ? "Guardando..." : "Dar de Alta"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: EDITAR USUARIO */}
      {isEditOpen && editForm && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-[#B1C7D4] w-full max-w-lg rounded-sm shadow-2xl p-6 sm:p-8 space-y-6">
            <div className="flex justify-between items-center border-b border-[#B1C7D4]/40 pb-4">
              <div className="flex items-center gap-2">
                <Edit3 size={20} className="text-[#5E1C23]" />
                <h3 className="font-display text-lg text-bravio-volcanic uppercase">
                  Editar Datos del Usuario
                </h3>
              </div>
              <button
                onClick={() => setIsEditOpen(false)}
                className="text-bravio-tsunami hover:text-bravio-volcanic p-1"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4 font-sans text-xs">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-bravio-volcanic mb-1.5">
                  Nombre Completo
                </label>
                <div className="relative">
                  <User size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-bravio-tsunami" />
                  <input
                    type="text"
                    required
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] pl-9 pr-3 py-2.5 text-xs text-bravio-volcanic focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-bravio-volcanic mb-1.5">
                  Correo Electrónico Corporativo
                </label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-bravio-tsunami" />
                  <input
                    type="email"
                    required
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] pl-9 pr-3 py-2.5 text-xs text-bravio-volcanic focus:outline-none focus:border-[#5E1C23]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-bravio-volcanic mb-1.5">
                    Rol Asignado
                  </label>
                  <select
                    value={editForm.role}
                    onChange={(e) => setEditForm({ ...editForm, role: e.target.value as AdminUser["role"] })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2.5 text-xs text-bravio-volcanic focus:outline-none focus:border-[#5E1C23] uppercase"
                  >
                    {ROLES.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-bravio-volcanic mb-1.5">
                    Estado de Acceso
                  </label>
                  <select
                    value={editForm.isActive ? "active" : "suspended"}
                    onChange={(e) => setEditForm({ ...editForm, isActive: e.target.value === "active" })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] px-3 py-2.5 text-xs text-bravio-volcanic focus:outline-none focus:border-[#5E1C23] uppercase"
                  >
                    <option value="active">Activo</option>
                    <option value="suspended">Suspendido</option>
                  </select>
                </div>
              </div>

              {/* Optional password update inside Edit modal */}
              <div className="pt-2 border-t border-[#B1C7D4]/40 space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-bravio-volcanic">
                    Cambiar Contraseña (Opcional)
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setEditForm({ ...editForm, password: generateClientPassword(12) });
                      setShowEditPass(true);
                    }}
                    className="text-[10px] font-bold uppercase tracking-wider text-[#5E1C23] hover:underline inline-flex items-center gap-1"
                  >
                    <RefreshCw size={11} />
                    <span>Generar nueva</span>
                  </button>
                </div>
                <div className="relative">
                  <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-bravio-tsunami" />
                  <input
                    type={showEditPass ? "text" : "password"}
                    placeholder="Déjalo vacío para conservar la contraseña actual"
                    value={editForm.password}
                    onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                    className="w-full bg-[#F4F7F9] border border-[#B1C7D4] pl-9 pr-10 py-2.5 text-xs font-mono text-bravio-volcanic focus:outline-none focus:border-[#5E1C23]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditPass(!showEditPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-bravio-tsunami hover:text-bravio-volcanic"
                  >
                    {showEditPass ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
                {editForm.password.trim().length > 0 && (
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={editForm.sendEmailNotification}
                      onChange={(e) =>
                        setEditForm({ ...editForm, sendEmailNotification: e.target.checked })
                      }
                      className="accent-[#5E1C23] w-4 h-4"
                    />
                    <span className="text-[11px] text-bravio-volcanic">
                      Notificar nueva contraseña por correo al usuario
                    </span>
                  </label>
                )}
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-[#B1C7D4]/40">
                <button
                  type="button"
                  onClick={() => setIsEditOpen(false)}
                  className="px-4 py-2.5 bg-white border border-[#B1C7D4] hover:bg-[#F8FAFB] text-bravio-volcanic font-bold uppercase tracking-wider text-[11px] rounded-sm"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="px-5 py-2.5 bg-[#5E1C23] hover:bg-[#47151a] disabled:opacity-50 text-white font-bold uppercase tracking-wider text-[11px] rounded-sm shadow-sm flex items-center gap-2"
                >
                  <Edit3 size={14} />
                  <span>{loading ? "Guardando..." : "Guardar Cambios"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CONFIRMAR ELIMINACIÓN */}
      {userToDelete && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-red-300 w-full max-w-md rounded-sm shadow-2xl p-6 space-y-5">
            <div className="flex items-center gap-3 text-red-600">
              <ShieldAlert size={24} />
              <h3 className="font-display text-base uppercase text-bravio-volcanic">
                Confirmar Eliminación de Usuario
              </h3>
            </div>

            <p className="font-sans text-xs text-bravio-volcanic leading-relaxed">
              ¿Estás seguro de que deseas eliminar permanentemente al usuario{" "}
              <strong className="text-red-700">{userToDelete.name}</strong> ({userToDelete.email})?
              Esta acción revocará inmediatamente todos sus accesos al panel administrativo.
            </p>

            <div className="pt-3 flex justify-end gap-3 border-t border-[#B1C7D4]/40 font-sans text-xs">
              <button
                type="button"
                onClick={() => setUserToDelete(null)}
                className="px-4 py-2 bg-white border border-[#B1C7D4] hover:bg-[#F8FAFB] text-bravio-volcanic font-bold uppercase text-[11px] rounded-sm"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={confirmDelete}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white font-bold uppercase text-[11px] rounded-sm shadow-sm flex items-center gap-1.5"
              >
                <Trash2 size={13} />
                <span>{loading ? "Eliminando..." : "Sí, Eliminar Usuario"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
