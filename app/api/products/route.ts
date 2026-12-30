import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/data/mock-db";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await db.refreshFromStorage();
    const { searchParams } = new URL(req.url);
    const slug = searchParams.get("slug");
    const gender = searchParams.get("gender") || undefined;

    const allProducts = db.getProducts(undefined, gender);

    if (slug) {
      const clean = slug.toLowerCase();
      const found = allProducts.find(
        (p) =>
          p.slug.toLowerCase() === clean ||
          p.id.toLowerCase() === clean ||
          p.sku.toLowerCase() === clean
      );
      if (!found) {
        return NextResponse.json({ error: "Producto no encontrado." }, { status: 404 });
      }
      return NextResponse.json({ success: true, product: found });
    }

    // For storefront listings, return only active products
    const activeProducts = allProducts.filter((p) => p.status === "active");
    return NextResponse.json(
      { success: true, products: activeProducts },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
        },
      }
    );
  } catch (error) {
    return NextResponse.json(
      { error: "Error al consultar productos." },
      { status: 500 }
    );
  }
}
