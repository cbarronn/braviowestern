import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/data/mock-db";
import { VirtualFolder } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    await db.refreshFromStorage();
    const { searchParams } = new URL(req.url);
    const folder = searchParams.get("folder") as VirtualFolder | null;
    const items = db
      .getMedia(folder || undefined)
      .filter((m) => m.status === "published");

    return NextResponse.json(
      { success: true, items },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, items: [], error: err.message },
      { status: 500 }
    );
  }
}
