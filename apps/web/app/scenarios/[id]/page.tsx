"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  X,
  Play,
  RefreshCcw,
  Film,
  MessageSquare,
} from "lucide-react";
import { api, type ScenarioItem } from "@/lib/api";
import { Badge } from "@/components/Badge";

const TEMPLATES: Record<string, string> = {
  breaking_news: "Breaking News",
  kulup_toplantisi: "Kulüp Toplantısı",
  ic_ses: "İç Ses",
  taraftar_reaksiyon: "Taraftar Reaksiyon",
  part_serisi: "Part Serisi",
};

export default function ScenarioDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const scenarioId = parseInt(id, 10);

  const [scenario, setScenario] = useState<ScenarioItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [videoBust, setVideoBust] = useState(0);

  const load = async () => {
    try {
      setScenario(await api.scenarios.get(scenarioId));
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenarioId]);

  // Render sürüyorsa video gelene kadar 5sn'de bir polling
  useEffect(() => {
    if (!rendering) return;
    const t = setInterval(async () => {
      const fresh = await api.scenarios.get(scenarioId);
      setScenario(fresh);
      if (fresh.has_video) {
        setRendering(false);
        setVideoBust(Date.now());
      }
    }, 5000);
    return () => clearInterval(t);
  }, [rendering, scenarioId]);

  if (loading) {
    return <div className="text-[var(--color-text-muted)]">Yükleniyor...</div>;
  }
  if (!scenario) {
    return <div className="text-[var(--color-danger)]">Senaryo bulunamadı.</div>;
  }

  const setStatus = async (status: "approved" | "rejected" | "draft") => {
    setUpdating(true);
    try {
      const updated = await api.scenarios.updateStatus(scenarioId, status);
      setScenario(updated);
    } finally {
      setUpdating(false);
    }
  };

  const triggerRender = async () => {
    setRendering(true);
    await api.scenarios.render(scenarioId);
  };

  return (
    <div>
      <Link
        href="/scenarios"
        className="inline-flex items-center gap-2 text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)] mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> Senaryolar
      </Link>

      <header className="mb-6">
        <div className="flex items-center gap-2 flex-wrap mb-2">
          <Badge tone={scenario.status}>{scenario.status}</Badge>
          <Badge>{TEMPLATES[scenario.template] || scenario.template}</Badge>
          <span className="text-xs text-[var(--color-text-muted)]">{scenario.duration_seconds}s</span>
          {scenario.model && (
            <span className="text-xs text-[var(--color-text-muted)]">• {scenario.model}</span>
          )}
          {scenario.humor_level !== undefined && (
            <span className="text-xs text-[var(--color-text-muted)]">• mizah {scenario.humor_level}/10</span>
          )}
        </div>
        <h1 className="text-3xl font-bold leading-tight mb-1">{scenario.title}</h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          Haber: <Link href={`/news`} className="text-[var(--color-accent)] hover:underline">{scenario.news_title}</Link>
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sol: Sahne listesi */}
        <div className="lg:col-span-2 space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-2 flex items-center gap-2">
            <MessageSquare className="w-4 h-4" /> Sahneler ({scenario.scenes.length})
          </h2>
          {scenario.scenes.map((sc) => (
            <div key={sc.scene_id} className="p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)]">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-8 h-8 rounded-full bg-[var(--color-accent)]/15 text-[var(--color-accent)] flex items-center justify-center text-sm font-bold">
                  {sc.scene_id}
                </div>
                <div className="flex-1">
                  <div className="font-bold text-sm">{sc.character}</div>
                  <div className="text-xs text-[var(--color-text-muted)]">
                    {sc.emotion} • {sc.duration_ms}ms
                  </div>
                </div>
              </div>
              <div className="pl-11">
                <p className="text-[15px] italic mb-1">"{sc.dialog}"</p>
                {sc.visual_note && (
                  <p className="text-xs text-[var(--color-text-muted)] mt-2">
                    <span className="font-semibold">Görsel:</span> {sc.visual_note}
                  </p>
                )}
              </div>
            </div>
          ))}

          {(scenario.caption || scenario.hashtags) && (
            <div className="p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] mt-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-2">
                Sosyal Medya
              </h3>
              {scenario.caption && <p className="text-sm mb-2">{scenario.caption}</p>}
              {scenario.hashtags && scenario.hashtags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {scenario.hashtags.map((h) => (
                    <span key={h} className="text-xs px-2 py-0.5 rounded-md bg-[var(--color-surface-2)] text-[var(--color-accent)]">
                      {h}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sağ: Aksiyonlar + Video */}
        <div className="space-y-4">
          {/* Aksiyonlar */}
          <div className="p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-2">
              Aksiyon
            </h3>
            {scenario.status === "draft" && (
              <>
                <button
                  onClick={() => setStatus("approved")}
                  disabled={updating}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--color-success)] hover:opacity-90 text-white font-semibold text-sm disabled:opacity-50"
                >
                  <Check className="w-4 h-4" /> Onayla
                </button>
                <button
                  onClick={() => setStatus("rejected")}
                  disabled={updating}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--color-danger)]/15 hover:bg-[var(--color-danger)]/25 border border-[var(--color-danger)]/30 text-[var(--color-danger)] font-semibold text-sm disabled:opacity-50"
                >
                  <X className="w-4 h-4" /> Reddet
                </button>
              </>
            )}
            {scenario.status === "rejected" && (
              <button
                onClick={() => setStatus("draft")}
                disabled={updating}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--color-surface-2)] hover:bg-[var(--color-border)] text-sm"
              >
                <RefreshCcw className="w-4 h-4" /> Taslağa al
              </button>
            )}
            {(scenario.status === "approved" || scenario.status === "produced") && (
              <button
                onClick={triggerRender}
                disabled={rendering}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--color-accent)] hover:bg-[var(--color-accent-2)] text-black font-semibold text-sm disabled:opacity-50"
              >
                <Film className={rendering ? "w-4 h-4 spin" : "w-4 h-4"} />
                {rendering ? "Render ediliyor..." : scenario.has_video ? "Yeniden render et" : "Render et"}
              </button>
            )}
          </div>

          {/* Video */}
          <div className="rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] overflow-hidden">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)] p-4 pb-2">
              Video
            </h3>
            {scenario.has_video ? (
              <video
                key={videoBust}
                controls
                playsInline
                src={`${api.scenarios.videoUrl(scenarioId)}?v=${videoBust}`}
                className="w-full bg-black"
                style={{ aspectRatio: "9/16" }}
              />
            ) : (
              <div className="aspect-[9/16] bg-black/40 flex flex-col items-center justify-center text-[var(--color-text-muted)] text-sm p-6">
                <Play className="w-10 h-10 mb-3 opacity-30" />
                {rendering ? (
                  <>
                    <div className="font-medium mb-1">Render ediliyor...</div>
                    <div className="text-xs text-center">Genelde 35-60sn sürer, video hazır olunca burada görünür</div>
                  </>
                ) : (
                  <>
                    <div className="font-medium mb-1">Henüz video yok</div>
                    <div className="text-xs text-center">Senaryoyu onaylayıp Render et</div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
