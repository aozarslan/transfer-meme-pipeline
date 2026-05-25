"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X, Loader2 } from "lucide-react";

export type ToastKind = "success" | "error" | "info" | "loading";

export type Toast = {
  id: string;
  kind: ToastKind;
  title: string;
  detail?: string;
  duration?: number;
};

type ToastContextValue = {
  show: (t: Omit<Toast, "id">) => string;
  update: (id: string, t: Partial<Omit<Toast, "id">>) => void;
  dismiss: (id: string) => void;
};

const ToastContext = createContext<ToastContextValue | null>(null);

const ICONS: Record<ToastKind, typeof CheckCircle2> = {
  success: CheckCircle2,
  error: AlertCircle,
  info: Info,
  loading: Loader2,
};

const COLORS: Record<ToastKind, { ring: string; icon: string; bg: string }> = {
  success: { ring: "ring-emerald-500/40", icon: "text-emerald-400", bg: "from-emerald-500/15" },
  error: { ring: "ring-red-500/40", icon: "text-red-400", bg: "from-red-500/15" },
  info: { ring: "ring-sky-500/40", icon: "text-sky-400", bg: "from-sky-500/15" },
  loading: { ring: "ring-purple-500/40", icon: "text-purple-400 animate-spin", bg: "from-purple-500/15" },
};

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const show = useCallback((t: Omit<Toast, "id">) => {
    const id = Math.random().toString(36).slice(2, 9);
    setToasts((prev) => [...prev, { id, duration: 4500, ...t }]);
    return id;
  }, []);

  const update = useCallback((id: string, patch: Partial<Omit<Toast, "id">>) => {
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, ...patch } : t)));
  }, []);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    const timers = toasts
      .filter((t) => t.kind !== "loading" && t.duration && t.duration > 0)
      .map((t) =>
        window.setTimeout(() => {
          setToasts((prev) => prev.filter((x) => x.id !== t.id));
        }, t.duration)
      );
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [toasts]);

  return (
    <ToastContext.Provider value={{ show, update, dismiss }}>
      {children}
      <div className="fixed bottom-6 right-6 z-[200] flex flex-col gap-2 max-w-sm">
        {toasts.map((t) => {
          const Icon = ICONS[t.kind];
          const color = COLORS[t.kind];
          return (
            <div
              key={t.id}
              className={`relative overflow-hidden rounded-xl bg-[var(--color-surface)] border border-[var(--color-border)] ring-1 ${color.ring} shadow-2xl p-4 pr-8 animate-toast-in`}
            >
              <div className={`absolute inset-0 bg-gradient-to-r ${color.bg} to-transparent pointer-events-none`} />
              <div className="relative flex gap-3">
                <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${color.icon}`} />
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm">{t.title}</div>
                  {t.detail && (
                    <div className="text-xs text-[var(--color-text-muted)] mt-0.5">{t.detail}</div>
                  )}
                </div>
              </div>
              {t.kind !== "loading" && (
                <button
                  onClick={() => dismiss(t.id)}
                  className="absolute top-2.5 right-2.5 p-1 rounded hover:bg-[var(--color-surface-2)] opacity-60 hover:opacity-100"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    // Silent fallback when provider is missing — useful during SSR
    return {
      show: () => "",
      update: () => undefined,
      dismiss: () => undefined,
    };
  }
  return ctx;
}
