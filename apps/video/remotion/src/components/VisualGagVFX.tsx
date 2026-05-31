/**
 * Visual Gag VFX engine — sahnenin visual_note'undan VFX tetikler.
 *
 * Çizgi film bölümü hissini katlar:
 *   - "para fışkırıyor" → 💸 emoji yağmuru
 *   - "telefon parçalanıyor" → 📱 shatter pieces
 *   - "belge yırtılıyor" → 📄 yırtık parça uçuşması
 *   - "kahve uçuşuyor" → ☕ damla saçılma
 *   - "uçak ekranda büyüyor" → ✈️ büyüyen emoji
 *   - "kalp atışı" → 💓 büyüyüp küçülen
 *   - "ter damlaları" → 💧 düşen damlalar
 *   - "❌ kırmızı X" → büyük X overlay
 *   - "facepalm slow-mo" → vinyet + desaturate
 */
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";

type Props = {
  visualNote?: string;
  durationFrames: number;
};

type GagType = "money" | "shatter" | "tear" | "splash" | "plane" | "heart" | "sweat" | "red_x" | "facepalm" | "panic_lines" | "gold" | "lion" | "lights_flicker" | null;

function detectGag(visualNote?: string): GagType {
  if (!visualNote) return null;
  const n = visualNote.toLowerCase();
  // YENİ: altın sikkeler, aslan, ışık yanıp söner
  if (n.includes("altın") && (n.includes("sikke") || n.includes("dökül") || n.includes("yağmur"))) return "gold";
  if (n.includes("aslan") || n.includes("kükre") || n.includes("lion")) return "lion";
  if (n.includes("ışık") && (n.includes("yanıp") || n.includes("söner") || n.includes("flicker") || n.includes("çakıyor"))) return "lights_flicker";
  if (n.includes("para") && (n.includes("fışkır") || n.includes("yağmur") || n.includes("saçıl") || n.includes("uçuş"))) return "money";
  if (n.includes("telefon") && (n.includes("parçalan") || n.includes("kırıl") || n.includes("shatter") || n.includes("çatla"))) return "shatter";
  if (n.includes("belge") || n.includes("kağıt") || n.includes("yırt")) return "tear";
  if (n.includes("kahve") && (n.includes("dökül") || n.includes("uçuş") || n.includes("saçıl"))) return "splash";
  if (n.includes("uçak") && (n.includes("büyü") || n.includes("ekran"))) return "plane";
  if (n.includes("kalp") || n.includes("heart")) return "heart";
  if (n.includes("ter") || n.includes("damla") || n.includes("sweat") || n.includes("panik")) return "sweat";
  if (n.includes("kırmızı x") || n.includes("red x") || n.includes("❌")) return "red_x";
  if (n.includes("facepalm") || n.includes("slow-mo")) return "facepalm";
  if (n.includes("şok") || n.includes("vurgu") || n.includes("hareket çizgi")) return "panic_lines";
  return null;
}

export const VisualGagVFX: React.FC<Props> = ({ visualNote, durationFrames }) => {
  const frame = useCurrentFrame();
  const gag = detectGag(visualNote);
  if (!gag) return null;

  return (
    <AbsoluteFill style={{ zIndex: 30, pointerEvents: "none" }}>
      {gag === "money" && <MoneyRain frame={frame} />}
      {gag === "shatter" && <PhoneShatter frame={frame} />}
      {gag === "tear" && <PaperTearGag frame={frame} />}
      {gag === "splash" && <CoffeeSplash frame={frame} />}
      {gag === "plane" && <PlaneGrowing frame={frame} />}
      {gag === "heart" && <HeartBeat frame={frame} />}
      {gag === "sweat" && <SweatDrops frame={frame} />}
      {gag === "red_x" && <RedXOverlay frame={frame} />}
      {gag === "facepalm" && <FacepalmSlowmo frame={frame} duration={durationFrames} />}
      {gag === "panic_lines" && <PanicLines frame={frame} />}
      {gag === "gold" && <GoldCoinRain frame={frame} />}
      {gag === "lion" && <LionSilhouette frame={frame} duration={durationFrames} />}
      {gag === "lights_flicker" && <LightsFlicker frame={frame} />}
    </AbsoluteFill>
  );
};

