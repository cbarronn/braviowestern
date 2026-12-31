import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { getAdminSession } from "@/lib/auth/admin-auth";
import { isBlobConfigured, getBlobAuthOptions } from "@/lib/db/persistence";
import fs from "fs/promises";
import path from "path";

export const dynamic = "force-dynamic";

const MAX_BYTES = 15 * 1024 * 1024; // 15 MB

function detectKind(filename: string, mime: string): "xml" | "pdf" | "image" | "other" {
  const lower = filename.toLowerCase();
  const m = (mime || "").toLowerCase();
  if (lower.endsWith(".xml") || m.includes("xml")) return "xml";
  if (lower.endsWith(".pdf") || m === "application/pdf") return "pdf";
  if (
    m.startsWith("image/") ||
    /\.(jpg|jpeg|png|webp|avif|gif|heic)$/i.test(lower)
  ) {
    return "image";
  }
  return "other";
}

export async function POST(req: NextRequest) {
  try {
    const session = await getAdminSession();
    if (!session) {
      return NextResponse.json({ error: "No autorizado" }, { status: 401 });
    }

    const formData = await req.formData();
    const files = formData.getAll("files") as File[];
    const singleFile = formData.get("file") as File | null;
    const allFiles = singleFile ? [singleFile, ...files] : files;

    if (allFiles.length === 0) {
      return NextResponse.json(
        { error: "Selecciona al menos un archivo (XML, PDF o imagen de recibo)." },
        { status: 400 }
      );
    }

    const uploaded: {
      name: string;
      url: string;
      kind: "xml" | "pdf" | "image" | "other";
      sizeBytes: number;
    }[] = [];

    for (const file of allFiles) {
      if (!file || typeof file.arrayBuffer !== "function") continue;
      if (file.size > MAX_BYTES) {
        return NextResponse.json(
          { error: `El archivo ${file.name} excede el límite de 15 MB.` },
          { status: 400 }
        );
      }

      const kind = detectKind(file.name, file.type);
      const safeName = file.name
        .toLowerCase()
        .replace(/[^a-z0-9.\-_]/g, "-")
        .replace(/-+/g, "-");
      const filename = `${Date.now()}-${Math.floor(Math.random() * 1000)}-${safeName}`;
      const buffer = Buffer.from(await file.arrayBuffer());
      const contentType =
        file.type ||
        (kind === "xml"
          ? "application/xml"
          : kind === "pdf"
          ? "application/pdf"
          : "application/octet-stream");

      let finalUrl = "";
      if (isBlobConfigured()) {
        const blob = await put(`expenses/${filename}`, buffer, {
          access: "public",
          contentType,
          ...getBlobAuthOptions(),
        });
        finalUrl = blob.url;
      } else {
        try {
          const uploadDir = path.join(process.cwd(), "public", "uploads", "expenses");
          await fs.mkdir(uploadDir, { recursive: true });
          await fs.writeFile(path.join(uploadDir, filename), buffer);
          finalUrl = `/uploads/expenses/${filename}`;
        } catch {
          finalUrl = `data:${contentType};base64,${buffer.toString("base64")}`;
        }
      }

      uploaded.push({
        name: file.name,
        url: finalUrl,
        kind,
        sizeBytes: file.size,
      });
    }

    return NextResponse.json({ success: true, attachments: uploaded });
  } catch (error: any) {
    console.error("Expense upload error:", error);
    return NextResponse.json(
      { error: error.message || "Error al subir el comprobante." },
      { status: 500 }
    );
  }
}
