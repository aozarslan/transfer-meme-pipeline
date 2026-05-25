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
} from "lucide-react";
import { api, type Stats } from "@/lib/api";
import { StatCard } from "@/components/StatCard";

export default function DashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ingesting, setIngesting] = useState(false);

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

  useEffect(() => {
    fetchStats();
    const id = setInterval(fetchStats, 8000);
    return () => clearInterval(id);
  }, []);

  const triggerIngest = async () => {
    setIngesting(true);
    try {
      await api.news.ingest();
      setTimeout(fetchStats, 3000);
    } finally {
      setTimeout(() => setIngesting(false), 3000);
    }
  };

  return (
    <div>
      <header className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold mb-1">Dashboard</h1>
          <p className="text-[var(--color-text-muted)]">Transfer haberleri pipeline'ı — canlı durum</p>
        </div>
        <button
          onClick={triggerIngest}
          disabled={ingesting}
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[var(--color-accent)] hover:bg-[var(--color-accent-2)] text-black font-semibold text-sm disabled:opacity-60"
        >
          <RefreshCcw className={ingesting ? "w-4 h-4 spin" : "w-4 h-4"} />
          {ingesting ? "Haberler çekiliyor..." : "Haberleri çek"}
        </button>
      </header>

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

          <div className="mt-8 p-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)]">
            <h2 className="text-lg font-bold mb-2">Hızlı Başlangıç</h2>
            <ol className="text-sm text-[var(--color-text-muted)] space-y-1.5 list-decimal list-inside">
              <li>Sağ üstten <b className="text-[var(--color-text)]">Haberleri çek</b> butonuna tıkla</li>
              <li><b className="text-[var(--color-text)]">Haberler</b> sekmesinde transfer haberlerini gözden geçir, "Senaryo üret" butonuna bas</li>
              <li><b className="text-[var(--color-text)]">Senaryolar</b> sekmesinde üretilen senaryoyu incele, onayla/reddet</li>
              <li>Onaylanmış senaryoyu <b className="text-[var(--color-text)]">Render et</b>, video hazır olduğunda izle</li>
            </ol>
          </div>
        </>
      ) : null}
    </div>
  );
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
