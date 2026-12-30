import { NextRequest, NextResponse } from "next/server";
import { MercadoPagoConfig, Payment } from "mercadopago";
import { db } from "@/lib/data/mock-db";
import { sendEmail } from "@/lib/email/send";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { searchParams } = new URL(req.url);

    const topic = body.type || body.topic || searchParams.get("topic") || searchParams.get("type");
    const paymentId =
      body?.data?.id ||
      searchParams.get("data.id") ||
      searchParams.get("id");

    // Acknowledge non-payment webhook pings cleanly so Mercado Pago stops retrying
    if (!paymentId || (topic && topic !== "payment")) {
      return NextResponse.json({ received: true });
    }

    const paymentSettings = db.getPaymentSettings();
    const mpAccessToken =
      paymentSettings.mercadopago.accessToken ||
      process.env.MERCADOPAGO_ACCESS_TOKEN ||
      process.env.MP_ACCESS_TOKEN;

    if (!mpAccessToken || mpAccessToken.startsWith("TEST-placeholder")) {
      db.addAudit(
        "MP_WEBHOOK_UNCONFIGURED",
        "Payment",
        String(paymentId),
        "Webhook de Mercado Pago recibido pero falta MERCADOPAGO_ACCESS_TOKEN real."
      );
      return NextResponse.json({ received: true, warning: "MP token not configured" });
    }

    const client = new MercadoPagoConfig({ accessToken: mpAccessToken });
    const paymentApi = new Payment(client);
    const payment = await paymentApi.get({ id: String(paymentId) });

    const externalRef = payment.external_reference;
    const mpStatus = payment.status; // approved | pending | in_process | rejected | cancelled | refunded

    if (!externalRef) {
      return NextResponse.json({ received: true });
    }

    const existingOrder = db.getOrderById(externalRef);
    if (!existingOrder) {
      db.addAudit(
        "MP_WEBHOOK_ORDER_NOT_FOUND",
        "Payment",
        String(externalRef),
        `Pago MP #${paymentId} (${mpStatus}) recibido pero no se encontró pedido ${externalRef}`
      );
      return NextResponse.json({ received: true });
    }

    let nextOrderStatus = existingOrder.status;
    if (mpStatus === "approved") {
      nextOrderStatus = "paid";
    } else if (mpStatus === "rejected" || mpStatus === "cancelled" || mpStatus === "refunded") {
      nextOrderStatus = "cancelled";
    }

    db.updateOrderPayment(existingOrder.orderNumber, {
      status: nextOrderStatus,
      paymentId: String(paymentId),
      paymentStatus: mpStatus || "unknown",
    });

    // Notify customer automatically when payment is approved
    if (mpStatus === "approved" && existingOrder.status !== "paid" && existingOrder.customer?.email) {
      try {
        await sendEmail({
          from: "BRAVÍO Western <hola@braviowestern.com.mx>",
          to: existingOrder.customer.email,
          subject: `Pago Confirmado · Pedido #${existingOrder.orderNumber} BRAVÍO Western`,
          html: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #B1C7D4; padding: 32px;">
              <h1 style="color: #5E1C23; font-size: 20px; letter-spacing: 2px; text-transform: uppercase; margin: 0 0 12px 0;">PAGO CONFIRMADO</h1>
              <p style="color: #605246; font-size: 14px; line-height: 1.6;">Hola <strong>${existingOrder.customer.firstName}</strong>,</p>
              <p style="color: #605246; font-size: 14px; line-height: 1.6;">
                Tu pago de <strong>$${existingOrder.total.toLocaleString("es-MX")} MXN</strong> vía Mercado Pago (ID #${paymentId}) para el pedido <strong style="color:#5E1C23;">#${existingOrder.orderNumber}</strong> ha sido aprobado.
              </p>
              <p style="color: #605246; font-size: 13px; line-height: 1.6;">
                Nuestro taller en León, Guanajuato ya está preparando tus botas. En cuanto salgan a paquetería recibirás tu número de guía por correo.
              </p>
              <p style="color: #849AAD; font-size: 11px; margin-top: 24px;">BRAVÍO Western · León, Guanajuato, México</p>
            </div>
          `,
        });
      } catch (mailErr) {
        console.error("Error sending MP confirmation email:", mailErr);
      }
    }

    return NextResponse.json({
      received: true,
      orderNumber: existingOrder.orderNumber,
      paymentStatus: mpStatus,
    });
  } catch (error: any) {
    console.error("Mercado Pago webhook error:", error);
    return NextResponse.json({ error: error.message || "Webhook error" }, { status: 500 });
  }
}

export async function GET() {
  return NextResponse.json({ status: "ok", webhook: "mercadopago" });
}
