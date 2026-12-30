import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/data/mock-db";

export const dynamic = "force-dynamic";

export async function GET() {
  await db.refreshFromStorage(true);
  const sections = db.getHomeSections();
  const texts = db.getSiteTexts();
  return NextResponse.json({ success: true, sections, texts });
}

export async function PATCH(req: NextRequest) {
  try {
    await db.refreshFromStorage(true);
    const body = await req.json();
    const { id, updates } = body;
    const sec = db.updateHomeSection(id, updates);
    await db.flushPersist();
    return NextResponse.json({ success: true, section: sec });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    await db.refreshFromStorage(true);
    const body = await req.json();
    if (body.resetDefaults) {
      const texts = db.resetSiteTexts();
      await db.flushPersist();
      return NextResponse.json({ success: true, texts });
    }
    const texts = db.updateSiteTexts(body.texts || body);
    await db.flushPersist();
    return NextResponse.json({ success: true, texts });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Error al guardar textos." }, { status: 400 });
  }
}
