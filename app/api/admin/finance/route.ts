import { NextRequest, NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { db } from "@/lib/data/mock-db";
import { ExpenseCategory, ExpensePaymentMethod, ExpenseType } from "@/lib/types";

export const dynamic = "force-dynamic";

const VALID_CATEGORIES: ExpenseCategory[] = [
  "publicidad",
  "nomina",
  "servicios",
  "mensajeria",
  "produccion",
  "empaque",
  "software",
  "impuestos",
  "otros",
];

const VALID_METHODS: ExpensePaymentMethod[] = [
  "transferencia",
  "tarjeta",
  "efectivo",
  "mercadopago",
  "domiciliado",
];

const VALID_TYPES: ExpenseType[] = ["fijo", "variable"];

export async function GET(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    await db.refreshFromStorage();

    const { searchParams } = new URL(req.url);
    const period = searchParams.get("period") || "this_month";
    const category = searchParams.get("category") || "all";
    const search = searchParams.get("search") || "";

    const expenses = db.getExpenses({ period, category, search });
    const balance = db.getFinancialBalance(period);

    return NextResponse.json({ expenses, balance });
  } catch (error) {
    console.error("Error GET /api/admin/finance:", error);
    return NextResponse.json(
      { error: "Error consultando finanzas y balance." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    await db.hydrateFromCloud();
    const body = await req.json();

    const concept = String(body.concept || "").trim();
    const amount = Number(body.amount);
    const category = body.category as ExpenseCategory;
    const paymentMethod = (body.paymentMethod || "transferencia") as ExpensePaymentMethod;
    const expenseType = (body.expenseType || "variable") as ExpenseType;

    if (!concept) {
      return NextResponse.json(
        { error: "Ingresa el concepto o descripción del gasto." },
        { status: 400 }
      );
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { error: "El monto del gasto debe ser mayor a $0 MXN." },
        { status: 400 }
      );
    }
    if (!VALID_CATEGORIES.includes(category)) {
      return NextResponse.json({ error: "Categoría de gasto inválida." }, { status: 400 });
    }

    const record = db.addExpense({
      date: String(body.date || new Date().toISOString().slice(0, 10)).slice(0, 10),
      category,
      concept,
      vendor: String(body.vendor || "").trim() || "Sin especificar",
      vendorRfc: body.vendorRfc ? String(body.vendorRfc).trim() : undefined,
      amount,
      subtotal: body.subtotal !== undefined && body.subtotal !== "" ? Number(body.subtotal) : undefined,
      iva: body.iva !== undefined && body.iva !== "" ? Number(body.iva) : undefined,
      paymentMethod: VALID_METHODS.includes(paymentMethod) ? paymentMethod : "transferencia",
      expenseType: VALID_TYPES.includes(expenseType) ? expenseType : "variable",
      invoiceRef: body.invoiceRef ? String(body.invoiceRef).trim() : undefined,
      uuid: body.uuid ? String(body.uuid).trim() : undefined,
      isDeductible: Boolean(body.isDeductible),
      attachments: Array.isArray(body.attachments) ? body.attachments : [],
      notes: body.notes ? String(body.notes).trim() : undefined,
      createdBy: `${session.name} (${session.email})`,
    });

    await db.flushPersist();

    return NextResponse.json({ success: true, expense: record });
  } catch (error) {
    console.error("Error POST /api/admin/finance:", error);
    return NextResponse.json({ error: "Error registrando el gasto." }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    await db.hydrateFromCloud();
    const body = await req.json();
    const id = String(body.id || "");
    if (!id) {
      return NextResponse.json({ error: "ID de gasto requerido." }, { status: 400 });
    }

    const updated = db.updateExpense(
      id,
      {
        date: body.date ? String(body.date).slice(0, 10) : undefined,
        category: VALID_CATEGORIES.includes(body.category) ? body.category : undefined,
        concept: body.concept !== undefined ? String(body.concept) : undefined,
        vendor: body.vendor !== undefined ? String(body.vendor) : undefined,
        vendorRfc: body.vendorRfc !== undefined ? String(body.vendorRfc).trim() : undefined,
        amount: body.amount !== undefined ? Number(body.amount) : undefined,
        subtotal: body.subtotal !== undefined && body.subtotal !== "" ? Number(body.subtotal) : undefined,
        iva: body.iva !== undefined && body.iva !== "" ? Number(body.iva) : undefined,
        paymentMethod: VALID_METHODS.includes(body.paymentMethod)
          ? body.paymentMethod
          : undefined,
        expenseType: VALID_TYPES.includes(body.expenseType) ? body.expenseType : undefined,
        invoiceRef: body.invoiceRef !== undefined ? String(body.invoiceRef).trim() : undefined,
        uuid: body.uuid !== undefined ? String(body.uuid).trim() : undefined,
        isDeductible: body.isDeductible !== undefined ? Boolean(body.isDeductible) : undefined,
        attachments: Array.isArray(body.attachments) ? body.attachments : undefined,
        notes: body.notes !== undefined ? String(body.notes).trim() : undefined,
      },
      session.name
    );

    if (!updated) {
      return NextResponse.json({ error: "Gasto no encontrado." }, { status: 404 });
    }

    await db.flushPersist();
    return NextResponse.json({ success: true, expense: updated });
  } catch (error) {
    console.error("Error PUT /api/admin/finance:", error);
    return NextResponse.json({ error: "Error actualizando gasto." }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    await db.hydrateFromCloud();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "ID requerido." }, { status: 400 });
    }

    const ok = db.deleteExpense(id, session.name);
    if (!ok) {
      return NextResponse.json({ error: "Gasto no encontrado." }, { status: 404 });
    }

    await db.flushPersist();
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error DELETE /api/admin/finance:", error);
    return NextResponse.json({ error: "Error eliminando gasto." }, { status: 500 });
  }
}
