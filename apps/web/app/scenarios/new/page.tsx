"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Plus, Sparkles, Search } from "lucide-react";
import { api, type NewsItem, TEMPLATES } from "@/lib/api";

export default function NewScenarioPage() {
  const router = useRouter();
  const [news, setNews] = useState<NewsItem[]>([]);
  const [search, setSearch] = useState("");
  const [selectedNewsId, setSelectedNewsId] = useState<number | null>(null);
  const [template, setTemplate] = useState<string>("taraftar_reaksiyon");
  const [title, setTitle] = useState("");
  const [mode, setMode] = useState<"ai" | "manual">("ai");
  const [submitting, setSubmitting] = useState(false);
  const [loadingNews, setLoadingNews] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const data = await api.news.list({ limit: 50, search: search || undefined });
        setNews(data.items);
      } finally {
        setLoadingNews(false);
      }
    })();
  }, [search]);

  const submit = async () => {
    if (!selectedNewsId) {
      alert("Bir haber seç");
      return;
    }
    setSubmitting(true);
    try {
      if (mode === "ai") {
        const sc = await api.scenarios.generate(selectedNewsId, template);
        router.push(`/scenarios/${sc.id}`);
      } else {
        const sc = await api.scenarios.createManual({
          news_id: selectedNewsId,
          template,
          title: title || undefined,
          scenes: [
            {
              scene_id: 1,
              character: "Aziz Yıldırım",
              dialog: "",
              emotion: "sakin",
              duration_ms: 4000,
            },
          ],
        });
        router.push(`/scenarios/${sc.id}`);
      }
    } catch (e) {
      alert("Oluşturulamadı: " + (e as Error).message);
      setSubmitting(false);
    }
  };

  return (
    <div>
      <Link
        href="/scenarios"
        className="inline-flex items-center gap-2 text-sm text-[var(--color-text-muted)] hover:text-[var(--color-text)] mb-4"
      >
        <ArrowLeft className="w-4 h-4" /> Senaryolar
      </Link>

      <header className="mb-8">
        <h1 className="text-3xl font-bold mb-1">Yeni Senaryo</h1>
        <p className="text-[var(--color-text-muted)]">
          Bir haber seç, sonra AI ile üret veya manuel başlat.
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sol: haber seçimi */}
        <div className="lg:col-span-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-3">
            1. Haber seç
          </h2>

          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--color-text-muted)]" />
            <input
              type="text"
              placeholder="Haber ara..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-[var(--color-surface)] border border-[var(--color-border)] focus:border-[var(--color-accent)] focus:outline-none text-sm"
            />
          </div>

          <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
            {loadingNews ? (
              <div className="text-sm text-[var(--color-text-muted)] py-4">Yükleniyor...</div>
            ) : (
              news.map((n) => (
                <label
                  key={n.id}
                  className={
                    "block p-3 rounded-lg cursor-pointer border transition-colors " +
                    (selectedNewsId === n.id
                      ? "bg-[var(--color-accent)]/15 border-[var(--color-accent)]"
                      : "bg-[var(--color-surface)] border-[var(--color-border)] hover:border-[var(--color-text-muted)]")
                  }
                >
                  <input
                    type="radio"
                    name="news"
                    checked={selectedNewsId === n.id}
                    onChange={() => setSelectedNewsId(n.id)}
                    className="sr-only"
                  />
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs font-medium text-[var(--color-accent)]">{n.source}</span>
                    <span className="text-xs text-[var(--color-text-muted)]">•</span>
                    <span className="text-xs text-[var(--color-text-muted)]">{formatDate(n.fetched_at)}</span>
                  </div>
                  <div className="text-sm">{n.title}</div>
                </label>
              ))
            )}
          </div>
        </div>

        {/* Sağ: mod + şablon + submit */}
        <div className="space-y-4">
          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-3">
              2. Yöntem
            </h2>
            <div className="space-y-2">
              <label
                className={
                  "block p-3 rounded-lg cursor-pointer border transition-colors " +
                  (mode === "ai"
                    ? "bg-[var(--color-accent)]/15 border-[var(--color-accent)]"
                    : "bg-[var(--color-surface)] border-[var(--color-border)] hover:border-[var(--color-text-muted)]")
                }
              >
                <input type="radio" name="mode" checked={mode === "ai"} onChange={() => setMode("ai")} className="sr-only" />
                <div className="flex items-center gap-2 font-semibold text-sm mb-1">
                  <Sparkles className="w-4 h-4" /> AI ile üret
                </div>
                <div className="text-xs text-[var(--color-text-muted)]">
                  gpt-4o'dan otomatik senaryo. Sonra düzenleyebilirsin.
                </div>
              </label>
              <label
                className={
                  "block p-3 rounded-lg cursor-pointer border transition-colors " +
                  (mode === "manual"
                    ? "bg-[var(--color-accent)]/15 border-[var(--color-accent)]"
                    : "bg-[var(--color-surface)] border-[var(--color-border)] hover:border-[var(--color-text-muted)]")
                }
              >
                <input type="radio" name="mode" checked={mode === "manual"} onChange={() => setMode("manual")} className="sr-only" />
                <div className="flex items-center gap-2 font-semibold text-sm mb-1">
                  <Plus className="w-4 h-4" /> Manuel başlat
                </div>
                <div className="text-xs text-[var(--color-text-muted)]">
                  Boş tek sahneyle başla, sahneleri kendin yaz.
                </div>
              </label>
            </div>
          </div>

          <div>
            <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-3">
              3. Şablon
            </h2>
            <select
              value={template}
              onChange={(e) => setTemplate(e.target.value)}
              className="w-full bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg px-3 py-2.5 text-sm focus:border-[var(--color-accent)] focus:outline-none"
            >
              {TEMPLATES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>

          {mode === "manual" && (
            <div>
              <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-3">
                4. Başlık (opsiyonel)
              </h2>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="örn: Salah Fırtınası"
                className="w-full bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg px-3 py-2.5 text-sm focus:border-[var(--color-accent)] focus:outline-none"
              />
            </div>
          )}

          <button
            onClick={submit}
            disabled={!selectedNewsId || submitting}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[var(--color-accent)] hover:bg-[var(--color-accent-2)] text-black font-semibold text-sm disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {submitting ? (
              <>
                <Sparkles className="w-4 h-4 spin" /> {mode === "ai" ? "Üretiliyor..." : "Oluşturuluyor..."}
              </>
            ) : (
              <>
                {mode === "ai" ? <Sparkles className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                {mode === "ai" ? "AI ile üret" : "Boş senaryo oluştur"}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function formatDate(iso: string): string {
  if (!iso) return "?";
  const d = new Date(iso);
  return d.toLocaleDateString("tr-TR", { day: "2-digit", month: "short" });
}
