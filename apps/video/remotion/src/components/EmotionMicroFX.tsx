/**
 * Emotion bazlı mikro VFX overlay'leri — Family Guy/anime tarzı.
 *
 *  panik/şaşkın → ter damlaları + panik çizgileri
 *  tutkulu → kalp atışı
 *  şaşkın → çene düşmesi vurgusu (vurgu çizgileri)
 *  hararetli → kafa üstü ateş emoji
 *  hüzünlü → gökyüzünden gözyaşı
 *  alaycı → 🌚 (yan gülümseme) küçük emoji
 */
import { AbsoluteFill, useCurrentFrame } from "remotion";

type Props = {
  emotion?: string;
  gesture?: string;
};

export const EmotionMicroFX: React.FC<Props> = ({ emotion, gesture }) => {
  const frame = useCurrentFrame();
  if (!emotion && !gesture) return null;

  return (
    <AbsoluteFill style={{ zIndex: 25, pointerEvents: "none" }}>
      {(gesture === "panic" || gesture === "shocked") && <PanicSweat frame={frame} />}
      {emotion === "tutkulu" && <HeartFloat frame={frame} />}
      {emotion === "şaşkın" && <SurpriseLines frame={frame} />}
      {emotion === "hararetli" && <FireAbove frame={frame} />}
      {emotion === "hüzünlü" && <TearDrop frame={frame} />}
      {emotion === "alaycı" && <SnarkyMoon frame={frame} />}
      {gesture === "laugh" && <LaughBubble frame={frame} />}
    </AbsoluteFill>
  );
};

const PanicSweat: React.FC<{ frame: number }> = ({ frame }) => (
  <>
    {/* Ter damlası — sürekli yan yana iki tane */}
    {[0, 1].map((i) => {
      const cycle = 35;
      const t = ((frame + i * 18) % cycle) / cycle;
      const x = i === 0 ? "20%" : "75%";
      return (
        <div
          key={i}
          style={{
            position: "absolute",
            left: x,
            top: `${15 + t * 30}%`,
            fontSize: 60,
            opacity: 1 - t,
            transform: `scale(${1 + t * 0.4})`,
            textShadow: "0 0 16px rgba(80, 180, 255, 0.5)",
          }}
        >💦</div>
      );
    })}
  </>
);

const HeartFloat: React.FC<{ frame: number }> = ({ frame }) => (
  <>
    {Array.from({ length: 5 }).map((_, i) => {
      const t = ((frame + i * 16) % 80) / 80;
      return (
        <div
          key={i}
          style={{
            position: "absolute",
            left: `${20 + i * 15}%`,
            top: `${80 - t * 70}%`,
            fontSize: 60 - t * 20,
            opacity: 1 - t,
            transform: `rotate(${Math.sin(t * 6) * 15}deg)`,
          }}
        >❤️</div>
      );
    })}
  </>
);

const SurpriseLines: React.FC<{ frame: number }> = ({ frame }) => (
  <>
    {/* Şok yıldızları yüz çevresinde */}
    {Array.from({ length: 4 }).map((_, i) => {
      const angle = (i / 4) * Math.PI * 2 + 0.4;
      const dist = 280 + Math.sin(frame * 0.3) * 30;
      const x = 540 + Math.cos(angle) * dist;
      const y = 700 + Math.sin(angle) * dist * 0.7;
      const rot = (frame * 3 + i * 90) % 360;
      return (
        <div
          key={i}
          style={{
            position: "absolute",
            left: x,
            top: y,
            transform: `translate(-50%, -50%) rotate(${rot}deg) scale(${1 + Math.sin(frame * 0.4 + i) * 0.1})`,
            fontSize: 70,
            filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.5))",
          }}
        >⚡</div>
      );
    })}
  </>
);

const FireAbove: React.FC<{ frame: number }> = ({ frame }) => (
  <div style={{
    position: "absolute",
    left: "50%",
    top: 80,
    transform: `translateX(-50%) scale(${1 + Math.sin(frame * 0.5) * 0.15})`,
    fontSize: 140,
    filter: `drop-shadow(0 0 ${20 + Math.sin(frame * 0.5) * 10}px rgba(255, 100, 0, 0.7))`,
  }}>🔥</div>
);

const TearDrop: React.FC<{ frame: number }> = ({ frame }) => (
  <>
    {[0, 1].map((i) => {
      const cycle = 50;
      const t = ((frame + i * 25) % cycle) / cycle;
      const x = i === 0 ? "32%" : "63%";
      return (
        <div
          key={i}
          style={{
            position: "absolute",
            left: x,
            top: `${30 + t * 45}%`,
            fontSize: 56,
            opacity: 1 - t * 0.5,
          }}
        >😭</div>
      );
    })}
  </>
);

const SnarkyMoon: React.FC<{ frame: number }> = ({ frame }) => (
  <div style={{
    position: "absolute",
    top: 250,
    right: 80,
    transform: `scale(${1 + Math.sin(frame * 0.2) * 0.05}) rotate(${Math.sin(frame * 0.15) * 8}deg)`,
    fontSize: 90,
    filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.4))",
  }}>🌚</div>
);

const LaughBubble: React.FC<{ frame: number }> = ({ frame }) => {
  // Birkaç "HA HA" bubble'ı havalanıyor
  return (
    <>
      {Array.from({ length: 4 }).map((_, i) => {
        const cycle = 60;
        const t = ((frame + i * 15) % cycle) / cycle;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: `${25 + i * 15}%`,
              top: `${75 - t * 60}%`,
              fontSize: 60 - t * 15,
              fontWeight: 900,
              color: "#fff",
              textShadow: "3px 3px 0 #000, -2px -2px 0 #000",
              opacity: 1 - t * 0.7,
              transform: `rotate(${Math.sin(t * 6) * 15}deg)`,
              fontFamily: "Impact, sans-serif",
            }}
          >HA!</div>
        );
      })}
    </>
  );
};
