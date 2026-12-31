import {
  DirectQuote,
  KardexEntry,
  Order,
  ProductionOrder,
  ReturnWarrantyTicket,
} from "@/lib/types";

function esc(val: unknown): string {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function fmtMoney(n: number | undefined): string {
  return `$${Math.round(Number(n) || 0).toLocaleString("es-MX")} MXN`;
}

function fmtDate(iso?: string): string {
  if (!iso) return new Date().toLocaleDateString("es-MX");
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("es-MX", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const CRUZ_SVG = `<svg width="24" height="24" viewBox="0 0 100 100" fill="#5E1C23" xmlns="http://www.w3.org/2000/svg"><path d="M40 8h20l-6 34 34-6v20l-34-6 6 34H40l6-34-34 6V36l34 6-6-34z"/></svg>`;

function renderBravioDocument(params: {
  docTitle: string;
  docSubtitle: string;
  folio: string;
  statusLabel: string;
  issuedAt: string;
  bodyHtml: string;
  signatures?: [string, string];
  footerNote?: string;
}) {
  const sigLeft = params.signatures?.[0] || "Autorización / Responsable BRAVÍO";
  const sigRight = params.signatures?.[1] || "Firma de Conformidad / Recepción";

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${esc(params.folio)} — ${esc(params.docTitle)} | BRAVÍO Western</title>
  <style>
    @page { size: letter; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #3D342C;
      margin: 0;
      padding: 0;
      font-size: 11px;
      line-height: 1.45;
      background: #fff;
    }
    .sheet { max-width: 780px; margin: 0 auto; }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 3px solid #5E1C23;
      padding-bottom: 12px;
      margin-bottom: 16px;
    }
    .brand { display: flex; align-items: center; gap: 10px; }
    .brand h1 {
      margin: 0;
      font-size: 20px;
      letter-spacing: 2px;
      color: #5E1C23;
      text-transform: uppercase;
    }
    .brand .sub {
      font-size: 9px;
      letter-spacing: 1.6px;
      color: #849AAD;
      text-transform: uppercase;
      font-weight: 700;
    }
    .folio-box {
      text-align: right;
      border: 1.5px solid #5E1C23;
      background: #FAF5F5;
      padding: 8px 14px;
      border-radius: 3px;
      min-width: 210px;
    }
    .folio-box .doc-type {
      font-size: 9px;
      text-transform: uppercase;
      letter-spacing: 1.2px;
      color: #849AAD;
      font-weight: 700;
    }
    .folio-box .folio {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 16px;
      font-weight: 800;
      color: #5E1C23;
      margin: 2px 0;
    }
    .folio-box .meta { font-size: 9.5px; color: #605246; }
    .badge {
      display: inline-block;
      margin-top: 4px;
      padding: 2px 8px;
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.8px;
      border: 1px solid #5E1C23;
      color: #5E1C23;
      background: #fff;
      border-radius: 2px;
    }
    .grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-bottom: 16px;
    }
    .card {
      border: 1px solid #CBD5E1;
      background: #F8FAFC;
      padding: 10px 12px;
      border-radius: 3px;
    }
    .card h3 {
      margin: 0 0 6px 0;
      font-size: 9.5px;
      text-transform: uppercase;
      letter-spacing: 1.2px;
      color: #5E1C23;
      border-bottom: 1px solid #E2E8F0;
      padding-bottom: 4px;
    }
    .kv { margin: 2px 0; font-size: 10.5px; }
    .kv strong { color: #1E293B; }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 12px 0 16px 0;
      font-size: 10.5px;
    }
    th {
      background: #5E1C23;
      color: #fff;
      text-align: left;
      padding: 7px 8px;
      font-size: 9.5px;
      text-transform: uppercase;
      letter-spacing: 0.8px;
    }
    td {
      border-bottom: 1px solid #E2E8F0;
      padding: 7px 8px;
      vertical-align: top;
    }
    tr:nth-child(even) td { background: #FAFBFD; }
    .num { text-align: right; font-family: ui-monospace, Menlo, monospace; }
    .center { text-align: center; }
    .totals {
      width: 260px;
      margin-left: auto;
      border: 1px solid #CBD5E1;
      border-radius: 3px;
      overflow: hidden;
    }
    .totals .row {
      display: flex;
      justify-content: space-between;
      padding: 6px 10px;
      border-bottom: 1px solid #E2E8F0;
      font-size: 10.5px;
    }
    .totals .row.grand {
      background: #5E1C23;
      color: #fff;
      font-weight: 800;
      font-size: 12.5px;
      border-bottom: none;
    }
    .notes {
      border: 1px dashed #94A3B8;
      background: #FAFBFD;
      padding: 9px 12px;
      margin: 14px 0;
      font-size: 10px;
    }
    .checklist {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 6px;
      margin: 12px 0 18px 0;
    }
    .check-step {
      border: 1px solid #CBD5E1;
      padding: 7px;
      text-align: center;
      border-radius: 3px;
      font-size: 9.5px;
    }
    .check-box {
      width: 14px;
      height: 14px;
      border: 1.5px solid #5E1C23;
      margin: 0 auto 4px auto;
    }
    .signatures {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 40px;
      margin-top: 34px;
    }
    .sig-line {
      border-top: 1px solid #605246;
      padding-top: 6px;
      text-align: center;
      font-size: 9.5px;
      color: #605246;
      font-weight: 700;
      text-transform: uppercase;
    }
    .footer {
      margin-top: 22px;
      padding-top: 8px;
      border-top: 1px solid #E2E8F0;
      display: flex;
      justify-content: space-between;
      font-size: 8.5px;
      color: #64748B;
    }
    .no-print {
      position: fixed;
      top: 12px;
      right: 12px;
      display: flex;
      gap: 8px;
    }
    .no-print button {
      background: #5E1C23;
      color: #fff;
      border: none;
      padding: 8px 14px;
      font-weight: 700;
      font-size: 11px;
      border-radius: 3px;
      cursor: pointer;
    }
    @media print {
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="no-print">
    <button onclick="window.print()">Imprimir / Guardar PDF</button>
    <button style="background:#605246" onclick="window.close()">Cerrar</button>
  </div>
  <div class="sheet">
    <div class="header">
      <div class="brand">
        ${CRUZ_SVG}
        <div>
          <div class="sub">Calzado Artesanal Goodyear Welt · León, Guanajuato</div>
          <h1>BRAVÍO WESTERN</h1>
          <div class="sub" style="color:#605246;margin-top:2px;">${esc(params.docSubtitle)}</div>
        </div>
      </div>
      <div class="folio-box">
        <div class="doc-type">${esc(params.docTitle)}</div>
        <div class="folio">${esc(params.folio)}</div>
        <div class="meta">Emisión: ${esc(params.issuedAt)}</div>
        <span class="badge">${esc(params.statusLabel)}</span>
      </div>
    </div>

    ${params.bodyHtml}

    <div class="signatures">
      <div class="sig-line">${esc(sigLeft)}</div>
      <div class="sig-line">${esc(sigRight)}</div>
    </div>

    <div class="footer">
      <span>BRAVÍO Western · www.braviowestern.com.mx · León, Guanajuato, México</span>
      <span>${esc(params.footerNote || `Documento oficial con serie ${params.folio}`)}</span>
    </div>
  </div>
  <script>
    window.addEventListener("load", function() {
      setTimeout(function() { window.print(); }, 250);
    });
  </script>
</body>
</html>`;
}

function openPrintWindow(html: string) {
  if (typeof window === "undefined") return;
  const win = window.open("", "_blank", "width=920,height=760");
  if (!win) {
    // Fallback iframe print if popups are blocked
    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);
    const doc = iframe.contentWindow?.document;
    if (doc) {
      doc.open();
      doc.write(html);
      doc.close();
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => document.body.removeChild(iframe), 2000);
      }, 300);
    }
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}

// ==========================================
// 1. FORMATO DE PEDIDO / NOTA DE REMISIÓN
// ==========================================
export function printOrderPdf(order: Order) {
  const statusLabels: Record<string, string> = {
    pending_payment: "Pendiente de Pago",
    paid: "Pagado / Confirmado",
    preparing: "En Preparación / Taller",
    shipped: "Enviado",
    delivered: "Entregado",
    cancelled: "Cancelado",
  };

  const fullName = `${order.customer?.firstName || ""} ${order.customer?.lastName || ""}`.trim() || "Cliente";

  const rows = (order.items || [])
    .map(
      (it, idx) => `
      <tr>
        <td class="center">${idx + 1}</td>
        <td><strong>${esc(it.name)}</strong><br/><span style="color:#64748B;font-family:monospace;font-size:9.5px">${esc(it.sku || it.productId)}</span></td>
        <td class="center" style="font-family:monospace;font-weight:700">${esc(it.size)} MX</td>
        <td class="center">${it.quantity}</td>
        <td class="num">${fmtMoney(it.price)}</td>
        <td class="num"><strong>${fmtMoney((it.price || 0) * (it.quantity || 1))}</strong></td>
      </tr>`
    )
    .join("");

  const bodyHtml = `
    <div class="grid-2">
      <div class="card">
        <h3>Datos del Cliente</h3>
        <div class="kv"><strong>Nombre:</strong> ${esc(fullName)}</div>
        <div class="kv"><strong>Correo:</strong> ${esc(order.customer?.email || "—")}</div>
        <div class="kv"><strong>Teléfono:</strong> ${esc(order.customer?.phone || "No registrado")}</div>
        <div class="kv"><strong>Método de Pago:</strong> ${esc(order.paymentMethod?.toUpperCase() || "SPEI")}</div>
      </div>
      <div class="card">
        <h3>Dirección de Envío y Rastreo</h3>
        <div class="kv">${esc(order.customer?.address || "Entrega directa / Showroom")}</div>
        <div class="kv">${esc(order.customer?.city || "")} ${esc(order.customer?.state || "")} ${esc(order.customer?.zipCode || "")}</div>
        <div class="kv"><strong>Paquetería:</strong> ${esc(order.carrier || "Por asignar")}</div>
        <div class="kv"><strong>Guía:</strong> <span style="font-family:monospace">${esc(order.trackingNumber || "Pendiente")}</span></div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th class="center" style="width:32px">#</th>
          <th>Modelo / SKU</th>
          <th class="center">Talla</th>
          <th class="center">Cant.</th>
          <th class="num">P. Unitario</th>
          <th class="num">Importe</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>

    <div class="totals">
      <div class="row"><span>Subtotal</span><span>${fmtMoney(order.subtotal)}</span></div>
      ${order.discount ? `<div class="row"><span>Descuento</span><span>-${fmtMoney(order.discount)}</span></div>` : ""}
      <div class="row"><span>Envío</span><span>${order.shipping ? fmtMoney(order.shipping) : "Sin costo"}</span></div>
      <div class="row grand"><span>TOTAL</span><span>${fmtMoney(order.total)}</span></div>
    </div>

    ${order.customer?.notes ? `<div class="notes"><strong>Notas del Pedido:</strong> ${esc(order.customer.notes)}</div>` : ""}
    <div class="notes">
      <strong>Condiciones de Garantía y Cambios:</strong> Toda bota artesanal BRAVÍO cuenta con garantía directa por defecto de fabricación y cambio de talla sujeto a disponibilidad dentro de los primeros 15 días naturales presentando este folio <strong>${esc(order.orderNumber)}</strong>.
    </div>
  `;

  openPrintWindow(
    renderBravioDocument({
      docTitle: "Pedido Oficial",
      docSubtitle: "Nota de Remisión y Control de Entrega",
      folio: order.orderNumber,
      statusLabel: statusLabels[order.status] || order.status,
      issuedAt: fmtDate(order.createdAt),
      bodyHtml,
      signatures: ["Responsable de Ventas BRAVÍO", "Recibí de Conformidad (Cliente)"],
    })
  );
}

// ==========================================
// 2. FORMATO DE COTIZACIÓN COMERCIAL (POS)
// ==========================================
export function printQuotePdf(quote: DirectQuote) {
  const rows = (quote.items || [])
    .map(
      (it, idx) => `
      <tr>
        <td class="center">${idx + 1}</td>
        <td><strong>${esc(it.name)}</strong><br/><span style="color:#64748B;font-family:monospace;font-size:9.5px">${esc(it.sku)}</span></td>
        <td class="center" style="font-family:monospace;font-weight:700">${esc(it.size)}</td>
        <td class="center">${it.qty}</td>
        <td class="num">${fmtMoney(it.unitPrice)}</td>
        <td class="num"><strong>${fmtMoney(it.unitPrice * it.qty)}</strong></td>
      </tr>`
    )
    .join("");

  const bodyHtml = `
    <div class="grid-2">
      <div class="card">
        <h3>Cliente Cotizado</h3>
        <div class="kv"><strong>Nombre:</strong> ${esc(quote.customerName)}</div>
        <div class="kv"><strong>Teléfono / WhatsApp:</strong> ${esc(quote.customerPhone || "—")}</div>
        <div class="kv"><strong>Correo:</strong> ${esc(quote.customerEmail || "—")}</div>
      </div>
      <div class="card">
        <h3>Vigencia y Seguimiento</h3>
        <div class="kv"><strong>Serie / Folio:</strong> <span style="font-family:monospace">${esc(quote.folio)}</span></div>
        <div class="kv"><strong>Válida hasta:</strong> ${esc(quote.validUntil)}</div>
        <div class="kv"><strong>Asesor:</strong> ${esc(quote.createdBy)}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th class="center" style="width:32px">#</th>
          <th>Modelo / SKU</th>
          <th class="center">Talla</th>
          <th class="center">Pares</th>
          <th class="num">P. Unitario</th>
          <th class="num">Importe</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>

    <div class="totals">
      <div class="row"><span>Subtotal</span><span>${fmtMoney(quote.subtotal)}</span></div>
      ${quote.discount > 0 ? `<div class="row"><span>Descuento</span><span>-${fmtMoney(quote.discount)}</span></div>` : ""}
      <div class="row"><span>Envío</span><span>${quote.shipping > 0 ? fmtMoney(quote.shipping) : "Incluido"}</span></div>
      <div class="row grand"><span>TOTAL COTIZADO</span><span>${fmtMoney(quote.total)}</span></div>
    </div>

    ${quote.notes ? `<div class="notes"><strong>Observaciones:</strong> ${esc(quote.notes)}</div>` : ""}
    <div class="notes">
      <strong>Condiciones Comerciales:</strong> Precios en Pesos Mexicanos (MXN). Existencias sujetas a confirmación al momento de liquidar. Para confirmar su pedido, responda mencionando el folio <strong>${esc(quote.folio)}</strong>.
    </div>
  `;

  openPrintWindow(
    renderBravioDocument({
      docTitle: "Cotización Comercial",
      docSubtitle: "Presupuesto Oficial de Calzado Artesanal",
      folio: quote.folio,
      statusLabel: quote.status.toUpperCase(),
      issuedAt: fmtDate(quote.createdAt),
      bodyHtml,
      signatures: ["Asesor Comercial BRAVÍO", "Aceptación del Cliente"],
    })
  );
}

// ==========================================
// 3. ORDEN DE PRODUCCIÓN A TALLER
// ==========================================
export function printProductionOrderPdf(order: ProductionOrder) {
  const stageLabels: Record<string, string> = {
    planeada: "Planeada",
    corte: "En Corte",
    pespunte: "En Pespunte",
    montado: "En Montado",
    acabado: "En Acabado",
    terminada: "Terminada",
  };

  const sizeRows = (order.items || [])
    .map(
      (it) => `
      <tr>
        <td class="center" style="font-family:monospace;font-weight:700">${esc(it.size)}</td>
        <td class="center" style="font-weight:800;font-size:12px">${it.qty} pares</td>
        <td class="center">[ &nbsp;&nbsp; ] Corte &nbsp;&nbsp; [ &nbsp;&nbsp; ] Montado &nbsp;&nbsp; [ &nbsp;&nbsp; ] Calidad</td>
      </tr>`
    )
    .join("");

  const bodyHtml = `
    <div class="grid-2">
      <div class="card">
        <h3>Especificación del Modelo</h3>
        <div class="kv"><strong>Modelo:</strong> ${esc(order.productName)}</div>
        <div class="kv"><strong>SKU:</strong> <span style="font-family:monospace;color:#5E1C23;font-weight:700">${esc(order.sku)}</span> · ${esc(order.leatherType || "Piel genuina")}</div>
        <div class="kv"><strong>Total a Fabricar:</strong> <strong>${order.totalPairs} pares</strong></div>
        <div class="kv"><strong>Costo Estimado Lote:</strong> ${fmtMoney(order.totalCost)} (${fmtMoney(order.unitCost)}/par)</div>
      </div>
      <div class="card">
        <h3>Taller y Fechas</h3>
        <div class="kv"><strong>Taller / Maquilador:</strong> ${esc(order.workshopName)}</div>
        <div class="kv"><strong>Fecha Compromiso:</strong> ${esc(order.promisedDate || "Por definir")}</div>
        <div class="kv"><strong>Etapa Actual:</strong> ${esc(stageLabels[order.stage] || order.stage)}</div>
        <div class="kv"><strong>Responsable:</strong> ${esc(order.createdBy)}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th class="center">Talla MX</th>
          <th class="center">Cantidad a Producir</th>
          <th class="center">Control de Avance en Piso</th>
        </tr>
      </thead>
      <tbody>${sizeRows}</tbody>
    </table>

    <div class="checklist">
      <div class="check-step"><div class="check-box"></div><strong>1. Corte</strong><br/>Selección de piel</div>
      <div class="check-step"><div class="check-box"></div><strong>2. Pespunte</strong><br/>Bordado y tubo</div>
      <div class="check-step"><div class="check-box"></div><strong>3. Montado</strong><br/>Goodyear Welt</div>
      <div class="check-step"><div class="check-box"></div><strong>4. Acabado</strong><br/>Pulido y suela</div>
      <div class="check-step"><div class="check-box"></div><strong>5. Almacén</strong><br/>Ingreso Kárdex</div>
    </div>

    ${order.notes ? `<div class="notes"><strong>Instrucciones Especiales de Taller:</strong> ${esc(order.notes)}</div>` : ""}
  `;

  openPrintWindow(
    renderBravioDocument({
      docTitle: "Orden de Producción",
      docSubtitle: "Hoja Viajera de Taller y Control de Corrida",
      folio: order.folio,
      statusLabel: stageLabels[order.stage] || order.stage,
      issuedAt: fmtDate(order.createdAt),
      bodyHtml,
      signatures: ["Autorizó Producción BRAVÍO", "Recibió Maestro de Taller"],
    })
  );
}

// ==========================================
// 4. FORMATO DE CAMBIO, DEVOLUCIÓN O GARANTÍA
// ==========================================
export function printReturnWarrantyPdf(ticket: ReturnWarrantyTicket) {
  const typeLabels: Record<string, string> = {
    cambio_talla: "Cambio de Talla",
    devolucion: "Devolución de Producto",
    garantia: "Garantía de Fabricación",
  };

  const bodyHtml = `
    <div class="grid-2">
      <div class="card">
        <h3>Datos del Cliente</h3>
        <div class="kv"><strong>Nombre:</strong> ${esc(ticket.customerName)}</div>
        <div class="kv"><strong>Teléfono:</strong> ${esc(ticket.customerPhone || "—")}</div>
        <div class="kv"><strong>Correo:</strong> ${esc(ticket.customerEmail || "—")}</div>
        <div class="kv"><strong>Pedido Original:</strong> <span style="font-family:monospace">${esc(ticket.orderNumber)}</span></div>
      </div>
      <div class="card">
        <h3>Datos del Caso</h3>
        <div class="kv"><strong>Tipo de Trámite:</strong> <strong>${esc(typeLabels[ticket.type] || ticket.type)}</strong></div>
        <div class="kv"><strong>Guía de Retorno:</strong> <span style="font-family:monospace">${esc(ticket.returnTracking || "Pendiente")}</span></div>
        <div class="kv"><strong>Kárdex Aplicado:</strong> ${ticket.kardexApplied ? "Sí (Ajustado en almacén)" : "Pendiente"}</div>
        <div class="kv"><strong>Atendió:</strong> ${esc(ticket.createdBy)}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Modelo / SKU</th>
          <th class="center">Talla Devuelta</th>
          <th class="center">Talla Solicitada</th>
          <th>Motivo / Diagnóstico</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>${esc(ticket.productName)}</strong><br/><span style="font-family:monospace;color:#5E1C23">${esc(ticket.sku)}</span></td>
          <td class="center" style="font-family:monospace;font-weight:700">${esc(ticket.originalSize)}</td>
          <td class="center" style="font-family:monospace;font-weight:700">${esc(ticket.requestedSize || "N/A")}</td>
          <td>${esc(ticket.reason)}</td>
        </tr>
      </tbody>
    </table>

    ${ticket.notes ? `<div class="notes"><strong>Resolución / Notas de Postventa:</strong> ${esc(ticket.notes)}</div>` : ""}
    <div class="notes">
      <strong>Política de Postventa BRAVÍO:</strong> El producto recibido se inspecciona en taller central de León, Gto. Conserve este comprobante con serie <strong>${esc(ticket.folio)}</strong> para dar seguimiento a su trámite.
    </div>
  `;

  openPrintWindow(
    renderBravioDocument({
      docTitle: typeLabels[ticket.type] || "Postventa",
      docSubtitle: "Comprobante Oficial de Seguimiento Postventa",
      folio: ticket.folio,
      statusLabel: ticket.status.toUpperCase(),
      issuedAt: fmtDate(ticket.createdAt),
      bodyHtml,
      signatures: ["Atención a Clientes / Taller BRAVÍO", "Firma del Cliente"],
    })
  );
}

// ==========================================
// 5. VALE DE MOVIMIENTO DE KÁRDEX / ALMACÉN
// ==========================================
export function printKardexMovementPdf(entry: KardexEntry) {
  const bodyHtml = `
    <div class="grid-2">
      <div class="card">
        <h3>Detalle del Movimiento</h3>
        <div class="kv"><strong>Tipo:</strong> ${esc(entry.type.toUpperCase())}</div>
        <div class="kv"><strong>Referencia:</strong> <span style="font-family:monospace">${esc(entry.reference)}</span></div>
        <div class="kv"><strong>Registrado por:</strong> ${esc(entry.user)}</div>
      </div>
      <div class="card">
        <h3>Producto Afectado</h3>
        <div class="kv"><strong>Modelo:</strong> ${esc(entry.productName)}</div>
        <div class="kv"><strong>SKU:</strong> <span style="font-family:monospace;color:#5E1C23;font-weight:700">${esc(entry.sku)}</span></div>
        <div class="kv"><strong>Talla:</strong> ${esc(entry.size)} MX</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th class="center">Existencia Anterior</th>
          <th class="center">Movimiento</th>
          <th class="center">Existencia Final</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="center" style="font-family:monospace;font-size:14px">${entry.previousStock} pares</td>
          <td class="center" style="font-family:monospace;font-size:15px;font-weight:800;color:${entry.quantity >= 0 ? "#047857" : "#B91C1C"}">${entry.quantity >= 0 ? `+${entry.quantity}` : entry.quantity} pares</td>
          <td class="center" style="font-family:monospace;font-size:14px;font-weight:800">${entry.newStock} pares</td>
        </tr>
      </tbody>
    </table>

    <div class="notes">
      <strong>Motivo / Observaciones Documentadas:</strong> ${esc(entry.notes || "Movimiento de control de almacén.")}
    </div>
  `;

  openPrintWindow(
    renderBravioDocument({
      docTitle: "Vale de Almacén",
      docSubtitle: "Comprobante Oficial de Movimiento en Kárdex",
      folio: entry.folio,
      statusLabel: entry.type.toUpperCase(),
      issuedAt: fmtDate(entry.timestamp),
      bodyHtml,
      signatures: ["Encargado de Almacén BRAVÍO", "Entrega / Recibe"],
    })
  );
}
