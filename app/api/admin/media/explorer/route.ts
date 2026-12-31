import { NextRequest, NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { list } from "@vercel/blob";
import { isBlobConfigured, getBlobAuthOptions } from "@/lib/db/persistence";
import { db } from "@/lib/data/mock-db";

const IMAGE_EXTS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif", ".svg", ".gif"]);
const IGNORED_DIRS = new Set([
  "audio",
  "fonts",
  "media",
  "catalogo_converted_webp_backup",
  "raw",
]);

interface ExplorerFolder {
  name: string;
  path: string;
  itemCount?: number;
}

interface ExplorerFile {
  name: string;
  url: string;
  sizeBytes?: number;
  folder: string;
}

function sanitizeRelPath(raw: string): string {
  const cleaned = raw
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .replace(/\/+$/, "");
  if (cleaned.includes("..")) return "";
  return cleaned;
}

function buildFallbackFromCatalog(relPath: string): {
  folders: ExplorerFolder[];
  files: ExplorerFile[];
} {
  const allUrls = new Set<string>();
  db.getProducts().forEach((p) => {
    if (p.featuredImage) allUrls.add(p.featuredImage);
    (p.images || []).forEach((img) => allUrls.add(img));
  });
  db.getMedia().forEach((m) => {
    if (m.url && /\.(jpg|jpeg|png|webp|avif|svg)$/i.test(m.url)) {
      allUrls.add(m.url);
    }
  });

  const prefix = relPath ? `/${relPath}/` : "/";
  const folderCounts = new Map<string, number>();
  const files: ExplorerFile[] = [];

  for (const url of allUrls) {
    if (!url.startsWith(prefix)) continue;
    const rest = url.slice(prefix.length);
    const parts = rest.split("/").filter(Boolean);
    if (parts.length === 1) {
      files.push({
        name: parts[0],
        url,
        folder: relPath,
      });
    } else if (parts.length > 1) {
      const sub = parts[0];
      folderCounts.set(sub, (folderCounts.get(sub) || 0) + 1);
    }
  }

  const folders: ExplorerFolder[] = Array.from(folderCounts.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([name, itemCount]) => ({
      name,
      path: relPath ? `${relPath}/${name}` : name,
      itemCount,
    }));

  files.sort((a, b) => a.name.localeCompare(b.name));
  return { folders, files };
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const rawPath = searchParams.get("path") || "products/catalogo";
    const relPath = sanitizeRelPath(rawPath);

    // Special virtual folder for Vercel Blob uploads
    if (relPath === "cloud-uploads") {
      const cloudFiles: ExplorerFile[] = [];
      if (isBlobConfigured()) {
        try {
          const { blobs } = await list({ prefix: "products/", ...getBlobAuthOptions() });
          for (const b of blobs) {
            cloudFiles.push({
              name: path.basename(b.pathname),
              url: b.url,
              sizeBytes: b.size,
              folder: "cloud-uploads",
            });
          }
        } catch (err) {
          console.error("Blob list error:", err);
        }
      }
      return NextResponse.json({
        success: true,
        currentPath: relPath,
        folders: [],
        files: cloudFiles,
        hasCloudStorage: isBlobConfigured(),
      });
    }

    const publicRoot = path.join(process.cwd(), "public");
    const targetDir = path.join(publicRoot, relPath);

    // Security check: ensure targetDir stays inside publicRoot
    if (!targetDir.startsWith(publicRoot)) {
      return NextResponse.json({ error: "Ruta no permitida." }, { status: 400 });
    }

    let folders: ExplorerFolder[] = [];
    let files: ExplorerFile[] = [];

    try {
      const entries = await fs.readdir(targetDir, { withFileTypes: true });

      for (const entry of entries) {
        if (entry.name.startsWith(".")) continue;

        if (entry.isDirectory()) {
          if (IGNORED_DIRS.has(entry.name)) continue;
          const subPath = relPath ? `${relPath}/${entry.name}` : entry.name;
          let count: number | undefined;
          try {
            const subEntries = await fs.readdir(path.join(targetDir, entry.name));
            count = subEntries.filter((n) => !n.startsWith(".")).length;
          } catch {}
          folders.push({
            name: entry.name,
            path: subPath,
            itemCount: count,
          });
        } else if (entry.isFile()) {
          const ext = path.extname(entry.name).toLowerCase();
          if (!IMAGE_EXTS.has(ext)) continue;
          const fullFile = path.join(targetDir, entry.name);
          let sizeBytes: number | undefined;
          try {
            const st = await fs.stat(fullFile);
            sizeBytes = st.size;
          } catch {}
          const urlPath = relPath
            ? `/${relPath}/${entry.name}`
            : `/${entry.name}`;
          files.push({
            name: entry.name,
            url: urlPath,
            sizeBytes,
            folder: relPath,
          });
        }
      }

      folders.sort((a, b) => a.name.localeCompare(b.name));
      files.sort((a, b) => a.name.localeCompare(b.name));
    } catch {
      // Fallback when filesystem doesn't expose public/ (e.g. stripped serverless bundle)
      const fb = buildFallbackFromCatalog(relPath);
      folders = fb.folders;
      files = fb.files;
    }

    return NextResponse.json({
      success: true,
      currentPath: relPath,
      folders,
      files,
      hasCloudStorage: isBlobConfigured(),
    });
  } catch (error: any) {
    console.error("Explorer error:", error);
    return NextResponse.json(
      { error: error.message || "Error al explorar archivos." },
      { status: 500 }
    );
  }
}
