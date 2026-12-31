export type MediaType = 
  | "product"
  | "editorial"
  | "banner"
  | "hero"
  | "collection"
  | "women"
  | "video"
  | "intro_video"
  | "audio";

export type VirtualFolder = 
  | "Hombre"
  | "Mujer"
  | "Productos"
  | "Colecciones"
  | "Campañas"
  | "Hero"
  | "Historia"
  | "Amuleto"
  | "Videos"
  | "Música";

export interface MediaItem {
  id: string;
  name: string;
  url: string;
  storagePath: string;
  fileType: string;
  mimeType: string;
  sizeBytes: number;
  dimensions?: { width: number; height: number };
  virtualFolder: VirtualFolder;
  category: MediaType;
  relatedSku?: string;
  relatedCollection?: string;
  relatedCampaign?: string;
  altText: string;
  sortOrder: number;
  status: "published" | "draft" | "archived";
  createdAt: string;
  updatedAt: string;
  uploadedBy: string;
  licenseInfo?: string;
  usedIn?: string[]; // E.g., ['home.hero', 'product.BW-SIN-GA-ARE', 'collection.sinaloa']
}

export interface AudioTrack {
  id: string;
  title: string;
  artist: string;
  genre: string;
  url: string;
  durationSeconds: number;
  isMain: boolean;
  isEnabled: boolean;
  initialVolume: number; // 0.0 to 1.0
  loop: boolean;
  licenseDetails: string;
  uploadedAt: string;
}

export interface ProductVariant {
  size: string; // e.g. "25", "26", "27", "28", "29", "30"
  stock: number;
  sku: string;
}

export interface Product {
  id: string;
  sku: string;
  skuBase?: string;
  slug: string;
  name: string;
  subtitle: string;
  price: number;
  compareAtPrice?: number;
  description: string;
  leatherType: string;
  color: string;
  construction: string;
  category?: string;
  gender: "hombre" | "mujer" | "unisex";
  collectionId: string;
  images: string[];
  featuredImage: string;
  variants: ProductVariant[];
  colors?: { name: string; hex: string; slug: string }[];
  sizes?: { label: string; available: boolean }[];
  tags: string[];
  isFeatured: boolean;
  available?: boolean;
  status: "active" | "draft" | "archived";
  details: {
    horma: string;
    suela: string;
    tubo: string;
    tacon: string;
    forro?: string;
    construccion?: string;
    origen: string;
  };
  careInstructions?: {
    title: string;
    tips: string[];
  };
}

export interface CollectionItem {
  id: string;
  slug: string;
  name: string;
  tagline: string;
  description: string;
  coverImage: string;
  gallery: {
    id: string;
    url: string;
    alt: string;
    order: number;
    isCover: boolean;
    status: "published" | "hidden";
  }[];
  productSkus: string[];
  sortOrder: number;
  status: "published" | "draft" | "archived";
  seo: {
    title: string;
    description: string;
  };
  publishDate?: string;
}

export interface CampaignItem {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  destinationUrl: string;
  coverMedia: string;
  mediaType: "image" | "video";
  photos: string[];
  videos: string[];
  headline: string;
  bodyText: string;
  status: "active" | "draft" | "archived";
  validFrom: string;
  validTo?: string;
  sortOrder: number;
}

export interface HomeSectionConfig {
  id: string;
  type: "hero" | "manifesto" | "universe" | "featured_boots" | "craftsmanship" | "newsletter";
  title: string;
  subtitle?: string;
  enabled: boolean;
  sortOrder: number;
  data: Record<string, any>;
}

export interface SiteTextsConfig {
  announcementEnabled: boolean;
  announcementText: string;
  heroHeadline: string;
  heroCtaText: string;
  heroCtaLink: string;
  manifestoLabel: string;
  manifestoQuote: string;
  manifestoFooter: string;
  universeEyebrow: string;
  universeTitle: string;
  menTag: string;
  menTitle: string;
  menDescription: string;
  menCta: string;
  womenTag: string;
  womenTitle: string;
  womenDescription: string;
  womenCta: string;
  featuredEyebrow: string;
  featuredTitle: string;
  craftImageBadge: string;
  craftImageTitle: string;
  craftEyebrow: string;
  craftTitle: string;
  craftDescription: string;
  craftPillar1Title: string;
  craftPillar1Desc: string;
  craftPillar2Title: string;
  craftPillar2Desc: string;
  craftCta: string;
  catalogEyebrow: string;
  catalogMenTitle: string;
  catalogMenSubtitle: string;
  catalogWomenTitle: string;
  catalogWomenSubtitle: string;
  filterLabel: string;
  filterAll: string;
  filterSuede: string;
  filterCowhide: string;
  filterExotic: string;
  footerTagline: string;
  footerDescription: string;
  footerWhatsapp: string;
  textOverrides: {
    id: string;
    original: string;
    replacement: string;
    page?: string;
  }[];
  updatedAt?: string;
}

