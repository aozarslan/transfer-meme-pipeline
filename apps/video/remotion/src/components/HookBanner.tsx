/**
 * Sinematik açılış banner — camera shake + lens flare + 3D scale-in.
 */
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

export interface HookBannerProps {
  text: string;
  label?: string;
  accentColor?: string;
}

export const HookBanner: React.FC<HookBannerProps> = ({
  text,
  label = "SON DAKİKA",
  accentColor = "#FF2222",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  if (frame > 75) return null;

  const opacity = interpolate(frame, [0, 8, 60, 75], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const scaleProgress = spring({
    frame,
    fps,
    config: { damping: 9, stiffness: 140 },
  });
  const scale = interpolate(scaleProgress, [0, 1], [0.4, 1]);

  // Camera shake (ilk 12 frame, sönerek)
  const shakeAmp = Math.max(0, 18 - frame * 1.5);
  const shakeX = Math.sin(frame * 1.7) * shakeAmp;
  const shakeY = Math.cos(frame * 2.1) * (shakeAmp * 0.6);

  const pulseAlpha = 0.85 + 0.15 * Math.sin(frame * 0.5);

  return (
    <AbsoluteFill
      style={{
        opacity,
        justifyContent: "flex-start",
        alignItems: "center",
        paddingTop: 200,
        transform: `translate(${shakeX}px, ${shakeY}px)`,
      }}
    >
      {/* Lens flare arkasında */}
      <div style={{
        position: "absolute",
        top: 180,
        left: "50%",
        width: 600,
        height: 600,
        background: `radial-gradient(circle, ${accentColor}55 0%, transparent 60%)`,
        transform: `translate(-50%, -30%) scale(${scale})`,
        filter: "blur(10px)",
        pointerEvents: "none",
      }} />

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
          boxShadow: `0 12px 30px rgba(0,0,0,0.7), 0 0 60px ${accentColor}88`,
          marginBottom: 32,
          transform: `scale(${interpolate(scaleProgress, [0, 1], [0.7, 1])})`,
        }}
      >
        🔴 {label}
      </div>

      {/* Büyük başlık */}
      <div
        style={{
          background: "rgba(0,0,0,0.9)",
          color: "#fff",
          fontFamily: "system-ui, -apple-system, sans-serif",
          fontSize: 76,
          fontWeight: 900,
          lineHeight: 1.12,
          textAlign: "center",
          padding: "40px 60px",
          borderRadius: 28,
          maxWidth: 960,
          textShadow: "0 4px 12px rgba(0,0,0,0.8)",
          boxShadow: `0 24px 70px rgba(0,0,0,0.8), 0 0 80px ${accentColor}44`,
          transform: `scale(${scale})`,
          borderTop: `10px solid ${accentColor}`,
          borderBottom: `4px solid ${accentColor}88`,
        }}
      >
        {text}
      </div>
    </AbsoluteFill>
  );
};
