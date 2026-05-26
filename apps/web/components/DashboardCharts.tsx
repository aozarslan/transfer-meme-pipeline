"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { TrendingUp, BarChart3, PieChart, Users, Clock } from "lucide-react";
import { api } from "@/lib/api";

type Inflow = Awaited<ReturnType<typeof api.analytics.newsInflow>>;
type ClubDist = Awaited<ReturnType<typeof api.analytics.clubDistribution>>;
type CharUsage = Awaited<ReturnType<typeof api.analytics.characterUsage>>;
type TmplDist = Awaited<ReturnType<typeof api.analytics.scenarioTemplates>>;
type Summary = Awaited<ReturnType<typeof api.analytics.summary>>;

const TEMPLATE_LABELS: Record<string, string> = {
  breaking_news: "Breaking",
  kulup_toplantisi: "Toplantı",
  ic_ses: "İç Ses",
  taraftar_reaksiyon: "Taraftar",
  part_serisi: "Part",
  hikaye: "🎬 Hikaye",
};

export function DashboardCharts() {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [inflow, setInflow] = useState<Inflow | null>(null);
  const [clubs, setClubs] = useState<ClubDist | null>(null);
  const [chars, setChars] = useState<CharUsage | null>(null);
  const [tmpls, setTmpls] = useState<TmplDist | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [s, i, c, u, t] = await Promise.all([
          api.analytics.summary(),
          api.analytics.newsInflow(48),
          api.analytics.clubDistribution(30),
          api.analytics.characterUsage(10),
          api.analytics.scenarioTemplates(),
        ]);
        setSummary(s);
        setInflow(i);
        setClubs(c);
        setChars(u);
        setTmpls(t);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-8">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-64 rounded-2xl bg-[var(--color-surface)] animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="mt-8 space-y-6">
      {/* Summary card row */}
      {summary && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <MiniStat
            label="Son 24sa Haber"
            value={summary.news_24h}
            trend={summary.news_7d > 0 ? Math.round((summary.news_24h / summary.news_7d) * 100) : null}
            icon={<Clock className="w-4 h-4" />}
            color="text-blue-400"
          />
          <MiniStat
            label="Son 24sa Senaryo"
            value={summary.scenarios_24h}
            trend={null}
            icon={<TrendingUp className="w-4 h-4" />}
            color="text-purple-400"
          />
          <MiniStat
            label="Ort. Viral Skor"
            value={summary.avg_viral_score.toFixed(1)}
            trend={null}
            icon={<BarChart3 className="w-4 h-4" />}
            color="text-amber-400"
          />
          <MiniStat
            label="Aktif Karakter"
            value={summary.active_characters}
            trend={null}
            icon={<Users className="w-4 h-4" />}
            color="text-emerald-400"
          />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* News inflow bar chart */}
        {inflow && <NewsInflowChart data={inflow} />}

        {/* Club distribution pie */}
        {clubs && <ClubDistributionChart data={clubs} />}

        {/* Character usage horizontal bars */}
        {chars && <CharacterUsageChart data={chars} />}

        {/* Template distribution */}
        {tmpls && <TemplateDistribution data={tmpls} />}
      </div>
    </div>
  );
}

function MiniStat({
  label, value, trend, icon, color,
}: {
  label: string;
  value: string | number;
  trend: number | null;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <div className="p-3 rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)]">
      <div className="flex items-center gap-2 mb-1">
        <span className={color}>{icon}</span>
        <span className="text-[10px] uppercase tracking-wider text-[var(--color-text-muted)] font-bold">
          {label}
        </span>
      </div>
      <div className="flex items-baseline justify-between">
        <span className="text-2xl font-bold">{value}</span>
        {trend !== null && (
          <span className="text-[10px] text-[var(--color-text-muted)]">{trend}% / 7g</span>
        )}
      </div>
    </div>
  );
}

function NewsInflowChart({ data }: { data: Inflow }) {
  const max = Math.max(1, ...data.series.map((s) => s.count));
  // Son 24 saati göster (mobile-friendly)
  const visible = data.series.slice(-24);

  return (
    <Card title="Haber Akışı (saatlik)" icon={<BarChart3 className="w-4 h-4" />} color="text-blue-400">
      <div className="flex items-end gap-1 h-32 mt-2">
        {visible.map((s, i) => {
          const h = (s.count / max) * 100;
          const hour = new Date(s.hour).getHours();
          return (
            <div
              key={i}
              className="flex-1 flex flex-col items-center justify-end gap-1"
              title={`${hour}:00 — ${s.count} haber`}
            >
              <div
                className="w-full rounded-t bg-gradient-to-t from-blue-600 to-blue-400 transition-all hover:opacity-80"
                style={{ height: `${Math.max(h, 2)}%` }}
              />
              {i % 4 === 0 && (
                <span className="text-[8px] text-[var(--color-text-muted)]">{hour}</span>
              )}
            </div>
          );
        })}
      </div>
      <div className="mt-2 text-xs text-[var(--color-text-muted)]">
        Son 24 saat • Toplam {visible.reduce((a, b) => a + b.count, 0)} haber
      </div>
    </Card>
  );
}

