import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/auth/admin-auth";
import fs from "fs/promises";
import path from "path";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json(
        { error: "Acceso restringido. Inicia sesión en /admin para ver el manual." },
        { status: 401 }
      );
    }

    const pdfPath = path.join(
      process.cwd(),
      "private",
      "docs",
      "Manual_Sistema_BRAVIO_Control.pdf"
    );
    const buffer = await fs.readFile(pdfPath);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="Manual_Sistema_BRAVIO_Control.pdf"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    console.error("Error serving admin manual PDF:", err);
    return NextResponse.json(
      { error: "Manual no disponible en el servidor." },
      { status: 404 }
    );
  }
}
