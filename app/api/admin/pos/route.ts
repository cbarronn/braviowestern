import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { db } from "@/lib/data/mock-db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

    await db.refreshFromStorage(true);
    return NextResponse.json({
      success: true,
      products: db.getProducts().filter((p) => p.status === "active"),
      customers: db.getCustomers(),
      quotes: db.getDirectQuotes(),
      spei: db.getPaymentSettings().spei,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Error POS" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) return NextResponse.json({ error: "No autorizado" }, { status: 401 });

    await db.refreshFromStorage(true);
    const body = await req.json();
    const { mode } = body; // "sale" | "quote" | "convert_quote"

    if (mode === "convert_quote") {
      const quote = db.getDirectQuotes().find((q) => q.id === body.quoteId);
      if (!quote) return NextResponse.json({ error: "Cotización no encontrada." }, { status: 404 });

      const nameParts = quote.customerName.trim().split(" ");
      const firstName = nameParts[0] || "Cliente";
      const lastName = nameParts.slice(1).join(" ") || "";

      const order = db.createOrder({
        customer: {
          firstName,
          lastName,
          email: quote.customerEmail || `venta-${Date.now()}@braviowestern.com.mx`,
          phone: quote.customerPhone || "",
          address: "Venta Directa / Showroom",
          city: "León",
          state: "Guanajuato",
          zipCode: "37000",
        },
        items: quote.items.map((it) => ({
          productId: it.sku,
          sku: it.sku,
          name: it.name,
          size: it.size,
          quantity: it.qty,
          price: it.unitPrice,
          image: db.getProductById(it.sku)?.featuredImage || "/campaigns/hero-boots.jpg",
        })),
        subtotal: quote.subtotal,
        shipping: quote.shipping,
        discount: quote.discount,
        total: quote.total,
        status: body.markPaid ? "paid" : "pending_payment",
        paymentMethod: body.paymentMethod === "tarjeta" ? "tarjeta" : "transferencia",
        paymentStatus: body.markPaid ? "approved" : "pending",
      });
      db.markQuoteConverted(quote.id);
      await db.flushPersist();
      return NextResponse.json({ success: true, order });
    }

    const items = Array.isArray(body.items) ? body.items : [];
    if (items.length === 0) {
      return NextResponse.json({ error: "Agrega al menos una bota a la venta o cotización." }, { status: 400 });
    }

    const normalizedItems = items.map((it: any) => {
      const prod = db.getProductById(it.sku);
      return {
        sku: prod?.sku || String(it.sku),
        name: prod?.name || String(it.name || it.sku),
        size: String(it.size || "27 MX"),
        qty: Math.max(1, Number(it.qty) || 1),
        unitPrice: Number(it.unitPrice ?? prod?.price ?? 0),
        image: prod?.featuredImage || "/campaigns/hero-boots.jpg",
      };
    });

    if (mode === "quote") {
      const quote = db.createDirectQuote({
        customerName: String(body.customerName || "Cliente Directo"),
        customerEmail: body.customerEmail,
        customerPhone: body.customerPhone,
        items: normalizedItems,
        discount: Number(body.discount || 0),
        shipping: Number(body.shipping || 0),
        validDays: Number(body.validDays || 7),
        notes: body.notes,
        createdBy: session.name,
      });
      await db.flushPersist();
      return NextResponse.json({ success: true, quote }, { status: 201 });
    }

    // Default: Direct POS Sale -> creates real order, deducts Kárdex, registers/updates customer
    const subtotal = normalizedItems.reduce((s: number, i: any) => s + i.unitPrice * i.qty, 0);
    const discount = Math.max(0, Number(body.discount) || 0);
    const shipping = Math.max(0, Number(body.shipping) || 0);
    const total = Math.max(0, subtotal - discount + shipping);

    const fullName = String(body.customerName || "Cliente Mostrador").trim();
    const parts = fullName.split(" ");
    const firstName = parts[0] || "Cliente";
    const lastName = parts.slice(1).join(" ") || "";
    const email = (body.customerEmail || "").trim().toLowerCase() || `pos-${Date.now()}@braviowestern.com.mx`;

    // Ensure captive customer exists if email is real
    if (body.customerEmail && !db.getCustomers().some((c) => c.email.toLowerCase() === email)) {
      try {
        db.createCustomer(
          {
            firstName,
            lastName,
            email,
            phone: body.customerPhone || "",
            city: body.city || "León",
            state: body.state || "Guanajuato",
            address: body.address || "Showroom / WhatsApp",
            source: "cautivo",
            ordersCount: 0,
            totalSpent: 0,
            notes: body.notes || "Venta Directa POS",
          },
          session.name
        );
      } catch {}
    }

    const markPaid = body.markPaid !== false;
    const order = db.createOrder({
      customer: {
        firstName,
        lastName,
        email,
        phone: body.customerPhone || "",
        address: body.address || "Venta Directa / Showroom",
        city: body.city || "León",
        state: body.state || "Guanajuato",
        zipCode: body.zipCode || "37000",
        notes: body.notes || undefined,
      },
      items: normalizedItems.map((i: any) => ({
        productId: i.sku,
        sku: i.sku,
        name: i.name,
        size: i.size,
        quantity: i.qty,
        price: i.unitPrice,
        image: i.image,
      })),
      subtotal,
      shipping,
      discount,
      total,
      status: markPaid ? "paid" : "pending_payment",
      paymentMethod:
        body.paymentMethod === "mercadopago"
          ? "mercadopago"
          : body.paymentMethod === "tarjeta"
          ? "tarjeta"
          : "transferencia",
      paymentStatus: markPaid ? "approved" : "pending",
    });

    await db.flushPersist();
    return NextResponse.json({ success: true, order }, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Error registrando operación POS." }, { status: 400 });
  }
}
