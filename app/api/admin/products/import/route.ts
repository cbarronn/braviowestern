import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { db } from "@/lib/data/mock-db";
import { Product, ProductVariant } from "@/lib/types";

export const dynamic = "force-dynamic";

function normalizeKey(key: string): string {
  return key
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_");
}

function getField(row: Record<string, any>, aliases: string[]): string {
  for (const alias of aliases) {
    const val = row[alias];
    if (val !== undefined && val !== null && String(val).trim() !== "") {
      return String(val).trim();
    }
  }
  return "";
}

function parsePrice(val: string): number | undefined {
  if (!val) return undefined;
  const cleaned = val.replace(/[$,\sMXNmxn]/g, "");
  const num = Number(cleaned);
  return Number.isFinite(num) && num >= 0 ? num : undefined;
}

function parseVariants(raw: string, sku: string): ProductVariant[] | undefined {
  if (!raw) return undefined;
  const parts = raw
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 0) return undefined;

  const variants: ProductVariant[] = [];
  for (const part of parts) {
    const [sizeRaw, stockRaw] = part.split(":").map((s) => s.trim());
    if (!sizeRaw) continue;
    const stock = stockRaw !== undefined && !Number.isNaN(Number(stockRaw)) ? Number(stockRaw) : 5;
    variants.push({
      size: sizeRaw,
      sku: `${sku}-${sizeRaw.replace(/[^0-9.]/g, "").replace(".", "")}`,
      stock,
    });
  }
  return variants.length > 0 ? variants : undefined;
}

