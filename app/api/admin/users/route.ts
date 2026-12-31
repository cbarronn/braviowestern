import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { db } from "@/lib/data/mock-db";
import { AdminUser } from "@/lib/types";
import { sendEmail } from "@/lib/email/send";

export const dynamic = "force-dynamic";

function generateSecurePassword(length = 12): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const symbols = "!@#$%&*";
  const all = upper + lower + digits + symbols;

  const chars = [
    upper[crypto.randomInt(upper.length)],
    lower[crypto.randomInt(lower.length)],
    digits[crypto.randomInt(digits.length)],
    symbols[crypto.randomInt(symbols.length)],
  ];

  for (let i = chars.length; i < length; i++) {
    chars.push(all[crypto.randomInt(all.length)]);
  }

  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  return chars.join("");
}

async function sendPasswordEmail(
  user: AdminUser,
  password: string,
  mode: "welcome" | "reset" | "changed"
): Promise<boolean> {
  const title =
    mode === "welcome"
      ? "Bienvenida al Panel Administrativo"
      : mode === "reset"
      ? "Restablecimiento de Contraseña"
      : "Actualización de Contraseña";

  const intro =
    mode === "welcome"
      ? "Se ha creado tu cuenta de acceso al panel de administración de BRAVÍO Western."
      : mode === "reset"
      ? "Un administrador ha restablecido tu contraseña de acceso al panel de BRAVÍO Western."
      : "Tu contraseña de acceso al panel de administración de BRAVÍO Western ha sido actualizada.";

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; background: #ffffff; border: 1px solid #B1C7D4; padding: 32px;">
      <div style="text-align: center; margin-bottom: 24px;">
        <h1 style="color: #5E1C23; font-size: 22px; letter-spacing: 2px; margin: 0; text-transform: uppercase;">BRAVÍO CONTROL</h1>
        <p style="color: #849AAD; font-size: 11px; letter-spacing: 1.5px; text-transform: uppercase; margin-top: 4px;">${title}</p>
      </div>

      <p style="color: #605246; font-size: 14px; line-height: 1.6;">Hola <strong>${user.name}</strong>,</p>
      <p style="color: #605246; font-size: 14px; line-height: 1.6;">${intro}</p>

      <div style="background: #F4F7F9; border: 1px solid #B1C7D4; padding: 18px 22px; margin: 24px 0;">
        <p style="margin: 0 0 8px 0; font-size: 12px; color: #849AAD; text-transform: uppercase; letter-spacing: 1px;">Credenciales de Acceso</p>
        <p style="margin: 0 0 6px 0; font-size: 13px; color: #605246;"><strong>Usuario / Correo:</strong> ${user.email}</p>
        <p style="margin: 0; font-size: 14px; color: #5E1C23;"><strong>Contraseña:</strong> <span style="font-family: monospace; font-size: 16px; background: #ffffff; padding: 2px 8px; border: 1px dashed #5E1C23;">${password}</span></p>
      </div>

      <p style="color: #849AAD; font-size: 12px; line-height: 1.5;">
        Recuerda que el acceso cuenta con Autenticación de Doble Factor (2FA); al ingresar tus credenciales recibirás un código de 6 dígitos en este mismo correo.
      </p>

      <div style="border-top: 1px solid #B1C7D4; margin-top: 24px; padding-top: 16px; text-align: center;">
        <p style="color: #849AAD; font-size: 10px; margin: 0;">BRAVÍO Western · León, Guanajuato, México</p>
      </div>
    </div>
  `;

  try {
    const res = await sendEmail({
      from: "BRAVÍO Western <hola@braviowestern.com.mx>",
      to: user.email,
      subject:
        mode === "welcome"
          ? "Acceso al Panel Administrativo BRAVÍO"
          : "Tu nueva contraseña de BRAVÍO Control",
      html,
    });
    return Boolean(res && res.success);
  } catch (err) {
    console.error("Error enviando correo de contraseña:", err);
    return false;
  }
}

export async function GET() {
  try {
    await db.refreshUsersFromCloud();
    const users = db.getAdminUsers().map((u) => ({
      ...u,
      hasCustomPassword: db.hasCustomPassword(u.id),
    }));
    return NextResponse.json({ success: true, users });
  } catch (error) {
    return NextResponse.json({ error: "Error al consultar usuarios administrativos." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await db.refreshUsersFromCloud();
    const body = await req.json();
    const { name, email, role, isActive, password, sendWelcomeEmail } = body;

    if (!name || !email || !role) {
      return NextResponse.json(
        { error: "Nombre, correo y rol son requeridos." },
        { status: 400 }
      );
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "El formato de correo electrónico es inválido." },
        { status: 400 }
      );
    }

    const initialPassword =
      password && String(password).trim().length > 0
        ? String(password).trim()
        : generateSecurePassword(12);

    const newUser = db.createAdminUser({
      name,
      email,
      role: role as AdminUser["role"],
      isActive: isActive ?? true,
      password: initialPassword,
    });
    await db.flushUsersPersist();

    let emailSent = false;
    if (sendWelcomeEmail) {
      emailSent = await sendPasswordEmail(newUser, initialPassword, "welcome");
    }

    return NextResponse.json(
      {
        success: true,
        user: { ...newUser, hasCustomPassword: true },
        temporaryPassword: !password ? initialPassword : undefined,
        emailSent,
      },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Error al crear usuario." },
      { status: 400 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    await db.refreshUsersFromCloud();
    const body = await req.json();
    const { id, name, email, role, isActive, password, sendEmailNotification } = body;

    if (!id) {
      return NextResponse.json({ error: "ID de usuario requerido." }, { status: 400 });
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { error: "El formato de correo electrónico es inválido." },
        { status: 400 }
      );
    }

    const cleanPassword = password && String(password).trim().length > 0 ? String(password).trim() : undefined;
    const updated = db.updateAdminUser(id, {
      name,
      email,
      role,
      isActive,
      password: cleanPassword,
    });

    if (!updated) {
      return NextResponse.json({ error: "Usuario no encontrado." }, { status: 404 });
    }
    await db.flushUsersPersist();

    let emailSent = false;
    if (cleanPassword && sendEmailNotification) {
      emailSent = await sendPasswordEmail(updated, cleanPassword, "changed");
    }

    return NextResponse.json({
      success: true,
      user: { ...updated, hasCustomPassword: db.hasCustomPassword(updated.id) },
      emailSent,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Error al actualizar usuario." },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await db.refreshUsersFromCloud();
    const body = await req.json();
    const {
      id,
      role,
      toggleStatus,
      name,
      email,
      isActive,
      action,
      newPassword,
      generateRandom,
      sendEmailNotification,
    } = body;

    if (!id) {
      return NextResponse.json({ error: "ID de usuario requerido." }, { status: 400 });
    }

    // Password change or reset flow
    if (action === "reset_password" || action === "set_password") {
      const isAutoReset = action === "reset_password" && (generateRandom || !newPassword);
      const finalPassword = isAutoReset
        ? generateSecurePassword(12)
        : String(newPassword || "").trim();

      if (finalPassword.length < 6) {
        return NextResponse.json(
          { error: "La contraseña debe tener al menos 6 caracteres." },
          { status: 400 }
        );
      }

      const updated = db.setUserPassword(id, finalPassword, action === "reset_password");
      if (!updated) {
        return NextResponse.json({ error: "Usuario no encontrado." }, { status: 404 });
      }
      await db.flushUsersPersist();

      let emailSent = false;
      if (sendEmailNotification) {
        emailSent = await sendPasswordEmail(
          updated,
          finalPassword,
          action === "reset_password" ? "reset" : "changed"
        );
      }

      return NextResponse.json({
        success: true,
        user: { ...updated, hasCustomPassword: true },
        temporaryPassword: isAutoReset ? finalPassword : undefined,
        emailSent,
      });
    }

    if (role !== undefined && !toggleStatus && name === undefined && email === undefined) {
      const updated = db.updateUserRole(id, role);
      await db.flushUsersPersist();
      return NextResponse.json({ success: true, user: updated });
    }

    if (toggleStatus) {
      const updated = db.toggleUserStatus(id);
      await db.flushUsersPersist();
      return NextResponse.json({ success: true, user: updated });
    }

    // Generic update
    const updated = db.updateAdminUser(id, { name, email, role, isActive });
    await db.flushUsersPersist();
    return NextResponse.json({ success: true, user: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Error al actualizar usuario." }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await db.refreshUsersFromCloud();
    const { searchParams } = new URL(req.url);
    let id = searchParams.get("id");

    if (!id) {
      const body = await req.json().catch(() => ({}));
      id = body.id;
    }

    if (!id) {
      return NextResponse.json({ error: "ID de usuario requerido." }, { status: 400 });
    }

    db.deleteAdminUser(id);
    await db.flushUsersPersist();
    return NextResponse.json({ success: true, message: "Usuario eliminado correctamente." });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Error al eliminar usuario." },
      { status: 400 }
    );
  }
}
