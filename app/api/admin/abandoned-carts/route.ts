import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { db } from "@/lib/data/mock-db";
import { sendEmail } from "@/lib/email/send";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

    await db.refreshFromStorage(true);
    return NextResponse.json({
      success: true,
      carts: db.getAbandonedCarts(),
      coupons: db.getCoupons().filter((c) => c.isActive),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Error consultando carritos." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

    await db.refreshFromStorage(true);
    const body = await req.json();
    const { id, action, couponCode } = body;

    const cart = db.getAbandonedCarts().find((c) => c.id === id);
    if (!cart) return NextResponse.json({ error: "Carrito no encontrado." }, { status: 404 });

    if (action === "mark_recovered") {
      const updated = db.updateAbandonedCartStatus(id, "recovered", false);
      await db.flushPersist();
      return NextResponse.json({ success: true, cart: updated });
    }

    if (action === "send_email") {
      if (!cart.customerEmail) {
        return NextResponse.json({ error: "Este carrito no tiene correo electrónico registrado." }, { status: 400 });
      }
      const itemsHtml = cart.items
        .map(
          (i) =>
            `<li><strong>${i.name}</strong> (Talla ${i.size}) × ${i.qty} — $${(i.price * i.qty).toLocaleString("es-MX")} MXN</li>`
        )
        .join("");

      const couponBlock = couponCode
        ? `<div style="background:#FAF5F5;border:1px dashed #5E1C23;padding:14px;margin:18px 0;text-align:center;">
             <div style="font-size:11px;color:#849AAD;text-transform:uppercase;">Cupón exclusivo para completar tu pedido</div>
             <div style="font-size:20px;font-family:monospace;font-weight:bold;color:#5E1C23;margin-top:4px;">${couponCode}</div>
           </div>`
        : "";

      const res = await sendEmail({
        from: "BRAVÍO Western <hola@braviowestern.com.mx>",
        to: cart.customerEmail,
        subject: "Tus botas BRAVÍO siguen reservadas para ti",
        html: `
          <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #B1C7D4;padding:32px;color:#605246;font-size:14px;line-height:1.6;">
            <h1 style="color:#5E1C23;font-size:20px;letter-spacing:2px;text-transform:uppercase;margin:0 0 12px 0;">BRAVÍO WESTERN</h1>
            <p>Hola <strong>${cart.customerName || "cliente"}</strong>,</p>
            <p>Notamos que dejaste tus botas artesanales listas en tu carrito. Como cada par se elabora a mano en León, Guanajuato en lotes limitados, queremos asegurarnos de que no te quedes sin tu talla:</p>
            <ul style="line-height:1.7;">${itemsHtml}</ul>
            <p><strong>Total: $${cart.total.toLocaleString("es-MX")} MXN</strong> (Envío asegurado + primer cambio de talla sin costo).</p>
            ${couponBlock}
            <div style="text-align:center;margin:24px 0;">
              <a href="https://www.braviowestern.com.mx/checkout" style="display:inline-block;background:#5E1C23;color:#ffffff;text-decoration:none;padding:12px 26px;font-weight:bold;letter-spacing:1.5px;text-transform:uppercase;font-size:12px;">Completar Mi Pedido</a>
            </div>
            <p style="font-size:11px;color:#849AAD;border-top:1px solid #E5E7EB;padding-top:14px;">BRAVÍO Western · León, Guanajuato, México</p>
          </div>
        `,
      });

      const updated = db.updateAbandonedCartStatus(id, "contacted", true);
      await db.flushPersist();
      return NextResponse.json({ success: true, emailSent: Boolean(res?.success), cart: updated });
    }

    return NextResponse.json({ error: "Acción no válida." }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Error procesando carrito." }, { status: 500 });
  }
}
