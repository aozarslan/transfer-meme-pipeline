"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Film, Eye, Plus } from "lucide-react";
import { api, type ScenarioItem } from "@/lib/api";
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

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  return (
    <div>
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold mb-1">Senaryolar</h1>
          <p className="text-[var(--color-text-muted)]">{items.length} senaryo • onayla, reddet, render et</p>
        </div>
        <div className="flex items-center gap-2">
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
