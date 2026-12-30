import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/data/mock-db";
import { getAdminSession } from "@/lib/auth/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await db.refreshFromStorage(true);
    const { searchParams } = new URL(req.url);
    const partnerId = searchParams.get("partnerId") || undefined;

    const partners = db.getConsignmentPartners();
    const records = db.getConsignmentRecords(partnerId);
    const products = db.getProducts();

    return NextResponse.json({
      success: true,
      partners,
      records,
      products,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Error al consultar consignaciones." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await db.refreshFromStorage(true);
    const session = await getAdminSession();
    const operator = session?.name || session?.email || "Administrador";

    const body = await req.json();
    const { entity } = body; // "partner" | "delivery"

    if (entity === "partner") {
      if (!body.businessName || !body.contactName || !body.phone) {
        return NextResponse.json(
          { error: "Nombre de tienda/socio, contacto y teléfono son obligatorios." },
          { status: 400 }
        );
      }

      const partner = db.createConsignmentPartner({
        businessName: body.businessName,
        contactName: body.contactName,
        phone: body.phone,
        email: body.email || "",
        address: body.address || "",
        city: body.city || "",
        state: body.state || "",
        rfc: body.rfc || "",
        commissionPercent: Number(body.commissionPercent ?? 20),
        settlementDays: Number(body.settlementDays ?? 30),
        status: body.status || "active",
        notes: body.notes || "",
      });

      await db.flushPersist();
      return NextResponse.json({ success: true, partner }, { status: 201 });
    }

    if (entity === "delivery") {
      let resolvedPartnerId = body.partnerId;

      // Support inline quick-creation of a partner right inside the Delivery modal
      if (!resolvedPartnerId && body.newPartner) {
        const np = body.newPartner;
        if (!np.businessName || !np.contactName || !np.phone) {
          return NextResponse.json(
            { error: "Para socio nuevo, nombre de tienda, contacto y teléfono son obligatorios." },
            { status: 400 }
          );
        }
        const createdPartner = db.createConsignmentPartner({
          businessName: np.businessName,
          contactName: np.contactName,
          phone: np.phone,
          email: np.email || "",
          address: np.address || "",
          city: np.city || "",
          state: np.state || "",
          rfc: np.rfc || "",
          commissionPercent: Number(np.commissionPercent ?? body.commissionPercent ?? 20),
          settlementDays: Number(np.settlementDays ?? 30),
          status: "active",
          notes: np.notes || "",
        });
        resolvedPartnerId = createdPartner.id;
      }

      const record = db.createConsignmentDelivery({
        partnerId: resolvedPartnerId,
        dueDate: body.dueDate,
        commissionPercent:
          body.commissionPercent !== undefined ? Number(body.commissionPercent) : undefined,
        notes: body.notes,
        items: body.items,
        createdBy: operator,
      });
      await db.flushPersist();
      return NextResponse.json({ success: true, record }, { status: 201 });
    }

    return NextResponse.json({ error: "Tipo de operación no válido." }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Error al guardar consignación." },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await db.refreshFromStorage(true);
    const session = await getAdminSession();
    const operator = session?.name || session?.email || "Administrador";

    const body = await req.json();
    const { action } = body;

    if (action === "update_partner") {
      const updated = db.updateConsignmentPartner(body.id, body.updates || body);
      if (!updated) {
        return NextResponse.json({ error: "Socio no encontrado." }, { status: 404 });
      }
      await db.flushPersist();
      return NextResponse.json({ success: true, partner: updated });
    }

    if (action === "sell" || action === "return") {
      const updated = db.updateConsignmentItemProgress({
        recordId: body.recordId,
        sku: body.sku,
        size: body.size,
        action,
        qty: Number(body.qty || 1),
        notes: body.notes,
        user: operator,
      });
      if (!updated) {
        return NextResponse.json({ error: "Remisión no encontrada." }, { status: 404 });
      }
      await db.flushPersist();
      return NextResponse.json({ success: true, record: updated });
    }

    if (action === "payment") {
      const updated = db.registerConsignmentPayment(
        body.recordId,
        Number(body.amount || 0),
        body.notes
      );
      if (!updated) {
        return NextResponse.json({ error: "Remisión no encontrada." }, { status: 404 });
      }
      await db.flushPersist();
      return NextResponse.json({ success: true, record: updated });
    }

    return NextResponse.json({ error: "Acción no reconocida." }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Error al actualizar consignación." },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await db.refreshFromStorage(true);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID requerido." }, { status: 400 });
    }
    db.deleteConsignmentPartner(id);
    await db.flushPersist();
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "No se pudo eliminar el socio." },
      { status: 400 }
    );
  }
}
