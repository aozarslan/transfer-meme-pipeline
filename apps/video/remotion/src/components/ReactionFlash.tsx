/**
 * Reveal/reaction flash — twist sahnesinde "AHA!" anı.
 *
 * Sahnenin belirli bir noktasında (default %60):
 *   - Ekran kısaca beyaz parlar (8 frame)
 *   - "?!" punctuation comic burst
 *   - "WHAT?!" comic-book text shadow (1 sn)
 *   - Kamera çarpıcı bir zoom-in
 *
 * Twist scene_type ile auto-tetiklenir.
 */
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";

type Props = {
  /** Tetikleme noktası — sahne içinde frame */
  triggerFrame?: number;
  /** Twist mı (kırmızı arka) yoksa surprise mi (sarı) */
  variant?: "twist" | "surprise" | "shock";
};

export const ReactionFlash: React.FC<Props> = ({ triggerFrame = 0, variant = "twist" }) => {
  const frame = useCurrentFrame();
  const localFrame = frame - triggerFrame;

  // Reaction sadece tetikleme sonrası 18 frame görünür (daha kısa, daha şık)
  if (localFrame < 0 || localFrame > 18) return null;

  // Flash phase çok hafif — ekranı kaplama
  const flashOpacity = interpolate(localFrame, [0, 2, 6], [0, 0.25, 0], { extrapolateRight: "clamp" });
  // Comic text scale (entry pop)
  const textScale = interpolate(localFrame, [0, 6, 12, 18], [0, 1.2, 1.0, 1.0], { extrapolateRight: "clamp" });
  const textOpacity = interpolate(localFrame, [0, 4, 14, 18], [0, 1, 1, 0], { extrapolateRight: "clamp" });

  const config = {
    twist: { flashColor: "#ef4444", text: "OOO!", textColor: "#fff" },
    surprise: { flashColor: "#fbbf24", text: "AAAH!", textColor: "#000" },
    shock: { flashColor: "#0ea5e9", text: "WHAT?!", textColor: "#fff" },
  }[variant];

  return (
    <AbsoluteFill style={{ pointerEvents: "none", zIndex: 40 }}>
      {/* Flash background */}
      <AbsoluteFill style={{ background: config.flashColor, opacity: flashOpacity }} />

      {/* Comic burst text — küçültüldü, sahnenin üstüne çıkıyor */}
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-start", paddingTop: "18%" }}>
        <div
          style={{
            transform: `scale(${textScale}) rotate(-8deg)`,
            opacity: textOpacity,
            fontSize: 130,
            fontWeight: 900,
            color: config.textColor,
            textShadow: `5px 5px 0 #000, -2px -2px 0 #000, 0 0 30px rgba(0,0,0,0.7)`,
            letterSpacing: 4,
            fontFamily: "Impact, 'Arial Black', sans-serif",
            WebkitTextStroke: "3px #000",
          }}
        >
          {config.text}
        </div>
      </AbsoluteFill>

      {/* Burst rays (comic book) */}
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 1080 1920"
        style={{ position: "absolute", inset: 0, opacity: textOpacity * 0.6 }}
        preserveAspectRatio="none"
      >
        {Array.from({ length: 16 }).map((_, i) => {
          const angle = (i / 16) * Math.PI * 2;
          const len = 300 + textScale * 200;
          const x1 = 540 + Math.cos(angle) * 200;
          const y1 = 960 + Math.sin(angle) * 200;
          const x2 = 540 + Math.cos(angle) * (200 + len);
          const y2 = 960 + Math.sin(angle) * (200 + len);
          return (
            <line
              key={i}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="#fff"
              strokeWidth="5"
              strokeLinecap="round"
            />
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};
