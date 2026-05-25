import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

/**
 * İlk ~2.5 saniyede video'nun üzerine gelen dikkat çekici banner.
 *
 *  Görünüm:
 *  ┌──────────────────────┐
 *  │  🔴 SON DAKİKA        │ ← Üst banner (kırmızı, animasyonlu pulse)
 *  ├──────────────────────┤
 *  │   BÜYÜK BAŞLIK       │ ← Spring scale-in
 *  │   Tek satırda 2-3    │
 *  │   satırlık metin     │
 *  └──────────────────────┘
 *
 *  fadeIn: 0-8 frame
 *  hold:   8-60 frame
 *  fadeOut: 60-75 frame (toplam ~2.5s @ 30fps)
 */

export interface HookBannerProps {
  text: string;
  /** "SON DAKİKA" / "ŞOK GELİŞME" / "RESMİ" gibi etiket */
  label?: string;
  /** Kulüp ana rengi (banner aksanı için) */
  accentColor?: string;
}

export const HookBanner: React.FC<HookBannerProps> = ({ text, label = "SON DAKİKA", accentColor = "#FF2222" }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Banner toplam süresi: 75 frame (~2.5s)
  if (frame > 75) return null;

  // Fade in/out
  const opacity = interpolate(frame, [0, 8, 60, 75], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  // Başlık spring scale
  const scaleProgress = spring({
    frame,
    fps,
    config: { damping: 12, stiffness: 120 },
  });
  const scale = interpolate(scaleProgress, [0, 1], [0.6, 1]);

  // Üst banner pulse (kırmızı yanıp sönme efekti)
  const pulseAlpha = 0.85 + 0.15 * Math.sin(frame * 0.5);

  return (
    <AbsoluteFill
      style={{
        opacity,
        justifyContent: "flex-start",
        alignItems: "center",
        paddingTop: 220,
      }}
    >
      {/* Üst kırmızı banner */}
      <div
        style={{
          background: accentColor,
          opacity: pulseAlpha,
          color: "#fff",
          fontFamily: "system-ui, -apple-system, sans-serif",
          fontSize: 64,
          fontWeight: 900,
          padding: "18px 48px",
          borderRadius: 12,
          letterSpacing: 4,
          textShadow: "0 4px 12px rgba(0,0,0,0.5)",
          boxShadow: "0 12px 30px rgba(0,0,0,0.6)",
          marginBottom: 32,
          transform: `scale(${interpolate(scaleProgress, [0, 1], [0.85, 1])})`,
        }}
      >
        🔴 {label}
      </div>

      {/* Büyük başlık */}
      <div
        style={{
          background: "rgba(0,0,0,0.85)",
          color: "#fff",
          fontFamily: "system-ui, -apple-system, sans-serif",
          fontSize: 72,
          fontWeight: 900,
          lineHeight: 1.15,
          textAlign: "center",
          padding: "36px 56px",
          borderRadius: 24,
          maxWidth: 940,
          textShadow: "0 4px 12px rgba(0,0,0,0.8)",
          boxShadow: "0 20px 60px rgba(0,0,0,0.7)",
          transform: `scale(${scale})`,
          borderTop: `8px solid ${accentColor}`,
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
};
