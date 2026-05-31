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
  /** Bu sahne punchline mi — emphasized rendering */
  emphasized?: boolean;
  /** Boyut override (default 64, emphasized 84) */
  baseFontSize?: number;
}

export const AnimatedCaption: React.FC<AnimatedCaptionProps> = ({
  dialog,
  wordBoundaries,
  accentColor = "#fbbf24",
  durationFrames,
  emphasized = false,
  baseFontSize,
}) => {
  // TikTok stili — daha büyük font, kalın stroke
  const fontSize = baseFontSize || (emphasized ? 88 : 72);
  const activeBoost = emphasized ? 1.15 : 1.08;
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
        // TikTok stili — aktif kelime daha agresif pop
        const scale = interpolate(popProgress, [0, 1], [0.4, isActive ? activeBoost * 1.15 : 1.0]);
        const opacity = interpolate(localFrame, [0, 4], [0, 1], { extrapolateRight: "clamp" });
        const lift = isActive ? (emphasized ? -24 : -12) : 0;

        // Renkler: aktif sarı + glow, geçmiş hafif soluk, gelecek yok
        const color = isActive ? accentColor : isPast ? "#e6e6e6" : "#fff";
        const stroke = isActive ? "rgba(0,0,0,0.85)" : "rgba(0,0,0,0.6)";
        const glow = isActive
          ? emphasized
            ? `0 0 20px ${accentColor}, 0 0 40px ${accentColor}, 0 0 60px ${accentColor}80`
            : `0 0 14px ${accentColor}, 0 0 28px ${accentColor}80`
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
              fontSize,
              fontWeight: 900,
              lineHeight: 1,
              letterSpacing: 0.5,
              textShadow: glow,
              WebkitTextStroke: `${emphasized ? 5 : 4}px ${stroke}`,
              filter: isActive ? "drop-shadow(0 8px 16px rgba(0,0,0,0.8))" : "drop-shadow(0 4px 8px rgba(0,0,0,0.7))",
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