export interface IntroConfig {
  enabled: boolean;
  videoUrl: string;
  posterUrl: string;
  durationSeconds: number;
  frequency: "once_per_session" | "always" | "first_visit_ever";
  allowSkip: boolean;
  respectReducedMotion: boolean;
  headline: string;
  descriptor: string;
}

export interface OrderItem {
  productId: string;
  sku: string;
  name: string;
  size: string;
  price: number;
  quantity: number;
  image: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  createdAt: string;
  customer: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    address: string;
    city: string;
    state: string;
    zipCode: string;
    notes?: string;
    requiresInvoice?: boolean;
    rfc?: string;
    razonSocial?: string;
    regimenFiscal?: string;
    usoCfdi?: string;
  };
  items: OrderItem[];
  subtotal: number;
  shipping: number;
  discount: number;
  total: number;
  status: "pending_payment" | "paid" | "preparing" | "shipped" | "delivered" | "cancelled";
  paymentMethod: "mercadopago" | "transferencia" | "tarjeta";
  paymentId?: string;
  paymentStatus?: "pending" | "approved" | "rejected" | "refunded" | string;
  carrier?: string;
  trackingNumber?: string;
  trackingUrl?: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  user: string;
  userEmail?: string;
  action: string;
  entity: string;
  entityId: string;
  details: string;
  ipAddress?: string;
}

export interface Coupon {
  id: string;
  code: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minPurchase: number;
  validFrom: string;
  validTo: string;
  isActive: boolean;
  usageLimit?: number;
  timesUsed: number;
  description: string;
}

export interface Customer {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  address?: string;
  source?: "tienda_online" | "cautivo";
  preferredSize?: string;
  rfc?: string;
  ordersCount: number;
  totalSpent: number;
  lastOrderDate: string;
  createdAt: string;
  notes?: string;
}

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: "superadmin" | "operations" | "content_editor";
  isActive: boolean;
  lastLogin: string;
  createdAt: string;
  passwordUpdatedAt?: string;
}

export interface InventoryRecord {
  sku: string;
  productName: string;
  leatherType: string;
  sizes: Record<string, { physical: number; reserved: number; available: number }>;
  totalPhysical: number;
  totalAvailable: number;
  reorderLevel: number;
}

export type KardexMovementType =
  | "produccion"
  | "venta"
  | "devolucion"
  | "ajuste_positivo"
  | "ajuste_negativo"
  | "traspaso"
  | "baja_agotado";

export interface KardexEntry {
  id: string;
  folio: string;
  timestamp: string;
  sku: string;
  productName: string;
  size: string;
  type: KardexMovementType;
  direction: "entrada" | "salida" | "ajuste";
  quantity: number;
  previousStock: number;
  newStock: number;
  reference: string;
  notes: string;
  user: string;
}

export interface ConsignmentPartner {
  id: string;
  businessName: string;
  contactName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  state: string;
  rfc?: string;
  commissionPercent: number; // e.g., 20%
  settlementDays: number;    // e.g., 30 days
  status: "active" | "paused";
  notes?: string;
  createdAt: string;
}

export interface ConsignmentItem {
  sku: string;
  productName: string;
  size: string;
  unitPrice: number;
  deliveredQty: number;
  soldQty: number;
  returnedQty: number;
}

export interface ConsignmentRecord {
  id: string;
  folio: string; // e.g., CON-2026-0001
  partnerId: string;
  partnerName: string;
  deliveredAt: string;
  dueDate: string;
  status: "en_consignacion" | "parcial" | "liquidado" | "devuelto";
  items: ConsignmentItem[];
  commissionPercent: number;
  amountPaid: number;
  notes?: string;
  createdBy: string;
}

