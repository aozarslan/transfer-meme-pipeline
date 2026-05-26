"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ImageIcon, Sparkles, Mic, Plus, X, Lightbulb } from "lucide-react";
import { api, type Character } from "@/lib/api";
import { useToast } from "@/components/Toast";

export default function AssetsPage() {
  const router = useRouter();
  const toast = useToast();
  const [chars, setChars] = useState<Character[]>([]);
  const [loading, setLoading] = useState(true);
  const [showNewForm, setShowNewForm] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const reload = async () => {
    try {
      setChars(await api.characters.list());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { reload(); }, []);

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
      <header className="mb-6 flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-3xl font-bold mb-1">Asset Galerisi</h1>
          <p className="text-[var(--color-text-muted)]">
            {withImage.length}/{chars.length} karakter karikatürü • {withoutImage.length} eksik
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setShowSuggestions(true)}
            className="flex items-center gap-2 px-3 py-2 rounded-lg border border-purple-500/30 bg-purple-500/10 hover:bg-purple-500/20 text-purple-300 text-sm font-semibold"
            title="Haberlerde geçen eksik isimleri göster"
          >
            <Lightbulb className="w-4 h-4" /> AI öneri
          </button>
          <button
            onClick={() => setShowNewForm(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[var(--color-accent)] hover:bg-[var(--color-accent-2)] text-black font-semibold text-sm"
          >
            <Plus className="w-4 h-4" /> Yeni karakter
          </button>
        </div>
      </header>

      {/* Yeni karakter formu */}
      {showNewForm && (
        <NewCharacterModal
          onClose={() => setShowNewForm(false)}
          onCreate={async (data) => {
            const tid = toast.show({ kind: "loading", title: "Karakter ekleniyor..." });
            try {
              const c = await api.characters.create(data);
              toast.dismiss(tid);
              toast.show({
                kind: "success",
                title: `${c.name} eklendi`,
                detail: data.auto_generate_image ? "DALL-E ile görsel üretiliyor..." : undefined,
              });
              setShowNewForm(false);
              await reload();
              router.push(`/characters/${c.id}`);
            } catch (e) {
              toast.dismiss(tid);
              toast.show({ kind: "error", title: "Eklenmedi", detail: (e as Error).message });
            }
          }}
        />
      )}

      {/* AI öneri panel */}
      {showSuggestions && <AISuggestionsModal onClose={() => setShowSuggestions(false)} />}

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

// --- Yeni karakter modal ---
function NewCharacterModal({
  onClose, onCreate,
}: {
  onClose: () => void;
  onCreate: (data: {
    name: string;
    club_name?: string;
    role?: string;
    personality?: string;
    catchphrases?: string[];
    visual_features?: string;
    era?: string;
    auto_generate_image?: boolean;
  }) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [clubName, setClubName] = useState("");
  const [role, setRole] = useState("");
  const [personality, setPersonality] = useState("");
  const [phrasesText, setPhrasesText] = useState("");
  const [visualFeatures, setVisualFeatures] = useState("");
  const [autoGen, setAutoGen] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true);
    await onCreate({
      name: name.trim(),
      club_name: clubName.trim() || undefined,
      role: role.trim() || undefined,
      personality: personality.trim() || undefined,
      catchphrases: phrasesText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      visual_features: visualFeatures.trim() || undefined,
      era: "guncel",
      auto_generate_image: autoGen,
    });
    setSubmitting(false);
  };

  return (
    <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl max-w-xl w-full p-6 max-h-[90vh] overflow-y-auto animate-fade-up"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Plus className="w-5 h-5 text-[var(--color-accent)]" /> Yeni Karakter
          </h2>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--color-surface-2)]">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="space-y-3">
          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--color-text-muted)] mb-1 font-bold">İsim *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Örn: Domenico Tedesco"
              className="w-full px-3 py-2 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] focus:border-[var(--color-accent)] focus:outline-none text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--color-text-muted)] mb-1 font-bold">Kulüp</label>
              <select
                value={clubName}
                onChange={(e) => setClubName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] text-sm"
              >
                <option value="">Bağımsız</option>
                <option value="Fenerbahçe">Fenerbahçe</option>
                <option value="Galatasaray">Galatasaray</option>
                <option value="Beşiktaş">Beşiktaş</option>
                <option value="Trabzonspor">Trabzonspor</option>
              </select>
            </div>
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--color-text-muted)] mb-1 font-bold">Rol</label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="teknik direktör, başkan, oyuncu..."
                className="w-full px-3 py-2 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--color-text-muted)] mb-1 font-bold">Kişilik</label>
            <textarea
              value={personality}
              onChange={(e) => setPersonality(e.target.value)}
              rows={3}
              placeholder="Karakter nasıl konuşur, hangi tarzı var, ne zaman parlar..."
              className="w-full px-3 py-2 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--color-text-muted)] mb-1 font-bold">
              Catchphrase'ler <span className="text-[10px] normal-case text-[var(--color-text-muted)]">(her satır bir tane)</span>
            </label>
            <textarea
              value={phrasesText}
              onChange={(e) => setPhrasesText(e.target.value)}
              rows={3}
              placeholder='"Doğru bilgi"\n"Allah&apos;ın izniyle"\n"Bu maçta da gösteririm"'
              className="w-full px-3 py-2 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--color-text-muted)] mb-1 font-bold">Görsel özellikler</label>
            <input
              type="text"
              value={visualFeatures}
              onChange={(e) => setVisualFeatures(e.target.value)}
              placeholder="Beyaz saçlı, gözlüklü, takım elbiseli, 60'lı yaşlar..."
              className="w-full px-3 py-2 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] text-sm"
            />
          </div>
          <label className="flex items-center gap-2 mt-3 p-3 rounded-lg bg-[var(--color-accent)]/10 border border-[var(--color-accent)]/30 cursor-pointer">
            <input
              type="checkbox"
              checked={autoGen}
              onChange={(e) => setAutoGen(e.target.checked)}
              className="accent-[var(--color-accent)]"
            />
            <div className="text-xs">
              <div className="font-bold text-[var(--color-accent)]">Otomatik karikatür üret (DALL-E)</div>
              <div className="text-[var(--color-text-muted)] mt-0.5">
                Wikipedia'dan referans + GPT-image ile karikatür + GPT-4o Vision ile mouth_box (~30sn)
              </div>
            </div>
          </label>
        </div>
        <div className="flex justify-end gap-2 mt-6">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-[var(--color-border)] text-sm"
          >
            İptal
          </button>
          <button
            type="submit"
            disabled={submitting || !name.trim()}
            className="px-4 py-2 rounded-lg bg-[var(--color-accent)] hover:bg-[var(--color-accent-2)] text-black font-semibold text-sm disabled:opacity-50"
          >
            {submitting ? "Ekleniyor..." : "Karakteri Ekle"}
          </button>
        </div>
      </form>
    </div>
  );
}