function ClubDistributionChart({ data }: { data: ClubDist }) {
  const total = data.buckets.reduce((a, b) => a + b.count, 0);
  if (total === 0) {
    return (
      <Card title="Kulüp Dağılımı" icon={<PieChart className="w-4 h-4" />} color="text-amber-400">
        <div className="text-center text-sm text-[var(--color-text-muted)] py-8">Veri yok</div>
      </Card>
    );
  }

  // Donut chart SVG
  const R = 50;
  const CX = 100;
  const CY = 80;
  let cumulative = 0;
  const segments = data.buckets.map((b) => {
    const startAngle = (cumulative / total) * 360;
    cumulative += b.count;
    const endAngle = (cumulative / total) * 360;
    return { ...b, startAngle, endAngle };
  });

  return (
    <Card title="Kulüp Dağılımı" icon={<PieChart className="w-4 h-4" />} color="text-amber-400">
      <div className="flex items-center gap-4">
        <svg width="200" height="160" viewBox="0 0 200 160">
          {segments.map((seg, i) => {
            const pct = (seg.endAngle - seg.startAngle) / 360 * 100;
            const startRad = (seg.startAngle - 90) * Math.PI / 180;
            const endRad = (seg.endAngle - 90) * Math.PI / 180;
            const x1 = CX + R * Math.cos(startRad);
            const y1 = CY + R * Math.sin(startRad);
            const x2 = CX + R * Math.cos(endRad);
            const y2 = CY + R * Math.sin(endRad);
            const largeArc = seg.endAngle - seg.startAngle > 180 ? 1 : 0;
            return (
              <path
                key={i}
                d={`M ${CX},${CY} L ${x1},${y1} A ${R},${R} 0 ${largeArc} 1 ${x2},${y2} Z`}
                fill={seg.color}
                stroke="#0a0e1a"
                strokeWidth="2"
                opacity="0.85"
              >
                <title>{`${seg.club}: ${seg.count} (${pct.toFixed(0)}%)`}</title>
              </path>
            );
          })}
          {/* İç çember (donut effect) */}
          <circle cx={CX} cy={CY} r={20} fill="#131826" />
          <text x={CX} y={CY + 5} textAnchor="middle" fill="#fbbf24" fontSize="14" fontWeight="bold">
            {total}
          </text>
        </svg>
        <div className="flex-1 space-y-1.5">
          {segments.map((s, i) => (
            <div key={i} className="flex items-center gap-2 text-xs">
              <span className="w-3 h-3 rounded-sm" style={{ background: s.color }} />
              <span className="flex-1 truncate">{s.club}</span>
              <span className="text-[var(--color-text-muted)] font-mono">{s.count}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-2 text-[10px] text-[var(--color-text-muted)]">
        Son 30 gün • Başlık/içerikte ada göre eşleştirme
      </div>
    </Card>
  );
}

function CharacterUsageChart({ data }: { data: CharUsage }) {
  const max = Math.max(1, ...data.characters.map((c) => c.count));
  return (
    <Card title="En Çok Kullanılan Karakterler" icon={<Users className="w-4 h-4" />} color="text-emerald-400">
      <div className="space-y-2 mt-2">
        {data.characters.map((c, i) => {
          const pct = (c.count / max) * 100;
          return (
            <Link
              key={c.name}
              href={c.id ? `/characters/${c.id}` : "/assets"}
              className="block group"
            >
              <div className="flex items-center gap-2 text-xs">
                <span className="w-4 text-right text-[var(--color-text-muted)]">{i + 1}</span>
                <div className="flex-1 relative h-6 rounded bg-[var(--color-surface-2)] overflow-hidden">
                  <div
                    className={`absolute inset-y-0 left-0 ${
                      c.era === "guncel" ? "bg-emerald-500/60" :
                      c.era === "efsane" ? "bg-amber-500/60" :
                      "bg-slate-500/40"
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                  <div className="absolute inset-0 flex items-center justify-between px-2">
                    <span className="font-semibold truncate">
                      {c.name}
                      {!c.is_active && c.era && (
                        <span className="ml-1.5 text-[8px] text-[var(--color-text-muted)] uppercase">
                          {c.era}
                        </span>
                      )}
                    </span>
                    <span className="font-mono text-[var(--color-text-muted)]">{c.count}</span>
                  </div>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </Card>
  );
}

function TemplateDistribution({ data }: { data: TmplDist }) {
  const total = data.buckets.reduce((a, b) => a + b.count, 0);
  return (
    <Card title="Şablon Dağılımı" icon={<BarChart3 className="w-4 h-4" />} color="text-purple-400">
      <div className="space-y-2 mt-2">
        {data.buckets.map((b) => {
          const pct = total > 0 ? (b.count / total) * 100 : 0;
          return (
            <div key={b.template} className="flex items-center gap-3">
              <span className="text-xs font-semibold w-20 truncate">
                {TEMPLATE_LABELS[b.template] || b.template}
              </span>
              <div className="flex-1 h-5 rounded bg-[var(--color-surface-2)] overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-purple-600 to-pink-500"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="text-xs font-mono text-[var(--color-text-muted)] w-10 text-right">
                {b.count}
              </span>
            </div>
          );
        })}
      </div>
      <div className="mt-3 text-[10px] text-[var(--color-text-muted)]">
        Toplam {total} senaryo
      </div>
    </Card>
  );
}

function Card({
  title, icon, color, children,
}: {
  title: string;
  icon: React.ReactNode;
  color: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
      <div className="flex items-center gap-2 mb-2">
        <span className={color}>{icon}</span>
        <h3 className="text-sm font-bold uppercase tracking-wider">{title}</h3>
      </div>
      {children}
    </div>
  );
}
