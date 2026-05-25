/**
 * Sinematik atmosfer katmanı — sahne arkasına dramatic etki katar.
 *
 *  Bileşenler:
 *   - StadiumSpotlight: yukarıdan inen, yavaş dönen projektör spot ışığı
 *   - ParticleField: kulüp renkli drift partikülleri (sparkles)
 *   - LensFlare: dramatik anda sağ üstte parlama
 *   - VignetteEdge: kenar kararma + radial gradient
 */
import { AbsoluteFill, useCurrentFrame, interpolate } from "remotion";

export interface AtmosphereLayerProps {
  primary: string;
  secondary: string;
  intensity?: "low" | "high";
}

const PARTICLE_SEED = [
  [0.12, 0.18], [0.34, 0.51], [0.58, 0.22], [0.76, 0.74], [0.91, 0.31],
  [0.21, 0.83], [0.45, 0.13], [0.62, 0.58], [0.83, 0.45], [0.07, 0.61],
  [0.29, 0.36], [0.51, 0.81], [0.70, 0.12], [0.88, 0.69], [0.15, 0.42],
  [0.40, 0.27], [0.63, 0.91], [0.78, 0.55], [0.95, 0.18], [0.04, 0.78],
];

export const AtmosphereLayer: React.FC<AtmosphereLayerProps> = ({ primary, secondary, intensity = "high" }) => {
  const frame = useCurrentFrame();
  const high = intensity === "high";

  // Spotlight slow rotation
  const spotAngle = frame * 0.4;
  const spotX = 50 + Math.cos((frame * 0.02)) * 12;
  const spotY = 35 + Math.sin((frame * 0.025)) * 6;

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* Üst gradient — projektör hissi */}
      <AbsoluteFill
        style={{
          background: `radial-gradient(ellipse at ${spotX}% ${spotY}%, ${primary}22 0%, transparent 45%)`,
        }}
      />

      {/* Dramatic side glow (sağ üst kırmızı, sol üst sarı gibi kulüp renklerinin akışı) */}
      <AbsoluteFill
        style={{
          background: `
            radial-gradient(circle at 92% 12%, ${secondary}55 0%, transparent 32%),
            radial-gradient(circle at 8% 8%, ${primary}55 0%, transparent 32%)
          `,
          opacity: high ? 0.75 : 0.4,
        }}
      />

      {/* Particles katmanı */}
      <AbsoluteFill>
        {PARTICLE_SEED.map(([baseX, baseY], i) => {
          const drift = Math.sin((frame + i * 7) * 0.015) * 30;
          const yMove = ((frame + i * 13) * 0.6) % 1080;
          const x = baseX * 1080 + drift;
          const y = (baseY * 1920 + yMove) % 1920;
          const size = 4 + (i % 4);
          const color = i % 2 === 0 ? primary : secondary;
          const opacity = 0.4 + 0.4 * Math.sin((frame + i * 11) * 0.05);
          return (
            <div
              key={i}
              style={{
                position: "absolute",
                left: `${(x / 1080) * 100}%`,
                top: `${(y / 1920) * 100}%`,
                width: size,
                height: size,
                background: color,
                borderRadius: "50%",
                opacity,
                boxShadow: `0 0 ${size * 3}px ${color}`,
              }}
            />
          );
        })}
      </AbsoluteFill>

      {/* Spinning lens flare circles — dramatik */}
      {high && (
        <AbsoluteFill>
          <div
            style={{
              position: "absolute",
              left: `${spotX}%`,
              top: `${spotY}%`,
              width: 320,
              height: 320,
              borderRadius: "50%",
              background: `radial-gradient(circle, ${primary}33 0%, transparent 70%)`,
              transform: "translate(-50%, -50%)",
              opacity: 0.6,
            }}
          />
          <div
            style={{
              position: "absolute",
              left: `${100 - spotX}%`,
              top: `${100 - spotY}%`,
              width: 220,
              height: 220,
              borderRadius: "50%",
              background: `radial-gradient(circle, ${secondary}33 0%, transparent 70%)`,
              transform: `translate(-50%, -50%) rotate(${spotAngle}deg)`,
              opacity: 0.45,
            }}
          />
        </AbsoluteFill>
      )}

      {/* Stadyum kalabalık silueti — alt kenarda dalgalanan tepe */}
      <CrowdSilhouette frame={frame} accentColor={primary} />

      {/* Vignette — sinematik kenar kararma */}
      <AbsoluteFill
        style={{
          background: "radial-gradient(ellipse at center, transparent 35%, rgba(0,0,0,0.55) 100%)",
        }}
      />
    </AbsoluteFill>
  );
};

// --- Stadyum kalabalık silueti ---
// Alt %20'lik bandda silüetler. Her N kişi tezahürat dalgası yapar (kollar yukarı).
const CROWD_HEADS = Array.from({ length: 32 }, (_, i) => ({
  x: i * (100 / 31),
  size: 18 + (i % 5) * 4,
  phaseOffset: i * 0.37,
}));

const CrowdSilhouette: React.FC<{ frame: number; accentColor: string }> = ({ frame, accentColor }) => {
  return (
    <div
      style={{
        position: "absolute",
        bottom: 0,
        left: 0,
        right: 0,
        height: "20%",
        pointerEvents: "none",
        background: "linear-gradient(180deg, transparent 0%, rgba(0,0,0,0.5) 60%, rgba(0,0,0,0.85) 100%)",
      }}
    >
      {CROWD_HEADS.map((h, i) => {
        const wave = Math.sin((frame + h.phaseOffset * 30) * 0.08); // ağır dalga
        const armUp = wave > 0.65;
        const bobY = wave * 4;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: `${h.x}%`,
              bottom: 8,
              width: h.size,
              height: h.size * 1.6,
              transform: `translateX(-50%) translateY(${bobY}px)`,
            }}
          >
            {/* Baş */}
            <div
              style={{
                width: h.size,
                height: h.size,
                borderRadius: "50%",
                background: "#0a0a0a",
                boxShadow: armUp ? `0 0 12px ${accentColor}55` : "none",
              }}
            />
            {/* Omuz/gövde */}
            <div
              style={{
                width: h.size * 1.4,
                height: h.size * 1.2,
                marginTop: -2,
                marginLeft: -h.size * 0.2,
                background: "#0a0a0a",
                borderRadius: `${h.size}px ${h.size}px 0 0`,
              }}
            />
            {/* Kalkık kol — tezahürat */}
            {armUp && (
              <div
                style={{
                  position: "absolute",
                  top: -h.size * 1.1,
                  left: "50%",
                  width: 4,
                  height: h.size * 1.2,
                  background: "#0a0a0a",
                  transform: "translateX(-50%) rotate(-3deg)",
                  borderRadius: 2,
                }}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};