export interface MercadoPagoConfigSettings {
  enabled: boolean;
  sandboxMode: boolean;
  publicKey: string;
  accessToken: string;
  clientId?: string;
  clientSecret?: string;
  installmentsEnabled: boolean;
  maxInstallments: number;
  statementDescriptor: string;
}

export interface SpeiConfigSettings {
  enabled: boolean;
  bankName: string;
  beneficiary: string;
  clabe: string;
  accountNumber?: string;
  notificationEmail: string;
  notificationWhatsapp: string;
  instructions: string;
  expirationHours: number;
}

export interface PaymentSettings {
  mercadopago: MercadoPagoConfigSettings;
  spei: SpeiConfigSettings;
  updatedAt: string;
  updatedBy: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  source: "sitio_web" | "checkout" | "manual";
  createdAt: string;
  status: "active" | "unsubscribed";
}

export interface NewsletterCampaignRecord {
  id: string;
  subject: string;
  title: string;
  audience: "all" | "customers" | "subscribers" | "test";
  recipientsCount: number;
  sentAt: string;
  sentBy: string;
  status: "sent" | "partial" | "failed";
}

export type ExpenseCategory =
  | "publicidad"
  | "nomina"
  | "servicios"
  | "mensajeria"
  | "produccion"
  | "empaque"
  | "software"
  | "impuestos"
  | "otros";

export type ExpensePaymentMethod =
  | "transferencia"
  | "tarjeta"
  | "efectivo"
  | "mercadopago"
  | "domiciliado";

export type ExpenseType = "fijo" | "variable";

export interface ExpenseAttachment {
  name: string;
  url: string;
  kind: "xml" | "pdf" | "image" | "other";
  sizeBytes?: number;
}

export interface ExpenseRecord {
  id: string;
  folio: string; // e.g. GAS-2026-0001
  date: string; // YYYY-MM-DD
  category: ExpenseCategory;
  concept: string;
  vendor: string;
  vendorRfc?: string;
  amount: number;
  subtotal?: number;
  iva?: number;
  paymentMethod: ExpensePaymentMethod;
  expenseType: ExpenseType;
  invoiceRef?: string;
  uuid?: string;
  isDeductible: boolean;
  attachments?: ExpenseAttachment[];
  notes?: string;
  createdBy: string;
  createdAt: string;
}

export interface ProductCosting {
  sku: string;
  leatherCost: number;
  workshopCost: number;
  packagingCost: number;
  shippingCost: number;
  otherCost: number;
  updatedAt: string;
}

export type ProductionStage =
  | "corte"
  | "pespunte"
  | "montado"
  | "adorno"
  | "terminado"
  | "cancelado";

export interface ProductionOrder {
  id: string;
  folio: string; // PRD-2026-0001
  sku: string;
  productName: string;
  leatherType: string;
  items: { size: string; qty: number }[];
  totalPairs: number;
  unitCost: number;
  totalCost: number;
  stage: ProductionStage;
  workshopName: string;
  promisedDate: string;
  autoAddExpense: boolean;
  kardexApplied: boolean;
  expenseApplied: boolean;
  notes?: string;
  createdBy: string;
  createdAt: string;
  completedAt?: string;
}

export interface AbandonedCart {
  id: string;
  visitorId: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  items: { sku: string; name: string; size: string; qty: number; price: number }[];
  total: number;
  status: "abandoned" | "contacted" | "recovered";
  remindersSent: number;
  lastReminderAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type ReturnTicketType = "cambio_talla" | "devolucion" | "garantia";
export type ReturnTicketStatus =
  | "solicitado"
  | "aprobado"
  | "recibido"
  | "completado"
  | "rechazado";

export interface ReturnWarrantyTicket {
  id: string;
  folio: string; // GAR-2026-0001
  type: ReturnTicketType;
  orderNumber: string;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  sku: string;
  productName: string;
  originalSize: string;
  requestedSize?: string;
  reason: string;
  status: ReturnTicketStatus;
  returnTracking?: string;
  replacementTracking?: string;
  kardexApplied: boolean;
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface DirectQuote {
  id: string;
  folio: string; // COT-2026-0001
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  items: { sku: string; name: string; size: string; qty: number; unitPrice: number }[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  status: "borrador" | "enviada" | "convertida" | "expirada";
  validUntil: string;
  notes?: string;
  createdBy: string;
  createdAt: string;
}




