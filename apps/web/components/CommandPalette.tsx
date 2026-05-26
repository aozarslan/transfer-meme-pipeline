"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import {
  Search, Command, ArrowRight, LayoutDashboard, Newspaper, Clapperboard,
  Users, ImageIcon, ScrollText, Settings, TrendingUp, Copy, Zap, Activity,
  Sparkles, Plus,
} from "lucide-react";
import { api } from "@/lib/api";

type Action = {
  id: string;
  label: string;
  hint?: string;
  icon: React.ReactNode;
  onSelect: () => void;
  category: "nav" | "action" | "search";
};

export function CommandPalette() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);

  // Toggle: Cmd+K
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen((v) => !v);
        return;
      }
      if (e.key === "Escape" && open) {
        setOpen(false);
        return;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIdx(0);
    }
  }, [open]);

  const actions: Action[] = useMemo(
    () => [
      // Navigation
      { id: "nav-dash", label: "Dashboard", hint: "g h", icon: <LayoutDashboard className="w-4 h-4" />, category: "nav", onSelect: () => router.push("/") },
      { id: "nav-news", label: "Haberler", hint: "g n", icon: <Newspaper className="w-4 h-4" />, category: "nav", onSelect: () => router.push("/news") },
      { id: "nav-scenarios", label: "Senaryolar", hint: "g s", icon: <Clapperboard className="w-4 h-4" />, category: "nav", onSelect: () => router.push("/scenarios") },
      { id: "nav-trends", label: "Trendler", hint: "g t", icon: <TrendingUp className="w-4 h-4" />, category: "nav", onSelect: () => router.push("/trends") },
      { id: "nav-clubs", label: "Kulüpler", hint: "g c", icon: <Users className="w-4 h-4" />, category: "nav", onSelect: () => router.push("/clubs") },
      { id: "nav-assets", label: "Galeri (karakterler)", hint: "g a", icon: <ImageIcon className="w-4 h-4" />, category: "nav", onSelect: () => router.push("/assets") },
      { id: "nav-logs", label: "Sistem Logları", hint: "g l", icon: <ScrollText className="w-4 h-4" />, category: "nav", onSelect: () => router.push("/logs") },
      { id: "nav-dedup", label: "Dedup Analizi", icon: <Copy className="w-4 h-4" />, category: "nav", onSelect: () => router.push("/dedup") },
      { id: "nav-settings", label: "Ayarlar", hint: "g ,", icon: <Settings className="w-4 h-4" />, category: "nav", onSelect: () => router.push("/settings") },

      // Actions
      {
        id: "action-ingest",
        label: "Haberleri çek (ingest)",
        icon: <Newspaper className="w-4 h-4" />,
        category: "action",
        onSelect: async () => {
          await api.news.ingest();
          router.push("/news");
        },
      },
      {
        id: "action-auto-pipeline",
        label: "Otomatik pipeline başlat (çek+skor+üret)",
        icon: <Zap className="w-4 h-4" />,
        category: "action",
        onSelect: async () => {
          await api.autoPipeline.start({ score_limit: 15, min_score: 7, max_scenarios: 5 });
          router.push("/");
        },
      },
      {
        id: "action-score-all",
        label: "Tüm puansız haberleri skorla",
        icon: <Sparkles className="w-4 h-4" />,
        category: "action",
        onSelect: async () => {
          await api.news.scoreAll(20);
          router.push("/news");
        },
      },
      {
        id: "action-scheduler-start",
        label: "Auto-scheduler başlat",
        icon: <Activity className="w-4 h-4" />,
        category: "action",
        onSelect: async () => {
          await fetch("/api/scheduler/start", { method: "POST" });
        },
      },
      {
        id: "action-new-character",
        label: "Yeni karakter ekle",
        icon: <Plus className="w-4 h-4" />,
        category: "action",
        onSelect: () => router.push("/assets"),
      },
    ],
    [router]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return actions;
    return actions.filter((a) =>
      a.label.toLowerCase().includes(q) || (a.hint || "").toLowerCase().includes(q)
    );
  }, [actions, query]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  const handleKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIdx((i) => Math.min(filtered.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIdx((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const action = filtered[selectedIdx];
      if (action) {
        action.onSelect();
        setOpen(false);
      }
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[400] bg-black/60 backdrop-blur-sm flex items-start justify-center pt-24 px-4 animate-fade-up"
      onClick={() => setOpen(false)}
    >
      <div
        className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl max-w-xl w-full shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-4 py-3 border-b border-[var(--color-border)]">
          <Search className="w-4 h-4 text-[var(--color-text-muted)]" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Ne yapmak istersin? (sayfa, aksiyon ara)"
            className="flex-1 bg-transparent outline-none text-sm"
          />
          <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--color-surface-2)] text-[var(--color-text-muted)]">
            esc
          </kbd>
        </div>
        <div className="max-h-96 overflow-y-auto py-2">
          {filtered.length === 0 ? (
            <div className="text-center py-8 text-sm text-[var(--color-text-muted)]">
              Eşleşme yok
            </div>
          ) : (
            <>
              {filtered.map((a, idx) => (
                <button
                  key={a.id}
                  onClick={() => {
                    a.onSelect();
                    setOpen(false);
                  }}
                  onMouseEnter={() => setSelectedIdx(idx)}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-left text-sm ${
                    idx === selectedIdx ? "bg-[var(--color-accent)]/15" : "hover:bg-[var(--color-surface-2)]"
                  }`}
                >
                  <span className={a.category === "nav" ? "text-[var(--color-text-muted)]" : "text-[var(--color-accent)]"}>
                    {a.icon}
                  </span>
                  <span className="flex-1">{a.label}</span>
                  {a.hint && (
                    <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[var(--color-surface-2)] text-[var(--color-text-muted)]">
                      {a.hint}
                    </kbd>
                  )}
                  {idx === selectedIdx && <ArrowRight className="w-3 h-3 text-[var(--color-accent)]" />}
                </button>
              ))}
            </>
          )}
        </div>
        <div className="px-4 py-2 border-t border-[var(--color-border)] flex items-center justify-between text-[10px] text-[var(--color-text-muted)]">
          <span className="flex items-center gap-2">
            <Command className="w-3 h-3" />
            <span>Komut paleti</span>
          </span>
          <span>
            <kbd className="px-1 py-0.5 font-mono bg-[var(--color-surface-2)] rounded">↑↓</kbd>
            <span> gez · </span>
            <kbd className="px-1 py-0.5 font-mono bg-[var(--color-surface-2)] rounded">enter</kbd>
            <span> seç</span>
          </span>
        </div>
      </div>
    </div>
  );
}