// === Altın sikkeler yağmuru (para'dan daha lüks) ===
const GoldCoinRain: React.FC<{ frame: number }> = ({ frame }) => (
  <>
    {Array.from({ length: 20 }).map((_, i) => {
      const seed = i * 89;
      const x = (seed * 19) % 1080;
      const speed = 7 + (i % 6) * 1.5;
      const y = ((frame * speed + seed) % 2300) - 200;
      const rot = (frame * 6 + seed) % 360;
      const sparkle = 0.7 + 0.3 * Math.sin((frame + i * 5) / 4);
      return (
        <div
          key={i}
          style={{
            position: "absolute",
            left: x,
            top: y,
            fontSize: 70,
            transform: `rotate(${rot}deg) scale(${sparkle})`,
            opacity: 0.92,
            filter: "drop-shadow(0 4px 12px rgba(255,200,0,0.6)) drop-shadow(0 2px 4px rgba(0,0,0,0.4))",
          }}
        >
          {i % 4 === 0 ? "🪙" : i % 4 === 1 ? "✨" : i % 4 === 2 ? "💰" : "🪙"}
        </div>
      );
    })}
  </>
);

// === Aslan silüeti (Galatasaray sahnelerinde kükrer) ===
const LionSilhouette: React.FC<{ frame: number; duration: number }> = ({ frame, duration }) => {
  // Sahnenin ortasında 25 frame'lik görünüm
  const start = Math.floor(duration * 0.4);
  const end = start + 30;
  if (frame < start || frame > end) return null;
  const local = frame - start;
  const opacity = interpolate(local, [0, 6, 22, 30], [0, 0.85, 0.85, 0], { extrapolateRight: "clamp" });
  const scale = interpolate(local, [0, 8, 30], [0.6, 1.1, 1.0], { extrapolateRight: "clamp" });
  return (
    <div style={{
      position: "absolute",
      inset: 0,
      display: "flex",
      alignItems: "center",
      justifyContent: "center",
      opacity,
    }}>
      <div style={{
        fontSize: 480,
        transform: `scale(${scale})`,
        filter: "drop-shadow(0 0 60px rgba(255,140,0,0.7))",
      }}>
        🦁
      </div>
    </div>
  );
};

// === Işıklar yanıp söner — stadium flicker efekti ===
const LightsFlicker: React.FC<{ frame: number }> = ({ frame }) => {
  // 3 hızlı flicker
  const phase = (frame % 18) / 18;  // 0-1 döngü
  const isOn = phase < 0.15 || (phase > 0.4 && phase < 0.55) || phase > 0.8;
  const opacity = isOn ? 0.85 : 0.05;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* 3 spot ışık parlıyor + söner */}
      {[0.15, 0.5, 0.85].map((x, i) => {
        const offset = ((frame + i * 7) % 18) / 18;
        const localOn = offset < 0.2 || (offset > 0.5 && offset < 0.65);
        return (
          <div key={i} style={{
            position: "absolute",
            left: `${x * 100}%`,
            top: "8%",
            transform: "translateX(-50%)",
            width: 200,
            height: 800,
            background: `radial-gradient(ellipse at top, rgba(255,255,224,${localOn ? 0.7 : 0.0}) 0%, transparent 70%)`,
            transition: "background 30ms linear",
          }} />
        );
      })}
      {/* Global flash anlık */}
      <AbsoluteFill style={{
        background: "#fef9c3",
        opacity: opacity * 0.1,
      }} />
    </AbsoluteFill>
  );
};

