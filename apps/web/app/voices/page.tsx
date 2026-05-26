"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Mic, Play, Volume2, Sparkles } from "lucide-react";
import { api } from "@/lib/api";

type VoicesData = Awaited<ReturnType<typeof api.voices>>;

export default function VoicesPage() {
  const [data, setData] = useState<VoicesData | null>(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "edge" | "openai">("all");
  const [playingId, setPlayingId] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      try {
        setData(await api.voices());
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const play = (charId: number | null) => {
    if (!charId) return;
    if (playingId === charId) {
      setPlayingId(null);
      return;
    }
    const audio = new Audio(api.characters.voicePreviewUrl(charId));
    audio.onended = () => setPlayingId(null);
    audio.onerror = () => setPlayingId(null);
    setPlayingId(charId);
    audio.play().catch(() => setPlayingId(null));
  };

  const filtered = data?.profiles.filter((p) => filter === "all" || p.provider === filter) || [];

  return (
    <div>
      <header className="mb-6">
        <div className="flex items-center gap-3 mb-1">
          <Mic className="w-7 h-7 text-[var(--color-accent)]" />
          <h1 className="text-3xl font-bold">Ses Profilleri</h1>
        </div>
        <p className="text-[var(--color-text-muted)]">
          {data ? `${data.total} karakter • ${data.by_provider.edge} edge (ücretsiz) + ${data.by_provider.openai} OpenAI` : "Yükleniyor..."}
        </p>
      </header>

      {/* Filter */}
      <div className="flex items-center gap-1 p-1 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] w-fit mb-6">
        {(["all", "edge", "openai"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-md text-sm font-semibold ${
              filter === f
                ? "bg-[var(--color-accent)] text-black"
                : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
            }`}
          >
            {f === "all" ? "Hepsi" : f === "edge" ? "Edge (ücretsiz)" : "OpenAI (paralı)"}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="h-24 rounded-xl bg-[var(--color-surface)] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((p) => {
            const isPlaying = playingId === p.character_id;
            const isOpenAI = p.provider === "openai";
            return (
              <div
                key={p.character}
                className={`p-4 rounded-xl border ${
                  isOpenAI
                    ? "bg-purple-500/5 border-purple-500/30"
                    : "bg-[var(--color-surface)] border-[var(--color-border)]"
                }`}
              >
                <div className="flex items-center gap-3 mb-2">
                  <button
                    onClick={() => play(p.character_id)}
                    disabled={!p.character_id}
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      isPlaying
                        ? "bg-[var(--color-accent)] text-black"
                        : "bg-[var(--color-surface-2)] hover:bg-[var(--color-surface)]"
                    } disabled:opacity-30 disabled:cursor-not-allowed`}
                    title="Dinle"
                  >
                    {isPlaying ? <Volume2 className="w-4 h-4 animate-pulse" /> : <Play className="w-4 h-4" />}
                  </button>
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-sm">
                      {p.character_id ? (
                        <Link href={`/characters/${p.character_id}`} className="hover:text-[var(--color-accent)]">
                          {p.character}
                        </Link>
                      ) : (
                        p.character
                      )}
                    </div>
                    <div className="text-[10px] text-[var(--color-text-muted)] flex items-center gap-1.5">
                      <span className={`px-1.5 py-0.5 rounded font-mono ${
                        isOpenAI ? "bg-purple-500/20 text-purple-300" : "bg-[var(--color-surface-2)] text-[var(--color-text-muted)]"
                      }`}>
                        {isOpenAI ? <Sparkles className="w-2.5 h-2.5 inline mr-0.5" /> : null}
                        {p.provider}
                      </span>
                      <span className="font-mono">{p.voice}</span>
                    </div>
                  </div>
                </div>
                {p.instructions && (
                  <p className="text-xs text-[var(--color-text-muted)] italic line-clamp-2 pl-13 mt-2">
                    "{p.instructions}"
                  </p>
                )}
                {!isOpenAI && (
                  <div className="text-[10px] text-[var(--color-text-muted)] font-mono pl-13 mt-1">
                    rate={p.rate} pitch={p.pitch}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
