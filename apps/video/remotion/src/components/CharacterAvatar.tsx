import { interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import {
  CHARACTER_FEATURES,
  DEFAULT_FEATURES,
  type CharacterFeatures,
} from "../data/characterFeatures";
import type { WordBoundary } from "../types";

/**
 * Programatik SVG karakter avatarı.
 *
 * 540×540 viewBox kullanır. Animasyonlar:
 *  - Idle head bob (sinüs)
 *  - Eye blink (her ~2.5sn)
 *  - Mouth open/close (talking simülasyonu — replik boyunca sürekli)
 *  - Emotion bazlı modifier (kaş açısı, kafa eğilimi)
 */

export interface CharacterAvatarProps {
  name: string;
  emotion?: string;
  /** Konuşma animasyonu aktif olsun mu (yoksa kapalı ağız) */
  talking?: boolean;
  /** Kelime sınırları (varsa ağız hareketi bunlara göre senkron). */
  wordBoundaries?: WordBoundary[];
}

const SIZE = 540;

export const CharacterAvatar: React.FC<CharacterAvatarProps> = ({
  name,
  emotion = "sakin",
  talking = true,
  wordBoundaries,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const features = CHARACTER_FEATURES[name] || DEFAULT_FEATURES;
  const currentMs = (frame / fps) * 1000;

  // --- Animasyonlar ---
  // Head bob (yumuşak sinüs)
  const bobAmplitude = emotion === "hararetli" ? 12 : 6;
  const bobFrequency = emotion === "hararetli" ? 0.18 : 0.08;
  const bobY = Math.sin(frame * bobFrequency) * bobAmplitude;

  // Head tilt - emotion bazlı
  const tilt = (
    emotion === "dramatik" ? -3 :
    emotion === "hüzünlü" ? 4 :
    emotion === "alaycı" ? -5 :
    0
  );

  // Eye blink (frame cycle: 75 frame = 2.5sn @ 30fps)
  const blinkCycle = frame % 75;
  const eyeOpenness = blinkCycle < 3 ? 0.15 : 1.0;

  // Mouth animation — word boundary varsa lip-sync, yoksa generic loop
  let mouthOpenness: number;
  if (!talking) {
    mouthOpenness = 0.2;
  } else if (wordBoundaries && wordBoundaries.length > 0) {
    // Aktif kelimeyi bul
    const activeWord = wordBoundaries.find(
      (wb) => currentMs >= wb.start_ms && currentMs < wb.start_ms + wb.duration_ms
    );
    if (activeWord) {
      // Kelime içinde — ağız hareketi (vokaller arası daha açık-kapalı varyans)
      const wordProgress = (currentMs - activeWord.start_ms) / activeWord.duration_ms;
      // Kelime başında ve sonunda hafif daha kapalı, ortada daha açık (vowel peak)
      const peak = Math.sin(wordProgress * Math.PI);
      // Ek olarak hızlı dalgalanma (heceleri taklit)
      const wobble = 0.15 * Math.sin(frame * 0.8);
      mouthOpenness = 0.3 + peak * 0.55 + wobble;
    } else {
      // Kelimeler arası — kapalı ağız
      mouthOpenness = 0.18;
    }
  } else {
    // Fallback: generic 8-frame loop (eski davranış)
    const mouthCycle = frame % 8;
    mouthOpenness = mouthCycle < 4 ? 0.7 : 0.3;
  }

  // Eyebrow position (emotion)
  const browLift = (
    emotion === "şaşkın" ? -10 :
    emotion === "dramatik" ? -6 :
    emotion === "sinirli" ? 8 :
    emotion === "hüzünlü" ? 4 :
    0
  );

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width="100%" height="100%">
      <g transform={`translate(0, ${bobY}) rotate(${tilt} ${SIZE / 2} ${SIZE / 2})`}>
        {/* Boyun */}
        <rect x={230} y={420} width={80} height={80} fill={features.skinTone} />

        {/* Saç (kafa arkası) - başlık altta kalsın */}
        {renderHair(features, "back")}

        {/* Kafa */}
        <ellipse cx={SIZE / 2} cy={260} rx={150} ry={170} fill={features.skinTone} />

        {/* Kulaklar */}
        <ellipse cx={115} cy={260} rx={22} ry={32} fill={features.skinTone} />
        <ellipse cx={425} cy={260} rx={22} ry={32} fill={features.skinTone} />

        {/* Saç (kafa üstü) */}
        {renderHair(features, "front")}

        {/* Kaşlar */}
        <Eyebrow x={195} y={200 + browLift} color={features.eyebrowColor} style={features.eyebrowStyle} angle={emotion === "sinirli" ? 12 : emotion === "şaşkın" ? -5 : 0} />
        <Eyebrow x={305} y={200 + browLift} color={features.eyebrowColor} style={features.eyebrowStyle} angle={emotion === "sinirli" ? -12 : emotion === "şaşkın" ? 5 : 0} flipped />

        {/* Gözler */}
        <Eye cx={220} cy={240} openness={eyeOpenness} />
        <Eye cx={320} cy={240} openness={eyeOpenness} />

        {/* Gözlük */}
        {features.glasses !== "none" && renderGlasses(features.glasses)}

        {/* Burun */}
        <path d={`M ${SIZE / 2 - 8} 260 Q ${SIZE / 2 - 12} 300 ${SIZE / 2} 305 Q ${SIZE / 2 + 12} 300 ${SIZE / 2 + 8} 260`}
              fill="none" stroke={shade(features.skinTone, -20)} strokeWidth={3} />

        {/* Bıyık */}
        {features.mustache !== "none" && renderMustache(features.mustache)}

        {/* Ağız */}
        <Mouth openness={mouthOpenness} emotion={emotion} />

        {/* Sakal */}
        {features.beard !== "none" && renderBeard(features)}
      </g>
    </svg>
  );
};

// --- Yardımcı bileşenler ---

const Eye: React.FC<{ cx: number; cy: number; openness: number }> = ({ cx, cy, openness }) => (
  <g>
    {/* Beyaz */}
    <ellipse cx={cx} cy={cy} rx={22} ry={18 * openness} fill="#fff" stroke="#222" strokeWidth={2.5} />
    {/* Iris */}
    {openness > 0.3 && (
      <>
        <circle cx={cx} cy={cy} r={9 * openness} fill="#2a2010" />
        <circle cx={cx - 3} cy={cy - 3} r={3} fill="#fff" />
      </>
    )}
  </g>
);

const Eyebrow: React.FC<{ x: number; y: number; color: string; style: string; angle?: number; flipped?: boolean }> = ({ x, y, color, style, angle = 0, flipped }) => {
  const thickness = style === "thick" ? 14 : style === "thin" ? 7 : 10;
  const width = 50;
  const rotation = flipped ? -angle : angle;
  return (
    <g transform={`rotate(${rotation} ${x + width / 2} ${y})`}>
      <rect x={x} y={y} width={width} height={thickness} rx={thickness / 2} fill={color} />
    </g>
  );
};

const Mouth: React.FC<{ openness: number; emotion: string }> = ({ openness, emotion }) => {
  // Smile/frown curvature
  const curveDown = emotion === "hüzünlü" || emotion === "sinirli" ? 10 : 0;
  const curveUp = emotion === "alaycı" ? -10 : 0;
  const cy = 380;
  const lipOpen = openness * 30; // open: 30 piksel
  return (
    <g>
      {/* Üst dudak çizgisi */}
      <path
        d={`M ${SIZE / 2 - 40} ${cy + curveUp} Q ${SIZE / 2} ${cy - 5 + curveDown + curveUp} ${SIZE / 2 + 40} ${cy + curveUp}`}
        fill="none" stroke="#5a2a1a" strokeWidth={4} strokeLinecap="round"
      />
      {/* Açık ağız (siyah oval) */}
      {openness > 0.35 && (
        <ellipse cx={SIZE / 2} cy={cy + lipOpen / 2 + curveDown} rx={28} ry={lipOpen / 2} fill="#3a1010" />
      )}
      {/* Alt dudak (kapalıysa düz, açıksa daha aşağıda) */}
      <path
        d={`M ${SIZE / 2 - 38} ${cy + 5 + curveUp + lipOpen} Q ${SIZE / 2} ${cy + 12 + curveDown + lipOpen} ${SIZE / 2 + 38} ${cy + 5 + curveUp + lipOpen}`}
        fill="none" stroke="#5a2a1a" strokeWidth={4} strokeLinecap="round"
      />
    </g>
  );
};

// --- Saç render ---
function renderHair(f: CharacterFeatures, layer: "back" | "front") {
  if (f.hair === "bald") {
    // Kel — sadece kafa yan/arkasında hafif kalıntı
    if (layer === "back") {
      return (
        <path d={`M 150 240 Q 150 360 270 380 Q 390 360 390 240`}
              fill={f.hairColor} opacity={0.25} />
      );
    }
    return null;
  }

  const styles: Record<string, JSX.Element> = {
    "short-dark": (
      <path d={`M 135 210 Q 200 100 270 100 Q 340 100 405 210 Q 380 170 270 165 Q 160 170 135 210 Z`}
            fill={f.hairColor} />
    ),
    "short-gray": (
      <path d={`M 135 210 Q 200 110 270 110 Q 340 110 405 210 Q 380 175 270 175 Q 160 175 135 210 Z`}
            fill={f.hairColor} />
    ),
    "wavy-silver": (
      <g>
        <path d={`M 130 220 Q 180 80 270 90 Q 360 80 410 220 Q 370 150 320 155 Q 270 165 220 155 Q 170 150 130 220 Z`}
              fill={f.hairColor} />
        {/* Wavy texture */}
        <path d={`M 160 180 Q 200 160 230 175 M 230 175 Q 270 155 310 175 M 310 175 Q 340 160 380 180`}
              fill="none" stroke={shade(f.hairColor, -30)} strokeWidth={3} />
      </g>
    ),
    "curly-dark": (
      <g>
        <circle cx={170} cy={170} r={35} fill={f.hairColor} />
        <circle cx={220} cy={140} r={40} fill={f.hairColor} />
        <circle cx={280} cy={130} r={42} fill={f.hairColor} />
        <circle cx={340} cy={145} r={40} fill={f.hairColor} />
        <circle cx={390} cy={175} r={35} fill={f.hairColor} />
      </g>
    ),
    "short-brown": (
      <path d={`M 140 215 Q 200 110 270 105 Q 340 110 400 215 Q 380 175 270 170 Q 160 175 140 215 Z`}
            fill={f.hairColor} />
    ),
    "messy-gray": (
      <g>
        <path d={`M 125 220 Q 180 70 270 80 Q 360 70 415 220 Q 380 140 320 160 Q 270 170 220 160 Q 160 140 125 220 Z`}
              fill={f.hairColor} />
        <path d={`M 175 130 Q 220 100 250 120 M 290 120 Q 320 100 365 130`}
              fill="none" stroke={shade(f.hairColor, -25)} strokeWidth={4} />
      </g>
    ),
    "neat-white": (
      <path d={`M 145 210 Q 200 115 270 115 Q 340 115 395 210 Q 370 180 270 180 Q 170 180 145 210 Z`}
            fill={f.hairColor} />
    ),
  };

  return layer === "front" ? styles[f.hair] || null : null;
}

function renderGlasses(style: "thick-square" | "thin-round") {
  const isThick = style === "thick-square";
  const stroke = isThick ? 6 : 3;
  if (isThick) {
    return (
      <g>
        <rect x={195} y={220} width={50} height={40} rx={4} fill="none" stroke="#1a1a1a" strokeWidth={stroke} />
        <rect x={295} y={220} width={50} height={40} rx={4} fill="none" stroke="#1a1a1a" strokeWidth={stroke} />
        <line x1={245} y1={240} x2={295} y2={240} stroke="#1a1a1a" strokeWidth={stroke} />
      </g>
    );
  }
  return (
    <g>
      <circle cx={220} cy={240} r={26} fill="none" stroke="#3a3a3a" strokeWidth={stroke} />
      <circle cx={320} cy={240} r={26} fill="none" stroke="#3a3a3a" strokeWidth={stroke} />
      <line x1={246} y1={240} x2={294} y2={240} stroke="#3a3a3a" strokeWidth={stroke} />
    </g>
  );
}

function renderMustache(style: "thick-black" | "thick-gray" | "thick-white") {
  const color = style === "thick-black" ? "#1a1a1a" : style === "thick-gray" ? "#888" : "#e8e8e8";
  return (
    <path d={`M ${SIZE / 2 - 50} 355 Q ${SIZE / 2 - 25} 340 ${SIZE / 2} 355 Q ${SIZE / 2 + 25} 340 ${SIZE / 2 + 50} 355 Q ${SIZE / 2 + 25} 372 ${SIZE / 2} 365 Q ${SIZE / 2 - 25} 372 ${SIZE / 2 - 50} 355 Z`}
          fill={color} />
  );
}

function renderBeard(f: CharacterFeatures) {
  const color = f.beard === "stubble" ? shade(f.skinTone, -50) : "#1a1a1a";
  const opacity = f.beard === "stubble" ? 0.45 : 1.0;
  return (
    <path d={`M 165 370 Q 200 440 270 445 Q 340 440 375 370 Q 360 405 320 415 Q 270 425 220 415 Q 180 405 165 370 Z`}
          fill={color} opacity={opacity} />
  );
}

// Hex shade utility
function shade(hex: string, amt: number): string {
  const num = parseInt(hex.replace("#", ""), 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + amt));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (num & 255) + amt));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}
