"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

interface TextOverrideRule {
  id: string;
  original: string;
  replacement: string;
  page?: string;
}

const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "CODE", "PRE"]);

export default function LiveTextOverrides() {
  const pathname = usePathname();
  const rulesRef = useRef<TextOverrideRule[]>([]);

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;

    let observer: MutationObserver | null = null;
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const applyOverrides = () => {
      const activeRules = rulesRef.current.filter((r) => {
        if (!r.original || !r.original.trim()) return false;
        if (r.page && r.page.trim() && r.page !== "*" && r.page !== "all") {
          return pathname.toLowerCase().includes(r.page.trim().toLowerCase());
        }
        return true;
      });
      if (activeRules.length === 0) return;

      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      const nodes: Text[] = [];
      let current = walker.nextNode();
      while (current) {
        const parentTag = current.parentElement?.tagName;
        if (parentTag && !SKIP_TAGS.has(parentTag)) {
          nodes.push(current as Text);
        }
        current = walker.nextNode();
      }

      for (const textNode of nodes) {
        const val = textNode.nodeValue;
        if (!val || !val.trim()) continue;
        let nextVal = val;
        for (const rule of activeRules) {
          if (nextVal.includes(rule.original)) {
            nextVal = nextVal.split(rule.original).join(rule.replacement);
          }
        }
        if (nextVal !== val) {
          textNode.nodeValue = nextVal;
        }
      }
    };

    const scheduleApply = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(applyOverrides, 60);
    };

    fetch("/api/content/site")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled) return;
        const list: TextOverrideRule[] = Array.isArray(data?.texts?.textOverrides)
          ? data.texts.textOverrides
          : [];
        rulesRef.current = list;
        if (list.length > 0) {
          applyOverrides();
          observer = new MutationObserver(() => {
            scheduleApply();
          });
          observer.observe(document.body, {
            childList: true,
            subtree: true,
          });
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (debounceTimer) clearTimeout(debounceTimer);
      if (observer) observer.disconnect();
    };
  }, [pathname]);

  return null;
}