export async function POST(req: NextRequest) {
  try {
    await db.refreshFromStorage(true);
    const { searchParams } = new URL(req.url);
    const dryRun = searchParams.get("dryRun") === "true";

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { error: "Selecciona un archivo .xlsx, .xls o .csv para importar." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const workbook = XLSX.read(buffer, { type: "buffer" });
    const sheetName =
      workbook.SheetNames.find((n) => n.toLowerCase().includes("catalogo")) ||
      workbook.SheetNames[0];

    if (!sheetName) {
      return NextResponse.json(
        { error: "El archivo no contiene hojas válidas." },
        { status: 400 }
      );
    }

    const sheet = workbook.Sheets[sheetName];
    const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, {
      defval: "",
    });

    if (rawRows.length === 0) {
      return NextResponse.json(
        { error: "El archivo está vacío o no tiene filas de productos." },
        { status: 400 }
      );
    }

    const existingProducts = db.getProducts();
    const existingSkus = new Set(existingProducts.map((p) => p.sku.toLowerCase()));

    const parsedItems: Partial<Product>[] = [];
    const preview: {
      row: number;
      sku: string;
      name: string;
      price?: number;
      status: string;
      action: "create" | "update" | "error";
      error?: string;
    }[] = [];

    rawRows.forEach((rawRow, idx) => {
      const rowNum = idx + 2;
      const normRow: Record<string, any> = {};
      for (const [k, v] of Object.entries(rawRow)) {
        normRow[normalizeKey(k)] = v;
      }

      const sku = getField(normRow, ["sku", "codigo", "clave", "sku_base"]).toUpperCase();
      const name = getField(normRow, ["nombre", "name", "modelo", "producto"]);
      const subtitle = getField(normRow, ["subtitulo", "subtitle"]);
      const price = parsePrice(getField(normRow, ["precio_mxn", "precio", "price"]));
      const compareAtPrice = parsePrice(
        getField(normRow, ["precio_anterior", "compare_at_price", "precio_lista"])
      );
      const leatherType = getField(normRow, ["tipo_piel", "piel", "leather_type", "material"]);
      const color = getField(normRow, ["color"]);
      const genderRaw = getField(normRow, ["genero", "gender", "categoria"]).toLowerCase();
      const gender: Product["gender"] | undefined =
        genderRaw === "mujer" || genderRaw === "dama"
          ? "mujer"
          : genderRaw === "unisex"
          ? "unisex"
          : genderRaw === "hombre" || genderRaw === "caballero"
          ? "hombre"
          : undefined;

      const collectionId = getField(normRow, ["coleccion", "collection", "collection_id"]).toLowerCase();
      const construction = getField(normRow, ["construccion", "construction"]);
      const statusRaw = getField(normRow, ["estado", "status"]).toLowerCase();
      const status: Product["status"] | undefined =
        statusRaw === "draft" || statusRaw === "borrador" || statusRaw === "inactivo" || statusRaw === "baja"
          ? "draft"
          : statusRaw === "archived" || statusRaw === "archivado"
          ? "archived"
          : statusRaw === "active" || statusRaw === "activo"
          ? "active"
          : undefined;

      const description = getField(normRow, ["descripcion", "description"]);
      const featuredImage = getField(normRow, ["imagen_principal", "featured_image", "imagen", "foto"]);
      const extraImagesRaw = getField(normRow, ["imagenes_extra", "images", "imagenes"]);
      const extraImages = extraImagesRaw
        ? extraImagesRaw
            .split(/[|;]/)
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
      const images =
        featuredImage || extraImages.length > 0
          ? Array.from(new Set([featuredImage, ...extraImages].filter(Boolean)))
          : undefined;

      const horma = getField(normRow, ["horma"]);
      const suela = getField(normRow, ["suela"]);
      const tubo = getField(normRow, ["tubo"]);
      const tacon = getField(normRow, ["tacon"]);
      const forro = getField(normRow, ["forro"]);
      const tallasStockRaw = getField(normRow, ["tallas_stock", "tallas", "variants"]);
      const variants = sku ? parseVariants(tallasStockRaw, sku) : undefined;

      if (!sku) {
        preview.push({
          row: rowNum,
          sku: "(vacío)",
          name: name || "(sin nombre)",
          price,
          status: status || "active",
          action: "error",
          error: "Falta el SKU obligatorio.",
        });
        return;
      }

      const exists = existingSkus.has(sku.toLowerCase());
      if (!exists && (!name || price === undefined)) {
        preview.push({
          row: rowNum,
          sku,
          name: name || "(sin nombre)",
          price,
          status: status || "active",
          action: "error",
          error: "Para productos nuevos, Nombre y Precio_MXN son obligatorios.",
        });
        return;
      }

      const item: Partial<Product> = { sku };
      if (name) item.name = name;
      if (subtitle) item.subtitle = subtitle;
      if (price !== undefined) item.price = price;
      if (compareAtPrice !== undefined) item.compareAtPrice = compareAtPrice;
      if (leatherType) item.leatherType = leatherType;
      if (color) item.color = color;
      if (gender) {
        item.gender = gender;
        item.category = gender;
      }
      if (collectionId) item.collectionId = collectionId;
      if (construction) item.construction = construction;
      if (status) {
        item.status = status;
        item.available = status === "active";
      }
      if (description) item.description = description;
      if (featuredImage) item.featuredImage = featuredImage;
      if (images) item.images = images;
      if (variants) item.variants = variants;

      if (horma || suela || tubo || tacon || forro) {
        item.details = {
          horma: horma || "Rodeo / Punta Cuadrada",
          suela: suela || "Vaqueta de cuero genuino",
          tubo: tubo || "12 pulgadas",
          tacon: tacon || "Cubano 4 cm",
          forro: forro || "Flor de cerdo",
          origen: "León, Guanajuato, México",
        };
      }

      parsedItems.push(item);
      preview.push({
        row: rowNum,
        sku,
        name: name || existingProducts.find((p) => p.sku.toLowerCase() === sku.toLowerCase())?.name || sku,
        price,
        status: status || "active",
        action: exists ? "update" : "create",
      });
    });

    const toCreate = preview.filter((p) => p.action === "create").length;
    const toUpdate = preview.filter((p) => p.action === "update").length;
    const errorRows = preview.filter((p) => p.action === "error");

    if (dryRun) {
      return NextResponse.json({
        success: true,
        dryRun: true,
        fileName: file.name,
        totalRows: rawRows.length,
        toCreate,
        toUpdate,
        errorCount: errorRows.length,
        preview,
      });
    }

    const result = db.upsertProductsBulk(parsedItems);
    await db.flushPersist();

    return NextResponse.json({
      success: true,
      dryRun: false,
      created: result.created,
      updated: result.updated,
      errors: [...errorRows.map((e) => `Fila ${e.row}: ${e.error}`), ...result.errors],
    });
  } catch (error: any) {
    console.error("Error importing catalog:", error);
    return NextResponse.json(
      { error: error.message || "Error al procesar el archivo de importación." },
      { status: 500 }
    );
  }
}
