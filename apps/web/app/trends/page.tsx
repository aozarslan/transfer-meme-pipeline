"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { TrendingUp, Flame, Users, Shield, Tag as TagIcon, RefreshCcw, Network } from "lucide-react";
import { api, type TrendsResponse } from "@/lib/api";

type Relationships = Awaited<ReturnType<typeof api.characters.relationships>>;

const WINDOWS: Array<{ label: string; hours: number }> = [
  { label: "Son 24 sa", hours: 24 },
  { label: "Son 48 sa", hours: 48 },
  { label: "Son hafta", hours: 168 },
  { label: "Son 30 gün", hours: 720 },
];

export default function TrendsPage() {
  const [data, setData] = useState<TrendsResponse | null>(null);
  const [rel, setRel] = useState<Relationships | null>(null);
  const [loading, setLoading] = useState(true);
  const [windowHours, setWindowHours] = useState(48);

  const load = async () => {
    setLoading(true);
    try {
      const [trends, relationships] = await Promise.all([
        api.trends(windowHours),
        api.characters.relationships(12).catch(() => null),
      ]);
      setData(trends);
      if (relationships) setRel(relationships);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [windowHours]);

  const maxCharHeat = Math.max(1, ...(data?.characters || []).map((c) => c.heat));
  const maxClubHeat = Math.max(1, ...(data?.clubs || []).map((c) => c.heat));
  const maxTagHeat = Math.max(1, ...(data?.tags || []).map((c) => c.heat));

  return (
    <div>
      <header className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold mb-1 flex items-center gap-2">
            <TrendingUp className="w-7 h-7 text-[var(--color-accent)]" /> Trendler
          </h1>
          <p className="text-[var(--color-text-muted)]">
            {data ? `${data.total_news} haber tarandı • heat = adet × (1 + ort. skor / 10)` : "Veriler yükleniyor"}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center bg-[var(--color-surface)] border border-[var(--color-border)] rounded-lg p-1">
            {WINDOWS.map((w) => (
              <button
                key={w.hours}
                onClick={() => setWindowHours(w.hours)}
                className={`px-3 py-1.5 rounded text-xs font-semibold transition ${
                  windowHours === w.hours
                    ? "bg-[var(--color-accent)] text-black"
                    : "text-[var(--color-text-muted)] hover:text-[var(--color-text)]"
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>
          <button
            onClick={load}
            className="p-2.5 rounded-lg border border-[var(--color-border)] hover:bg-[var(--color-surface-2)]"
          >
            <RefreshCcw className="w-4 h-4" />
          </button>
        </div>
      </header>

      {loading && !data ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-96 rounded-2xl bg-[var(--color-surface)] animate-pulse" />
          ))}
        </div>
      ) : data ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <TrendCard icon={Shield} title="Kulüpler" color="text-[var(--color-accent)]">
            {data.clubs.length === 0 ? (
              <Empty />
            ) : data.clubs.map((c) => (
              <TrendRow
                key={c.id}
                title={c.name}
                count={c.count}
                avgScore={c.avg_score}
                heat={c.heat}
                maxHeat={maxClubHeat}
                href={`/clubs/${c.id}`}
              />
            ))}
          </TrendCard>

          <TrendCard icon={Users} title="Karakterler" color="text-purple-400">
            {data.characters.length === 0 ? (
              <Empty />
            ) : data.characters.map((c) => (
              <TrendRow
                key={c.id}
                title={c.name}
                subtitle={c.club || undefined}
                count={c.count}
                avgScore={c.avg_score}
                heat={c.heat}
                maxHeat={maxCharHeat}
              />
            ))}
          </TrendCard>

          <TrendCard icon={TagIcon} title="Etiketler" color="text-pink-400">
            {data.tags.length === 0 ? (
              <Empty />
            ) : data.tags.map((t) => (
              <TrendRow
                key={t.key}
                title={t.label}
                count={t.count}
                avgScore={t.avg_score}
                heat={t.heat}
                maxHeat={maxTagHeat}
                href={`/news?tag=${encodeURIComponent(t.key)}`}
              />
            ))}
          </TrendCard>
        </div>
      ) : null}

      {/* Karakter ilişki ağı — TÜM senaryolardan, pencere bağımsız */}
      {rel && rel.pairs.length > 0 && (
        <div className="mt-6 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <div className="flex items-center gap-2 mb-4">
            <Network className="w-5 h-5 text-emerald-400" />
            <h2 className="text-sm font-bold uppercase tracking-wider">Karakter ikilileri</h2>
            <span className="text-xs text-[var(--color-text-muted)]">
              • aynı senaryoda birlikte göründüler
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {rel.pairs.map((p, i) => (
              <div
                key={i}
                className={`flex items-center gap-3 p-3 rounded-lg ${
                  p.same_club
                    ? "bg-[var(--color-accent)]/5 border border-[var(--color-accent)]/20"
                    : "bg-[var(--color-surface-2)] border border-[var(--color-border)]"
                }`}
              >
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-semibold truncate">
                    {p.a} <span className="text-[var(--color-text-muted)] font-normal">×</span> {p.b}
                  </div>
                  <div className="text-[10px] text-[var(--color-text-muted)]">
                    {p.same_club && p.a_club ? `${p.a_club} içi` : `${p.a_club ?? "?"} ↔ ${p.b_club ?? "?"}`}
                  </div>
                </div>
                <div className="font-mono font-bold text-emerald-400 text-sm">{p.count}×</div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function TrendCard({
  icon: Icon, title, color, children,
}: {
  icon: typeof Users;
  title: string;
  color: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
      <div className="flex items-center gap-2 mb-4">
        <Icon className={`w-5 h-5 ${color}`} />
        <h2 className="text-sm font-bold uppercase tracking-wider text-[var(--color-text)]">{title}</h2>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function TrendRow({
  title, subtitle, count, avgScore, heat, maxHeat, href,
}: {
  title: string;
  subtitle?: string;
  count: number;
  avgScore: number | null;
  heat: number;
  maxHeat: number;
  href?: string;
}) {
  const pct = (heat / maxHeat) * 100;
  const Wrapper: React.FC<{ children: React.ReactNode }> = ({ children }) =>
    href ? (
      <Link href={href} className="block">{children}</Link>
    ) : (
      <div>{children}</div>
    );

  return (
    <Wrapper>
      <div className="relative p-3 rounded-lg hover:bg-[var(--color-surface-2)] transition-colors group">
        <div className="absolute left-0 top-0 bottom-0 rounded-l-lg bg-gradient-to-r from-[var(--color-accent)]/20 to-transparent pointer-events-none"
          style={{ width: `${pct}%` }}
        />
        <div className="relative flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-sm truncate group-hover:text-[var(--color-accent)]">{title}</div>
            {subtitle && (
              <div className="text-[10px] text-[var(--color-text-muted)] mt-0.5">{subtitle}</div>
            )}
          </div>
          <div className="flex items-center gap-3 text-xs shrink-0">
            <div className="text-[var(--color-text-muted)]">{count} haber</div>
            {avgScore !== null && (
              <div className="flex items-center gap-1 text-[var(--color-warning)]">
                <Flame className="w-3 h-3" /> {avgScore.toFixed(1)}
              </div>
            )}
            <div className="font-mono font-bold text-[var(--color-accent)] w-12 text-right">
              {heat.toFixed(1)}
            </div>
          </div>
        </div>
      </div>
    </Wrapper>
  );
}

function Empty() {
  return (
    <div className="text-center py-8 text-[var(--color-text-muted)] text-sm">
      Bu pencerede veri yok
    </div>
  );
}
