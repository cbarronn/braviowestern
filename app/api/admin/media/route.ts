import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/data/mock-db";
import { migrateDataUrlToBlob, isBlobConfigured, getStorageStatus } from "@/lib/db/persistence";
import { VirtualFolder } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  await db.refreshFromStorage(true);

  // Auto-migrate any legacy embedded base64 images to real Vercel Blob URLs so payloads stay tiny & fast
  if (isBlobConfigured()) {
    const allItems = db.getMedia();
    let migrated = false;
    for (const item of allItems) {
      if (item.url && item.url.startsWith("data:")) {
        const blobUrl = await migrateDataUrlToBlob(item.url, "media");
        if (blobUrl !== item.url) {
          db.updateMedia(item.id, { url: blobUrl, storagePath: blobUrl });
          migrated = true;
        }
      }
    }
    if (migrated) {
      await db.flushPersist();
    }
  }

  const { searchParams } = new URL(req.url);
  const folder = searchParams.get("folder") as VirtualFolder | null;
  const q = searchParams.get("q") || undefined;

  const items = db.getMedia(folder || undefined, q);
  return NextResponse.json({ success: true, items, storage: getStorageStatus() });
}

export async function POST(req: NextRequest) {
  try {
    await db.refreshFromStorage(true);
    const body = await req.json();
    const item = db.addMedia(body);
    await db.flushPersist();
    return NextResponse.json({ success: true, item, storage: getStorageStatus() });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    await db.refreshFromStorage(true);
    const body = await req.json();
    const { id, updates } = body;
    const item = db.updateMedia(id, updates);
    if (!item) return NextResponse.json({ error: "Item no encontrado" }, { status: 404 });
    await db.flushPersist();
    return NextResponse.json({ success: true, item, storage: getStorageStatus() });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    await db.refreshFromStorage(true);
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ error: "ID requerido" }, { status: 400 });

    const ok = db.archiveMedia(id);
    await db.flushPersist();
    return NextResponse.json({ success: ok, storage: getStorageStatus() });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 400 });
  }
}

