/**
 * mockingai stili reaction overlay — sahnenin punch noktasında patlayan
 * bold metin stamp + emoji burst + sticker animasyonları.
 *
 * Komponentler:
 *  - MemeStamp: Büyük bold metin spring scale-in (ör. "VAY BE!", "ŞAKA MI?")
 *  - EmojiBurst: Merkeze patlayan ve dağılan emoji'ler
 *  - StickerFloat: Yüzen tek sticker (yumuşak hareket)
 *  - AutoMockReaction: Sahnenin emotion/gesture'ına göre uygun reaction otomatik
 */
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig, Sequence } from "remotion";
import type { Scene } from "../types";

// =========================
//   MEME STAMP
// =========================

export interface MemeStampProps {
  text: string;
  color?: string;
  /** Frame'lerden cinsinden gösterim aralığı (in/hold/out toplamı) */
  startFrame?: number;
  durationFrames?: number;
  /** Konum — 0-1 arası ekran yüzdesi (default ortada-üst) */
  x?: number;
  y?: number;
  /** Eğim — derece */
  rotation?: number;
  fontSize?: number;
}

export const MemeStamp: React.FC<MemeStampProps> = ({
  text,
  color = "#fbbf24",
  startFrame = 0,
  durationFrames = 50,
  x = 0.5,
  y = 0.32,
  rotation = -8,
  fontSize = 96,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const local = frame - startFrame;
  if (local < 0 || local > durationFrames) return null;

  // Spring entry, hard hold, fast exit
  const popProgress = spring({
    frame: Math.max(0, local),
    fps,
    config: { damping: 8, stiffness: 240 },
  });
  const scale = interpolate(popProgress, [0, 1], [0.2, 1.0]);
  const exitFade = interpolate(
    local,
    [durationFrames - 8, durationFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  // Hafif sallanma effect (vibration)
  const vibe = local < 20 ? Math.sin(local * 1.8) * 3 : 0;

  return (
    <AbsoluteFill style={{
      pointerEvents: "none",
      justifyContent: "center",
      alignItems: "center",
    }}>
      <div style={{
        position: "absolute",
        left: `${x * 100}%`,
        top: `${y * 100}%`,
        transform: `translate(-50%, -50%) scale(${scale}) rotate(${rotation + vibe}deg)`,
        opacity: exitFade,
        fontFamily: "system-ui, -apple-system, sans-serif",
        fontSize,
        fontWeight: 900,
        color,
        letterSpacing: 1.5,
        WebkitTextStroke: `4px #000`,
        textShadow: `0 0 24px ${color}, 0 8px 18px rgba(0,0,0,0.8)`,
        filter: "drop-shadow(0 0 12px rgba(0,0,0,0.6))",
        whiteSpace: "nowrap",
      }}>
        {text}
      </div>
    </AbsoluteFill>
  );
};

// =========================
//   EMOJI BURST
// =========================

const BURST_DIRECTIONS = [
  [-1, -1], [0, -1.2], [1, -1], [-1.2, 0], [1.2, 0],
  [-1, 1], [0, 1.2], [1, 1], [-0.6, -0.8], [0.6, -0.8],
];

export interface EmojiBurstProps {
  emojis: string[];
  startFrame?: number;
  durationFrames?: number;
  /** Merkez noktası */
  x?: number;
  y?: number;
  /** Yayılma çapı (px) */
  spread?: number;
}

export const EmojiBurst: React.FC<EmojiBurstProps> = ({
  emojis,
  startFrame = 0,
  durationFrames = 35,
  x = 0.5,
  y = 0.4,
  spread = 350,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const local = frame - startFrame;
  if (local < 0 || local > durationFrames) return null;

  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {emojis.slice(0, BURST_DIRECTIONS.length).map((emoji, i) => {
        const [dx, dy] = BURST_DIRECTIONS[i % BURST_DIRECTIONS.length];
        const progress = spring({
          frame: Math.max(0, local),
          fps,
          config: { damping: 18, stiffness: 100 },
        });
        const distance = progress * spread;
        const opacity = interpolate(local, [0, 5, durationFrames - 10, durationFrames], [0, 1, 1, 0], {
          extrapolateRight: "clamp",
        });
        const scale = interpolate(progress, [0, 1], [0.2, 1.0]);
        const rotation = local * 2 + i * 30;

        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: `calc(${x * 100}% + ${dx * distance}px)`,
              top: `calc(${y * 100}% + ${dy * distance}px)`,
              transform: `translate(-50%, -50%) scale(${scale}) rotate(${rotation}deg)`,
              fontSize: 80,
              opacity,
              filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.6))",
            }}
          >
            {emoji}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// =========================
//   STICKER FLOAT
// =========================

export interface StickerFloatProps {
  emoji: string;
  x: number;
  y: number;
  size?: number;
  startFrame?: number;
  durationFrames?: number;
  /** Yüzen / sallanan animasyon */
  floatStyle?: "bob" | "spin" | "shake";
}

export const StickerFloat: React.FC<StickerFloatProps> = ({
  emoji,
  x, y,
  size = 100,
  startFrame = 0,
  durationFrames = 90,
  floatStyle = "bob",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const local = frame - startFrame;
  if (local < 0 || local > durationFrames) return null;

  const opacity = interpolate(local, [0, 8, durationFrames - 8, durationFrames], [0, 1, 1, 0], {
    extrapolateRight: "clamp",
  });
  const scaleSpring = spring({ frame: Math.max(0, local), fps, config: { damping: 10, stiffness: 150 } });
  const scale = interpolate(scaleSpring, [0, 1], [0.4, 1.0]);

  let transform = "";
  if (floatStyle === "bob") {
    transform = `translateY(${Math.sin(local * 0.15) * 14}px)`;
  } else if (floatStyle === "spin") {
    transform = `rotate(${local * 4}deg)`;
  } else if (floatStyle === "shake") {
    transform = `rotate(${Math.sin(local * 0.5) * 10}deg) translateX(${Math.cos(local * 0.4) * 6}px)`;
  }

  return (
    <div
      style={{
        position: "absolute",
        left: `${x * 100}%`,
        top: `${y * 100}%`,
        fontSize: size,
        transform: `translate(-50%, -50%) scale(${scale}) ${transform}`,
        opacity,
        filter: "drop-shadow(0 6px 14px rgba(0,0,0,0.65))",
        pointerEvents: "none",
      }}
    >
      {emoji}
    </div>
  );
};

// =========================
//   AUTO MOCK REACTION (emotion/gesture'a göre)
// =========================

const REACTION_TABLE: Record<string, { stamp: string; emojis: string[]; color: string }> = {
  dramatik:  { stamp: "VAY BE!",      emojis: ["🔥", "💥", "⚡"],         color: "#ff4d4d" },
  şaşkın:    { stamp: "ŞAKA MI?",     emojis: ["😱", "🤯", "👀"],         color: "#fbbf24" },
  sinirli:   { stamp: "PATLATIR!",    emojis: ["💢", "🔥", "💀"],         color: "#ff2222" },
  alaycı:    { stamp: "İYİ DEDİN",    emojis: ["😏", "💀", "🫠"],         color: "#a855f7" },
  hararetli: { stamp: "FULL ENERJİ",  emojis: ["💪", "🔥", "⚡"],         color: "#f97316" },
  tutkulu:   { stamp: "AŞK BU!",      emojis: ["❤️", "🔥", "🎯"],         color: "#ec4899" },
  hüzünlü:   { stamp: "ALDIRMA",      emojis: ["💔", "😔", "🫠"],         color: "#60a5fa" },
};

const GESTURE_OVERRIDES: Record<string, { stamp: string; emojis: string[]; color: string }> = {
  "raise-fist": { stamp: "AYNEN!",      emojis: ["✊", "💪", "🔥"],   color: "#fbbf24" },
  laugh:        { stamp: "ÖLDÜRDÜ",     emojis: ["😂", "🤣", "💀"],  color: "#fbbf24" },
  facepalm:     { stamp: "ALLAHIM...",  emojis: ["🤦", "💀", "😩"],  color: "#a855f7" },
  shrug:        { stamp: "VALLAHİ...",  emojis: ["🤷", "🫠", "👀"],  color: "#60a5fa" },
  nod:          { stamp: "DOĞRU",       emojis: ["👍", "💯", "🎯"],  color: "#22c55e" },
  shake:        { stamp: "OLMAZ",       emojis: ["🙅", "❌", "💀"],  color: "#ef4444" },
  point:        { stamp: "BAK!",        emojis: ["👉", "⚠️", "❗"],  color: "#fbbf24" },
};

export interface AutoMockReactionProps {
  scene: Scene;
  sceneDurationFrames: number;
}

export const AutoMockReaction: React.FC<AutoMockReactionProps> = ({ scene, sceneDurationFrames }) => {
  const reaction =
    (scene.gesture && GESTURE_OVERRIDES[scene.gesture]) ||
    (scene.emotion && REACTION_TABLE[scene.emotion]);
  if (!reaction) return null;

  // Reaction sahnenin %35-65 noktasında tetiklenir (punch için)
  const stampStart = Math.round(sceneDurationFrames * 0.35);
  const burstStart = Math.round(sceneDurationFrames * 0.4);
  const stampDuration = Math.min(50, sceneDurationFrames - stampStart - 5);

  return (
    <>
      <MemeStamp
        text={reaction.stamp}
        color={reaction.color}
        startFrame={stampStart}
        durationFrames={stampDuration}
        x={0.5}
        y={0.28}
        rotation={-6 + (scene.scene_id % 3) * 3}
      />
      <EmojiBurst
        emojis={reaction.emojis}
        startFrame={burstStart}
        durationFrames={35}
        x={0.5}
        y={0.45}
        spread={420}
      />
    </>
  );
};

// =========================
//   CORNER STICKER (sahnenin köşesinde sticker)
// =========================

const CORNER_POSITIONS: { x: number; y: number }[] = [
  { x: 0.85, y: 0.20 },
  { x: 0.15, y: 0.20 },
  { x: 0.85, y: 0.78 },
  { x: 0.15, y: 0.78 },
];

export interface CornerStickerProps {
  scene: Scene;
  sceneDurationFrames: number;
}

export const CornerSticker: React.FC<CornerStickerProps> = ({ scene, sceneDurationFrames }) => {
  // Emotion/gesture'a göre köşeye sticker
  const reaction =
    (scene.gesture && GESTURE_OVERRIDES[scene.gesture]) ||
    (scene.emotion && REACTION_TABLE[scene.emotion]);
  if (!reaction) return null;

  const corner = CORNER_POSITIONS[scene.scene_id % CORNER_POSITIONS.length];
  return (
    <StickerFloat
      emoji={reaction.emojis[0]}
      x={corner.x}
      y={corner.y}
      size={130}
      startFrame={6}
      durationFrames={sceneDurationFrames - 6}
      floatStyle="bob"
    />
  );
};
