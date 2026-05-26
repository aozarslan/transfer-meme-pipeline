"use client";

import { useEffect, useState } from "react";
import {
  Newspaper,
  Clapperboard,
  FileVideo,
  Users,
  Trophy,
  Rss,
  RefreshCcw,
  Zap,
  Activity,
} from "lucide-react";
import Link from "next/link";
import { api, type Stats } from "@/lib/api";
import { StatCard } from "@/components/StatCard";
import { useToast } from "@/components/Toast";
import { DashboardCharts } from "@/components/DashboardCharts";
import { OnboardingBanner } from "@/components/Onboarding";

type Activity = { type: string; timestamp: string; title: string; extra: string; link: string; icon: string };
type AutoStatus = { running: boolean; stage: string | null; ingested: number; scored: number; generated: number; errors: string[] };

export default function DashboardPage() {
  const toast = useToast();
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ingesting, setIngesting] = useState(false);
  const [autoPipeline, setAutoPipeline] = useState<AutoStatus | null>(null);
  const [activity, setActivity] = useState<Activity[]>([]);

  const fetchStats = async () => {
    try {
      setError(null);
      const data = await api.stats();
      setStats(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Stats okunamadı");
    } finally {
      setLoading(false);
    }
  };

  const fetchActivity = async () => {
    try {
      setActivity(await api.activity());
    } catch {/* ignore */}
  };

  const fetchAutoStatus = async () => {
    try {
      setAutoPipeline(await api.autoPipeline.status());
    } catch {/* ignore */}
  };

  useEffect(() => {
    fetchStats();
    fetchActivity();
    fetchAutoStatus();
    const id = setInterval(() => {
      fetchStats();
      fetchActivity();
      fetchAutoStatus();
    }, 8000);
    return () => clearInterval(id);
  }, []);

  const triggerIngest = async () => {
    setIngesting(true);
    const tid = toast.show({ kind: "loading", title: "Haberler çekiliyor...", detail: "RSS + HTML scraper kaynakları" });
    try {
      await api.news.ingest();
      toast.dismiss(tid);
      toast.show({
        kind: "success",
        title: "Çekme başladı",
        detail: "Birkaç saniye içinde aktivite akışında görünür",
      });
      setTimeout(fetchStats, 2500);
      setTimeout(fetchActivity, 3000);
    } catch (e) {
      toast.dismiss(tid);
      toast.show({ kind: "error", title: "Çekme başarısız", detail: (e as Error).message });
    } finally {
      setTimeout(() => setIngesting(false), 3000);
    }
  };

  const triggerAutoPipeline = async () => {
    const tid = toast.show({ kind: "loading", title: "Otomatik üretim başlatılıyor..." });
    try {
      await api.autoPipeline.start({ score_limit: 15, min_score: 7, max_scenarios: 5 });
      toast.dismiss(tid);
      toast.show({ kind: "info", title: "Pipeline başladı", detail: "Çek → skorla → üret. Üst panel canlı güncellenir." });
      setTimeout(fetchAutoStatus, 1500);
    } catch (e) {
      toast.dismiss(tid);
      toast.show({ kind: "error", title: "Pipeline başlatılamadı", detail: (e as Error).message });
    }
  };

  return (
    <div>
      <header className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold mb-1">Dashboard</h1>
          <p className="text-[var(--color-text-muted)]">Transfer haberleri pipeline'ı — canlı durum</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={triggerAutoPipeline}
            disabled={autoPipeline?.running}
            title="Çek → Skorla → Senaryo üret — hepsi otomatik"
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-gradient-to-r from-purple-600 to-pink-600 hover:opacity-90 text-white font-semibold text-sm disabled:opacity-60"
          >
            <Zap className={autoPipeline?.running ? "w-4 h-4 spin" : "w-4 h-4"} />
            {autoPipeline?.running ? `Otomatik (${autoPipeline.stage})...` : "Otomatik Üret 🚀"}
          </button>
          <button
            onClick={triggerIngest}
            disabled={ingesting}
            className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--color-accent)] hover:bg-[var(--color-accent-2)] text-black font-semibold text-sm disabled:opacity-60"
          >
            <RefreshCcw className={ingesting ? "w-4 h-4 spin" : "w-4 h-4"} />
            {ingesting ? "Çekiliyor..." : "Haberleri çek"}
          </button>
        </div>
      </header>

      {/* Auto pipeline progress */}
      {autoPipeline?.running && (
        <div className="mb-6 p-4 rounded-xl bg-gradient-to-r from-purple-600/15 to-pink-600/15 border border-purple-500/30">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 font-semibold text-purple-300">
              <Zap className="w-4 h-4 spin" />
              Otomatik üretim: <span className="capitalize">{autoPipeline.stage}</span>
            </div>
            <span className="text-sm text-[var(--color-text-muted)]">
              {autoPipeline.ingested} yeni haber • {autoPipeline.scored} skor • {autoPipeline.generated} senaryo
            </span>
          </div>
        </div>
      )}
      {autoPipeline && !autoPipeline.running && autoPipeline.stage === "done" && (autoPipeline.generated > 0) && (
        <div className="mb-6 p-4 rounded-xl bg-[var(--color-success)]/10 border border-[var(--color-success)]/30 text-[var(--color-success)] text-sm font-semibold">
          ✓ Otomatik üretim tamam: {autoPipeline.ingested} haber çekildi, {autoPipeline.scored} skorlandı, {autoPipeline.generated} senaryo üretildi
        </div>
      )}

      {/* Onboarding banner — sadece ilk kullanıcıya */}
      <OnboardingBanner stats={stats} />

      {error && (
        <div className="mb-6 p-4 rounded-lg bg-[var(--color-danger)]/10 border border-[var(--color-danger)]/30 text-[var(--color-danger)]">
          ⚠ {error}
          <div className="text-xs mt-1 opacity-75">
            FastAPI çalışıyor mu kontrol et: <code>uvicorn apps.api.main:app --reload --port 8000</code>
          </div>
        </div>
      )}

      {loading && !stats ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-32 rounded-2xl bg-[var(--color-surface)] animate-pulse" />
          ))}
        </div>
      ) : stats ? (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            <StatCard
              label="Toplam Haber"
              value={stats.news.total}
              sub={`${stats.news.pending} bekleyen`}
              icon={Newspaper}
              color="default"
            />
            <StatCard
              label="Senaryolar"
              value={stats.scenarios.total}
              sub={`${stats.scenarios.draft} taslak • ${stats.scenarios.approved} onaylı`}
              icon={Clapperboard}
              color="accent"
            />
            <StatCard
              label="Üretilen Video"
              value={stats.videos.total}
              sub="data/output altında"
              icon={FileVideo}
              color="success"
            />
            <StatCard
              label="Karakter / Kulüp"
              value={`${stats.characters}/${stats.clubs}`}
              sub={`${stats.sources} haber kaynağı`}
              icon={Users}
              color="warning"
            />
          </div>

          {/* Pipeline durumu */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <PipelineCard
              icon={Rss}
              title="1. Haber Çekme"
              status={stats.news.total > 0 ? "active" : "idle"}
              detail={`${stats.sources} kaynak aktif • ${stats.news.pending} işlenmemiş haber`}
            />
            <PipelineCard
              icon={Clapperboard}
              title="2. Senaryo Üretimi"
              status={stats.scenarios.draft > 0 ? "active" : "idle"}
              detail={`${stats.scenarios.draft} taslak onay bekliyor`}
            />
            <PipelineCard
              icon={Trophy}
              title="3. Video Render"
              status={stats.scenarios.approved > 0 ? "active" : "idle"}
              detail={`${stats.scenarios.approved} onaylı senaryo • ${stats.videos.total} render`}
            />
          </div>

          {/* Recent activity */}
          <div className="mt-8 p-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--color-text-muted)] mb-3 flex items-center gap-2">
              <Activity className="w-4 h-4" /> Son Aktivite
            </h2>
            {activity.length === 0 ? (
              <div className="text-sm text-[var(--color-text-muted)]">Henüz aktivite yok.</div>
            ) : (
              <div className="space-y-2">
                {activity.slice(0, 10).map((a, i) => (
                  <Link
                    key={i}
                    href={a.link}
                    className="flex items-center gap-3 p-2.5 rounded-lg hover:bg-[var(--color-surface-2)] transition-colors group"
                  >
                    <div className="text-xs px-2 py-0.5 rounded font-semibold uppercase shrink-0 w-20 text-center" style={{
                      background: a.type === "scenario" ? "var(--color-accent)" : "var(--color-surface-2)",
                      color: a.type === "scenario" ? "#000" : "var(--color-text-muted)",
                    }}>
                      {a.type === "scenario" ? "Senaryo" : "Haber"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm truncate group-hover:text-[var(--color-text)]">
                        {a.title}
                      </div>
                      <div className="text-[10px] text-[var(--color-text-muted)]">
                        {a.extra} • {formatRelative(a.timestamp)}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Analytics charts */}
          <DashboardCharts />
        </>
      ) : null}
    </div>
  );
}

function formatRelative(iso: string): string {
  if (!iso) return "?";
  const date = new Date(iso);
  const diff = Date.now() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "az önce";
  if (minutes < 60) return `${minutes} dk önce`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} sa önce`;
  const days = Math.floor(hours / 24);
  return `${days} gün önce`;
}

function PipelineCard({
  icon: Icon, title, status, detail,
}: {
  icon: typeof Newspaper;
  title: string;
  status: "active" | "idle";
  detail: string;
}) {
  return (
    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
      <div className="flex items-center gap-3 mb-3">
        <Icon className="w-5 h-5 text-[var(--color-accent)]" />
        <h3 className="font-bold">{title}</h3>
        <div className="ml-auto flex items-center gap-1.5 text-xs">
          <span className={status === "active" ? "w-2 h-2 bg-[var(--color-success)] rounded-full pulse-dot" : "w-2 h-2 bg-[var(--color-text-muted)] rounded-full"} />
          <span className="text-[var(--color-text-muted)]">{status === "active" ? "aktif" : "bekleme"}</span>
        </div>
      </div>
      <p className="text-sm text-[var(--color-text-muted)]">{detail}</p>
    </div>
  );
}
