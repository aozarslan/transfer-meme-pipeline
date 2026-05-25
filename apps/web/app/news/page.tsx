"use client";

import { useEffect, useState } from "react";
import { Search, Sparkles, ExternalLink, RefreshCcw, Flame, Zap, Copy } from "lucide-react";
import { api, type NewsItem } from "@/lib/api";
import { Badge } from "@/components/Badge";

export default function NewsPage() {
  const [items, setItems] = useState<NewsItem[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [sort, setSort] = useState<"recent" | "score">("recent");
  const [onlyTransfers, setOnlyTransfers] = useState(false);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState<number | null>(null);
  const [multiShotting, setMultiShotting] = useState<number | null>(null);
  const [scoring, setScoring] = useState<number | null>(null);
  const [scoringAll, setScoringAll] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.news.list({
        search: search || undefined,
        status: statusFilter || undefined,
        sort,
        only_transfers: onlyTransfers || undefined,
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
  }, [search, statusFilter, sort, onlyTransfers]);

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

  const multiShot = async (newsId: number) => {
    setMultiShotting(newsId);
    try {
      const result = await api.scenarios.multiShot(newsId);
      if (result.errors.length > 0) {
        alert(`${result.total} varyant üretildi, ${result.errors.length} hata:\n` + result.errors.join("\n"));
      }
      window.location.href = "/scenarios?status=draft";
    } catch (e) {
      alert("Multi-shot üretilemedi: " + (e as Error).message);
    } finally {
      setMultiShotting(null);
    }
  };

  const scoreOne = async (newsId: number) => {
    setScoring(newsId);
    try {
      await api.news.score(newsId);
      await load();
    } catch (e) {
      alert("Skor hesaplanamadı: " + (e as Error).message);
    } finally {
      setScoring(null);
    }
  };

  const scoreBatch = async () => {
    setScoringAll(true);
    try {
      await api.news.scoreAll(20);
      // Polling: 5sn'de bir yenile, 60sn sonra kapat
      let ticks = 0;
      const t = setInterval(async () => {
        await load();
        if (++ticks > 12) {
          clearInterval(t);
          setScoringAll(false);
        }
      }, 5000);
    } catch {
      setScoringAll(false);
    }
  };

  return (
    <div>
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold mb-1">Haberler</h1>
          <p className="text-[var(--color-text-muted)]">{total} toplam, son 50 gösteriliyor</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={scoreBatch}
            disabled={scoringAll}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-lg bg-[var(--color-surface)] hover:bg-[var(--color-surface-2)] border border-[var(--color-border)] text-sm font-semibold disabled:opacity-50"
          >
            <Zap className={scoringAll ? "w-4 h-4 spin text-[var(--color-warning)]" : "w-4 h-4 text-[var(--color-warning)]"} />
            {scoringAll ? "Skorlanıyor..." : "Skorla (20)"}
          </button>
          <button onClick={load} className="p-2.5 rounded-lg border border-[var(--color-border)] hover:bg-[var(--color-surface-2)]">
            <RefreshCcw className="w-4 h-4" />
          </button>
        </div>
      </header>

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
          value={sort}
          onChange={(e) => setSort(e.target.value as "recent" | "score")}
          className="px-4 py-2.5 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-sm focus:border-[var(--color-accent)] focus:outline-none"
        >
          <option value="recent">Son eklenen</option>
          <option value="score">Viral skor</option>
        </select>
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
        <label className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={onlyTransfers}
            onChange={(e) => setOnlyTransfers(e.target.checked)}
            className="accent-[var(--color-accent)]"
          />
          Sadece transferler
        </label>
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
            <NewsRow
              key={n.id}
              n={n}
              onGenerate={() => generate(n.id)}
              onMultiShot={() => multiShot(n.id)}
              onScore={() => scoreOne(n.id)}
              generating={generating === n.id}
              multiShotting={multiShotting === n.id}
              scoring={scoring === n.id}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function NewsRow({
  n, onGenerate, onMultiShot, onScore, generating, multiShotting, scoring,
}: {
  n: NewsItem;
  onGenerate: () => void;
  onMultiShot: () => void;
  onScore: () => void;
  generating: boolean;
  multiShotting: boolean;
  scoring: boolean;
}) {
  const score = n.viral_score;
  const scoreColor =
    score === undefined || score === null ? "text-[var(--color-text-muted)]" :
    score >= 8 ? "text-[var(--color-danger)]" :
    score >= 6 ? "text-[var(--color-warning)]" :
    score >= 4 ? "text-[var(--color-accent)]" :
    "text-[var(--color-text-muted)]";

  return (
    <div className="flex items-center gap-4 p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] hover:border-[var(--color-text-muted)] transition-colors">
      {/* Score */}
      <div className="w-12 flex-shrink-0 text-center">
        {score !== undefined && score !== null ? (
          <div className="flex flex-col items-center">
            <Flame className={`w-4 h-4 ${scoreColor}`} />
            <span className={`text-sm font-bold ${scoreColor}`}>{score.toFixed(0)}</span>
          </div>
        ) : (
          <button
            onClick={onScore}
            disabled={scoring}
            className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-accent)] underline disabled:opacity-50"
            title="Skor hesapla"
          >
            {scoring ? "..." : "skorla"}
          </button>
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1 flex-wrap">
          <span className="text-xs font-medium text-[var(--color-accent)]">{n.source}</span>
          <span className="text-xs text-[var(--color-text-muted)]">•</span>
          <span className="text-xs text-[var(--color-text-muted)]">{formatDate(n.fetched_at)}</span>
          <Badge tone={n.status}>{n.status}</Badge>
          {n.is_transfer && <Badge tone="approved">transfer</Badge>}
          {n.detected_clubs && n.detected_clubs.length > 0 && (
            <span className="text-[10px] text-[var(--color-text-muted)]">
              {n.detected_clubs.join(", ")}
            </span>
          )}
        </div>
        <div className="font-medium text-[15px] line-clamp-2">{n.title}</div>
        {n.summary && (
          <div className="text-xs text-[var(--color-text-muted)] mt-1 italic line-clamp-1">{n.summary}</div>
        )}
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

      <div className="flex items-center gap-1.5">
        <button
          onClick={onMultiShot}
          disabled={multiShotting || generating}
          title="3 farklı şablonda paralel senaryo üret"
          className="flex items-center gap-1 px-2.5 py-2 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-purple-300 text-xs font-semibold disabled:opacity-50"
        >
          <Copy className={multiShotting ? "w-3.5 h-3.5 spin" : "w-3.5 h-3.5"} />
          {multiShotting ? "..." : "3x"}
        </button>
        <button
          onClick={onGenerate}
          disabled={generating || multiShotting}
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[var(--color-accent)] hover:bg-[var(--color-accent-2)] text-black text-sm font-semibold disabled:opacity-50"
        >
          <Sparkles className={generating ? "w-4 h-4 spin" : "w-4 h-4"} />
          {generating ? "..." : "Senaryo"}
        </button>
      </div>
    </div>
  );
}

function formatDate(iso: string): string {
  if (!iso) return "?";
  const d = new Date(iso);
  return d.toLocaleDateString("tr-TR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
}
