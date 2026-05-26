/**
 * Sahnede gösterilen prop'lar (para destesi, telefon, valiz, sözleşme...).
 * Karakterin yanında veya köşede oynatılır. Animasyonludur.
 */
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";

type Props = {
  prop?: string | null;
};

export const PropOverlay: React.FC<Props> = ({ prop }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (!prop) return null;

  const fadeIn = interpolate(frame, [0, 10], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const bob = Math.sin(frame / 8) * 8;
  const pop = spring({ frame, fps, config: { damping: 12 } });

  const common: React.CSSProperties = {
    position: "absolute",
    opacity: fadeIn,
    transform: `translateY(${bob}px) scale(${pop})`,
    pointerEvents: "none",
  };

  return (
    <AbsoluteFill style={{ zIndex: 9 }}>
      {prop === "para_destesi" && <Para style={common} frame={frame} />}
      {prop === "telefon" && <Telefon style={common} />}
      {prop === "sozlesme" && <Sozlesme style={common} />}
      {prop === "valiz" && <Valiz style={common} />}
      {prop === "kahve" && <Kahve style={common} />}
      {prop === "pasaport" && <Pasaport style={common} />}
      {prop === "ucak_bileti" && <UcakBileti style={common} />}
      {prop === "saat" && <Saat style={common} />}
    </AbsoluteFill>
  );
};

// === Para destesi — fırlayan euro/dolar yığını ===
const Para: React.FC<{ style: React.CSSProperties; frame: number }> = ({ style, frame }) => (
  <div style={{ ...style, right: 80, bottom: 600 }}>
    <div style={{ position: "relative", width: 280, height: 200 }}>
      {[0, 1, 2, 3, 4].map((i) => (
        <div
          key={i}
          style={{
            position: "absolute",
            width: 240,
            height: 130,
            background: "linear-gradient(135deg, #16a34a 0%, #22c55e 50%, #166534 100%)",
            border: "4px solid #fde047",
            borderRadius: 12,
            left: i * 8,
            top: i * 6,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#fff",
            fontWeight: "bold",
            fontSize: 38,
            textShadow: "2px 2px 0 #064e3b",
            transform: `rotate(${(i - 2) * 3}deg)`,
            boxShadow: "0 8px 20px rgba(0,0,0,0.4)",
          }}
        >
          €€€
        </div>
      ))}
      {/* Spinning sparkle */}
      <div
        style={{
          position: "absolute",
          left: 60,
          top: -20,
          fontSize: 60,
          transform: `rotate(${frame * 5}deg)`,
        }}
      >
        ✨
      </div>
    </div>
  </div>
);

// === Telefon ===
const Telefon: React.FC<{ style: React.CSSProperties }> = ({ style }) => (
  <div style={{ ...style, right: 60, top: 700, fontSize: 180 }}>
    📱
  </div>
);

// === Sözleşme ===
const Sozlesme: React.FC<{ style: React.CSSProperties }> = ({ style }) => (
  <div style={{ ...style, left: 80, bottom: 500 }}>
    <div
      style={{
        width: 220,
        height: 290,
        background: "#fff",
        borderRadius: 6,
        boxShadow: "0 12px 30px rgba(0,0,0,0.4)",
        padding: "20px 18px",
        transform: "rotate(-8deg)",
      }}
    >
      <div style={{ fontWeight: "bold", fontSize: 18, color: "#0f172a", marginBottom: 12 }}>
        SÖZLEŞME
      </div>
      {Array.from({ length: 7 }).map((_, i) => (
        <div
          key={i}
          style={{
            height: 6,
            background: "#cbd5e1",
            marginBottom: 10,
            width: `${50 + Math.random() * 40}%`,
            borderRadius: 2,
          }}
        />
      ))}
      <div style={{ marginTop: 24, color: "#dc2626", fontSize: 32, fontFamily: "cursive", transform: "rotate(-5deg)" }}>
        ✍ İmza
      </div>
    </div>
  </div>
);

// === Valiz ===
const Valiz: React.FC<{ style: React.CSSProperties }> = ({ style }) => (
  <div style={{ ...style, left: 80, bottom: 480, fontSize: 200 }}>
    🧳
  </div>
);

// === Kahve ===
const Kahve: React.FC<{ style: React.CSSProperties }> = ({ style }) => (
  <div style={{ ...style, right: 100, bottom: 700, fontSize: 140 }}>
    ☕
  </div>
);

// === Pasaport ===
const Pasaport: React.FC<{ style: React.CSSProperties }> = ({ style }) => (
  <div
    style={{
      ...style,
      right: 100,
      top: 600,
      width: 200,
      height: 270,
      background: "linear-gradient(135deg, #7f1d1d 0%, #991b1b 100%)",
      borderRadius: 10,
      padding: 20,
      color: "#fde047",
      fontWeight: "bold",
      fontSize: 24,
      textAlign: "center",
      transform: "rotate(8deg)",
      boxShadow: "0 10px 25px rgba(0,0,0,0.4)",
    }}
  >
    <div style={{ fontSize: 36, marginBottom: 30 }}>🌍</div>
    <div>PASAPORT</div>
    <div style={{ fontSize: 14, opacity: 0.7, marginTop: 6 }}>PORTUGAL</div>
  </div>
);

// === Uçak bileti ===
const UcakBileti: React.FC<{ style: React.CSSProperties }> = ({ style }) => (
  <div
    style={{
      ...style,
      left: 100,
      bottom: 600,
      width: 340,
      height: 140,
      background: "#fff",
      borderRadius: 8,
      transform: "rotate(-6deg)",
      boxShadow: "0 10px 25px rgba(0,0,0,0.4)",
      display: "flex",
      overflow: "hidden",
    }}
  >
    <div style={{ flex: 2, padding: 12, color: "#0f172a" }}>
      <div style={{ fontSize: 12, color: "#94a3b8" }}>BOARDING PASS</div>
      <div style={{ fontSize: 22, fontWeight: "bold" }}>IST → RUH</div>
      <div style={{ fontSize: 14, marginTop: 4 }}>SİLVA / BERNARDO</div>
      <div style={{ fontSize: 11, color: "#94a3b8", marginTop: 6 }}>SEAT 1A • FIRST</div>
    </div>
    <div
      style={{
        flex: 1,
        background: "#fbbf24",
        borderLeft: "3px dashed #fde047",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: 60,
      }}
    >
      ✈️
    </div>
  </div>
);

// === Saat — sayaç ===
const Saat: React.FC<{ style: React.CSSProperties }> = ({ style }) => (
  <div style={{ ...style, right: 100, top: 800, fontSize: 160 }}>
    ⏰
  </div>
);
