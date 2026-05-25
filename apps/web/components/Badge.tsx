import clsx from "clsx";

const TONES: Record<string, string> = {
  default: "bg-[var(--color-surface-2)] text-[var(--color-text-muted)] border-[var(--color-border)]",
  draft: "bg-[var(--color-text-muted)]/15 text-[var(--color-text-muted)] border-[var(--color-text-muted)]/30",
  approved: "bg-[var(--color-success)]/15 text-[var(--color-success)] border-[var(--color-success)]/30",
  rejected: "bg-[var(--color-danger)]/15 text-[var(--color-danger)] border-[var(--color-danger)]/30",
  produced: "bg-[var(--color-accent)]/15 text-[var(--color-accent)] border-[var(--color-accent)]/30",
  pending: "bg-[var(--color-warning)]/15 text-[var(--color-warning)] border-[var(--color-warning)]/30",
};

export function Badge({ children, tone = "default" }: { children: React.ReactNode; tone?: string }) {
  return (
    <span className={clsx(
      "inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium border",
      TONES[tone] || TONES.default
    )}>
      {children}
    </span>
  );
}
