"use client";

import { useEffect, useState } from "react";
import { Rocket, X, ArrowRight, CheckCircle2 } from "lucide-react";
import { api, type Stats } from "@/lib/api";

const DISMISS_KEY = "transferhaberleri:onboarding-dismissed";

export function OnboardingBanner({ stats }: { stats: Stats | null }) {
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const v = localStorage.getItem(DISMISS_KEY);
    setDismissed(v === "1");
  }, []);

  if (!stats || dismissed) return null;

  // Onboarding gerekli mi? (haber yok veya senaryo yok)
  const needsIngest = stats.news.total === 0;
  const needsScenario = stats.scenarios.total === 0;
  const needsRender = stats.videos.total === 0;

  if (!needsIngest && !needsScenario && !needsRender) return null;

  const steps = [
    { done: !needsIngest, label: "Haberleri çek", action: "1. Sağ üstte 'Haberleri çek' butonuna tıkla" },
    { done: !needsScenario, label: "İlk senaryo üret", action: "2. Haberler sayfasında bir habere 'Senaryo' tıkla" },
    { done: !needsRender, label: "İlk video render", action: "3. Senaryoyu onayla → 'Render et'" },
  ];

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, "1");
    setDismissed(true);
  };

  return (
    <div className="mb-6 p-5 rounded-2xl bg-gradient-to-br from-purple-600/20 via-pink-600/20 to-orange-500/20 border border-purple-500/30 relative">
      <button
        onClick={dismiss}
        className="absolute top-3 right-3 p-1.5 rounded-lg hover:bg-black/20 text-[var(--color-text-muted)]"
        title="Bir daha gösterme"
      >
        <X className="w-4 h-4" />
      </button>
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center shrink-0">
          <Rocket className="w-5 h-5 text-white" />
        </div>
        <div>
          <h2 className="font-bold text-lg">İlk videoyu üret 🚀</h2>
          <p className="text-xs text-[var(--color-text-muted)]">
            3 adımda ilk meme videon hazır
          </p>
        </div>
      </div>
      <div className="space-y-2">
        {steps.map((s, i) => (
          <div
            key={i}
            className={`flex items-center gap-3 p-3 rounded-lg ${
              s.done
                ? "bg-emerald-500/10 border border-emerald-500/30"
                : "bg-[var(--color-surface)] border border-[var(--color-border)]"
            }`}
          >
            {s.done ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
            ) : (
              <div className="w-5 h-5 rounded-full border-2 border-[var(--color-text-muted)] shrink-0" />
            )}
            <div className="flex-1">
              <div className={`text-sm font-semibold ${s.done ? "line-through text-[var(--color-text-muted)]" : ""}`}>
                {s.label}
              </div>
              {!s.done && (
                <div className="text-xs text-[var(--color-text-muted)] mt-0.5">{s.action}</div>
              )}
            </div>
            {!s.done && <ArrowRight className="w-4 h-4 text-[var(--color-text-muted)]" />}
          </div>
        ))}
      </div>
      <div className="mt-4 text-xs text-[var(--color-text-muted)]">
        İpucu: <kbd className="px-1.5 py-0.5 font-mono bg-black/20 rounded">⌘K</kbd> ile komut paletini aç,
        her yere bir tıkla git.
      </div>
    </div>
  );
}
