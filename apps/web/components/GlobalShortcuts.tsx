"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

const ROUTES: Record<string, string> = {
  h: "/",
  n: "/news",
  s: "/scenarios",
  t: "/trends",
  a: "/assets",
  c: "/clubs",
  v: "/voices",
  l: "/logs",
  ",": "/settings",
};

/**
 * Vim-style global nav: g + harf
 *   g h → dashboard, g n → news, g s → scenarios,
 *   g t → trends, g a → assets, g c → clubs, g , → settings
 *
 * /   → ilk text input'a focus
 *
 * Native keyboard listener kullanır (useShortcuts'tan farklı: leader pattern özel).
 */
export function GlobalShortcuts() {
  const router = useRouter();
  const gPressed = useRef(false);
  const gTimer = useRef<number | null>(null);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      // Input içinde sadece ESC izin ver — diğer shortcut'lar bypass
      if (target?.tagName === "INPUT" || target?.tagName === "TEXTAREA" ||
          target?.tagName === "SELECT" || target?.isContentEditable) {
        return;
      }
      // Modifier basılıysa sistem shortcut'larını ezme
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      // Leader: g
      if (e.key === "g") {
        e.preventDefault();
        gPressed.current = true;
        if (gTimer.current) window.clearTimeout(gTimer.current);
        gTimer.current = window.setTimeout(() => {
          gPressed.current = false;
        }, 1200);
        return;
      }

      // Leader + harf
      if (gPressed.current) {
        const path = ROUTES[e.key];
        if (path) {
          e.preventDefault();
          gPressed.current = false;
          if (gTimer.current) window.clearTimeout(gTimer.current);
          router.push(path);
          return;
        }
        // Geçersiz leader devamı — reset
        gPressed.current = false;
      }

      // Solo: /
      if (e.key === "/") {
        e.preventDefault();
        const inp = document.querySelector<HTMLInputElement>(
          'input[type="text"], input[type="search"], input:not([type])'
        );
        inp?.focus();
        inp?.select();
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [router]);

  return null;
}
