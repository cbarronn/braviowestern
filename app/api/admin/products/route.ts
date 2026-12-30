import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/data/mock-db";
import { Product } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await db.refreshFromStorage(true);
    const { searchParams } = new URL(req.url);
    const query = searchParams.get("query") || undefined;
    const category = searchParams.get("category") || undefined;

    const products = db.getProducts(query, category);
    return NextResponse.json({ success: true, products });
  } catch (error) {
    return NextResponse.json({ error: "Error al consultar catálogo de productos." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    await db.refreshFromStorage(true);
    const body = await req.json();

    if (!body.sku || !body.name || body.price === undefined || Number.isNaN(Number(body.price))) {
      return NextResponse.json(
        { error: "SKU, Nombre y Precio numérico son requeridos." },
        { status: 400 }
      );
    }

    const sku = String(body.sku).trim().toUpperCase();
    const name = String(body.name).trim();
    const gender: Product["gender"] =
      body.gender === "mujer" || body.gender === "unisex" ? body.gender : "hombre";
    const collectionId = (body.collectionId || "sinaloa").trim().toLowerCase();
    const leatherType = (body.leatherType || "Piel de res genuina").trim();
    const color = (body.color || "Natural").trim();
    const construction = (body.construction || "Goodyear Welt Tradicional").trim();
    const status: Product["status"] =
      body.status === "draft" || body.status === "archived" ? body.status : "active";

    const slug =
      body.slug ||
      `${name}-${sku}`
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");

    const featuredImage = (body.featuredImage || "").trim() || "/campaigns/hero-boots.jpg";
    const extraImages: string[] = Array.isArray(body.images)
      ? body.images.map((s: string) => s.trim()).filter(Boolean)
      : [];
    const images = extraImages.length > 0
      ? Array.from(new Set([featuredImage, ...extraImages]))
      : [featuredImage];

    const defaultSizes =
      gender === "mujer"
        ? ["22 MX", "22.5 MX", "23 MX", "23.5 MX", "24 MX", "24.5 MX", "25 MX", "25.5 MX", "26 MX"]
        : ["25 MX", "25.5 MX", "26 MX", "26.5 MX", "27 MX", "27.5 MX", "28 MX", "28.5 MX", "29 MX", "30 MX"];

    const variants =
      Array.isArray(body.variants) && body.variants.length > 0
        ? body.variants
        : defaultSizes.map((sz) => ({
            size: sz,
            sku: `${sku}-${sz.replace(/[^0-9.]/g, "").replace(".", "")}`,
            stock: Number(body.defaultStock ?? 5),
          }));

    const created = db.createProduct({
      sku,
      skuBase: sku,
      slug,
      name,
      subtitle: (body.subtitle || "").trim() || `Construcción ${construction} en ${leatherType}`,
      price: Number(body.price),
      compareAtPrice: body.compareAtPrice ? Number(body.compareAtPrice) : undefined,
      description:
        (body.description || "").trim() ||
        "Bota western artesanal hecha a mano en León, Guanajuato con materiales de primera calidad.",
      leatherType,
      color,
      construction,
      category: gender,
      gender,
      collectionId,
      images,
      featuredImage,
      variants,
      tags: Array.isArray(body.tags) ? body.tags : [gender, collectionId],
      isFeatured: Boolean(body.isFeatured),
      available: status === "active",
      status,
      details: {
        horma: body.details?.horma || "Rodeo / Punta Cuadrada",
        suela: body.details?.suela || "Vaqueta de cuero genuino",
        tubo: body.details?.tubo || "12 pulgadas",
        tacon: body.details?.tacon || "Cubano 4 cm",
        forro: body.details?.forro || "Flor de cerdo",
        construccion: construction,
        origen: body.details?.origen || "León, Guanajuato, México",
      },
    });

    await db.flushPersist();
    return NextResponse.json({ success: true, product: created }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Error al crear producto." },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await db.refreshFromStorage(true);
    const body = await req.json();
    const { id, ...updates } = body;
    if (!id) {
      return NextResponse.json({ error: "ID o SKU del producto requerido." }, { status: 400 });
    }

    if (updates.status !== undefined) {
      updates.available = updates.status === "active";
    }

    const updated = db.updateProduct(id, updates);
    if (!updated) {
      return NextResponse.json({ error: "Producto no encontrado." }, { status: 404 });
    }

    await db.flushPersist();
    return NextResponse.json({ success: true, product: updated });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Error al actualizar producto." },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await db.refreshFromStorage(true);
    const { searchParams } = new URL(req.url);
    let id = searchParams.get("id");
    let ids: string[] | undefined;

    if (!id) {
      const body = await req.json().catch(() => ({}));
      id = body.id;
      ids = body.ids;
    }

    if (Array.isArray(ids) && ids.length > 0) {
      let deletedCount = 0;
      for (const itemId of ids) {
        if (db.deleteProduct(itemId)) deletedCount += 1;
      }
      await db.flushPersist();
      return NextResponse.json({
        success: true,
        deletedCount,
        message: `${deletedCount} producto(s) eliminados del catálogo.`,
      });
    }

    if (!id) {
      return NextResponse.json({ error: "ID o SKU del producto requerido." }, { status: 400 });
    }

    const ok = db.deleteProduct(id);
    if (!ok) {
      return NextResponse.json({ error: "Producto no encontrado." }, { status: 404 });
    }

    await db.flushPersist();
    return NextResponse.json({ success: true, message: "Producto eliminado del catálogo." });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Error al eliminar producto." },
      { status: 400 }
    );
  }
}