// === Para yağmuru ===
const MoneyRain: React.FC<{ frame: number }> = ({ frame }) => (
  <>
    {Array.from({ length: 16 }).map((_, i) => {
      const seed = i * 73;
      const x = (seed * 17) % 1080;
      const speed = 8 + (i % 5) * 2;
      const y = ((frame * speed + seed) % 2200) - 200;
      const rot = (frame * 4 + seed) % 360;
      return (
        <div
          key={i}
          style={{
            position: "absolute",
            left: x,
            top: y,
            fontSize: 80,
            transform: `rotate(${rot}deg)`,
            opacity: 0.9,
            filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.4))",
          }}
        >
          {i % 3 === 0 ? "💵" : i % 3 === 1 ? "💶" : "💰"}
        </div>
      );
    })}
  </>
);

// === Telefon parçalanma ===
const PhoneShatter: React.FC<{ frame: number }> = ({ frame }) => {
  // Patlama efekti — frame 0-30 arası şarjör fırlatma
  const explodeProgress = Math.min(frame / 30, 1);
  return (
    <>
      {/* Ana telefon (parlama anı) */}
      {frame < 6 && (
        <div style={{
          position: "absolute",
          left: "50%",
          top: "50%",
          transform: "translate(-50%, -50%) scale(1.5)",
          fontSize: 200,
          filter: "drop-shadow(0 0 60px rgba(255,255,255,1))",
        }}>📱</div>
      )}
      {/* Parça uçuşması */}
      {Array.from({ length: 12 }).map((_, i) => {
        const angle = (i / 12) * Math.PI * 2;
        const dist = explodeProgress * 600;
        const x = 540 + Math.cos(angle) * dist;
        const y = 900 + Math.sin(angle) * dist;
        const rot = explodeProgress * 720;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x,
              top: y,
              transform: `translate(-50%, -50%) rotate(${rot}deg)`,
              fontSize: 40 - i * 1.5,
              opacity: 1 - explodeProgress * 0.6,
            }}
          >
            ⬛
          </div>
        );
      })}
    </>
  );
};

// === Belge yırtılıyor ===
const PaperTearGag: React.FC<{ frame: number }> = ({ frame }) => {
  const progress = Math.min(frame / 25, 1);
  return (
    <>
      <div style={{
        position: "absolute",
        left: "50%",
        top: "50%",
        transform: `translate(-50%, -50%) scale(${1 + progress * 0.5})`,
        fontSize: 180,
        opacity: 1 - progress * 0.3,
        filter: "drop-shadow(0 8px 16px rgba(0,0,0,0.5))",
      }}>📄</div>
      {/* Yırtık parça */}
      <div style={{
        position: "absolute",
        left: `${50 + progress * 30}%`,
        top: `${50 - progress * 20}%`,
        transform: `translate(-50%, -50%) rotate(${progress * 35}deg)`,
        fontSize: 80,
        opacity: progress,
      }}>📃</div>
      {/* "RİP" text efekti */}
      {frame < 15 && (
        <div style={{
          position: "absolute",
          left: "50%",
          top: "30%",
          transform: "translate(-50%, -50%) rotate(-12deg)",
          fontSize: 120,
          fontWeight: 900,
          color: "#ef4444",
          textShadow: "0 0 30px rgba(0,0,0,0.7), 4px 4px 0 #000",
          letterSpacing: 8,
        }}>RİP!</div>
      )}
    </>
  );
};

// === Kahve splash ===
const CoffeeSplash: React.FC<{ frame: number }> = ({ frame }) => (
  <>
    {Array.from({ length: 14 }).map((_, i) => {
      const angle = (i / 14) * Math.PI * 2 + 0.3;
      const t = (frame % 60) / 60;
      const dist = t * 350;
      const x = 540 + Math.cos(angle) * dist;
      const y = 900 + Math.sin(angle) * dist - t * 200;
      return (
        <div
          key={i}
          style={{
            position: "absolute",
            left: x,
            top: y,
            fontSize: 40,
            opacity: 1 - t,
          }}
        >☕</div>
      );
    })}
  </>
);

