/**
 * Telefon sahnesi — iki karakter split-screen.
 *
 * Klasik çizgi film telefon konuşması: kareyi yatay/eğik şeklinde böl.
 * Üst yarı: ÖNCEKİ sahnedeki karakter (dinliyor).
 * Alt yarı: ŞU AN konuşan karakter.
 *
 * Bölme stili:
 *   - Diagonal slash (en sinematik)
 *   - Horizontal (klasik)
 *   - Animated wipe at scene start
 */
import { AbsoluteFill, interpolate, useCurrentFrame, Img, staticFile } from "remotion";
import type { Scene } from "../types";

export interface SplitTelephoneProps {
  /** Konuşan karakter (alt yarı) */
  speakerScene: Scene;
  /** Diğer ucundaki karakter (üst yarı) — varsa görsel */
  listenerImageUrl?: string;
  /** Listener karakteri adı */
  listenerName?: string;
  durationFrames: number;
  accent?: string;
}

export const SplitTelephone: React.FC<SplitTelephoneProps> = ({
  speakerScene,
  listenerImageUrl,
  listenerName,
  durationFrames,
  accent = "#fbbf24",
}) => {
  const frame = useCurrentFrame();

  // Diagonal wipe — ilk 8 frame
  const wipeProgress = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" });

  // Üst karakterin telefon konuşma idle animasyonu
  const listenerBob = Math.sin(frame * 0.1) * 4;

  return (
    <AbsoluteFill style={{ background: "#0a0e1a" }}>
      {/* Diagonal split — SVG clip path */}
      <svg width="0" height="0" style={{ position: "absolute" }}>
        <defs>
          <clipPath id="upperHalf" clipPathUnits="objectBoundingBox">
            <polygon points="0,0 1,0 1,0.42 0,0.58" />
          </clipPath>
          <clipPath id="lowerHalf" clipPathUnits="objectBoundingBox">
            <polygon points="0,0.58 1,0.42 1,1 0,1" />
          </clipPath>
        </defs>
      </svg>

      {/* Üst yarı — DİNLEYİCİ */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          clipPath: "url(#upperHalf)",
          background: "linear-gradient(135deg, #1e293b 0%, #0f172a 100%)",
          opacity: wipeProgress,
        }}
      >
        {listenerImageUrl ? (
          <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
            <Img
              src={staticFile(listenerImageUrl)}
              style={{
                width: "60%",
                height: "70%",
                objectFit: "contain",
                transform: `translateY(${listenerBob}px) scale(0.85)`,
                filter: "drop-shadow(0 8px 16px rgba(0,0,0,0.6))",
              }}
            />
          </AbsoluteFill>
        ) : (
          <AbsoluteFill style={{ alignItems: "center", justifyContent: "center" }}>
            <div style={{
              width: 200, height: 200, borderRadius: "50%",
              background: `${accent}40`,
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 80,
            }}>
              📞
            </div>
          </AbsoluteFill>
        )}
        {/* Listener name pill */}
        {listenerName && (
          <div style={{
            position: "absolute",
            top: 60,
            left: 60,
            background: "rgba(0,0,0,0.7)",
            color: "#fff",
            padding: "8px 16px",
            borderRadius: 8,
            fontSize: 28,
            fontWeight: 700,
          }}>
            ☎️ {listenerName}
          </div>
        )}
      </div>

      {/* Diagonal çizgi (ayraç) */}
      <svg
        width="100%"
        height="100%"
        viewBox="0 0 1080 1920"
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          zIndex: 10,
          opacity: wipeProgress,
        }}
        preserveAspectRatio="none"
      >
        <line
          x1="0" y1="1113.6"
          x2="1080" y2="806.4"
          stroke={accent}
          strokeWidth="6"
          strokeDasharray="20 8"
        />
      </svg>
    </AbsoluteFill>
  );
};
