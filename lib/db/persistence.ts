import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import { put, list, del } from "@vercel/blob";

const PROJECT_STATE_PATH = path.join(process.cwd(), ".data", "bravio-state.json");
const TMP_STATE_PATH = path.join("/tmp", "bravio-state.json");
const BLOB_STATE_PREFIX = "state/bravio-db-";
const BLOB_PRESENCE_KEY = "state/bravio-presence.json";
const BLOB_USERS_KEY = "state/bravio-users.json";

export interface StorageStatus {
  hasBlobToken: boolean;
  tokenVarName: string | null;
  lastMode: "vercel_blob" | "local_disk" | "tmp" | "unknown";
  lastError: string | null;
}

let lastStorageMode: StorageStatus["lastMode"] = "unknown";
let lastStorageError: string | null = null;

export function getBlobTokenInfo(): {
  configured: boolean;
  token?: string;
  varName: string | null;
  authMode: "oidc" | "token" | "none";
} {
  if (process.env.BLOB_READ_WRITE_TOKEN && process.env.BLOB_READ_WRITE_TOKEN.trim().length > 10) {
    return {
      configured: true,
      token: process.env.BLOB_READ_WRITE_TOKEN.trim(),
      varName: "BLOB_READ_WRITE_TOKEN",
      authMode: "token",
    };
  }
  for (const [k, v] of Object.entries(process.env)) {
    if (k.endsWith("_READ_WRITE_TOKEN") && v && v.trim().length > 10) {
      return { configured: true, token: v.trim(), varName: k, authMode: "token" };
    }
  }
  if (process.env.BLOB_STORE_ID && process.env.BLOB_STORE_ID.trim().length > 4) {
    return {
      configured: true,
      token: undefined,
      varName: "BLOB_STORE_ID (OIDC)",
      authMode: "oidc",
    };
  }
  return { configured: false, token: undefined, varName: null, authMode: "none" };
}

export function isBlobConfigured(): boolean {
  return getBlobTokenInfo().configured;
}

export function getBlobToken(): string | undefined {
  return getBlobTokenInfo().token;
}

export function getBlobAuthOptions(): { token?: string } {
  const { token } = getBlobTokenInfo();
  return token ? { token } : {};
}

export function getStorageStatus(): StorageStatus {
  const { configured, varName } = getBlobTokenInfo();
  return {
    hasBlobToken: configured,
    tokenVarName: varName,
    lastMode: lastStorageMode,
    lastError: lastStorageError,
  };
}

export interface PersistedDbSnapshot {
  version: number;
  updatedAt: string;
  orders: any[];
  products: any[];
  customers: any[];
  coupons: any[];
  adminUsers: any[];
  userPasswords: [string, string][];
  newsletterSubscribers: any[];
  newsletterCampaigns: any[];
  kardexEntries: any[];
  kardexSeq: number;
  pageVisits: any[];
  productInteractions?: any[];
  adminPresence?: any[];
  auditLogs: any[];
  paymentSettings: any;
  siteTexts?: any;
  consignmentPartners?: any[];
  consignmentRecords?: any[];
  consignmentSeq?: number;
  expenses?: any[];
  expenseSeq?: number;
  media?: any[];
  productCostings?: [string, any][];
  productionOrders?: any[];
  productionSeq?: number;
  abandonedCarts?: any[];
  returnTickets?: any[];
  returnSeq?: number;
  directQuotes?: any[];
  orderSeq?: number;
  quoteSeq?: number;
}

export function loadLocalSnapshotSync(): PersistedDbSnapshot | null {
  for (const candidate of [PROJECT_STATE_PATH, TMP_STATE_PATH]) {
    try {
      if (!fs.existsSync(candidate)) continue;
      const raw = fs.readFileSync(candidate, "utf-8");
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object") return parsed as PersistedDbSnapshot;
    } catch {
      // try next path
    }
  }
  return null;
}

