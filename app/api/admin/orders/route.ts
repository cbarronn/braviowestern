import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/data/mock-db";
import { sendEmail } from "@/lib/email/send";

export const dynamic = "force-dynamic";

export async function GET() {
  await db.refreshFromStorage(true);
  const orders = db.getOrders();
  return NextResponse.json({ success: true, orders });
}

export async function PATCH(req: NextRequest) {
  try {
    await db.refreshFromStorage(true);
    const body = await req.json();
    const { orderId, status, carrier, trackingNumber, notifyCustomer = true } = body;

    if (!orderId || !status) {
      return NextResponse.json({ error: "orderId y status son requeridos." }, { status: 400 });
    }

    const prev = db.getOrderById(orderId);
    const order = db.updateOrderStatus(orderId, status, carrier, trackingNumber);

    if (!order) {
      return NextResponse.json({ error: "Pedido no encontrado." }, { status: 404 });
    }
    await db.flushPersist();

    let emailSent = false;

    if (notifyCustomer && order.customer?.email) {
      const origin = req.headers.get("origin") || req.nextUrl.origin || "https://braviowestern.com.mx";
      const trackLink = `${origin}/rastreo?orderId=${order.orderNumber}`;

      let subject = "";
      let headline = "";
      let messageHtml = "";

      if (status === "paid" && prev?.status !== "paid") {
        subject = `Pago Confirmado · Pedido #${order.orderNumber} BRAVÍO Western`;
        headline = "PAGO CONFIRMADO";
        messageHtml = `
          <p>Hemos validado tu pago de <strong>$${order.total.toLocaleString("es-MX")} MXN</strong> para el pedido <strong>#${order.orderNumber}</strong>.</p>
          <p>Tu par entra ahora a inspección y preparación en nuestro taller de León, Guanajuato.</p>
        `;
      } else if (status === "shipped") {
        subject = `Tu pedido #${order.orderNumber} va en camino · BRAVÍO Western`;
        headline = "TU PEDIDO HA SIDO ENVIADO";
        messageHtml = `
          <p>¡Buenas noticias! Tus botas BRAVÍO han salido de nuestro taller.</p>
          <div style="background:#F4F7F9;border:1px solid #B1C7D4;padding:16px;margin:18px 0;">
            <p style="margin:0 0 6px 0;"><strong>Paquetería:</strong> ${order.carrier || "Paquetería Express"}</p>
            <p style="margin:0 0 6px 0;"><strong>Número de Guía:</strong> <span style="font-family:monospace;color:#5E1C23;font-weight:bold;">${order.trackingNumber || "Pendiente"}</span></p>
            <p style="margin:0;"><strong>Rastreo en línea:</strong> <a href="${trackLink}" style="color:#5E1C23;">${trackLink}</a></p>
          </div>
        `;
      } else if (status === "delivered") {
        subject = `Pedido #${order.orderNumber} Entregado · BRAVÍO Western`;
        headline = "PEDIDO ENTREGADO";
        messageHtml = `
          <p>Confirmamos la entrega de tu pedido <strong>#${order.orderNumber}</strong>.</p>
          <p>Gracias por llevar la tradición artesanal de León, Guanajuato. Recuerda que tu primer cambio de talla es sin costo.</p>
        `;
      }

      if (subject) {
        try {
          const res = await sendEmail({
            from: "BRAVÍO Western <hola@braviowestern.com.mx>",
            to: order.customer.email,
            subject,
            html: `
              <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #B1C7D4;padding:32px;color:#605246;font-size:14px;line-height:1.6;">
                <h1 style="color:#5E1C23;font-size:20px;letter-spacing:2px;text-transform:uppercase;margin:0 0 14px 0;">${headline}</h1>
                <p>Hola <strong>${order.customer.firstName}</strong>,</p>
                ${messageHtml}
                <p style="color:#849AAD;font-size:11px;margin-top:24px;border-top:1px solid #E5E7EB;padding-top:14px;">BRAVÍO Western · León, Guanajuato, México</p>
              </div>
            `,
          });
          emailSent = Boolean(res && res.success);
        } catch (err) {
          console.error("Order notification email error:", err);
        }
      }
    }

    return NextResponse.json({ success: true, order, emailSent });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}
