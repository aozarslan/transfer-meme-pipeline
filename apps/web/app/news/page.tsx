"use client";

import { useEffect, useRef, useState } from "react";
import { Search, Sparkles, ExternalLink, RefreshCcw, Flame, Zap, Copy, Tag, X } from "lucide-react";
import { api, type NewsItem, type TagStat } from "@/lib/api";
import { Badge } from "@/components/Badge";
import { useToast } from "@/components/Toast";
import { useShortcuts } from "@/lib/shortcuts";

const TAG_TONES: Record<string, string> = {
  transfer: "bg-yellow-500/15 text-yellow-300 border-yellow-500/30",
  ayrilik: "bg-red-500/15 text-red-300 border-red-500/30",
  sakatlik: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  derbi: "bg-pink-500/15 text-pink-300 border-pink-500/30",
  tek_dir: "bg-blue-500/15 text-blue-300 border-blue-500/30",
  sozler: "bg-slate-500/15 text-slate-300 border-slate-500/30",
  avrupa: "bg-purple-500/15 text-purple-300 border-purple-500/30",
  milli: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  yabanci: "bg-cyan-500/15 text-cyan-300 border-cyan-500/30",
  skandal: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  yonetim: "bg-indigo-500/15 text-indigo-300 border-indigo-500/30",
};

