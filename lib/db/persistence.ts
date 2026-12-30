import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import { put, list, del } from "@vercel/blob";

const PROJECT_STATE_PATH = path.join(process.cwd(), ".data", "bravio-state.json");
const TMP_STATE_PATH = path.join("/tmp", "bravio-state.json");
const BLOB_STATE_PREFIX = "state/bravio-db-";

export function getBlobToken(): string | undefined {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    return process.env.BLOB_READ_WRITE_TOKEN;
  }
  for (const [k, v] of Object.entries(process.env)) {
    if (k.endsWith("_READ_WRITE_TOKEN") && v && v.trim().length > 10) {
      return v.trim();
    }
  }
  return undefined;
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
  const token = getBlobToken();
  if (!token) return null;
  try {
    const { blobs } = await list({ prefix: BLOB_STATE_PREFIX, limit: 20, token });
    if (!blobs || blobs.length === 0) {
      const legacy = await list({ prefix: "state/bravio-db.json", limit: 1, token });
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
  } catch (err) {
    console.error("Cloud state hydrate error:", err);
    return null;
  }
}

export async function persistSnapshot(snapshot: PersistedDbSnapshot): Promise<void> {
  const payload = JSON.stringify(snapshot);
  const token = getBlobToken();

  // 1. Production cloud persistence via Vercel Blob (cache-proof timestamped snapshot)
  if (token) {
    try {
      const key = `${BLOB_STATE_PREFIX}${Date.now()}.json`;
      await put(key, payload, {
        access: "public",
        addRandomSuffix: false,
        cacheControlMaxAge: 0,
        contentType: "application/json",
        token,
      });

      try {
        const { blobs } = await list({ prefix: BLOB_STATE_PREFIX, limit: 20, token });
        if (blobs.length > 2) {
          const sorted = [...blobs].sort(
            (a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime()
          );
          const toDelete = sorted.slice(2).map((b) => b.url);
          if (toDelete.length > 0) await del(toDelete, { token });
        }
      } catch {}
      return;
    } catch (err) {
      console.error("Vercel Blob persist error:", err);
    }
  }

  // 2. Local project disk persistence (local dev / self-hosted)
  try {
    await fsp.mkdir(path.dirname(PROJECT_STATE_PATH), { recursive: true });
    await fsp.writeFile(PROJECT_STATE_PATH, payload, "utf-8");
    return;
  } catch {
    // Read-only filesystem in Vercel serverless -> fall back to /tmp
  }

  // 3. Serverless /tmp fallback
  try {
    await fsp.writeFile(TMP_STATE_PATH, payload, "utf-8");
  } catch {
    // ignore
  }
}
