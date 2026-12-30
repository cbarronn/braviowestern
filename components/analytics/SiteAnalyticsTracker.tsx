"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";

function getOrCreateId(storage: Storage, key: string): string {
  try {
    let val = storage.getItem(key);
    if (!val) {
      val =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      storage.setItem(key, val);
    }
    return val;
  } catch {
    return `anon-${Date.now()}`;
  }
}

function detectDevice(): "mobile" | "tablet" | "desktop" {
  if (typeof navigator === "undefined") return "desktop";
  const ua = navigator.userAgent.toLowerCase();
  if (/ipad|tablet|(android(?!.*mobile))/.test(ua)) return "tablet";
  if (/mobi|iphone|ipod|android/.test(ua)) return "mobile";
  return "desktop";
}

function parseReferrerSource(ref: string): string {
  if (!ref) return "Directo";
  try {
    const host = new URL(ref).hostname.toLowerCase();
    if (typeof window !== "undefined" && host === window.location.hostname.toLowerCase()) {
      return "Interno";
    }
    if (host.includes("google.")) return "Google";
    if (host.includes("instagram.")) return "Instagram";
    if (host.includes("facebook.") || host.includes("fb.")) return "Facebook";
    if (host.includes("tiktok.")) return "TikTok";
    if (host.includes("whatsapp.") || host.includes("wa.me")) return "WhatsApp";
    if (host.includes("youtube.") || host.includes("youtu.be")) return "YouTube";
    return host.replace(/^www\./, "");
  } catch {
    return "Directo";
  }
}

export default function SiteAnalyticsTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const activeVisitIdRef = useRef<string | null>(null);
  const enteredAtRef = useRef<number>(Date.now());

  useEffect(() => {
    // Do not track admin dashboard visits as customer traffic
    if (!pathname || pathname.startsWith("/admin")) return;

    const visitorId = getOrCreateId(window.localStorage, "bravio_vid");
    const sessionId = getOrCreateId(window.sessionStorage, "bravio_sid");
    const visitId = `${sessionId}-${Date.now()}`;
    activeVisitIdRef.current = visitId;
    enteredAtRef.current = Date.now();

    const searchQuery = searchParams?.get("q") || undefined;
    const referrer = parseReferrerSource(document.referrer || "");
    const device = detectDevice();

    // Send initial pageview
    fetch("/api/analytics/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event: "pageview",
        visitId,
        visitorId,
        sessionId,
        path: pathname,
        referrer,
        device,
        searchQuery,
      }),
      keepalive: true,
    }).catch(() => {});

    const sendDuration = () => {
      if (!activeVisitIdRef.current) return;
      const elapsedSeconds = Math.max(
        1,
        Math.round((Date.now() - enteredAtRef.current) / 1000)
      );
      // Cap single-tab idle duration at 30 minutes
      const clampedSeconds = Math.min(elapsedSeconds, 1800);
      const payload = JSON.stringify({
        event: "duration",
        visitId: activeVisitIdRef.current,
        sessionId,
        durationSeconds: clampedSeconds,
      });

      if (navigator.sendBeacon) {
        const blob = new Blob([payload], { type: "application/json" });
        navigator.sendBeacon("/api/analytics/track", blob);
      } else {
        fetch("/api/analytics/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: payload,
          keepalive: true,
        }).catch(() => {});
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        sendDuration();
      }
    };

    window.addEventListener("pagehide", sendDuration);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      sendDuration();
      window.removeEventListener("pagehide", sendDuration);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [pathname, searchParams]);

  return null;
}