export default function NewsPage() {
  const toast = useToast();
  const [items, setItems] = useState<NewsItem[]>([]);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [tagFilter, setTagFilter] = useState<string>("");
  const [tagStats, setTagStats] = useState<TagStat[]>([]);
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
        tag: tagFilter || undefined,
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

  const loadTagStats = async () => {
    try {
      const stats = await api.news.tagStats();
      setTagStats(stats.tags);
    } catch {/* ignore */}
  };

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, statusFilter, tagFilter, sort, onlyTransfers]);

  useEffect(() => {
    loadTagStats();
  }, []);

  const generate = async (newsId: number) => {
    setGenerating(newsId);
    const tid = toast.show({ kind: "loading", title: "Senaryo üretiliyor...", detail: "GPT-4o yazıyor" });
    try {
      const scenario = await api.scenarios.generate(newsId);
      toast.dismiss(tid);
      toast.show({ kind: "success", title: "Senaryo hazır", detail: scenario.title });
      window.location.href = `/scenarios/${scenario.id}`;
    } catch (e) {
      toast.dismiss(tid);
      toast.show({ kind: "error", title: "Senaryo üretilemedi", detail: (e as Error).message });
    } finally {
      setGenerating(null);
    }
  };

  const multiShot = async (newsId: number) => {
    setMultiShotting(newsId);
    const tid = toast.show({ kind: "loading", title: "3 varyant üretiliyor...", detail: "Paralel GPT-4o çağrıları" });
    try {
      const result = await api.scenarios.multiShot(newsId);
      toast.dismiss(tid);
      const errs = result.errors.length;
      toast.show({
        kind: errs > 0 ? "info" : "success",
        title: `${result.total} varyant hazır`,
        detail: errs > 0 ? `${errs} şablonda hata` : "Senaryo listesine git",
      });
      window.location.href = "/scenarios?status=draft";
    } catch (e) {
      toast.dismiss(tid);
      toast.show({ kind: "error", title: "Multi-shot başarısız", detail: (e as Error).message });
    } finally {
      setMultiShotting(null);
    }
  };

  const scoreOne = async (newsId: number) => {
    setScoring(newsId);
    try {
      await api.news.score(newsId);
      await load();
      toast.show({ kind: "success", title: "Skorlandı" });
    } catch (e) {
      toast.show({ kind: "error", title: "Skor hesaplanamadı", detail: (e as Error).message });
    } finally {
      setScoring(null);
    }
  };

  const scoreBatch = async () => {
    setScoringAll(true);
    toast.show({ kind: "info", title: "Batch skorlama başladı", detail: "20 haber, polling 5sn" });
    try {
      await api.news.scoreAll(20);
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

  const hasActiveFilters = search || statusFilter || tagFilter || onlyTransfers;

  // Klavye nav state
  const [cursor, setCursor] = useState<number>(-1);
  const rowRefs = useRef<(HTMLDivElement | null)[]>([]);

  useShortcuts([
    {
      key: "j",
      description: "Aşağı",
      handler: () => setCursor((c) => Math.min(items.length - 1, Math.max(c + 1, 0))),
    },
    {
      key: "k",
      description: "Yukarı",
      handler: () => setCursor((c) => Math.max(0, c - 1)),
    },
    {
      key: "ArrowDown",
      description: "Aşağı",
      handler: () => setCursor((c) => Math.min(items.length - 1, Math.max(c + 1, 0))),
    },
    {
      key: "ArrowUp",
      description: "Yukarı",
      handler: () => setCursor((c) => Math.max(0, c - 1)),
    },
    {
      key: "Enter",
      description: "Senaryo üret",
      handler: () => {
        if (cursor >= 0 && cursor < items.length) generate(items[cursor].id);
      },
    },
    {
      key: "G",
      shift: true,
      description: "Sona",
      handler: () => setCursor(items.length - 1),
    },
  ]);

  useEffect(() => {
    if (cursor >= 0 && rowRefs.current[cursor]) {
      rowRefs.current[cursor]?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }, [cursor]);

  return (
    <div>
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold mb-1">Haberler</h1>
          <p className="text-[var(--color-text-muted)]">
            {total} toplam{items.length < total ? ` • son ${items.length} gösteriliyor` : ""}
          </p>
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
          <button onClick={() => { load(); loadTagStats(); }} className="p-2.5 rounded-lg border border-[var(--color-border)] hover:bg-[var(--color-surface-2)]">
            <RefreshCcw className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="flex gap-3 mb-4">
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

      {/* Tag chips */}
      {tagStats.length > 0 && (
        <div className="mb-6 flex items-center gap-2 flex-wrap">
          <Tag className="w-3.5 h-3.5 text-[var(--color-text-muted)]" />
          <button
            onClick={() => setTagFilter("")}
            className={`text-xs px-2.5 py-1 rounded-full border transition ${
              !tagFilter
                ? "bg-[var(--color-accent)] border-[var(--color-accent)] text-black font-semibold"
                : "bg-transparent border-[var(--color-border)] text-[var(--color-text-muted)] hover:border-[var(--color-text-muted)]"
            }`}
          >
            Hepsi
          </button>
          {tagStats.map((t) => {
            const active = tagFilter === t.key;
            const tone = TAG_TONES[t.key] || "bg-[var(--color-surface-2)] text-[var(--color-text-muted)] border-[var(--color-border)]";
            return (
              <button
                key={t.key}
                onClick={() => setTagFilter(active ? "" : t.key)}
                className={`text-xs px-2.5 py-1 rounded-full border transition flex items-center gap-1.5 ${
                  active
                    ? "bg-[var(--color-accent)] border-[var(--color-accent)] text-black font-semibold"
                    : tone
                }`}
              >
                {t.label}
                <span className={active ? "text-black/70" : "opacity-60"}>{t.count}</span>
              </button>
            );
          })}
          {hasActiveFilters && (
            <button
              onClick={() => {
                setSearch("");
                setStatusFilter("");
                setTagFilter("");
                setOnlyTransfers(false);
              }}
              className="ml-auto text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] flex items-center gap-1"
            >
              <X className="w-3 h-3" /> Filtreleri temizle
            </button>
          )}
        </div>
      )}

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-20 rounded-xl bg-[var(--color-surface)] animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-16 text-[var(--color-text-muted)]">
          {hasActiveFilters
            ? "Bu filtreyle eşleşen haber yok. Filtreleri temizle."
            : "Haber yok. Dashboard'dan \"Haberleri çek\" butonuna tıkla."}
        </div>
      ) : (
        <div className="space-y-2">
          {items.map((n, idx) => (
            <div
              key={n.id}
              ref={(el) => { rowRefs.current[idx] = el; }}
              className={cursor === idx ? "ring-2 ring-[var(--color-accent)] rounded-xl" : ""}
            >
              <NewsRow
                n={n}
                onGenerate={() => generate(n.id)}
                onMultiShot={() => multiShot(n.id)}
                onScore={() => scoreOne(n.id)}
                onTagClick={(tag) => setTagFilter(tag)}
                generating={generating === n.id}
                multiShotting={multiShotting === n.id}
                scoring={scoring === n.id}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function NewsRow({
  n, onGenerate, onMultiShot, onScore, onTagClick, generating, multiShotting, scoring,
}: {
  n: NewsItem;
  onGenerate: () => void;
  onMultiShot: () => void;
  onScore: () => void;
  onTagClick: (tag: string) => void;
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
        {n.tags && n.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-2">
            {n.tags.map((tag) => {
              const tone = TAG_TONES[tag] || "bg-[var(--color-surface-2)] text-[var(--color-text-muted)] border-[var(--color-border)]";
              return (
                <button
                  key={tag}
                  onClick={(e) => { e.stopPropagation(); onTagClick(tag); }}
                  className={`text-[10px] px-2 py-0.5 rounded-full border ${tone} hover:opacity-80`}
                  title={`#${tag} filtrele`}
                >
                  #{tag}
                </button>
              );
            })}
          </div>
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
