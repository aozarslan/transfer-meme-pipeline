import type { LucideIcon } from "lucide-react";
import clsx from "clsx";

export function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  color = "default",
}: {
  label: string;
  value: number | string;
  sub?: string;
  icon: LucideIcon;
  color?: "default" | "warning" | "success" | "accent";
}) {
  const colors = {
    default: "from-[var(--color-surface-2)] to-[var(--color-surface)] border-[var(--color-border)]",
    warning: "from-[var(--color-warning)]/10 to-[var(--color-surface)] border-[var(--color-warning)]/30",
    success: "from-[var(--color-success)]/10 to-[var(--color-surface)] border-[var(--color-success)]/30",
    accent: "from-[var(--color-accent)]/10 to-[var(--color-surface)] border-[var(--color-accent)]/30",
  };
  const iconColors = {
    default: "text-[var(--color-text-muted)]",
    warning: "text-[var(--color-warning)]",
    success: "text-[var(--color-success)]",
    accent: "text-[var(--color-accent)]",
  };
  return (
    <div className={clsx("rounded-2xl border bg-gradient-to-br p-5 transition-transform hover:scale-[1.02]", colors[color])}>
      <div className="flex items-start justify-between mb-3">
        <span className="text-xs text-[var(--color-text-muted)] uppercase tracking-wider font-semibold">{label}</span>
        <Icon className={clsx("w-5 h-5", iconColors[color])} />
      </div>
      <div className="text-3xl font-bold">{value}</div>
      {sub && <div className="text-xs text-[var(--color-text-muted)] mt-1">{sub}</div>}
    </div>
  );
}
