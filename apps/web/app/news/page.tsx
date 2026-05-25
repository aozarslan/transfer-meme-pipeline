"use client";

import { useEffect, useState } from "react";
import { Search, Sparkles, ExternalLink, RefreshCcw } from "lucide-react";
import { api, type NewsItem } from "@/lib/api";
import { Badge } from "@/components/Badge";

export default function NewsPage() {
  const [items, setItems] = useState<NewsItem[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState<number | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.news.list({
        search: search || undefined,
        status: statusFilter || undefined,
        limit: 50,
      });
      setItems(data.items);
      setTotal(data.total);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, statusFilter]);

  const generate = async (newsId: number) => {
    setGenerating(newsId);
    try {
      const scenario = await api.scenarios.generate(newsId);
      window.location.href = `/scenarios/${scenario.id}`;
    } catch (e) {
      alert("Senaryo üretilemedi: " + (e as Error).message);
    } finally {
      setGenerating(null);
    }
  };

  return (
    <div>
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold mb-1">Haberler</h1>
          <p className="text-[var(--color-text-muted)]">{total} toplam haber, son 50 gösteriliyor</p>
        </div>
        <button onClick={load} className="p-2.5 rounded-lg border border-[var(--color-border)] hover:bg-[var(--color-surface-2)]">
          <RefreshCcw className="w-4 h-4" />
        </button>
      </header>

      {/* Filtreler */}
      <div className="flex gap-3 mb-6">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-muted)]" />
          <input
            type="text"
            placeholder="Haber başlığında ara..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] focus:border-[var(--color-accent)] focus:outline-none text-sm"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-4 py-2.5 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-sm focus:border-[var(--color-accent)] focus:outline-none"
        >
          <option value="">Tüm durumlar</option>
          <option value="pending">Bekleyen</option>
          <option value="scored">Puanlanan</option>
          <option value="generated">Üretilen</option>
          <option value="ignored">Yoksayılan</option>
        </select>
      </div>

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-20 rounded-xl bg-[var(--color-surface)] animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-16 text-[var(--color-text-muted)]">
          Haber yok. Dashboard'dan "Haberleri çek" butonuna tıkla.
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((n) => (
            <div
              key={n.id}
              className="flex items-center gap-4 p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] hover:border-[var(--color-text-muted)] transition-colors group"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-medium text-[var(--color-accent)]">{n.source}</span>
                  <span className="text-xs text-[var(--color-text-muted)]">•</span>
                  <span className="text-xs text-[var(--color-text-muted)]">{formatDate(n.fetched_at)}</span>
                  <Badge tone={n.status}>{n.status}</Badge>
                </div>
                <div className="font-medium text-[15px] line-clamp-2">{n.title}</div>
              </div>

              {n.url && (
                <a
                  href={n.url}
                  target="_blank"
                  rel="noopener"
                  title="Kaynak"
                  className="p-2 rounded-lg text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text)]"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}

              <button
                onClick={() => generate(n.id)}
                disabled={generating !== null}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--color-accent)] hover:bg-[var(--color-accent-2)] text-black text-sm font-semibold disabled:opacity-50 disabled:cursor-wait"
              >
                <Sparkles className={generating === n.id ? "w-4 h-4 spin" : "w-4 h-4"} />
                {generating === n.id ? "Üretiliyor..." : "Senaryo üret"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function formatDate(iso: string): string {
  if (!iso) return "?";
  const d = new Date(iso);
  return d.toLocaleDateString("tr-TR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}