// === Uçak büyüyor ===
const PlaneGrowing: React.FC<{ frame: number }> = ({ frame }) => {
  const scale = interpolate(frame, [0, 20], [0.5, 4], { extrapolateRight: "clamp" });
  return (
    <div style={{
      position: "absolute",
      left: "50%",
      top: "50%",
      transform: `translate(-50%, -50%) scale(${scale})`,
      fontSize: 120,
      filter: `drop-shadow(0 0 ${20 + scale * 10}px rgba(255,255,255,0.6))`,
    }}>✈️</div>
  );
};

// === Kalp atışı ===
const HeartBeat: React.FC<{ frame: number }> = ({ frame }) => {
  const beat = 1 + Math.sin(frame * 0.5) * 0.3;
  return (
    <div style={{
      position: "absolute",
      top: 200,
      right: 60,
      transform: `scale(${beat})`,
      fontSize: 100,
      filter: "drop-shadow(0 0 40px rgba(255, 50, 100, 0.8))",
    }}>💓</div>
  );
};

// === Ter damlaları ===
const SweatDrops: React.FC<{ frame: number }> = ({ frame }) => (
  <>
    {Array.from({ length: 5 }).map((_, i) => {
      const cycle = 40;
      const localFrame = (frame + i * 8) % cycle;
      const progress = localFrame / cycle;
      return (
        <div
          key={i}
          style={{
            position: "absolute",
            left: `${30 + i * 15}%`,
            top: `${20 + progress * 30}%`,
            fontSize: 50,
            opacity: progress < 0.8 ? 1 : (1 - (progress - 0.8) * 5),
          }}
        >💧</div>
      );
    })}
  </>
);

// === ❌ Red X ===
const RedXOverlay: React.FC<{ frame: number }> = ({ frame }) => {
  const scale = interpolate(frame, [0, 12], [0, 1.2], { extrapolateRight: "clamp" });
  const settle = interpolate(frame, [12, 18], [1.2, 1.0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{
      position: "absolute",
      left: "50%",
      top: "50%",
      transform: `translate(-50%, -50%) scale(${Math.min(scale, settle)}) rotate(-12deg)`,
      fontSize: 400,
      color: "#ef4444",
      filter: "drop-shadow(0 8px 24px rgba(239, 68, 68, 0.8))",
      fontWeight: 900,
    }}>❌</div>
  );
};

// === Facepalm slow-mo ===
const FacepalmSlowmo: React.FC<{ frame: number; duration: number }> = ({ frame, duration }) => {
  const fade = interpolate(frame, [0, 15, duration - 10, duration], [0, 0.45, 0.45, 0], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{
      background: "radial-gradient(circle, transparent 30%, rgba(0,0,0,0.6) 100%)",
      opacity: fade,
      mixBlendMode: "multiply",
    }} />
  );
};

// === Panik çizgileri (klasik manga/anime) ===
const PanicLines: React.FC<{ frame: number }> = ({ frame }) => (
  <>
    {Array.from({ length: 24 }).map((_, i) => {
      const angle = (i / 24) * Math.PI * 2;
      const len = 200 + ((frame + i * 7) % 80);
      const x1 = 540 + Math.cos(angle) * 400;
      const y1 = 960 + Math.sin(angle) * 400;
      const x2 = 540 + Math.cos(angle) * (400 + len);
      const y2 = 960 + Math.sin(angle) * (400 + len);
      return (
        <svg
          key={i}
          width="100%"
          height="100%"
          style={{ position: "absolute", inset: 0 }}
          viewBox="0 0 1080 1920"
          preserveAspectRatio="none"
        >
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="rgba(255,255,255,0.7)" strokeWidth="6" />
        </svg>
      );
    })}
  </>
);
