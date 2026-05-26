"use client";

import { useEffect, useState } from "react";
import { Keyboard, X } from "lucide-react";
import { useShortcuts } from "@/lib/shortcuts";

type ShortcutGroup = {
  title: string;
  items: { keys: string[]; label: string }[];
};

const GROUPS: ShortcutGroup[] = [
  {
    title: "Genel",
    items: [
      { keys: ["⌘+K"], label: "Komut paleti" },
      { keys: ["?"], label: "Kısayolları göster" },
      { keys: ["/", "f"], label: "Aramaya odaklan" },
      { keys: ["g", "h"], label: "Dashboard" },
      { keys: ["g", "n"], label: "Haberler" },
      { keys: ["g", "s"], label: "Senaryolar" },
      { keys: ["g", "t"], label: "Trendler" },
      { keys: ["g", "l"], label: "Loglar" },
      { keys: ["g", "a"], label: "Galeri" },
      { keys: ["g", "c"], label: "Kulüpler" },
      { keys: ["Esc"], label: "Kapat / iptal" },
    ],
  },
  {
    title: "Liste navigasyonu",
    items: [
      { keys: ["j", "↓"], label: "Aşağı" },
      { keys: ["k", "↑"], label: "Yukarı" },
      { keys: ["Enter"], label: "Aç" },
      { keys: ["G"], label: "Sona git" },
      { keys: ["gg"], label: "Başa git" },
    ],
  },
  {
    title: "Senaryo detay",
    items: [
      { keys: ["e"], label: "Düzenle" },
      { keys: ["a"], label: "Onayla" },
      { keys: ["r"], label: "Reddet" },
      { keys: ["R"], label: "Render başlat" },
      { keys: ["x"], label: "Remix dropdown" },
    ],
  },
];

export function ShortcutHelp() {
  const [open, setOpen] = useState(false);

  useShortcuts([
    { key: "?", shift: true, description: "Help", handler: () => setOpen((v) => !v) },
    { key: "Escape", description: "Close", handler: () => setOpen(false) },
  ]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[300] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 animate-fade-up"
      onClick={() => setOpen(false)}
    >
      <div
        className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl shadow-2xl max-w-3xl w-full p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Keyboard className="w-5 h-5 text-[var(--color-accent)]" />
            <h2 className="text-lg font-bold">Klavye kısayolları</h2>
          </div>
          <button
            onClick={() => setOpen(false)}
            className="p-1.5 rounded-lg hover:bg-[var(--color-surface-2)] text-[var(--color-text-muted)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {GROUPS.map((group) => (
            <div key={group.title}>
              <h3 className="text-xs uppercase tracking-wider font-bold text-[var(--color-accent)] mb-3">
                {group.title}
              </h3>
              <div className="space-y-2">
                {group.items.map((item) => (
                  <div key={item.label} className="flex items-center justify-between gap-3">
                    <span className="text-sm text-[var(--color-text)]">{item.label}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      {item.keys.map((k, i) => (
                        <span key={i}>
                          {i > 0 && <span className="text-[10px] text-[var(--color-text-muted)] mx-0.5">veya</span>}
                          <kbd className="inline-block px-1.5 py-0.5 text-[11px] font-mono font-bold bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded shadow-sm text-[var(--color-text)]">
                            {k}
                          </kbd>
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-6 pt-4 border-t border-[var(--color-border)] text-xs text-[var(--color-text-muted)] text-center">
          <kbd className="px-1.5 py-0.5 font-mono font-bold bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded">?</kbd>
          {" "}herhangi bir zaman tekrar açar
        </div>
      </div>
    </div>
  );
}

/** Sidebar'a (veya layout'a) eklenir: küçük "?" tuş ipucu çipi */
export function ShortcutHint({ keys, className = "" }: { keys: string[]; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-0.5 ${className}`}>
      {keys.map((k, i) => (
        <kbd
          key={i}
          className="inline-block px-1 py-px text-[10px] font-mono font-bold bg-[var(--color-surface-2)] border border-[var(--color-border)] rounded text-[var(--color-text-muted)]"
        >
          {k}
        </kbd>
      ))}
    </span>
  );
}
