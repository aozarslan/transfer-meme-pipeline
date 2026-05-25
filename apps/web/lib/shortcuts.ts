"use client";

import { useEffect, useRef } from "react";

export type Shortcut = {
  key: string;          // "j", "?", "Enter", "Escape"
  meta?: boolean;       // requires cmd/ctrl
  shift?: boolean;
  description: string;
  handler: (e: KeyboardEvent) => void;
};

const isEditable = (el: EventTarget | null): boolean => {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    el.isContentEditable
  );
};

/**
 * Bir sayfa için klavye kısayolları kaydeder.
 * Input/textarea aktifken ESC dışında shortcut'lar bypass edilir.
 */
export function useShortcuts(shortcuts: Shortcut[], enabled = true): void {
  const ref = useRef(shortcuts);
  ref.current = shortcuts;

  useEffect(() => {
    if (!enabled) return;
    const handler = (e: KeyboardEvent) => {
      // Input içinde sadece ESC izin ver
      if (isEditable(e.target) && e.key !== "Escape") return;

      for (const s of ref.current) {
        if (s.key !== e.key) continue;
        if (s.meta && !(e.metaKey || e.ctrlKey)) continue;
        if (!s.meta && (e.metaKey || e.ctrlKey)) continue;
        if (s.shift !== undefined && s.shift !== e.shiftKey) continue;
        e.preventDefault();
        s.handler(e);
        return;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [enabled]);
}

export const SHORTCUT_LABELS = {
  arrow: "↑ / ↓",
  jk: "j / k",
  enter: "Enter",
  esc: "Esc",
  slash: "/",
  question: "?",
} as const;
