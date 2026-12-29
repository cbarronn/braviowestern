import { NextRequest, NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { db } from "@/lib/data/mock-db";

const LAYOUT_HEADERS = [
  "SKU",
  "Nombre",
  "Subtitulo",
  "Precio_MXN",
  "Precio_Anterior",
  "Tipo_Piel",
  "Color",
  "Genero",
  "Coleccion",
  "Construccion",
  "Estado",
  "Descripcion",
  "Imagen_Principal",
  "Imagenes_Extra",
  "Horma",
  "Suela",
  "Tubo",
  "Tacon",
  "Forro",
  "Tallas_Stock",
];

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const mode = searchParams.get("mode") || "template"; // "template" | "export"

    let rows: Record<string, string | number>[] = [];

    if (mode === "export") {
      const products = db.getProducts();
      rows = products.map((p) => {
        const extraImgs = (p.images || [])
          .filter((img) => img !== p.featuredImage)
          .join(" | ");
        const tallasStock = (p.variants || [])
          .map((v) => `${v.size}:${v.stock}`)
          .join(", ");

        return {
          SKU: p.sku,
          Nombre: p.name,
          Subtitulo: p.subtitle || "",
          Precio_MXN: p.price,
          Precio_Anterior: p.compareAtPrice ?? "",
          Tipo_Piel: p.leatherType || "",
          Color: p.color || "",
          Genero: p.gender || "hombre",
          Coleccion: p.collectionId || "sinaloa",
          Construccion: p.construction || "Goodyear Welt Tradicional",
          Estado: p.status || "active",
          Descripcion: p.description || "",
          Imagen_Principal: p.featuredImage || "",
          Imagenes_Extra: extraImgs,
          Horma: p.details?.horma || "",
          Suela: p.details?.suela || "",
          Tubo: p.details?.tubo || "",
          Tacon: p.details?.tacon || "",
          Forro: p.details?.forro || "",
          Tallas_Stock: tallasStock,
        };
      });
    } else {
      // Official template with 2 clear example rows
      rows = [
        {
          SKU: "BW-SIN-EJ-001",
          Nombre: "Bota Sinaloa Ejemplo Café",
          Subtitulo: "Construcción Goodyear Welt Tradicional en piel de res genuina",
          Precio_MXN: 3499,
          Precio_Anterior: 3899,
          Tipo_Piel: "Piel de res 100% genuina",
          Color: "Café Tabaco",
          Genero: "hombre",
          Coleccion: "sinaloa",
          Construccion: "Goodyear Welt Tradicional",
          Estado: "active",
          Descripcion: "Bota artesanal hecha a mano en León, Guanajuato con suela de vaqueta.",
          Imagen_Principal: "/products/catalogo/bw-sin-ga-are/BW-SIN-GA-ARE.jpg",
          Imagenes_Extra: "/products/catalogo/bw-sin-ga-are/BW-SIN-GA-ARE (2).jpg | /products/catalogo/bw-sin-ga-are/BW-SIN-GA-ARE (3).jpg",
          Horma: "Rodeo / Punta Cuadrada",
          Suela: "Vaqueta de cuero genuino",
          Tubo: "12 pulgadas",
          Tacon: "Cubano 4 cm",
          Forro: "Flor de cerdo",
          Tallas_Stock: "25 MX:3, 26 MX:5, 27 MX:6, 28 MX:4, 29 MX:2",
        },
        {
          SKU: "BW-MUJ-EJ-002",
          Nombre: "Botín Dama Ejemplo Miel",
          Subtitulo: "Gamuza fina de res con bordado artesanal",
          Precio_MXN: 2999,
          Precio_Anterior: "",
          Tipo_Piel: "Gamuza de res 100% genuina",
          Color: "Miel",
          Genero: "mujer",
          Coleccion: "sinaloa",
          Construccion: "Goodyear Welt Tradicional",
          Estado: "draft",
          Descripcion: "Diseño femenino western contemporáneo con plantilla acojinada.",
          Imagen_Principal: "/campaigns/hero-boots.jpg",
          Imagenes_Extra: "",
          Horma: "Puntal estilizada",
          Suela: "Cuero natural",
          Tubo: "10 pulgadas",
          Tacon: "4.5 cm",
          Forro: "Flor de cerdo",
          Tallas_Stock: "23 MX:4, 24 MX:5, 25 MX:4, 26 MX:3",
        },
      ];
    }

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows, { header: LAYOUT_HEADERS });

    // Set readable column widths
    ws["!cols"] = [
      { wch: 18 }, // SKU
      { wch: 30 }, // Nombre
      { wch: 40 }, // Subtitulo
      { wch: 14 }, // Precio_MXN
      { wch: 15 }, // Precio_Anterior
      { wch: 26 }, // Tipo_Piel
      { wch: 16 }, // Color
      { wch: 12 }, // Genero
      { wch: 14 }, // Coleccion
      { wch: 26 }, // Construccion
      { wch: 12 }, // Estado
      { wch: 45 }, // Descripcion
      { wch: 42 }, // Imagen_Principal
      { wch: 45 }, // Imagenes_Extra
      { wch: 22 }, // Horma
      { wch: 24 }, // Suela
      { wch: 14 }, // Tubo
      { wch: 14 }, // Tacon
      { wch: 18 }, // Forro
      { wch: 38 }, // Tallas_Stock
    ];

    XLSX.utils.book_append_sheet(wb, ws, "Catalogo_Productos");

    const instructions = [
      { Campo: "SKU", Obligatorio: "SI", Descripcion: "Código único del producto. Si el SKU ya existe en el catálogo, se ACTUALIZA; si es nuevo, se CREA." },
      { Campo: "Nombre", Obligatorio: "SI (en nuevos)", Descripcion: "Nombre comercial del modelo." },
      { Campo: "Precio_MXN", Obligatorio: "SI (en nuevos)", Descripcion: "Precio de venta en pesos mexicanos (solo número, sin $ ni comas)." },
      { Campo: "Precio_Anterior", Obligatorio: "NO", Descripcion: "Precio tachado de referencia (opcional)." },
      { Campo: "Genero", Obligatorio: "NO", Descripcion: "Valores permitidos: hombre, mujer, unisex (default: hombre)." },
      { Campo: "Estado", Obligatorio: "NO", Descripcion: "Valores permitidos: active (visible en tienda), draft (oculto/borrador), archived (archivado)." },
      { Campo: "Imagenes_Extra", Obligatorio: "NO", Descripcion: "Rutas o URLs separadas por ' | ' (barra vertical) para el visor 360°." },
      { Campo: "Tallas_Stock", Obligatorio: "NO", Descripcion: "Formato 'Talla:Cantidad' separado por coma. Ej: 25 MX:3, 26 MX:5, 27 MX:4" },
    ];
    const wsInfo = XLSX.utils.json_to_sheet(instructions);
    wsInfo["!cols"] = [{ wch: 18 }, { wch: 16 }, { wch: 85 }];
    XLSX.utils.book_append_sheet(wb, wsInfo, "Instrucciones");

    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    const filename =
      mode === "export"
        ? `BRAVIO_Catalogo_Actual_${new Date().toISOString().slice(0, 10)}.xlsx`
        : "BRAVIO_Layout_Catalogo.xlsx";

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("Error generating catalog Excel:", error);
    return NextResponse.json(
      { error: "Error al generar el archivo Excel." },
      { status: 500 }
    );
  }
}
