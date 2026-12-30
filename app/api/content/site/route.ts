import { NextResponse } from "next/server";
import { db } from "@/lib/data/mock-db";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await db.refreshFromStorage();
    const texts = db.getSiteTexts();
    return NextResponse.json(
      { success: true, texts },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch {
    return NextResponse.json({ error: "Error al cargar textos del sitio." }, { status: 500 });
  }
}
