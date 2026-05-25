/**
 * Word-by-word animasyonlu altyazı — TikTok/Reels stili.
 *
 * Her kelime word_boundaries timing'ine göre pop-in olur: scale-up + opacity fade.
 * Aktif kelime parlar (glow + yukarı kayma). Geçmiş kelimeler söndük tonlu kalır.
 */
import { interpolate, useCurrentFrame, useVideoConfig, spring } from "remotion";
import type { WordBoundary } from "../types";

export interface AnimatedCaptionProps {
  dialog: string;
  wordBoundaries?: WordBoundary[];
  accentColor?: string;
  /** Sahne süresi (frame) — fallback timing için */
  durationFrames?: number;
}

export const AnimatedCaption: React.FC<AnimatedCaptionProps> = ({
  dialog,
  wordBoundaries,
  accentColor = "#fbbf24",
  durationFrames,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentMs = (frame / fps) * 1000;

  // Word listesi — word_boundaries varsa onları, yoksa metinden parse + eşit dağıt
  const words: { text: string; start_ms: number; duration_ms: number }[] = (() => {
    if (wordBoundaries && wordBoundaries.length > 0) {
      return wordBoundaries.map((wb) => ({
        text: wb.text,
        start_ms: wb.start_ms,
        duration_ms: wb.duration_ms,
      }));
    }
    // Fallback: metni böl, sahne süresine eşit dağıt
    const parts = dialog.split(/\s+/).filter(Boolean);
    const totalMs = durationFrames ? (durationFrames / 30) * 1000 : 4000;
    const each = totalMs / parts.length;
    return parts.map((w, i) => ({ text: w, start_ms: i * each, duration_ms: each * 0.8 }));
  })();

  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        alignItems: "center",
        gap: "12px 16px",
        maxWidth: 940,
        padding: "0 40px",
      }}
    >
      {words.map((w, i) => {
        const wordStartFrame = (w.start_ms / 1000) * fps;
        const localFrame = frame - wordStartFrame;
        const visible = localFrame >= 0;
        if (!visible) return null;

        const isActive = currentMs >= w.start_ms && currentMs < w.start_ms + w.duration_ms;
        const isPast = currentMs >= w.start_ms + w.duration_ms;

        const popProgress = spring({
          frame: Math.max(0, localFrame),
          fps,
          config: { damping: 11, stiffness: 180 },
        });
        const scale = interpolate(popProgress, [0, 1], [0.4, isActive ? 1.08 : 1.0]);
        const opacity = interpolate(localFrame, [0, 4], [0, 1], { extrapolateRight: "clamp" });
        const lift = isActive ? -8 : 0;

        // Renkler: aktif sarı + glow, geçmiş hafif soluk, gelecek yok (return null)
        const color = isActive ? accentColor : isPast ? "#e6e6e6" : "#fff";
        const stroke = isActive ? "rgba(0,0,0,0.85)" : "rgba(0,0,0,0.6)";
        const glow = isActive
          ? `0 0 14px ${accentColor}, 0 0 28px ${accentColor}80`
          : "none";

        return (
          <span
            key={i}
            style={{
              display: "inline-block",
              transform: `scale(${scale}) translateY(${lift}px)`,
              opacity,
              color,
              fontFamily: "system-ui, -apple-system, sans-serif",
              fontSize: 64,
              fontWeight: 900,
              lineHeight: 1,
              letterSpacing: 0.5,
              textShadow: glow,
              WebkitTextStroke: `3px ${stroke}`,
              filter: isActive ? "drop-shadow(0 6px 12px rgba(0,0,0,0.7))" : "drop-shadow(0 3px 6px rgba(0,0,0,0.6))",
              transition: "color 80ms linear",
            }}
          >
            {w.text}
          </span>
        );
      })}
    </div>
  );
};
