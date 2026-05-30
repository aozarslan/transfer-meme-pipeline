"use client";

import { useEffect, useRef, useState, use } from "react";
import Link from "next/link";
import {
  ArrowLeft, Upload, Trash2, Save, MousePointer2, Image as ImageIcon,
  Check, Sparkles, Play, Volume2, Film, Clock,
} from "lucide-react";
import { api, type Character, type MouthBox } from "@/lib/api";
import { addRecent } from "@/lib/recents";

type SceneHistory = Awaited<ReturnType<typeof api.characters.sceneHistory>>;

const DEFAULT_MOUTH: MouthBox = { x: 0.42, y: 0.55, w: 0.16, h: 0.10 };

export default function CharacterEditPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const charId = parseInt(id, 10);

  const [character, setCharacter] = useState<Character | null>(null);
  const [loading, setLoading] = useState(true);
  const [mouth, setMouth] = useState<MouthBox>(DEFAULT_MOUTH);
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [imgBust, setImgBust] = useState(0);
  const [previewLipsync, setPreviewLipsync] = useState(false);

  const load = async () => {
    try {
      const c = await api.characters.get(charId);
      setCharacter(c);
      if (c.mouth_box) setMouth(c.mouth_box);
      addRecent({ type: "character", id: c.id, title: c.name });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [charId]);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setUploading(true);
    try {
      const c = await api.characters.uploadImage(charId, f);
      setCharacter(c);
      if (c.mouth_box) setMouth(c.mouth_box);
      setImgBust(Date.now());
    } catch (err) {
      alert("Yüklenemedi: " + (err as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const generateAi = async () => {
    if (!confirm("OpenAI DALL-E ile karikatür üretilsin? (~$0.04, ~15sn)")) return;
    setGenerating(true);
    try {
      const c = await api.characters.generateImage(charId);
      setCharacter(c);
      if (c.mouth_box) setMouth(c.mouth_box);
      setImgBust(Date.now());
    } catch (err) {
      alert("Üretilemedi: " + (err as Error).message);
    } finally {
      setGenerating(false);
    }
  };

  const removeImage = async () => {
    if (!confirm("Resmi sil?")) return;
    try {
      const c = await api.characters.deleteImage(charId);
      setCharacter(c);
    } catch (err) {
      alert("Silinemedi: " + (err as Error).message);
    }
  };

  const saveMouth = async () => {
    setSaving(true);
    try {
      const c = await api.characters.update(charId, { mouth_box: mouth });
      setCharacter(c);
      setSavedAt(Date.now());
      // 3 saniye sonra "Kaydedildi" kaybolsun
      setTimeout(() => setSavedAt((prev) => (Date.now() - (prev ?? 0) >= 2900 ? null : prev)), 3000);
    } catch (err) {
      alert("Kaydedilemedi: " + (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const justSaved = savedAt !== null && Date.now() - savedAt < 3000;

  if (loading) {
    return <div className="text-[var(--color-text-muted)]">Yükleniyor...</div>;
  }
  if (!character) {
    return <div className="text-[var(--color-danger)]">Karakter bulunamadı.</div>;
  }

  return (
    <div>
      <Link
        href="/clubs"
        className="inline-flex items-center gap-2 text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)] mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> Kulüpler
      </Link>

      <header className="mb-6">
        <div className="flex items-center gap-3 flex-wrap mb-1">
          <h1 className="text-3xl font-bold">{character.name}</h1>
          {/* Era badge */}
          {character.era && (
            <span className={`text-xs px-2.5 py-1 rounded-full font-bold uppercase tracking-wider ${
              character.era === "guncel"
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                : character.era === "efsane"
                ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                : "bg-slate-500/20 text-slate-400 border border-slate-500/30"
            }`}>
              {character.era === "guncel" ? "⭐ Aktif" : character.era === "efsane" ? "🏛 Efsane" : "❌ Eski"}
            </span>
          )}
          <VoicePreviewButton characterId={charId} />
        </div>
        <p className="text-sm text-[var(--color-text-muted)]">
          {character.club || "Bağımsız"} • {character.role || "rol belirtilmemiş"}
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Sol: image preview + mouth box overlay */}
        <div className="lg:col-span-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-3 flex items-center gap-2">
            <ImageIcon className="w-4 h-4" /> Karakter Resmi
          </h2>
          <ImageBox
            imageUrl={character.has_image ? `${api.characters.imageUrl(charId)}?v=${imgBust}` : null}
            mouth={mouth}
            onMouthChange={setMouth}
            previewLipsync={previewLipsync}
          />
          <div className="mt-2 flex items-center justify-between flex-wrap gap-2">
            <div className="text-xs text-[var(--color-text-muted)] flex items-center gap-1.5">
              <MousePointer2 className="w-3 h-3" />
              Kutu İÇİNE bas → taşı. DIŞINA bas → yeni kutu çiz.
            </div>
            {character.has_image && (
              <AutoDetectButton
                characterId={charId}
                onUpdated={(c) => {
                  setCharacter(c);
                  if (c.mouth_box) setMouth(c.mouth_box);
                }}
              />
            )}
          </div>
        </div>

        {/* Sağ: upload + mouth_box slider + save */}
        <div className="lg:col-span-2 space-y-4">
          {/* Upload */}
          <div className="p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)]">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-3">
              {character.has_image ? "Resmi değiştir" : "Resim yükle"}
            </h3>
            <button
              onClick={generateAi}
              disabled={generating || uploading}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-gradient-to-r from-purple-500 to-pink-500 hover:opacity-90 text-white font-semibold text-sm disabled:opacity-50 mb-2"
            >
              <Sparkles className={generating ? "w-4 h-4 spin" : "w-4 h-4"} />
              {generating ? "DALL-E üretiyor (~15sn)..." : "AI ile karikatür üret"}
            </button>
            <label className="block w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--color-accent)] hover:bg-[var(--color-accent-2)] text-black font-semibold text-sm cursor-pointer">
              <Upload className={uploading ? "w-4 h-4 spin" : "w-4 h-4"} />
              {uploading ? "Yükleniyor..." : "Dosyadan yükle"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileSelect}
                disabled={uploading}
                className="sr-only"
              />
            </label>
            {character.has_image && (
              <button
                onClick={removeImage}
                className="mt-2 w-full flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[var(--color-danger)]/15 hover:bg-[var(--color-danger)]/25 border border-[var(--color-danger)]/30 text-[var(--color-danger)] text-sm"
              >
                <Trash2 className="w-3.5 h-3.5" /> Resmi sil
              </button>
            )}
          </div>

          {/* Mouth box editor */}
          {character.has_image && (
            <div className="p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-3">
                Ağız Bölgesi (0-1 normalize)
              </h3>
              <div className="space-y-3">
                {(["x", "y", "w", "h"] as const).map((k) => (
                  <div key={k}>
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="font-semibold uppercase text-[var(--color-text-muted)]">{k}</span>
                      <span className="font-mono text-[var(--color-accent)]">{mouth[k].toFixed(3)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={k === "w" || k === "h" ? 0.01 : 0}
                        max={1}
                        step={0.002}
                        value={mouth[k]}
                        onChange={(e) => setMouth({ ...mouth, [k]: parseFloat(e.target.value) })}
                        className="flex-1 accent-[var(--color-accent)]"
                      />
                      <input
                        type="number"
                        min={k === "w" || k === "h" ? 0.01 : 0}
                        max={1}
                        step={0.001}
                        value={mouth[k].toFixed(3)}
                        onChange={(e) => {
                          const v = parseFloat(e.target.value);
                          if (!Number.isNaN(v)) setMouth({ ...mouth, [k]: v });
                        }}
                        className="w-16 text-xs px-1.5 py-0.5 rounded bg-[var(--color-bg)] border border-[var(--color-border)] font-mono text-[var(--color-accent)]"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <label className="flex items-center gap-2 mt-4 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={previewLipsync}
                  onChange={(e) => setPreviewLipsync(e.target.checked)}
                  className="accent-[var(--color-accent)]"
                />
                Lip-sync önizleme (test)
              </label>

              <button
                onClick={saveMouth}
                disabled={saving}
                className={
                  "mt-4 w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-semibold text-sm disabled:opacity-50 transition-colors " +
                  (justSaved
                    ? "bg-[var(--color-success)] text-white"
                    : "bg-[var(--color-success)] hover:opacity-90 text-white")
                }
              >
                {justSaved ? (
                  <>
                    <Check className="w-4 h-4" /> Kaydedildi ✓
                  </>
                ) : saving ? (
                  <>
                    <Save className="w-4 h-4 spin" /> Kaydediliyor...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" /> Ağız bölgesini kaydet
                  </>
                )}
              </button>
              {character.mouth_box && (
                <div className="mt-2 text-[10px] text-[var(--color-text-muted)] font-mono">
                  DB'deki: x={character.mouth_box.x.toFixed(3)} y={character.mouth_box.y.toFixed(3)}
                  {" "}w={character.mouth_box.w.toFixed(3)} h={character.mouth_box.h.toFixed(3)}
                </div>
              )}
            </div>
          )}

          {/* Personality (editable) */}
          <PersonalityEditor character={character} onUpdate={(c) => setCharacter(c)} />
        </div>
      </div>

      {/* Notlar */}
      <CharacterNotes characterId={charId} initialNotes={character.notes || ""} />

      {/* Senaryo geçmişi — karakterin yer aldığı sahneler */}
      <CharacterSceneHistory characterId={charId} />
    </div>
  );
}

// --- Karakter notları (kullanıcı yorumu) ---
function CharacterNotes({ characterId, initialNotes }: { characterId: number; initialNotes: string }) {
  const [notes, setNotes] = useState(initialNotes);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const save = async () => {
    setSaving(true);
    try {
      await api.characters.update(characterId, { notes });
      setSavedAt(Date.now());
      setTimeout(() => setSavedAt(null), 2500);
    } finally {
      setSaving(false);
    }
  };

  const justSaved = savedAt !== null && Date.now() - savedAt < 2500;

  return (
    <div className="mt-8 p-5 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]">
      <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-3">
        Notlar (özel)
      </h2>
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={4}
        placeholder="Karakter hakkında özel not (kişisel referans, hatırlatma, AI'ya talimat...)"
        className="w-full px-3 py-2 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] text-sm focus:border-[var(--color-accent)] focus:outline-none"
      />
      <div className="flex items-center justify-end gap-2 mt-2">
        {justSaved && (
          <span className="text-xs text-[var(--color-success)] font-semibold">Kaydedildi ✓</span>
        )}
        <button
          onClick={save}
          disabled={saving || notes === initialNotes}
          className="px-3 py-1.5 rounded-lg bg-[var(--color-accent)] hover:bg-[var(--color-accent-2)] text-black text-xs font-semibold disabled:opacity-50"
        >
          {saving ? "Kaydediliyor..." : "Kaydet"}
        </button>
      </div>
    </div>
  );
}

// --- Kişilik / Catchphrase editor ---
function PersonalityEditor({
  character, onUpdate,
}: {
  character: Character;
  onUpdate: (c: Character) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [personality, setPersonality] = useState(character.personality || "");
  const [catchphrases, setCatchphrases] = useState<string[]>(character.catchphrases || []);
  const [newPhrase, setNewPhrase] = useState("");
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const start = () => {
    setPersonality(character.personality || "");
    setCatchphrases(character.catchphrases || []);
    setNewPhrase("");
    setEditing(true);
  };
  const cancel = () => setEditing(false);

  const save = async () => {
    setSaving(true);
    try {
      const updated = await api.characters.update(charIdFromCharacter(character), {
        personality,
        catchphrases,
      });
      onUpdate(updated);
      setSavedAt(Date.now());
      setTimeout(() => setSavedAt(null), 3000);
      setEditing(false);
    } catch (e) {
      alert("Kaydedilemedi: " + (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const addPhrase = () => {
    const trimmed = newPhrase.trim();
    if (!trimmed) return;
    setCatchphrases([...catchphrases, trimmed]);
    setNewPhrase("");
  };

  const removePhrase = (idx: number) => {
    setCatchphrases(catchphrases.filter((_, i) => i !== idx));
  };

  const justSaved = savedAt !== null && Date.now() - savedAt < 3000;

  return (
    <div className="p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)]">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
          Kişilik
        </h3>
        {!editing ? (
          <button
            onClick={start}
            className="text-xs text-[var(--color-accent)] hover:underline font-semibold"
          >
            Düzenle
          </button>
        ) : (
          <div className="flex items-center gap-1">
            <button onClick={cancel} disabled={saving} className="text-xs text-[var(--color-text-muted)] hover:text-[var(--color-text)] px-2 py-1">
              İptal
            </button>
            <button
              onClick={save}
              disabled={saving}
              className={
                "text-xs font-semibold px-3 py-1 rounded disabled:opacity-50 " +
                (justSaved ? "bg-[var(--color-success)] text-white" : "bg-[var(--color-success)] hover:opacity-90 text-white")
              }
            >
              {saving ? "..." : justSaved ? "✓" : "Kaydet"}
            </button>
          </div>
        )}
      </div>

      {editing ? (
        <>
          <textarea
            value={personality}
            onChange={(e) => setPersonality(e.target.value)}
            rows={5}
            placeholder="Karakterin kişiliği — sesi, mizacı, tipik konuşma kalıbı..."
            className="w-full bg-[var(--color-bg)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none resize-none"
          />
          <div className="mt-3">
            <div className="text-[10px] font-semibold uppercase text-[var(--color-text-muted)] mb-1">
              Sık kullandığı sözler
            </div>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {catchphrases.map((c, i) => (
                <span key={i} className="text-xs px-2 py-1 rounded bg-[var(--color-surface-2)] italic flex items-center gap-1">
                  "{c}"
                  <button
                    onClick={() => removePhrase(i)}
                    className="text-[var(--color-danger)] hover:bg-[var(--color-danger)]/15 rounded px-1"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-1">
              <input
                type="text"
                value={newPhrase}
                onChange={(e) => setNewPhrase(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), addPhrase())}
                placeholder="Yeni söz ekle..."
                className="flex-1 bg-[var(--color-bg)] border border-[var(--color-border)] rounded px-2 py-1 text-xs focus:border-[var(--color-accent)] focus:outline-none"
              />
              <button
                onClick={addPhrase}
                disabled={!newPhrase.trim()}
                className="px-3 py-1 rounded text-xs bg-[var(--color-accent)] hover:bg-[var(--color-accent-2)] text-black font-semibold disabled:opacity-50"
              >
                +
              </button>
            </div>
          </div>
        </>
      ) : (
        <>
          {character.personality && (
            <p className="text-sm leading-relaxed whitespace-pre-wrap">{character.personality}</p>
          )}
          {character.catchphrases && character.catchphrases.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {character.catchphrases.map((c, i) => (
                <span key={i} className="text-xs px-2 py-0.5 rounded bg-[var(--color-surface-2)] italic text-[var(--color-text-muted)]">
                  "{c}"
                </span>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

function charIdFromCharacter(c: Character): number {
  return c.id;
}

// --- Voice preview button (header'da) ---
// --- Otomatik mouth tespit butonu (GPT-4o Vision) ---
function AutoDetectButton({
  characterId,
  onUpdated,
}: {
  characterId: number;
  onUpdated: (c: Character) => void;
}) {
  const [detecting, setDetecting] = useState(false);

  const detect = async () => {
    setDetecting(true);
    try {
      // Önce face_parts dene (daha kapsamlı: eyes + brows + mouth)
      let updated: Character;
      try {
        updated = await api.characters.detectFaceParts(characterId);
      } catch {
        // Fallback sadece mouth
        updated = await api.characters.detectMouth(characterId);
      }
      onUpdated(updated);
    } catch (e) {
      alert("Otomatik tespit başarısız: " + (e as Error).message);
    } finally {
      setDetecting(false);
    }
  };

  return (
    <button
      onClick={detect}
      disabled={detecting}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-purple-300 text-xs font-semibold disabled:opacity-50"
      title="GPT-4o Vision ile ağız + göz + kaşları otomatik bul"
    >
      <Sparkles className={detecting ? "w-3.5 h-3.5 spin" : "w-3.5 h-3.5"} />
      {detecting ? "Tespit ediliyor..." : "🎯 Otomatik tespit"}
    </button>
  );
}

function VoicePreviewButton({ characterId }: { characterId: number }) {
  const [playing, setPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const play = () => {
    if (playing && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setPlaying(false);
      return;
    }
    const audio = new Audio(api.characters.voicePreviewUrl(characterId));
    audioRef.current = audio;
    audio.onended = () => setPlaying(false);
    audio.onerror = () => { setPlaying(false); alert("Ses yüklenemedi"); };
    setPlaying(true);
    audio.play().catch(() => setPlaying(false));
  };

  return (
    <button
      onClick={play}
      className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-purple-300 text-xs font-semibold"
      title="Karakterin sesini dinle"
    >
      {playing ? <Volume2 className="w-3.5 h-3.5 spin" /> : <Play className="w-3.5 h-3.5" />}
      Sesi dinle
    </button>
  );
}

// --- Scene history (karakter senaryolarda) ---
function CharacterSceneHistory({ characterId }: { characterId: number }) {
  const [data, setData] = useState<SceneHistory | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        setData(await api.characters.sceneHistory(characterId, 15));
      } finally {
        setLoading(false);
      }
    })();
  }, [characterId]);

  if (loading) {
    return <div className="h-40 rounded-xl bg-[var(--color-surface)] animate-pulse" />;
  }
  if (!data || data.scenarios.length === 0) {
    return (
      <div className="p-6 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] text-sm text-[var(--color-text-muted)] text-center">
        Bu karakter henüz hiç senaryoda yer almamış.
      </div>
    );
  }

  return (
    <div className="mt-8">
      <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-3 flex items-center gap-2">
        <Film className="w-4 h-4" /> Senaryo Geçmişi ({data.total_appearances})
      </h2>
      <div className="space-y-3">
        {data.scenarios.map((s) => (
          <Link
            key={s.scenario_id}
            href={`/scenarios/${s.scenario_id}`}
            className="block p-4 rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] hover:border-[var(--color-accent)] transition-colors"
          >
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <span className="text-xs font-bold uppercase px-2 py-0.5 rounded bg-[var(--color-surface-2)] text-[var(--color-accent)]">
                {s.template}
              </span>
              <span className="text-xs text-[var(--color-text-muted)]">
                <Clock className="w-3 h-3 inline mr-1" />
                {s.created_at ? new Date(s.created_at).toLocaleDateString("tr-TR", { day: "2-digit", month: "short" }) : "—"}
              </span>
              <span className="text-xs ml-auto text-[var(--color-text-muted)]">{s.status}</span>
            </div>
            <h3 className="text-sm font-bold mb-2">{s.title}</h3>
            <div className="space-y-1">
              {s.scenes.slice(0, 2).map((sc) => (
                <div key={sc.scene_id} className="text-xs italic text-[var(--color-text-muted)] pl-3 border-l-2 border-[var(--color-accent)]/40">
                  "{sc.dialog.slice(0, 110)}{sc.dialog.length > 110 ? "..." : ""}"
                </div>
              ))}
              {s.scenes.length > 2 && (
                <div className="text-[10px] text-[var(--color-text-muted)]">
                  +{s.scenes.length - 2} sahne daha
                </div>
              )}
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}

// --- Image + Mouth Box Overlay ---
function ImageBox({
  imageUrl, mouth, onMouthChange, previewLipsync,
}: {
  imageUrl: string | null;
  mouth: MouthBox;
  onMouthChange: (m: MouthBox) => void;
  previewLipsync: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  // mode: "draw" yeni kutu çiziyor / "move" mevcut kutuyu taşıyor
  const [dragging, setDragging] = useState<
    | null
    | { mode: "draw"; startX: number; startY: number }
    | { mode: "move"; offsetX: number; offsetY: number }
  >(null);
  const [lipFrame, setLipFrame] = useState(0);

  // Sin-wave mouth animation for preview
  useEffect(() => {
    if (!previewLipsync) return;
    const interval = setInterval(() => setLipFrame((f) => f + 1), 50);
    return () => clearInterval(interval);
  }, [previewLipsync]);

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    // Mevcut kutunun İÇİNE tıkladıysa MOVE mode (kutuyu taşı)
    const insideBox = x >= mouth.x && x <= mouth.x + mouth.w && y >= mouth.y && y <= mouth.y + mouth.h;
    if (insideBox) {
      setDragging({ mode: "move", offsetX: x - mouth.x, offsetY: y - mouth.y });
    } else {
      // Yeni kutu çiz
      setDragging({ mode: "draw", startX: x, startY: y });
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    if (dragging.mode === "move") {
      // Kutuyu taşı (boyutu koru)
      onMouthChange({
        x: Math.max(0, Math.min(1 - mouth.w, x - dragging.offsetX)),
        y: Math.max(0, Math.min(1 - mouth.h, y - dragging.offsetY)),
        w: mouth.w,
        h: mouth.h,
      });
    } else {
      // Yeni kutu çiz
      onMouthChange({
        x: Math.min(dragging.startX, x),
        y: Math.min(dragging.startY, y),
        w: Math.max(0.02, Math.abs(x - dragging.startX)),
        h: Math.max(0.02, Math.abs(y - dragging.startY)),
      });
    }
  };

  const handleMouseUp = () => setDragging(null);

  // Preview mouth animation
  const mouthOpenness = previewLipsync
    ? 0.2 + 0.7 * Math.abs(Math.sin(lipFrame * 0.3))
    : 1.0;

  if (!imageUrl) {
    return (
      <div className="aspect-square rounded-xl bg-[var(--color-surface)] border-2 border-dashed border-[var(--color-border)] flex flex-col items-center justify-center text-[var(--color-text-muted)] text-sm">
        <ImageIcon className="w-12 h-12 mb-3 opacity-30" />
        <div className="font-medium">Resim yok</div>
        <div className="text-xs mt-1">Sağdan yükle</div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onMouseLeave={handleMouseUp}
      className={`relative rounded-xl overflow-hidden bg-black select-none ${
        dragging?.mode === "move" ? "cursor-grabbing" : "cursor-crosshair"
      }`}
      style={{ aspectRatio: "1 / 1" }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={imageUrl}
        alt="Karakter"
        className="absolute inset-0 w-full h-full object-contain pointer-events-none"
        draggable={false}
      />
      {/* Mouth box overlay */}
      <div
        className="absolute border-2 border-[var(--color-accent)] pointer-events-none"
        style={{
          left: `${mouth.x * 100}%`,
          top: `${mouth.y * 100}%`,
          width: `${mouth.w * 100}%`,
          height: `${mouth.h * 100}%`,
          boxShadow: "0 0 0 9999px rgba(0,0,0,0.35)",
          background: previewLipsync
            ? `rgba(40, 12, 12, ${0.5 + mouthOpenness * 0.4})`
            : "transparent",
        }}
      >
        {/* Animated mouth shape preview */}
        {previewLipsync && (
          <div
            className="absolute left-1/2 top-1/2 bg-[#3a1010] rounded-full"
            style={{
              transform: `translate(-50%, -50%) scaleY(${mouthOpenness})`,
              width: "70%",
              height: "70%",
            }}
          />
        )}
      </div>
    </div>
  );
}
