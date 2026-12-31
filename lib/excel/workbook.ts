import ExcelJS from "exceljs";

export interface ExcelSheetDef {
  name: string;
  headers?: string[];
  rows: Record<string, string | number | boolean | null | undefined>[];
  colWidths?: number[];
}

export async function buildExcelBuffer(sheets: ExcelSheetDef[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = "BRAVÍO Western";
  wb.created = new Date();

  for (const sheet of sheets) {
    const ws = wb.addWorksheet(sheet.name);
    const headers =
      sheet.headers && sheet.headers.length > 0
        ? sheet.headers
        : sheet.rows.length > 0
        ? Object.keys(sheet.rows[0])
        : [];

    if (headers.length > 0) {
      ws.columns = headers.map((h, idx) => ({
        header: h,
        key: h,
        width: sheet.colWidths?.[idx] || Math.max(14, h.length + 4),
      }));

      const headerRow = ws.getRow(1);
      headerRow.font = { bold: true };
      headerRow.commit();

      for (const row of sheet.rows) {
        const record: Record<string, any> = {};
        for (const h of headers) {
          record[h] = row[h] ?? "";
        }
        ws.addRow(record);
      }
    }
  }

  const arrBuf = await wb.xlsx.writeBuffer();
  return Buffer.from(arrBuf);
}

function parseCsvRows(text: string): Record<string, any>[] {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const splitCsvLine = (line: string): string[] => {
    const res: string[] = [];
    let cur = "";
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === "," && !inQuotes) {
        res.push(cur.trim());
        cur = "";
      } else {
        cur += ch;
      }
    }
    res.push(cur.trim());
    return res;
  };

  const headers = splitCsvLine(lines[0]);
  const rows: Record<string, any>[] = [];
  for (let i = 1; i < lines.length; i++) {
    const vals = splitCsvLine(lines[i]);
    const obj: Record<string, any> = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = vals[idx] ?? "";
    });
    rows.push(obj);
  }
  return rows;
}

export async function readSpreadsheetRows(
  buffer: Buffer,
  fileName: string
): Promise<Record<string, any>[]> {
  if (fileName.toLowerCase().endsWith(".csv")) {
    return parseCsvRows(buffer.toString("utf-8"));
  }

  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer as any);

  const ws =
    wb.worksheets.find((s) => s.name.toLowerCase().includes("catalogo")) ||
    wb.worksheets[0];
  if (!ws) return [];

  const headers: string[] = [];
  const headerRow = ws.getRow(1);
  headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    headers[colNumber] = String(cell.text || cell.value || "").trim();
  });

  const rows: Record<string, any>[] = [];
  ws.eachRow({ includeEmpty: false }, (row, rowNumber) => {
    if (rowNumber === 1) return;
    const obj: Record<string, any> = {};
    let hasAnyValue = false;
    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      const key = headers[colNumber];
      if (!key) return;
      const val =
        cell.value && typeof cell.value === "object" && "result" in (cell.value as any)
          ? (cell.value as any).result
          : cell.text || cell.value || "";
      const str = String(val ?? "").trim();
      if (str) hasAnyValue = true;
      obj[key] = str;
    });
    if (hasAnyValue) rows.push(obj);
  });

  return rows;
}
