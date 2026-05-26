"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Copy, ArrowRight, Loader2, AlertCircle, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { useToast } from "@/components/Toast";

type Pair = {
  a: { id: number; title: string; source: string; at: string };
  b: { id: number; title: string; source: string; at: string };
  similarity: number;
};

export default function DedupPage() {
  const toast = useToast();
  const [pairs, setPairs] = useState<Pair[]>([]);
  const [scanned, setScanned] = useState(0);
  const [loading, setLoading] = useState(true);
  const [threshold, setThreshold] = useState(0.6);
  const [days, setDays] = useState(7);
  const [deleting, setDeleting] = useState<number | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const r = await api.news.dedupAnalysis(threshold, days);
      setPairs(r.pairs);
      setScanned(r.scanned);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threshold, days]);

  const removeOne = async (id: number) => {
    if (!confirm(`Haber #${id} silinsin mi?`)) return;
    setDeleting(id);
    try {
      await api.news.bulk([id], "delete");
      toast.show({ kind: "success", title: `Haber #${id} silindi` });
      load();
    } catch (e) {
      toast.show({ kind: "error", title: "Silinemedi", detail: (e as Error).message });
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div>
      <header className="mb-6">
        <div className="flex items-center gap-3 mb-1">
          <Copy className="w-7 h-7 text-[var(--color-accent)]" />
          <h1 className="text-3xl font-bold">Benzer Haber Analizi</h1>
        </div>
        <p className="text-[var(--color-text-muted)]">
          {loading ? "Taranıyor..." : `${scanned} haber tarandı, ${pairs.length} benzer çift bulundu`}
        </p>
      </header>

      <div className="mb-6 p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-3 flex-1 min-w-[280px]">
          <label className="text-sm font-semibold whitespace-nowrap">Eşik:</label>
          <input
            type="range"
            min={0.4}
            max={0.95}
            step={0.05}
            value={threshold}
            onChange={(e) => setThreshold(parseFloat(e.target.value))}
            className="flex-1 accent-[var(--color-accent)]"
          />
          <span className="font-mono text-[var(--color-accent)] font-bold w-12 text-right">
            {threshold.toFixed(2)}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-sm font-semibold">Son</label>
          <select
            value={days}
            onChange={(e) => setDays(parseInt(e.target.value, 10))}
            className="px-3 py-1.5 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] text-sm"
          >
            <option value={1}>1 gün</option>
            <option value={3}>3 gün</option>
            <option value={7}>7 gün</option>
            <option value={14}>14 gün</option>
            <option value={30}>30 gün</option>
          </select>
        </div>
        <div className="text-xs text-[var(--color-text-muted)] max-w-md">
          0.80+ ingestion'da otomatik atlanır. Bu sayfa eşiğin altındakileri de gösterir — eğer çoğu duplicate görünüyorsa eşiği düşür.
        </div>
      </div>

      {loading && pairs.length === 0 ? (
        <div className="flex items-center justify-center py-16 text-[var(--color-text-muted)]">
          <Loader2 className="w-5 h-5 animate-spin mr-2" />
          Pairwise hesaplanıyor (O(n²))...
        </div>
      ) : pairs.length === 0 ? (
        <div className="text-center py-16 text-[var(--color-text-muted)]">
          <AlertCircle className="w-12 h-12 mx-auto mb-3 opacity-40" />
          Bu eşikte benzer çift yok. Eşiği düşür veya pencereyi genişlet.
        </div>
      ) : (
        <div className="space-y-3">
          {pairs.map((p, i) => (
            <div
              key={i}
              className={`p-4 rounded-xl border bg-[var(--color-surface)] ${
                p.similarity >= 0.85 ? "border-[var(--color-warning)]/50" :
                p.similarity >= 0.7 ? "border-[var(--color-accent)]/30" :
                "border-[var(--color-border)]"
              }`}
            >
              <div className="flex items-center gap-3 mb-2">
                <div className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${
                  p.similarity >= 0.85 ? "bg-[var(--color-warning)]/20 text-[var(--color-warning)]" :
                  p.similarity >= 0.7 ? "bg-[var(--color-accent)]/20 text-[var(--color-accent)]" :
                  "bg-[var(--color-surface-2)] text-[var(--color-text-muted)]"
                }`}>
                  {(p.similarity * 100).toFixed(0)}%
                </div>
                <div className="text-xs text-[var(--color-text-muted)]">
                  {p.similarity >= 0.85 ? "✗ neredeyse aynı" : p.similarity >= 0.7 ? "≈ büyük örtüşme" : "olası ilgili"}
                </div>
              </div>
              <div className="space-y-2">
                <NewsRow item={p.a} onDelete={() => removeOne(p.a.id)} deleting={deleting === p.a.id} />
                <div className="flex justify-center">
                  <ArrowRight className="w-4 h-4 text-[var(--color-text-muted)] rotate-90" />
                </div>
                <NewsRow item={p.b} onDelete={() => removeOne(p.b.id)} deleting={deleting === p.b.id} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function NewsRow({
  item, onDelete, deleting,
}: {
  item: { id: number; title: string; source: string; at: string };
  onDelete: () => void;
  deleting: boolean;
}) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-lg bg-[var(--color-bg)]">
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium line-clamp-1">{item.title}</div>
        <div className="text-[10px] text-[var(--color-text-muted)] mt-0.5">
          #{item.id} • {item.source} • {new Date(item.at).toLocaleString("tr-TR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}
        </div>
      </div>
      <Link
        href={`/news?search=${encodeURIComponent(item.title.slice(0, 30))}`}
        className="text-xs text-[var(--color-accent)] hover:underline shrink-0"
      >
        Listede gör
      </Link>
      <button
        onClick={onDelete}
        disabled={deleting}
        title="Bu haberi sil"
        className="p-1.5 rounded-lg hover:bg-[var(--color-danger)]/15 text-[var(--color-danger)] shrink-0 disabled:opacity-50"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
