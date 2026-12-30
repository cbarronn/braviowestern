import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import { put, list } from "@vercel/blob";

const LOCAL_STATE_PATH = path.join(process.cwd(), ".data", "bravio-state.json");
const BLOB_STATE_KEY = "state/bravio-db.json";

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
  auditLogs: any[];
  paymentSettings: any;
  siteTexts?: any;
  consignmentPartners?: any[];
  consignmentRecords?: any[];
  consignmentSeq?: number;
}

export function loadLocalSnapshotSync(): PersistedDbSnapshot | null {
  try {
    if (!fs.existsSync(LOCAL_STATE_PATH)) return null;
    const raw = fs.readFileSync(LOCAL_STATE_PATH, "utf-8");
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") return parsed as PersistedDbSnapshot;
    return null;
  } catch {
    return null;
  }
}

export async function loadCloudSnapshot(): Promise<PersistedDbSnapshot | null> {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return null;
  try {
    const { blobs } = await list({ prefix: BLOB_STATE_KEY, limit: 5 });
    const match = blobs.find((b) => b.pathname === BLOB_STATE_KEY) || blobs[0];
    if (!match?.url) return null;

    const res = await fetch(match.url, { cache: "no-store" });
    if (!res.ok) return null;
    const parsed = await res.json();
    return parsed as PersistedDbSnapshot;
  } catch (err) {
    console.error("Cloud state hydrate error:", err);
    return null;
  }
}

export async function persistSnapshot(snapshot: PersistedDbSnapshot): Promise<void> {
  const payload = JSON.stringify(snapshot);

  // 1. Production cloud persistence via Vercel Blob (when configured)
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      await put(BLOB_STATE_KEY, payload, {
        access: "public",
        addRandomSuffix: false,
        contentType: "application/json",
      });
      return;
    } catch (err) {
      console.error("Vercel Blob persist error:", err);
    }
  }

  // 2. Local / self-hosted disk persistence
  try {
    await fsp.mkdir(path.dirname(LOCAL_STATE_PATH), { recursive: true });
    await fsp.writeFile(LOCAL_STATE_PATH, payload, "utf-8");
  } catch {
    // Ignore read-only serverless filesystem when BLOB_READ_WRITE_TOKEN is not yet configured
  }
}