// --- AI öneri modal (haberlerden eksik karakterler) ---
function AISuggestionsModal({ onClose }: { onClose: () => void }) {
  const [loading, setLoading] = useState(true);
  const [suggestions, setSuggestions] = useState<Array<{ name: string; mentions: number }>>([]);

  useEffect(() => {
    (async () => {
      try {
        const r = await api.characters.suggest(14);
        setSuggestions(r.suggestions);
      } catch {/* ignore */}
      finally { setLoading(false); }
    })();
  }, []);

  return (
    <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <div
        className="bg-[var(--color-surface)] border border-[var(--color-border)] rounded-2xl max-w-md w-full p-6 animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-purple-400" /> AI Karakter Önerisi
          </h2>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-[var(--color-surface-2)]">
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-[var(--color-text-muted)] mb-4">
          Son 14 gün haberlerinde geçen ama henüz DB'de olmayan kişiler:
        </p>
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-12 rounded-lg bg-[var(--color-surface-2)] animate-pulse" />
            ))}
          </div>
        ) : suggestions.length === 0 ? (
          <div className="text-center py-8 text-[var(--color-text-muted)] text-sm">
            Yeni öneri yok — tüm tanıdık isimler DB'de.
          </div>
        ) : (
          <div className="space-y-2">
            {suggestions.map((s) => (
              <div key={s.name} className="flex items-center justify-between p-3 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)]">
                <div>
                  <div className="font-semibold text-sm">{s.name}</div>
                  <div className="text-[10px] text-[var(--color-text-muted)]">{s.mentions} kez geçti</div>
                </div>
                <button
                  className="text-xs px-3 py-1.5 rounded-lg bg-[var(--color-accent)] hover:bg-[var(--color-accent-2)] text-black font-semibold"
                  onClick={async () => {
                    await api.characters.create({ name: s.name, auto_generate_image: true, era: "guncel" });
                    onClose();
                    window.location.reload();
                  }}
                >
                  Ekle + Üret
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