export async function loadCloudSnapshot(): Promise<PersistedDbSnapshot | null> {
  if (!isBlobConfigured()) return null;
  const auth = getBlobAuthOptions();
  try {
    const { blobs } = await list({ prefix: BLOB_STATE_PREFIX, limit: 20, ...auth });
    if (!blobs || blobs.length === 0) {
      const legacy = await list({ prefix: "state/bravio-db.json", limit: 1, ...auth });
      const legacyBlob = legacy.blobs?.[0];
      if (!legacyBlob?.url) return null;
      const res = await fetch(`${legacyBlob.url}?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) return null;
      return (await res.json()) as PersistedDbSnapshot;
    }

    const sorted = [...blobs].sort(
      (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
    );
    const latest = sorted[0];
    if (!latest?.url) return null;

    const res = await fetch(`${latest.url}?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return null;
    return (await res.json()) as PersistedDbSnapshot;
  } catch (err: any) {
    lastStorageError = err?.message || String(err);
    console.error("Cloud state hydrate error:", err);
    return null;
  }
}

export async function persistSnapshot(snapshot: PersistedDbSnapshot): Promise<void> {
  const payload = JSON.stringify(snapshot);

  // 1. Production cloud persistence via Vercel Blob (OIDC BLOB_STORE_ID or BLOB_READ_WRITE_TOKEN)
  if (isBlobConfigured()) {
    const auth = getBlobAuthOptions();
    try {
      const key = `${BLOB_STATE_PREFIX}${Date.now()}.json`;
      await put(key, payload, {
        access: "public",
        addRandomSuffix: false,
        cacheControlMaxAge: 0,
        contentType: "application/json",
        ...auth,
      });
      lastStorageMode = "vercel_blob";
      lastStorageError = null;

      try {
        const { blobs } = await list({ prefix: BLOB_STATE_PREFIX, limit: 20, ...auth });
        if (blobs.length > 2) {
          const sorted = [...blobs].sort(
            (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
          );
          const toDelete = sorted.slice(2).map((b) => b.url);
          if (toDelete.length > 0) await del(toDelete, auth);
        }
      } catch {}
      return;
    } catch (err: any) {
      lastStorageError = err?.message || String(err);
      console.error("Vercel Blob persist error:", err);
    }
  }

  // 2. Local project disk persistence (local dev / self-hosted)
  try {
    await fsp.mkdir(path.dirname(PROJECT_STATE_PATH), { recursive: true });
    await fsp.writeFile(PROJECT_STATE_PATH, payload, "utf-8");
    lastStorageMode = "local_disk";
    return;
  } catch {
    // Read-only filesystem in Vercel serverless -> fall back to /tmp
  }

  // 3. Serverless /tmp fallback
  try {
    await fsp.writeFile(TMP_STATE_PATH, payload, "utf-8");
    lastStorageMode = "tmp";
  } catch {
    // ignore
  }
}

export async function migrateDataUrlToBlob(dataUrl: string, prefix = "media"): Promise<string> {
  if (!isBlobConfigured() || !dataUrl.startsWith("data:")) return dataUrl;
  const auth = getBlobAuthOptions();
  try {
    const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
    if (!match) return dataUrl;
    const mime = match[1];
    const b64 = match[2];
    const ext = mime.includes("png")
      ? "png"
      : mime.includes("webp")
      ? "webp"
      : mime.includes("svg")
      ? "svg"
      : mime.includes("mp4")
      ? "mp4"
      : "jpg";
    const buffer = Buffer.from(b64, "base64");
    const key = `${prefix}/${Date.now()}-${Math.floor(Math.random() * 10000)}.${ext}`;
    const blob = await put(key, buffer, {
      access: "public",
      contentType: mime,
      ...auth,
    });
    return blob.url;
  } catch (err) {
    console.error("Base64 to Blob migration error:", err);
    return dataUrl;
  }
}

export async function loadPresenceCloud(): Promise<any[] | null> {
  if (!isBlobConfigured()) return null;
  const auth = getBlobAuthOptions();
  try {
    const { blobs } = await list({ prefix: BLOB_PRESENCE_KEY, limit: 1, ...auth });
    const latest = blobs?.[0];
    if (!latest?.url) return null;
    const res = await fetch(`${latest.url}?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return null;
    const parsed = await res.json();
    return Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function persistPresenceCloud(entries: any[]): Promise<void> {
  if (!isBlobConfigured()) return;
  const auth = getBlobAuthOptions();
  try {
    await put(BLOB_PRESENCE_KEY, JSON.stringify(entries), {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 0,
      contentType: "application/json",
      ...auth,
    });
  } catch {
    // ignore presence write error
  }
}

export interface PersistedUsersState {
  adminUsers: any[];
  userPasswords: [string, string][];
  updatedAt: string;
}

export async function loadUsersCloud(): Promise<PersistedUsersState | null> {
  if (!isBlobConfigured()) return null;
  const auth = getBlobAuthOptions();
  try {
    const { blobs } = await list({ prefix: BLOB_USERS_KEY, limit: 1, ...auth });
    const latest = blobs?.[0];
    if (!latest?.url) return null;
    const res = await fetch(`${latest.url}?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return null;
    const parsed = await res.json();
    if (parsed && Array.isArray(parsed.adminUsers)) {
      return parsed as PersistedUsersState;
    }
    return null;
  } catch (err) {
    console.error("loadUsersCloud error:", err);
    return null;
  }
}

export async function persistUsersCloud(state: PersistedUsersState): Promise<void> {
  if (!isBlobConfigured()) return;
  const auth = getBlobAuthOptions();
  try {
    await put(BLOB_USERS_KEY, JSON.stringify(state), {
      access: "public",
      addRandomSuffix: false,
      allowOverwrite: true,
      cacheControlMaxAge: 0,
      contentType: "application/json",
      ...auth,
    });
  } catch (err) {
    console.error("persistUsersCloud error:", err);
  }
}
