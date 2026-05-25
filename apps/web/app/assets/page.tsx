"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ImageIcon, Sparkles, Mic } from "lucide-react";
import { api, type Character } from "@/lib/api";

export default function AssetsPage() {
  const [chars, setChars] = useState<Character[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        setChars(await api.characters.list());
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const withImage = chars.filter((c) => c.has_image);
  const withoutImage = chars.filter((c) => !c.has_image);

  // Kulübe göre grupla
  const byClub: Record<string, Character[]> = {};
  for (const c of chars) {
    const club = c.club || "Bağımsız";
    if (!byClub[club]) byClub[club] = [];
    byClub[club].push(c);
  }

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-3xl font-bold mb-1">Asset Galerisi</h1>
        <p className="text-[var(--color-text-muted)]">
          {withImage.length}/{chars.length} karakter karikatürü • {withoutImage.length} eksik
        </p>
      </header>

      {loading ? (
        <div className="grid grid-cols-3 md:grid-cols-5 gap-3">
          {Array.from({ length: 15 }).map((_, i) => (
            <div key={i} className="aspect-square rounded-xl bg-[var(--color-surface)] animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {Object.entries(byClub).map(([club, items]) => (
            <section key={club} className="mb-8">
              <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-3">
                {club} ({items.length})
              </h2>
              <div className="grid grid-cols-3 md:grid-cols-5 gap-3">
                {items.map((c) => (
                  <Link
                    key={c.id}
                    href={`/characters/${c.id}`}
                    className="block rounded-xl overflow-hidden bg-[var(--color-surface)] border border-[var(--color-border)] hover:border-[var(--color-accent)] transition-colors group"
                  >
                    <div className="aspect-square bg-gradient-to-br from-[var(--color-surface-2)] to-[var(--color-bg)] relative">
                      {c.has_image && c.image_url ? (
                        <>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={c.image_url}
                            alt={c.name}
                            className="absolute inset-0 w-full h-full object-cover transition-transform group-hover:scale-105"
                          />
                          {/* Ağız bölgesi badge */}
                          {c.mouth_box && (
                            <div
                              className="absolute border-2 border-[var(--color-accent)]/70"
                              style={{
                                left: `${c.mouth_box.x * 100}%`,
                                top: `${c.mouth_box.y * 100}%`,
                                width: `${c.mouth_box.w * 100}%`,
                                height: `${c.mouth_box.h * 100}%`,
                              }}
                            />
                          )}
                        </>
                      ) : (
                        <div className="absolute inset-0 flex items-center justify-center text-[var(--color-text-muted)]">
                          <ImageIcon className="w-8 h-8 opacity-30" />
                        </div>
                      )}
                    </div>
                    <div className="p-2.5">
                      <div className="font-semibold text-sm truncate">{c.name}</div>
                      <div className="text-[10px] text-[var(--color-text-muted)] truncate">
                        {c.role || "rol yok"}
                      </div>
                      <div className="flex items-center gap-2 mt-1.5">
                        {c.has_image && (
                          <span title="Resim var" className="text-[10px] text-[var(--color-success)]">
                            <ImageIcon className="w-3 h-3 inline" />
                          </span>
                        )}
                        {c.mouth_box && (
                          <span title="Ağız tespit" className="text-[10px] text-[var(--color-accent)]">
                            <Mic className="w-3 h-3 inline" />
                          </span>
                        )}
                        {(c.catchphrases?.length || 0) > 0 && (
                          <span title="Catchphrase" className="text-[10px] text-purple-400">
                            <Sparkles className="w-3 h-3 inline" />
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  );
}
