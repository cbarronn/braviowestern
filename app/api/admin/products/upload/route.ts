import { NextRequest, NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { isBlobConfigured, getBlobAuthOptions } from "@/lib/db/persistence";
import fs from "fs/promises";
import path from "path";

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
  "image/svg+xml",
  "video/mp4",
  "video/webm",
]);

const MAX_IMAGE_BYTES = 10 * 1024 * 1024; // 10MB
const MAX_VIDEO_BYTES = 25 * 1024 * 1024; // 25MB

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const files = formData.getAll("files") as File[];
    const singleFile = formData.get("file") as File | null;
    const allFiles = singleFile ? [singleFile, ...files] : files;

    if (allFiles.length === 0) {
      return NextResponse.json(
        { error: "Selecciona al menos una imagen (JPG, PNG, WEBP o AVIF)." },
        { status: 400 }
      );
    }

    const uploadedUrls: string[] = [];

    for (const file of allFiles) {
      if (!file || typeof file.arrayBuffer !== "function") continue;

      if (file.type && !ALLOWED_TYPES.has(file.type.toLowerCase())) {
        return NextResponse.json(
          { error: `Formato no soportado (${file.name}). Usa JPG, PNG, WEBP, AVIF, SVG o MP4.` },
          { status: 400 }
        );
      }

      const isVideo = file.type?.toLowerCase().startsWith("video/");
      const maxAllowed = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
      if (file.size > maxAllowed) {
        return NextResponse.json(
          { error: `El archivo ${file.name} excede el límite de ${isVideo ? "25 MB" : "10 MB"}.` },
          { status: 400 }
        );
      }

      const safeName = file.name
        .toLowerCase()
        .replace(/[^a-z0-9.\-_]/g, "-")
        .replace(/-+/g, "-");
      const filename = `${Date.now()}-${Math.floor(Math.random() * 1000)}-${safeName}`;
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      // 1. Prefer Vercel Blob in production when configured (OIDC BLOB_STORE_ID or BLOB_READ_WRITE_TOKEN)
      if (isBlobConfigured()) {
        const blob = await put(`products/${filename}`, buffer, {
          access: "public",
          contentType: file.type || "image/jpeg",
          ...getBlobAuthOptions(),
        });
        uploadedUrls.push(blob.url);
        continue;
      }

      // 2. Try local public/uploads/products directory (local dev / self-hosted)
      try {
        const uploadDir = path.join(process.cwd(), "public", "uploads", "products");
        await fs.mkdir(uploadDir, { recursive: true });
        await fs.writeFile(path.join(uploadDir, filename), buffer);
        uploadedUrls.push(`/uploads/products/${filename}`);
      } catch {
        // 3. Read-only serverless fallback without Blob token -> Data URL
        const mime = file.type || "image/jpeg";
        const dataUrl = `data:${mime};base64,${buffer.toString("base64")}`;
        uploadedUrls.push(dataUrl);
      }
    }

    return NextResponse.json({
      success: true,
      url: uploadedUrls[0],
      urls: uploadedUrls,
    });
  } catch (error: any) {
    console.error("Image upload error:", error);
    return NextResponse.json(
      { error: error.message || "Error al subir la imagen." },
      { status: 500 }
    );
  }
}
