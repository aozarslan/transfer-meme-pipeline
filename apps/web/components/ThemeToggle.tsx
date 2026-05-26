"use client";

import { useEffect, useState } from "react";
import { Sun, Moon, Monitor } from "lucide-react";

type Theme = "dark" | "light" | "system";

const KEY = "transferhaberleri:theme";

function applyTheme(theme: Theme) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  let effective: "dark" | "light" = "dark";
  if (theme === "system") {
    effective = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  } else {
    effective = theme;
  }
  root.dataset.theme = effective;
}

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const [theme, setTheme] = useState<Theme>("dark");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = (localStorage.getItem(KEY) as Theme | null) || "dark";
    setTheme(stored);
    applyTheme(stored);
  }, []);

  const change = (t: Theme) => {
    setTheme(t);
    localStorage.setItem(KEY, t);
    applyTheme(t);
  };

  if (compact) {
    const next: Theme = theme === "dark" ? "light" : theme === "light" ? "system" : "dark";
    const Icon = theme === "dark" ? Moon : theme === "light" ? Sun : Monitor;
    return (
      <button
        onClick={() => change(next)}
        className="p-1.5 rounded-lg hover:bg-[var(--color-surface-2)] text-[var(--color-text-muted)]"
        title={`Tema: ${theme} → ${next}`}
      >
        <Icon className="w-4 h-4" />
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--color-surface-2)] border border-[var(--color-border)]">
      {(["dark", "system", "light"] as Theme[]).map((t) => {
        const Icon = t === "dark" ? Moon : t === "light" ? Sun : Monitor;
        const active = theme === t;
        return (
          <button
            key={t}
            onClick={() => change(t)}
            className={`p-1.5 rounded-md text-xs ${
              active
                ? "bg-[var(--color-accent)] text-black"
                : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            }`}
            title={t === "dark" ? "Koyu tema" : t === "light" ? "Açık tema" : "Sistem"}
          >
            <Icon className="w-3.5 h-3.5" />
          </button>
        );
      })}
    </div>
  );
}
