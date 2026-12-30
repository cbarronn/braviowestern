import { NextResponse } from "next/server";
import { db } from "@/lib/data/mock-db";

export async function GET() {
  try {
    const texts = db.getSiteTexts();
    return NextResponse.json({ success: true, texts });
  } catch {
    return NextResponse.json({ error: "Error al cargar textos del sitio." }, { status: 500 });
  }
}
