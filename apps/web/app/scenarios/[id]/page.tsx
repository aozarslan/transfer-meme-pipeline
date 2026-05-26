"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Check,
  X,
  Play,
  RefreshCcw,
  Film,
  MessageSquare,
  Pencil,
  Plus,
  Trash2,
  Save,
  XCircle,
  LayoutGrid,
  List,
  ChevronUp,
  ChevronDown,
  Copy,
} from "lucide-react";
import {
  api,
  type ScenarioItem,
  type Scene,
  type Character,
  EMOTIONS,
  GESTURES,
  TEMPLATES,
} from "@/lib/api";
import { Badge } from "@/components/Badge";
import { useToast } from "@/components/Toast";
import { useShortcuts } from "@/lib/shortcuts";
import { addRecent } from "@/lib/recents";

const TEMPLATE_LABELS: Record<string, string> = {
  breaking_news: "Breaking News",
  kulup_toplantisi: "Kulüp Toplantısı",
  ic_ses: "İç Ses",
  taraftar_reaksiyon: "Taraftar Reaksiyon",
  part_serisi: "Part Serisi",
  hikaye: "🎬 Hikaye (Mini Film)",
};

const LOCATION_LABELS: Record<string, string> = {
  ofis: "🏢 Ofis",
  stadyum: "🏟 Stadyum",
  telefon: "📞 Telefon",
  havaalani: "✈️ Havaalanı",
  ucak: "🛫 Uçak içi",
  ev: "🏠 Ev",
  restoran: "🍽 Restoran",
  banka: "🏦 Banka",
  sokak: "🛣 Sokak",
  rop: "🎤 Röportaj",
};

const ACTION_LABELS: Record<string, string> = {
  konusuyor: "konuşuyor",
  telefonda: "📞 telefonda",
  yuruyor: "🚶 yürüyor",
  para_sayiyor: "💵 para sayıyor",
  valiz_cekiyor: "🧳 valiz çekiyor",
  ucaga_biniyor: "🛫 uçağa biniyor",
  el_sikisiyor: "🤝 el sıkışıyor",
  masa_yumrukluyor: "👊 masa yumrukluyor",
  oturuyor: "🪑 oturuyor",
  facepalm: "🤦 facepalm",
  imza_atiyor: "✍️ imza atıyor",
};

const LANG_LABELS: Record<string, string> = {
  tr: "🇹🇷 TR",
  en: "🇬🇧 EN",
  pt: "🇵🇹 PT",
  "pt-br": "🇧🇷 PT-BR",
  ar: "🇸🇦 AR",
  es: "🇪🇸 ES",
  it: "🇮🇹 IT",
  de: "🇩🇪 DE",
  fr: "🇫🇷 FR",
};

