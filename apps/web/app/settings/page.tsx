"use client";

import { useEffect, useState } from "react";
import { Settings as SettingsIcon, Check, X, Save, Activity, AlertTriangle, RefreshCcw } from "lucide-react";
import { api } from "@/lib/api";

type Settings = {
  environment: string;
  humor_level: number;
  openai_model: string;
  openai_model_fallback: string;
  has_openai: boolean;
  has_anthropic: boolean;
  has_elevenlabs: boolean;
  has_flux: boolean;
  has_twitter: boolean;
  elevenlabs_model: string;
  log_level: string;
};

type Health = Awaited<ReturnType<typeof api.health>>;

export default function SettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [humor, setHumor] = useState(7);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [healthLoading, setHealthLoading] = useState(false);

  const load = async () => {
    try {
      const s = await api.settings.get();
      setSettings(s);
      setHumor(s.humor_level);
    } finally {
      setLoading(false);
    }
  };

  const loadHealth = async () => {
    setHealthLoading(true);
    try {
      setHealth(await api.health());
    } catch {/* ignore */}
    finally {
      setHealthLoading(false);
    }
  };

  useEffect(() => {
    load();
    loadHealth();
    const t = setInterval(loadHealth, 30000);
    return () => clearInterval(t);
  }, []);

  const save = async () => {
    setSaving(true);
    try {
      await api.settings.update({ humor_level: humor });
      setSavedAt(Date.now());
      setTimeout(() => setSavedAt(null), 3000);
      await load();
    } finally {
      setSaving(false);
    }
  };

  if (loading || !settings) {
    return <div className="text-[var(--color-text-muted)]">Yükleniyor...</div>;
  }

  const justSaved = savedAt !== null && Date.now() - savedAt < 3000;

  return (
    <div>
      <header className="mb-6">
        <div className="flex items-center gap-3 mb-1">
          <SettingsIcon className="w-7 h-7 text-[var(--color-accent)]" />
          <h1 className="text-3xl font-bold">Ayarlar</h1>
        </div>
        <p className="text-[var(--color-text-muted)]">Sistem ayarları ve sağlayıcı durumu</p>
      </header>

      {/* Health panel */}
      {health && (
        <div className={`mb-6 p-5 rounded-xl border ${
          health.overall === "ok" ? "bg-[var(--color-success)]/10 border-[var(--color-success)]/30" :
          health.overall === "warning" ? "bg-[var(--color-warning)]/10 border-[var(--color-warning)]/30" :
          "bg-[var(--color-danger)]/10 border-[var(--color-danger)]/30"
        }`}>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              {health.overall === "ok" ? (
                <Activity className="w-5 h-5 text-[var(--color-success)]" />
              ) : (
                <AlertTriangle className={`w-5 h-5 ${health.overall === "warning" ? "text-[var(--color-warning)]" : "text-[var(--color-danger)]"}`} />
              )}
              <h2 className="text-sm font-bold uppercase tracking-wider">
                Sistem Durumu —{" "}
                <span className={
                  health.overall === "ok" ? "text-[var(--color-success)]" :
                  health.overall === "warning" ? "text-[var(--color-warning)]" :
                  "text-[var(--color-danger)]"
                }>
                  {health.overall === "ok" ? "tüm sistemler çalışıyor" :
                   health.overall === "warning" ? `${health.warnings} uyarı` :
                   `${health.errors} kritik hata`}
                </span>
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-[var(--color-text-muted)]">
                uptime {Math.floor(health.uptime_s / 60)} dk
              </span>
              <button
                onClick={loadHealth}
                disabled={healthLoading}
                className="p-1.5 rounded-lg hover:bg-[var(--color-surface-2)]"
              >
                <RefreshCcw className={healthLoading ? "w-3.5 h-3.5 spin" : "w-3.5 h-3.5"} />
              </button>
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
            {health.checks.map((c) => (
              <div key={c.name} className="flex items-center gap-2 p-2 rounded-lg bg-[var(--color-surface)]/50">
                <div className={`w-2 h-2 rounded-full ${
                  c.status === "ok" ? "bg-[var(--color-success)]" :
                  c.status === "warning" ? "bg-[var(--color-warning)]" :
                  "bg-[var(--color-danger)]"
                } ${c.status === "ok" ? "pulse-dot" : ""}`} />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-xs">{c.name}</div>
                  <div className="text-[10px] text-[var(--color-text-muted)] truncate" title={c.detail}>{c.detail}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Mizah seviyesi */}
        <div className="p-5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)]">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-3">
            Senaryo Üretimi
          </h2>
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-semibold">Mizah seviyesi (1-10)</label>
              <span className="font-mono text-[var(--color-accent)] text-lg font-bold">{humor}/10</span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              step={1}
              value={humor}
              onChange={(e) => setHumor(parseInt(e.target.value, 10))}
              className="w-full accent-[var(--color-accent)]"
            />
            <div className="flex justify-between text-xs text-[var(--color-text-muted)] mt-1">
              <span>1 sade</span>
              <span>5 dengeli</span>
              <span>10 absurd</span>
            </div>
            <div className="text-xs text-[var(--color-text-muted)] mt-2">
              {humor <= 3 && "Düşük: net haber üslubu, az espri"}
              {humor === 4 || humor === 5 ? "Orta: yumuşak ironi, dengeli ton" : ""}
              {humor === 6 || humor === 7 ? "İdeal: keskin punchline, mahalle ağzı, abartı" : ""}
              {humor >= 8 && "Yüksek: agresif abartı, absurd, dramatize"}
            </div>
          </div>
          <button
            onClick={save}
            disabled={saving || humor === settings.humor_level}
            className={
              "w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg font-semibold text-sm disabled:opacity-50 " +
              (justSaved
                ? "bg-[var(--color-success)] text-white"
                : "bg-[var(--color-accent)] hover:bg-[var(--color-accent-2)] text-black")
            }
          >
            {justSaved ? (
              <><Check className="w-4 h-4" /> Kaydedildi ✓</>
            ) : saving ? (
              <><Save className="w-4 h-4 spin" /> Kaydediliyor...</>
            ) : (
              <><Save className="w-4 h-4" /> Kaydet</>
            )}
          </button>
          <div className="text-[10px] text-[var(--color-text-muted)] mt-2">
            * Bu ayar in-memory — server restart'ta .env değeri (7) geri yüklenir.
          </div>
        </div>

        {/* LLM modeller */}
        <div className="p-5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)]">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-3">
            LLM Modeller
          </h2>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between py-2 border-b border-[var(--color-border)]">
              <span>Senaryo modeli</span>
              <span className="font-mono text-[var(--color-accent)]">{settings.openai_model}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-[var(--color-border)]">
              <span>Fallback (scoring)</span>
              <span className="font-mono text-[var(--color-accent)]">{settings.openai_model_fallback}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-[var(--color-border)]">
              <span>ElevenLabs modeli</span>
              <span className="font-mono text-[var(--color-text-muted)]">{settings.elevenlabs_model}</span>
            </div>
            <div className="flex justify-between py-2">
              <span>Ortam</span>
              <span className="font-mono">{settings.environment}</span>
            </div>
          </div>
        </div>

        {/* Provider durumu */}
        <div className="p-5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] lg:col-span-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-3">
            Sağlayıcı Durumu
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            <ProviderBadge name="OpenAI" enabled={settings.has_openai} description="GPT-4o + DALL-E + Vision" />
            <ProviderBadge name="Anthropic" enabled={settings.has_anthropic} description="Claude (placeholder)" />
            <ProviderBadge name="ElevenLabs" enabled={settings.has_elevenlabs} description="Premium TTS" />
            <ProviderBadge name="Flux" enabled={settings.has_flux} description="Image gen alt" />
            <ProviderBadge name="Twitter" enabled={settings.has_twitter} description="API/Apify" />
          </div>
          <div className="text-xs text-[var(--color-text-muted)] mt-4">
            Sağlayıcı eklemek için <code>.env</code> dosyasındaki ilgili key'i doldur ve server'ı restart et.
          </div>
        </div>

        {/* Hızlı linkler */}
        <div className="p-5 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] lg:col-span-2">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-3">
            Dokümantasyon
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            <a href="http://localhost:8000/docs" target="_blank" rel="noopener" className="block p-3 rounded-lg bg-[var(--color-surface-2)] hover:bg-[var(--color-border)] text-sm">
              <div className="font-semibold">API Docs</div>
              <div className="text-xs text-[var(--color-text-muted)]">Swagger UI</div>
            </a>
            <a href="https://github.com/aozarslan/transferhaberleri" target="_blank" rel="noopener" className="block p-3 rounded-lg bg-[var(--color-surface-2)] hover:bg-[var(--color-border)] text-sm">
              <div className="font-semibold">GitHub</div>
              <div className="text-xs text-[var(--color-text-muted)]">Repo + commitler</div>
            </a>
            <a href="https://platform.openai.com/usage" target="_blank" rel="noopener" className="block p-3 rounded-lg bg-[var(--color-surface-2)] hover:bg-[var(--color-border)] text-sm">
              <div className="font-semibold">OpenAI Usage</div>
              <div className="text-xs text-[var(--color-text-muted)]">Maliyet takibi</div>
            </a>
            <a href="https://elevenlabs.io" target="_blank" rel="noopener" className="block p-3 rounded-lg bg-[var(--color-surface-2)] hover:bg-[var(--color-border)] text-sm">
              <div className="font-semibold">ElevenLabs</div>
              <div className="text-xs text-[var(--color-text-muted)]">Voice cloning</div>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProviderBadge({ name, enabled, description }: { name: string; enabled: boolean; description: string }) {
  return (
    <div className={
      "p-3 rounded-lg border " +
      (enabled
        ? "bg-[var(--color-success)]/15 border-[var(--color-success)]/40"
        : "bg-[var(--color-surface-2)] border-[var(--color-border)]")
    }>
      <div className="flex items-center justify-between mb-1">
        <span className="font-semibold text-sm">{name}</span>
        {enabled ? (
          <Check className="w-4 h-4 text-[var(--color-success)]" />
        ) : (
          <X className="w-4 h-4 text-[var(--color-text-muted)]" />
        )}
      </div>
      <div className="text-[10px] text-[var(--color-text-muted)]">{description}</div>
    </div>
  );
}
