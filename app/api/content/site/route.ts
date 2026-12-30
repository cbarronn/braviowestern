import { NextResponse } from "next/server";
import { db } from "@/lib/data/mock-db";

export async function GET() {
  try {
    const texts = db.getSiteTexts();
    return NextResponse.json(
      { success: true, texts },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
        },
      }
    );
  } catch {
    return NextResponse.json({ error: "Error al cargar textos del sitio." }, { status: 500 });
  }
}