export default function ScenarioDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const toast = useToast();
  const { id } = use(params);
  const scenarioId = parseInt(id, 10);

  const [scenario, setScenario] = useState<ScenarioItem | null>(null);
  const [characters, setCharacters] = useState<Character[]>([]);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [rendering, setRendering] = useState(false);
  // Mount'ta unique bust → her sayfa yüklenmesinde URL farklı → tarayıcı cache'i bypass et
  const [videoBust, setVideoBust] = useState(() => Date.now());

  // Edit mode state
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editScenes, setEditScenes] = useState<Scene[]>([]);
  const [saving, setSaving] = useState(false);

  // Görünüm modu (liste / storyboard grid)
  const [viewMode, setViewMode] = useState<"list" | "storyboard">("list");

  const load = async () => {
    try {
      const [sc, chs] = await Promise.all([
        api.scenarios.get(scenarioId),
        api.characters.list(),
      ]);
      setScenario(sc);
      setCharacters(chs);
      // Son görüntülenen senaryolar
      addRecent({ type: "scenario", id: sc.id, title: sc.title });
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

  const startEdit = () => {
    if (!scenario) return;
    setEditTitle(scenario.title);
    setEditScenes(JSON.parse(JSON.stringify(scenario.scenes)) as Scene[]);
    setIsEditing(true);
  };

  const cancelEdit = () => {
    setIsEditing(false);
    setEditTitle("");
    setEditScenes([]);
  };

  const saveEdit = async () => {
    setSaving(true);
    try {
      const updated = await api.scenarios.update(scenarioId, {
        title: editTitle,
        scenes: editScenes,
      });
      setScenario(updated);
      setIsEditing(false);
      toast.show({ kind: "success", title: "Kaydedildi", detail: `${editScenes.length} sahne güncellendi` });
    } catch (e) {
      toast.show({ kind: "error", title: "Kaydedilemedi", detail: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const updateScene = (idx: number, patch: Partial<Scene>) => {
    setEditScenes((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], ...patch };
      return next;
    });
  };

  const deleteScene = (idx: number) => {
    setEditScenes((prev) => prev.filter((_, i) => i !== idx).map((s, i) => ({
      ...s,
      scene_id: i + 1,
    })));
  };

  const moveScene = (idx: number, dir: -1 | 1) => {
    setEditScenes((prev) => {
      const newIdx = idx + dir;
      if (newIdx < 0 || newIdx >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[newIdx]] = [next[newIdx], next[idx]];
      return next.map((s, i) => ({ ...s, scene_id: i + 1 }));
    });
  };

  const reorderScenes = (fromIdx: number, toIdx: number) => {
    if (fromIdx === toIdx) return;
    setEditScenes((prev) => {
      if (fromIdx < 0 || fromIdx >= prev.length || toIdx < 0 || toIdx >= prev.length) {
        return prev;
      }
      const next = [...prev];
      const [moved] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, moved);
      return next.map((s, i) => ({ ...s, scene_id: i + 1 }));
    });
  };

  const addScene = () => {
    setEditScenes((prev) => [
      ...prev,
      {
        scene_id: prev.length + 1,
        character: characters[0]?.name || "Aziz Yıldırım",
        dialog: "",
        emotion: "sakin",
        duration_ms: 4000,
      },
    ]);
  };

  const setStatus = async (status: "approved" | "rejected" | "draft") => {
    setUpdating(true);
    try {
      const updated = await api.scenarios.updateStatus(scenarioId, status);
      setScenario(updated);
      const label = status === "approved" ? "Onaylandı" : status === "rejected" ? "Reddedildi" : "Taslağa alındı";
      toast.show({ kind: "success", title: label });
    } catch (e) {
      toast.show({ kind: "error", title: "Durum değişmedi", detail: (e as Error).message });
    } finally {
      setUpdating(false);
    }
  };

  const triggerRender = async () => {
    setRendering(true);
    const tid = toast.show({ kind: "loading", title: "Render başlatıldı", detail: "60-120 sn sürebilir" });
    try {
      await api.scenarios.render(scenarioId);
      toast.dismiss(tid);
      toast.show({ kind: "info", title: "Kuyruğa eklendi", detail: "Tamamlanınca video alanında görünür" });
    } catch (e) {
      toast.dismiss(tid);
      toast.show({ kind: "error", title: "Render başlatılamadı", detail: (e as Error).message });
    }
  };

  const remix = async (template: string) => {
    const tid = toast.show({ kind: "loading", title: "Remix üretiliyor...", detail: TEMPLATE_LABELS[template] ?? template });
    try {
      const copy = await api.scenarios.remix(scenarioId, template);
      toast.dismiss(tid);
      toast.show({ kind: "success", title: "Remix hazır", detail: "Yeni senaryo açılıyor" });
      router.push(`/scenarios/${copy.id}`);
    } catch (e) {
      toast.dismiss(tid);
      toast.show({ kind: "error", title: "Remix başarısız", detail: (e as Error).message });
    }
  };

  // Klavye kısayolları — daima kurulu (input içinde devre dışı kalır)
  useShortcuts([
    { key: "e", description: "Düzenle", handler: () => { if (scenario && !isEditing) startEdit(); } },
    { key: "Escape", description: "İptal", handler: () => { if (isEditing) cancelEdit(); } },
    { key: "a", description: "Onayla", handler: () => { if (scenario && !isEditing) setStatus("approved"); } },
    { key: "r", description: "Reddet", handler: () => { if (scenario && !isEditing) setStatus("rejected"); } },
    { key: "R", shift: true, description: "Render", handler: () => { if (scenario && !isEditing) triggerRender(); } },
  ]);

  if (loading) {
    return <div className="text-[var(--color-text-muted)]">Yükleniyor...</div>;
  }
  if (!scenario) {
    return <div className="text-[var(--color-danger)]">Senaryo bulunamadı.</div>;
  }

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
          <Badge>{TEMPLATE_LABELS[scenario.template] || scenario.template}</Badge>
          <span className="text-xs text-[var(--color-text-muted)]">{scenario.duration_seconds}s</span>
          {scenario.model && (
            <span className="text-xs text-[var(--color-text-muted)]">• {scenario.model}</span>
          )}
          {scenario.humor_level !== undefined && (
            <span className="text-xs text-[var(--color-text-muted)]">• mizah {scenario.humor_level}/10</span>
          )}
        </div>
        {isEditing ? (
          <input
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            className="text-3xl font-bold leading-tight mb-1 bg-transparent border-b-2 border-[var(--color-accent)] focus:outline-none w-full"
          />
        ) : (
          <h1 className="text-3xl font-bold leading-tight mb-1">{scenario.title}</h1>
        )}
        <p className="text-sm text-[var(--color-text-muted)]">
          Haber: <Link href={`/news`} className="text-[var(--color-accent)] hover:underline">{scenario.news_title}</Link>
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sol: Sahne listesi */}
        <div className="lg:col-span-2 space-y-3">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--color-text-muted)] flex items-center gap-2">
              <MessageSquare className="w-4 h-4" /> Sahneler ({isEditing ? editScenes.length : scenario.scenes.length})
            </h2>
            {!isEditing ? (
              <div className="flex items-center gap-1">
                {/* Görünüm toggle */}
                <div className="flex bg-[var(--color-surface-2)] rounded-lg p-0.5 mr-2">
                  <button
                    onClick={() => setViewMode("list")}
                    className={
                      "px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1 transition-colors " +
                      (viewMode === "list"
                        ? "bg-[var(--color-surface)] text-[var(--color-accent)]"
                        : "text-[var(--color-text-muted)]")
                    }
                  >
                    <List className="w-3.5 h-3.5" /> Liste
                  </button>
                  <button
                    onClick={() => setViewMode("storyboard")}
                    className={
                      "px-2.5 py-1 rounded text-xs font-semibold flex items-center gap-1 transition-colors " +
                      (viewMode === "storyboard"
                        ? "bg-[var(--color-surface)] text-[var(--color-accent)]"
                        : "text-[var(--color-text-muted)]")
                    }
                  >
                    <LayoutGrid className="w-3.5 h-3.5" /> Storyboard
                  </button>
                </div>
                <button
                  onClick={startEdit}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[var(--color-accent)] hover:bg-[var(--color-accent)]/10"
                >
                  <Pencil className="w-3.5 h-3.5" /> Düzenle
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  onClick={cancelEdit}
                  disabled={saving}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)]"
                >
                  <XCircle className="w-3.5 h-3.5" /> İptal
                </button>
                <button
                  onClick={saveEdit}
                  disabled={saving}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-[var(--color-success)] hover:opacity-90 text-white disabled:opacity-50"
                >
                  <Save className={saving ? "w-3.5 h-3.5 spin" : "w-3.5 h-3.5"} /> {saving ? "Kaydediliyor..." : "Kaydet"}
                </button>
              </div>
            )}
          </div>

          {isEditing ? (
            editScenes.map((sc, idx) => (
              <div
                key={idx}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/plain", String(idx));
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = "move";
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  const fromIdx = parseInt(e.dataTransfer.getData("text/plain"), 10);
                  if (!Number.isNaN(fromIdx)) reorderScenes(fromIdx, idx);
                }}
                className="cursor-move"
              >
                <SceneEditCard
                  idx={idx}
                  scene={sc}
                  characters={characters}
                  totalScenes={editScenes.length}
                  scenarioId={scenarioId}
                  onChange={(patch) => updateScene(idx, patch)}
                  onDelete={() => deleteScene(idx)}
                  onMove={(dir) => moveScene(idx, dir)}
                />
              </div>
            ))
          ) : viewMode === "list" ? (
            <>
              <SceneTimeline scenes={scenario.scenes} accent="#fbbf24" />
              {scenario.scenes.map((sc, idx) => (
                <div key={sc.scene_id} id={`scene-${sc.scene_id}`}>
                  <SceneViewCard
                    scene={sc}
                    scenarioId={scenarioId}
                    sceneIdx={idx}
                    hasVideo={scenario.has_video}
                    character={characters.find((c) => c.name === sc.character)}
                  />
                </div>
              ))}
            </>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {scenario.scenes.map((sc) => (
                <StoryboardCard key={sc.scene_id} scene={sc} characters={characters} />
              ))}
            </div>
          )}

          {isEditing && (
            <button
              onClick={addScene}
              className="w-full flex items-center justify-center gap-2 py-4 rounded-xl border-2 border-dashed border-[var(--color-border)] hover:border-[var(--color-accent)] text-[var(--color-text-muted)] hover:text-[var(--color-accent)] text-sm font-semibold"
            >
              <Plus className="w-4 h-4" /> Sahne ekle
            </button>
          )}

          {(scenario.caption || scenario.hashtags) && !isEditing && (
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

          {/* Senaryo notları */}
          {!isEditing && (
            <ScenarioNotes
              scenarioId={scenarioId}
              initialNotes={scenario.notes || ""}
            />
          )}
        </div>

        {/* Sağ: Aksiyon + Video */}
        <div className="space-y-4">
          <div className="p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-2">
              Aksiyon
            </h3>
            {scenario.status === "draft" && (
              <>
                <button
                  onClick={() => setStatus("approved")}
                  disabled={updating || isEditing}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--color-success)] hover:opacity-90 text-white font-semibold text-sm disabled:opacity-50"
                >
                  <Check className="w-4 h-4" /> Onayla
                </button>
                <button
                  onClick={() => setStatus("rejected")}
                  disabled={updating || isEditing}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--color-danger)]/15 hover:bg-[var(--color-danger)]/25 border border-[var(--color-danger)]/30 text-[var(--color-danger)] font-semibold text-sm disabled:opacity-50"
                >
                  <X className="w-4 h-4" /> Reddet
                </button>
              </>
            )}
            {scenario.status === "rejected" && (
              <button
                onClick={() => setStatus("draft")}
                disabled={updating || isEditing}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--color-surface-2)] hover:bg-[var(--color-border)] text-sm disabled:opacity-50"
              >
                <RefreshCcw className="w-4 h-4" /> Taslağa al
              </button>
            )}
            {(scenario.status === "approved" || scenario.status === "produced") && (
              <button
                onClick={triggerRender}
                disabled={rendering || isEditing}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--color-accent)] hover:bg-[var(--color-accent-2)] text-black font-semibold text-sm disabled:opacity-50"
              >
                <Film className={rendering ? "w-4 h-4 spin" : "w-4 h-4"} />
                {rendering ? "Render ediliyor..." : scenario.has_video ? "Yeniden render et" : "Render et"}
              </button>
            )}
            {isEditing && (
              <div className="text-xs text-[var(--color-warning)] mt-2">
                Düzenleme modunda. Kaydet ya da iptal et.
              </div>
            )}
          </div>

          {/* Remix — farklı şablonda kopyala */}
          {!isEditing && (
            <div className="p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-2 flex items-center gap-2">
                <Copy className="w-3.5 h-3.5" /> Farklı Şablonda Üret
              </h3>
              <div className="text-[10px] text-[var(--color-text-muted)] mb-2">
                Replikleri koru, sadece sahneleme değişsin
              </div>
              <select
                value=""
                onChange={(e) => e.target.value && remix(e.target.value)}
                className="w-full bg-[var(--color-bg)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none"
              >
                <option value="">Şablon seç...</option>
                {TEMPLATES.filter((t) => t.value !== scenario.template).map((t) => (
                  <option key={t.value} value={t.value}>{t.label}</option>
                ))}
              </select>
            </div>
          )}

          <div className="rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] overflow-hidden">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)] p-4 pb-2">
              Video
            </h3>
            {scenario.has_video ? (
              <>
              <video
                key={videoBust}
                id={`scenario-video-${scenarioId}`}
                controls
                playsInline
                src={`${api.scenarios.videoUrl(scenarioId)}?v=${videoBust}`}
                className="w-full bg-black"
                style={{ aspectRatio: "9/16" }}
              />
              <div className="px-3 py-2 flex flex-wrap gap-1 border-t border-[var(--color-border)]">
                {scenario.scenes.map((sc, idx) => {
                  const cumulativeMs = scenario.scenes
                    .slice(0, idx)
                    .reduce((sum, s) => sum + s.duration_ms, 0);
                  const startS = cumulativeMs / 1000;
                  return (
                    <button
                      key={sc.scene_id}
                      onClick={() => {
                        const el = document.getElementById(`scenario-video-${scenarioId}`) as HTMLVideoElement | null;
                        if (el) {
                          el.currentTime = startS;
                          el.play().catch(() => {/* ignore */});
                        }
                      }}
                      title={`${sc.character} — ${sc.dialog.slice(0, 50)}`}
                      className="text-[10px] px-2 py-1 rounded bg-[var(--color-surface-2)] hover:bg-[var(--color-accent)] hover:text-black font-mono"
                    >
                      #{sc.scene_id} {startS.toFixed(1)}s
                    </button>
                  );
                })}
              </div>
              </>
            ) : (
              <div className="aspect-[9/16] bg-black/40 flex flex-col items-center justify-center text-[var(--color-text-muted)] text-sm p-6">
                <Play className="w-10 h-10 mb-3 opacity-30" />
                {rendering ? (
                  <>
                    <div className="font-medium mb-1">Render ediliyor...</div>
                    <div className="text-xs text-center">~35-60sn, hazır olunca burada</div>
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

// --- Storyboard kartı (görsel grid) ---
function StoryboardCard({ scene, characters }: { scene: Scene; characters: Character[] }) {
  const char = characters.find((c) => c.name === scene.character);
  const hasImage = char?.has_image && char.image_url;
  return (
    <div className="rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] overflow-hidden hover:border-[var(--color-accent)] transition-colors">
      <div className="relative aspect-[16/9] bg-gradient-to-br from-[var(--color-surface-2)] to-[var(--color-bg)] flex items-center justify-center">
        {hasImage ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={`/api/characters/${char.id}/image`}
            alt={char.name}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="text-4xl font-bold text-[var(--color-text-muted)]">{scene.character.split(" ").map(p => p[0]).join("")}</div>
        )}
        <div className="absolute top-2 left-2 bg-[var(--color-accent)] text-black text-xs font-bold w-6 h-6 rounded-full flex items-center justify-center">
          {scene.scene_id}
        </div>
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/85 to-transparent p-3">
          <div className="font-bold text-sm text-white">{scene.character}</div>
          <div className="text-[11px] text-[var(--color-text-muted)] flex items-center gap-1.5 flex-wrap">
            {scene.emotion && <span>{scene.emotion}</span>}
            {scene.gesture && <span>• {scene.gesture}</span>}
            <span>• {scene.duration_ms}ms</span>
          </div>
        </div>
      </div>
      <div className="p-3">
        <p className="text-sm italic line-clamp-3">"{scene.dialog}"</p>
      </div>
    </div>
  );
}

// --- Read-only sahne kartı (audio preview ile) ---
function SceneViewCard({ scene, scenarioId, sceneIdx, hasVideo, character }: {
  scene: Scene;
  scenarioId: number;
  sceneIdx: number;
  hasVideo?: boolean;
  character?: Character;
}) {
  const toast = useToast();
  const [playing, setPlaying] = useState(false);
  const playAudio = () => {
    const audio = new Audio(api.scenarios.sceneAudioUrl(scenarioId, sceneIdx));
    audio.onended = () => setPlaying(false);
    audio.onerror = () => {
      setPlaying(false);
      toast.show({ kind: "info", title: "Ses yok", detail: "Önce render edip TTS oluştur." });
    };
    setPlaying(true);
    audio.play().catch(() => { setPlaying(false); });
  };
  const isStory = !!(scene.location || scene.action || scene.language);
  const lang = scene.language || "tr";
  const isForeign = lang !== "tr";

  return (
    <div className={`p-4 rounded-xl bg-[var(--color-surface)] border ${
      isStory ? "border-purple-500/30" : "border-[var(--color-border)]"
    }`}>
      <div className="flex items-center gap-3 mb-2">
        {character?.has_image ? (
          <div className="relative shrink-0">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={api.characters.imageUrl(character.id)}
              alt={character.name}
              className="w-12 h-12 rounded-full object-cover border-2 border-[var(--color-border)]"
            />
            <div className={`absolute -bottom-1 -right-1 w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center ${
              isStory ? "bg-purple-500 text-white" : "bg-[var(--color-accent)] text-black"
            }`}>
              {scene.scene_id}
            </div>
          </div>
        ) : (
        <div className={`w-12 h-12 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
          isStory ? "bg-purple-500/15 text-purple-300" : "bg-[var(--color-accent)]/15 text-[var(--color-accent)]"
        }`}>
          {scene.character.split(" ").map(p => p[0]).slice(0, 2).join("") || scene.scene_id}
        </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="font-bold text-sm flex items-center gap-1.5 flex-wrap">
            {scene.character}
            {isForeign && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-mono">
                {LANG_LABELS[lang] || lang}
              </span>
            )}
          </div>
          <div className="text-xs text-[var(--color-text-muted)] flex items-center gap-1.5 flex-wrap">
            {scene.location && (
              <span className="px-1.5 py-0.5 rounded bg-[var(--color-surface-2)]">
                {LOCATION_LABELS[scene.location] || scene.location}
              </span>
            )}
            {scene.action && (
              <span className="px-1.5 py-0.5 rounded bg-[var(--color-surface-2)]">
                {ACTION_LABELS[scene.action] || scene.action}
              </span>
            )}
            {scene.prop && (
              <span className="px-1.5 py-0.5 rounded bg-[var(--color-accent)]/10 text-[var(--color-accent)]">
                {scene.prop}
              </span>
            )}
            {scene.camera && (
              <span className="text-[10px] font-mono opacity-70">📷 {scene.camera}</span>
            )}
            <span>{scene.emotion}{scene.gesture ? ` • ${scene.gesture}` : ""} • {scene.duration_ms}ms</span>
          </div>
        </div>
        <button
          onClick={playAudio}
          disabled={playing}
          title="Sahnenin TTS sesini dinle"
          className="p-1.5 rounded-lg text-[var(--color-accent)] hover:bg-[var(--color-accent)]/15 disabled:opacity-50"
        >
          {playing ? <X className="w-4 h-4 spin" /> : <Play className="w-4 h-4" />}
        </button>
      </div>
      <div className="pl-11">
        <p className="text-[15px] italic mb-1">"{scene.dialog}"</p>
        {scene.subtitle_tr && (
          <p className="text-xs text-purple-300 mt-1">
            <span className="opacity-70">↳ TR altyazı:</span> "{scene.subtitle_tr}"
          </p>
        )}
        {scene.visual_note && (
          <p className="text-xs text-[var(--color-text-muted)] mt-2">
            <span className="font-semibold">Görsel:</span> {scene.visual_note}
          </p>
        )}
      </div>
    </div>
  );
}

// --- Sahne timeline (sahnelerin proportional gösterimi) ---
function SceneTimeline({ scenes, accent }: { scenes: Scene[]; accent: string }) {
  const total = scenes.reduce((sum, s) => sum + s.duration_ms, 0);
  return (
    <div className="mb-4">
      <div className="flex items-center gap-1 mb-1">
        {scenes.map((sc, i) => {
          const pct = (sc.duration_ms / total) * 100;
          return (
            <a
              key={i}
              href={`#scene-${sc.scene_id}`}
              title={`${sc.character} — ${sc.duration_ms}ms`}
              className="block py-2 rounded text-[10px] font-bold text-center text-black hover:opacity-90 transition-opacity"
              style={{
                width: `${pct}%`,
                background: i % 2 === 0 ? accent : `${accent}aa`,
              }}
            >
              {sc.scene_id}
            </a>
          );
        })}
      </div>
      <div className="flex items-center justify-between text-[10px] text-[var(--color-text-muted)]">
        <span>0s</span>
        <span>{(total / 1000).toFixed(1)}s toplam</span>
      </div>
    </div>
  );
}

// --- Editable sahne kartı ---
function SceneEditCard({
  idx,
  scene,
  characters,
  totalScenes,
  scenarioId,
  onChange,
  onDelete,
  onMove,
}: {
  idx: number;
  scene: Scene;
  characters: Character[];
  totalScenes: number;
  scenarioId: number;
  onChange: (patch: Partial<Scene>) => void;
  onDelete: () => void;
  onMove: (dir: -1 | 1) => void;
}) {
  const toast = useToast();
  const [regenerating, setRegenerating] = useState(false);
  const [hintOpen, setHintOpen] = useState(false);
  const [hint, setHint] = useState("");

  const regen = async () => {
    setRegenerating(true);
    const tid = toast.show({ kind: "loading", title: "Sahne yenileniyor...", detail: hint || "GPT-4o yazıyor" });
    try {
      const r = await api.scenarios.regenScene(scenarioId, idx, hint || undefined);
      toast.dismiss(tid);
      onChange({ dialog: r.scene.dialog, visual_note: r.scene.visual_note });
      toast.show({ kind: "success", title: "Yenilendi", detail: r.scene.dialog.slice(0, 60) + "..." });
      setHint("");
      setHintOpen(false);
    } catch (e) {
      toast.dismiss(tid);
      toast.show({ kind: "error", title: "Yenileme başarısız", detail: (e as Error).message });
    } finally {
      setRegenerating(false);
    }
  };

  return (
    <div className="p-4 rounded-xl bg-[var(--color-surface)] border-2 border-[var(--color-accent)]/30">
      <div className="flex items-center gap-3 mb-3">
        <div className="w-8 h-8 rounded-full bg-[var(--color-accent)]/15 text-[var(--color-accent)] flex items-center justify-center text-sm font-bold">
          {idx + 1}
        </div>
        <select
          value={scene.character}
          onChange={(e) => onChange({ character: e.target.value })}
          className="flex-1 bg-[var(--color-bg)] border border-[var(--color-border)] rounded-lg px-3 py-1.5 text-sm font-bold focus:border-[var(--color-accent)] focus:outline-none"
        >
          {characters.map((c) => (
            <option key={c.id} value={c.name}>
              {c.name} {c.club ? `(${c.club})` : ""}
            </option>
          ))}
        </select>
        <div className="flex flex-col">
          <button
            onClick={() => onMove(-1)}
            disabled={idx === 0}
            className="p-0.5 rounded text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text)] disabled:opacity-30 disabled:cursor-not-allowed"
            title="Yukarı taşı"
          >
            <ChevronUp className="w-4 h-4" />
          </button>
          <button
            onClick={() => onMove(1)}
            disabled={idx === totalScenes - 1}
            className="p-0.5 rounded text-[var(--color-text-muted)] hover:bg-[var(--color-surface-2)] hover:text-[var(--color-text)] disabled:opacity-30 disabled:cursor-not-allowed"
            title="Aşağı taşı"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        </div>
        <button
          onClick={() => setHintOpen((v) => !v)}
          disabled={regenerating}
          title="AI ile yeniden yaz"
          className="px-2 py-1.5 rounded-lg bg-purple-500/15 hover:bg-purple-500/25 border border-purple-500/30 text-purple-300 text-xs font-bold disabled:opacity-50 flex items-center gap-1"
        >
          <RefreshCcw className={regenerating ? "w-3.5 h-3.5 spin" : "w-3.5 h-3.5"} />
          AI
        </button>
        <button
          onClick={onDelete}
          className="p-1.5 rounded-lg text-[var(--color-danger)] hover:bg-[var(--color-danger)]/15"
          title="Sahneyi sil"
        >
          <Trash2 className="w-4 h-4" />
        </button>
      </div>

      {hintOpen && (
        <div className="mb-3 p-3 rounded-lg bg-purple-500/5 border border-purple-500/20 flex items-center gap-2">
          <input
            type="text"
            value={hint}
            onChange={(e) => setHint(e.target.value)}
            placeholder={`Yönerge: "daha alaycı", "Aziz Yıldırım'a sataş", "Mourinho stilinde"...`}
            className="flex-1 bg-[var(--color-bg)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm focus:border-[var(--color-accent)] focus:outline-none"
            onKeyDown={(e) => { if (e.key === "Enter") regen(); }}
          />
          <button
            onClick={regen}
            disabled={regenerating}
            className="px-3 py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold disabled:opacity-50"
          >
            {regenerating ? "..." : "Üret"}
          </button>
          <button
            onClick={() => { setHint(""); setHintOpen(false); }}
            className="p-2 rounded-lg hover:bg-[var(--color-surface-2)] text-[var(--color-text-muted)]"
          >
            <XCircle className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <textarea
        value={scene.dialog}
        onChange={(e) => onChange({ dialog: e.target.value })}
        rows={2}
        placeholder="Karakterin repliği..."
        className="w-full bg-[var(--color-bg)] border border-[var(--color-border)] rounded-lg px-3 py-2 text-sm italic focus:border-[var(--color-accent)] focus:outline-none mb-3"
      />

      <div className="grid grid-cols-3 gap-2">
        <select
          value={scene.emotion || ""}
          onChange={(e) => onChange({ emotion: e.target.value || undefined })}
          className="bg-[var(--color-bg)] border border-[var(--color-border)] rounded-lg px-2 py-1.5 text-xs focus:border-[var(--color-accent)] focus:outline-none"
        >
          <option value="">— duygu —</option>
          {EMOTIONS.map((e) => (
            <option key={e} value={e}>{e}</option>
          ))}
        </select>

        <select
          value={scene.gesture || ""}
          onChange={(e) => onChange({ gesture: e.target.value || undefined })}
          className="bg-[var(--color-bg)] border border-[var(--color-border)] rounded-lg px-2 py-1.5 text-xs focus:border-[var(--color-accent)] focus:outline-none"
        >
          <option value="">— jest —</option>
          {GESTURES.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>

        <div className="flex items-center gap-1">
          <input
            type="number"
            min={1000}
            max={10000}
            step={500}
            value={scene.duration_ms}
            onChange={(e) => onChange({ duration_ms: parseInt(e.target.value, 10) || 4000 })}
            className="w-full bg-[var(--color-bg)] border border-[var(--color-border)] rounded-lg px-2 py-1.5 text-xs focus:border-[var(--color-accent)] focus:outline-none"
          />
          <span className="text-xs text-[var(--color-text-muted)]">ms</span>
        </div>
      </div>
    </div>
  );
}

// --- Senaryo notları (kullanıcı yorumu) ---
function ScenarioNotes({ scenarioId, initialNotes }: { scenarioId: number; initialNotes: string }) {
  const toast = useToast();
  const [notes, setNotes] = useState(initialNotes);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  const save = async () => {
    setSaving(true);
    try {
      await api.scenarios.update(scenarioId, { notes });
      setSavedAt(Date.now());
      setTimeout(() => setSavedAt(null), 2500);
      toast.show({ kind: "success", title: "Not kaydedildi" });
    } catch (e) {
      toast.show({ kind: "error", title: "Kaydedilemedi", detail: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const justSaved = savedAt !== null && Date.now() - savedAt < 2500;
  const dirty = notes !== initialNotes;

  return (
    <div className="p-4 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] mt-4">
      <div className="flex items-center justify-between mb-2">
        <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--color-text-muted)]">
          Notlar (özel)
        </h3>
        {dirty && (
          <span className="text-[10px] text-[var(--color-warning)] font-semibold">Kaydedilmedi</span>
        )}
      </div>
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={3}
        placeholder="Bu senaryo hakkında özel not (paylaşım fikri, A/B test sonucu, vs.)"
        className="w-full px-3 py-2 rounded-lg bg-[var(--color-bg)] border border-[var(--color-border)] text-sm focus:border-[var(--color-accent)] focus:outline-none"
      />
      <div className="flex items-center justify-end gap-2 mt-2">
        {justSaved && (
          <span className="text-xs text-[var(--color-success)] font-semibold">✓ Kaydedildi</span>
        )}
        <button
          onClick={save}
          disabled={saving || !dirty}
          className="px-3 py-1.5 rounded-lg bg-[var(--color-accent)] hover:bg-[var(--color-accent-2)] text-black text-xs font-semibold disabled:opacity-50"
        >
          {saving ? "..." : "Kaydet"}
        </button>
      </div>
    </div>
  );
}
