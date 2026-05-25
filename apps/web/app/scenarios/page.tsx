"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Film, Eye, Plus, Zap, CheckCircle2 } from "lucide-react";
import { api, type ScenarioItem, type RenderQueueStatus } from "@/lib/api";
import { Badge } from "@/components/Badge";

const TEMPLATES: Record<string, string> = {
  breaking_news: "Breaking News",
  kulup_toplantisi: "Kulüp Toplantısı",
  ic_ses: "İç Ses",
  taraftar_reaksiyon: "Taraftar Reaksiyon",
  part_serisi: "Part Serisi",
};

export default function ScenariosPage() {
  const [items, setItems] = useState<ScenarioItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [queue, setQueue] = useState<RenderQueueStatus | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await api.scenarios.list({
        status: statusFilter || undefined,
        limit: 50,
      });
      setItems(data.items);
    } finally {
      setLoading(false);
    }
  };

  const loadQueue = async () => {
    try {
      setQueue(await api.renderQueue.status());
    } catch {/* ignore */}
  };

  useEffect(() => {
    load();
    loadQueue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  // Queue polling
  useEffect(() => {
    if (!queue?.running) return;
    const t = setInterval(async () => {
      const fresh = await api.renderQueue.status();
      setQueue(fresh);
      if (!fresh.running) {
        clearInterval(t);
        load();
      }
    }, 4000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [queue?.running]);

  const startQueue = async () => {
    const r = await api.renderQueue.start();
    if (r.status === "empty") {
      alert("Onaylı senaryo yok");
      return;
    }
    setTimeout(loadQueue, 500);
  };

  const approvedCount = items.filter((s) => s.status === "approved").length;

  return (
    <div>
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold mb-1">Senaryolar</h1>
          <p className="text-[var(--color-text-muted)]">{items.length} senaryo • onayla, reddet, render et</p>
        </div>
        <div className="flex items-center gap-2">
          {approvedCount > 0 && !queue?.running && (
            <button
              onClick={startQueue}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--color-success)]/15 hover:bg-[var(--color-success)]/25 border border-[var(--color-success)]/30 text-[var(--color-success)] font-semibold text-sm"
            >
              <Zap className="w-4 h-4" /> {approvedCount} onaylıyı render et
            </button>
          )}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-4 py-2.5 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] text-sm"
          >
            <option value="">Tümü</option>
            <option value="draft">Taslak</option>
            <option value="approved">Onaylı</option>
            <option value="rejected">Reddedilmiş</option>
            <option value="produced">Üretildi</option>
          </select>
          <Link
            href="/scenarios/new"
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--color-accent)] hover:bg-[var(--color-accent-2)] text-black font-semibold text-sm"
          >
            <Plus className="w-4 h-4" /> Yeni
          </Link>
        </div>
      </header>

      {queue?.running && (
        <div className="mb-6 p-4 rounded-xl bg-[var(--color-accent)]/10 border border-[var(--color-accent)]/30">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 font-semibold text-[var(--color-accent)]">
              <Zap className="w-4 h-4 spin" />
              Render kuyruğu çalışıyor
            </div>
            <span className="text-sm text-[var(--color-text-muted)]">
              {queue.completed} / {queue.total}
              {queue.current_id !== null && ` • şu an #${queue.current_id}`}
            </span>
          </div>
          <div className="w-full bg-[var(--color-surface-2)] rounded-full h-1.5 overflow-hidden">
            <div
              className="h-full bg-[var(--color-accent)] transition-all"
              style={{ width: `${(queue.completed / queue.total) * 100}%` }}
            />
          </div>
        </div>
      )}

      {queue && !queue.running && queue.total > 0 && queue.completed === queue.total && (
        <div className="mb-6 p-4 rounded-xl bg-[var(--color-success)]/10 border border-[var(--color-success)]/30 flex items-center gap-2 text-[var(--color-success)] text-sm font-semibold">
          <CheckCircle2 className="w-4 h-4" />
          {queue.completed} senaryo render edildi
          {queue.errors.length > 0 && <span className="text-[var(--color-danger)]">• {queue.errors.length} hata</span>}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-40 rounded-xl bg-[var(--color-surface)] animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-16 text-[var(--color-text-muted)]">
          Henüz senaryo yok. Haberler sayfasından bir habere "Senaryo üret" diyerek başla.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {items.map((s) => (
            <Link
              key={s.id}
              href={`/scenarios/${s.id}`}
              className="block rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 hover:border-[var(--color-accent)] transition-colors"
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap mb-1.5">
                    <Badge tone={s.status}>{s.status}</Badge>
                    <Badge>{TEMPLATES[s.template] || s.template}</Badge>
                    <span className="text-xs text-[var(--color-text-muted)]">{s.duration_seconds}s</span>
                    {s.has_video && (
                      <span className="text-xs flex items-center gap-1 text-[var(--color-success)]">
                        <Film className="w-3 h-3" /> video hazır
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-base line-clamp-2 mb-1">{s.title}</h3>
                  <div className="text-xs text-[var(--color-text-muted)] line-clamp-1">
                    Haber: {s.news_title}
                  </div>
                </div>
                <Eye className="w-4 h-4 text-[var(--color-text-muted)] shrink-0 mt-1" />
              </div>

              {/* Sahne özeti */}
              <div className="flex flex-wrap gap-2 mt-3">
                {s.scenes.slice(0, 4).map((sc) => (
                  <span
                    key={sc.scene_id}
                    className="text-xs px-2 py-1 rounded-md bg-[var(--color-surface-2)] text-[var(--color-text-muted)]"
                  >
                    {sc.character}
                  </span>
                ))}
                {s.scenes.length > 4 && (
                  <span className="text-xs px-2 py-1 rounded-md bg-[var(--color-surface-2)] text-[var(--color-text-muted)]">
                    +{s.scenes.length - 4}
                  </span>
                )}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
