"use client";

import { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Film, Play, Eye } from "lucide-react";
import { api, type ScenarioItem } from "@/lib/api";
import { Badge } from "@/components/Badge";

const TEMPLATE_LABELS: Record<string, string> = {
  breaking_news: "Breaking",
  kulup_toplantisi: "Toplantı",
  ic_ses: "İç Ses",
  taraftar_reaksiyon: "Taraftar",
  part_serisi: "Part",
  hikaye: "🎬 Hikaye",
};

function CompareInner() {
  const params = useSearchParams();
  const aId = parseInt(params.get("a") || "0", 10);
  const bId = parseInt(params.get("b") || "0", 10);
  const [a, setA] = useState<ScenarioItem | null>(null);
  const [b, setB] = useState<ScenarioItem | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [aData, bData] = await Promise.all([
          aId ? api.scenarios.get(aId) : Promise.resolve(null),
          bId ? api.scenarios.get(bId) : Promise.resolve(null),
        ]);
        setA(aData);
        setB(bData);
      } finally {
        setLoading(false);
      }
    })();
  }, [aId, bId]);

  if (loading) {
    return <div className="text-[var(--color-text-muted)]">Yükleniyor...</div>;
  }
  if (!a || !b) {
    return (
      <div className="text-center py-12">
        <p className="text-[var(--color-text-muted)] mb-4">
          Karşılaştırma için 2 senaryo gerekli. URL: <code>/scenarios/compare?a=ID1&amp;b=ID2</code>
        </p>
        <Link href="/scenarios" className="text-[var(--color-accent)] underline">
          Senaryolar sayfasına dön
        </Link>
      </div>
    );
  }

  // Map: scene by character + sceneId for alignment
  const maxScenes = Math.max(a.scenes.length, b.scenes.length);
  const rows = Array.from({ length: maxScenes }, (_, i) => ({
    a: a.scenes[i] || null,
    b: b.scenes[i] || null,
  }));

  return (
    <div>
      <Link
        href="/scenarios"
        className="inline-flex items-center gap-2 text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)] mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> Senaryolar
      </Link>

      <header className="mb-6">
        <h1 className="text-3xl font-bold">Senaryo Karşılaştırma</h1>
        <p className="text-sm text-[var(--color-text-muted)]">
          A/B yan yana karşılaştır — remix, sahne farkları, ton değişimi
        </p>
      </header>

      {/* Üst kartlar — title, template, süre */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <ScenarioHead s={a} side="A" />
        <ScenarioHead s={b} side="B" />
      </div>

      {/* Sahne sahne yan yana */}
      <div className="space-y-3">
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-2 gap-3">
            <SceneCard scene={r.a} idx={i} />
            <SceneCard scene={r.b} idx={i} />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function ComparePage() {
  return (
    <Suspense fallback={<div className="text-[var(--color-text-muted)]">Yükleniyor...</div>}>
      <CompareInner />
    </Suspense>
  );
}

function ScenarioHead({ s, side }: { s: ScenarioItem; side: "A" | "B" }) {
  return (
    <Link href={`/scenarios/${s.id}`} className="block p-4 rounded-xl bg-[var(--color-surface)] border-2 border-[var(--color-border)] hover:border-[var(--color-accent)]">
      <div className="flex items-center gap-2 mb-2">
        <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
          side === "A" ? "bg-purple-500/20 text-purple-300" : "bg-pink-500/20 text-pink-300"
        }`}>
          {side}
        </div>
        <Badge tone={s.status}>{s.status}</Badge>
        <Badge>{TEMPLATE_LABELS[s.template] || s.template}</Badge>
        <span className="text-xs text-[var(--color-text-muted)]">{s.duration_seconds}s</span>
        {s.has_video && (
          <span className="text-xs flex items-center gap-1 text-[var(--color-success)]">
            <Film className="w-3 h-3" /> video
          </span>
        )}
      </div>
      <h2 className="font-bold text-base line-clamp-2">{s.title}</h2>
      <div className="text-xs text-[var(--color-text-muted)] mt-1">
        {s.scenes.length} sahne • Eye <Eye className="w-3 h-3 inline" />
      </div>
    </Link>
  );
}

function SceneCard({ scene, idx }: { scene: ScenarioItem["scenes"][number] | null; idx: number }) {
  if (!scene) {
    return (
      <div className="p-3 rounded-lg border-2 border-dashed border-[var(--color-border)] text-xs text-[var(--color-text-muted)] text-center min-h-[100px] flex items-center justify-center">
        — yok —
      </div>
    );
  }
  return (
    <div className="p-3 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)]">
      <div className="flex items-center gap-2 mb-1.5">
        <div className="w-5 h-5 rounded-full bg-[var(--color-accent)]/20 text-[var(--color-accent)] text-[10px] font-bold flex items-center justify-center">
          {idx + 1}
        </div>
        <span className="text-xs font-bold">{scene.character}</span>
        {scene.location && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--color-surface-2)] text-[var(--color-text-muted)]">
            📍 {scene.location}
          </span>
        )}
        {scene.language && scene.language !== "tr" && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300">
            {scene.language}
          </span>
        )}
      </div>
      <p className="text-sm italic line-clamp-3">"{scene.dialog}"</p>
      {scene.subtitle_tr && (
        <p className="text-xs text-purple-300 mt-1 italic line-clamp-2">↳ {scene.subtitle_tr}</p>
      )}
      <div className="text-[10px] text-[var(--color-text-muted)] mt-1.5 flex items-center gap-1.5">
        <span>{scene.emotion}</span>
        {scene.gesture && <span>• {scene.gesture}</span>}
        <span>• {scene.duration_ms}ms</span>
      </div>
    </div>
  );
}
