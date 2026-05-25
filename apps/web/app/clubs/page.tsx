"use client";

import { useEffect, useState } from "react";
import { Users, Music, Palette } from "lucide-react";
import { api, type Club, type Character } from "@/lib/api";

export default function ClubsPage() {
  const [clubs, setClubs] = useState<Club[]>([]);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const [c, ch] = await Promise.all([api.clubs.list(), api.characters.list()]);
      setClubs(c);
      setCharacters(ch);
      setLoading(false);
    })();
  }, []);

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-3xl font-bold mb-1">Kulüpler & Karakterler</h1>
        <p className="text-[var(--color-text-muted)]">
          {clubs.length} kulüp • {characters.length} karakter
        </p>
      </header>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-72 rounded-xl bg-[var(--color-surface)] animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {clubs.map((club) => {
            const clubChars = characters.filter((c) => c.club === club.name);
            return (
              <div
                key={club.id}
                className="rounded-xl border bg-[var(--color-surface)] overflow-hidden"
                style={{ borderColor: club.color_primary || "var(--color-border)" }}
              >
                {/* Renk şeridi */}
                {club.color_primary && club.color_secondary && (
                  <div className="h-3 flex">
                    {Array.from({ length: 10 }).map((_, i) => (
                      <div
                        key={i}
                        className="flex-1"
                        style={{ background: i % 2 === 0 ? club.color_primary : club.color_secondary }}
                      />
                    ))}
                  </div>
                )}
                <div className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <h2 className="text-xl font-bold">{club.name}</h2>
                    {club.aliases && club.aliases.length > 0 && (
                      <span className="text-xs text-[var(--color-text-muted)]">
                        {club.aliases.slice(0, 3).join(" • ")}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-2 text-xs mb-4 text-[var(--color-text-muted)]">
                    {club.music_theme && (
                      <span className="flex items-center gap-1">
                        <Music className="w-3 h-3" /> {club.music_theme}
                      </span>
                    )}
                    {club.background_pattern && (
                      <span className="flex items-center gap-1">
                        <Palette className="w-3 h-3" /> {club.background_pattern}
                      </span>
                    )}
                  </div>

                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-2 flex items-center gap-1.5">
                    <Users className="w-3 h-3" /> Karakterler ({clubChars.length})
                  </h3>
                  <div className="space-y-2">
                    {clubChars.map((c) => (
                      <div key={c.id} className="p-2.5 rounded-lg bg-[var(--color-surface-2)]">
                        <div className="font-semibold text-sm">{c.name}</div>
                        <div className="text-xs text-[var(--color-text-muted)] mb-1">{c.role}</div>
                        {c.catchphrases && c.catchphrases.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {c.catchphrases.slice(0, 2).map((p, i) => (
                              <span key={i} className="text-[11px] italic text-[var(--color-text-muted)]">
                                "{p}"
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
