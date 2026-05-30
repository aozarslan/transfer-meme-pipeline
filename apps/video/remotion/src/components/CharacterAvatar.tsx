import { interpolate, useCurrentFrame, useVideoConfig, spring } from "remotion";
import {
  CHARACTER_FEATURES,
  DEFAULT_FEATURES,
  type CharacterFeatures,
} from "../data/characterFeatures";
import type { WordBoundary, Gesture } from "../types";

/**
 * Programatik SVG karakter avatarı.
 *
 * Animasyon kaynakları:
 *  - audioAmplitudes: gerçek ses amplitude → ağız açıklığı (en doğru lip-sync)
 *  - wordBoundaries: yedek lip-sync (amplitude yoksa)
 *  - emotion: kaş + kafa eğimi + bob hızı
 *  - gesture: nod/shake/laugh/raise-fist gibi vücut hareketleri
 *  - slideIn: sahneye giriş yönü (entry animation)
 */

export interface CharacterAvatarProps {
  name: string;
  emotion?: string;
  gesture?: Gesture;
  talking?: boolean;
  wordBoundaries?: WordBoundary[];
  audioAmplitudes?: number[];
  /** Sahneye giriş yönü: "left", "right", veya "none" */
  slideIn?: "left" | "right" | "none";
}

const SIZE = 540;

export const CharacterAvatar: React.FC<CharacterAvatarProps> = ({
  name,
  emotion = "sakin",
  gesture,
  talking = true,
  wordBoundaries,
  audioAmplitudes,
  slideIn = "none",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const isKnown = name in CHARACTER_FEATURES;
  const features = CHARACTER_FEATURES[name] || DEFAULT_FEATURES;
  const currentMs = (frame / fps) * 1000;

  // --- Entry slide-in ---
  const slideProgress = spring({ frame, fps, config: { damping: 14, stiffness: 90 } });
  const slideOffset = slideIn === "left"
    ? interpolate(slideProgress, [0, 1], [-380, 0])
    : slideIn === "right"
      ? interpolate(slideProgress, [0, 1], [380, 0])
      : 0;
  const entryOpacity = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" });

  // BİLİNMEYEN KARAKTER → silüet mode (Şaşkın Taraftar, Arap Yatırımcı vb.)
  if (!isKnown) {
    return (
      <SilhouetteFigure
        name={name}
        slideOffset={slideOffset}
        entryOpacity={entryOpacity}
        emotion={emotion}
      />
    );
  }

  // --- Head bob (ekran sallanması kapalı — sadece çok hafif breathing) ---
  const baseBobAmp = 0;
  const baseBobFreq = 0.08;
  let bobY = Math.sin(frame * baseBobFreq) * baseBobAmp;
  let tilt = (
    emotion === "dramatik" ? -3 :
    emotion === "hüzünlü" ? 4 :
    emotion === "alaycı" ? -5 :
    0
  );

  // --- Gesture overrides ---
  if (gesture === "nod") {
    bobY = Math.sin(frame * 0.35) * 18;
  } else if (gesture === "shake") {
    tilt = Math.sin(frame * 0.45) * 12;
  } else if (gesture === "laugh") {
    bobY = Math.sin(frame * 0.55) * 14;
    tilt = Math.sin(frame * 0.4) * 4;
  } else if (gesture === "facepalm") {
    tilt = 18;
    bobY = 14;
  } else if (gesture === "raise-fist") {
    bobY = -6 + Math.sin(frame * 0.35) * 4;
  } else if (gesture === "shrug") {
    bobY = -10;
  }

  // --- Eye blink ---
  const blinkCycle = frame % 75;
  const eyeOpenness = blinkCycle < 3 ? 0.15 : 1.0;

  // --- Mouth lip-sync ---
  let mouthOpenness: number;
  if (!talking) {
    mouthOpenness = 0.2;
  } else if (audioAmplitudes && audioAmplitudes.length > 0) {
    // EN İYİ: gerçek audio amplitude → mouth openness
    const ampIdx = Math.min(frame, audioAmplitudes.length - 1);
    const amp = audioAmplitudes[ampIdx] ?? 0;
    // Smoothing: ortalama son 3 frame
    const start = Math.max(0, ampIdx - 2);
    const recent = audioAmplitudes.slice(start, ampIdx + 1);
    const smoothed = recent.reduce((a, b) => a + b, 0) / recent.length;
    mouthOpenness = 0.15 + smoothed * 0.85;
  } else if (wordBoundaries && wordBoundaries.length > 0) {
    // YEDEK: word boundary tahmin
    const activeWord = wordBoundaries.find(
      (wb) => currentMs >= wb.start_ms && currentMs < wb.start_ms + wb.duration_ms
    );
    if (activeWord) {
      const wordProgress = (currentMs - activeWord.start_ms) / activeWord.duration_ms;
      const peak = Math.sin(wordProgress * Math.PI);
      const wobble = 0.15 * Math.sin(frame * 0.8);
      mouthOpenness = 0.3 + peak * 0.55 + wobble;
    } else {
      mouthOpenness = 0.18;
    }
  } else {
    const mouthCycle = frame % 8;
    mouthOpenness = mouthCycle < 4 ? 0.7 : 0.3;
  }

  // Laugh → ağız daha açık
  if (gesture === "laugh") mouthOpenness = Math.max(mouthOpenness, 0.7);
  // Facepalm → kapalı ağız
  if (gesture === "facepalm") mouthOpenness = 0.15;

  // --- Eyebrow emotion ---
  const browLift = (
    emotion === "şaşkın" ? -10 :
    emotion === "dramatik" ? -6 :
    emotion === "sinirli" ? 8 :
    emotion === "hüzünlü" ? 4 :
    gesture === "facepalm" ? 8 :
    0
  );

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width="100%" height="100%" style={{
      opacity: entryOpacity,
      transform: `translateX(${slideOffset}px)`,
    }}>
      <g transform={`translate(0, ${bobY}) rotate(${tilt} ${SIZE / 2} ${SIZE / 2})`}>
        {/* Boyun */}
        <rect x={230} y={420} width={80} height={80} fill={features.skinTone} />

        {renderHair(features, "back")}
        <ellipse cx={SIZE / 2} cy={260} rx={150} ry={170} fill={features.skinTone} />
        <ellipse cx={115} cy={260} rx={22} ry={32} fill={features.skinTone} />
        <ellipse cx={425} cy={260} rx={22} ry={32} fill={features.skinTone} />
        {renderHair(features, "front")}

        {/* Kaşlar */}
        <Eyebrow x={195} y={200 + browLift} color={features.eyebrowColor} style={features.eyebrowStyle} angle={emotion === "sinirli" ? 12 : emotion === "şaşkın" ? -5 : 0} />
        <Eyebrow x={305} y={200 + browLift} color={features.eyebrowColor} style={features.eyebrowStyle} angle={emotion === "sinirli" ? -12 : emotion === "şaşkın" ? 5 : 0} flipped />

        {/* Gözler */}
        <Eye cx={220} cy={240} openness={eyeOpenness} />
        <Eye cx={320} cy={240} openness={eyeOpenness} />

        {features.glasses !== "none" && renderGlasses(features.glasses)}

        <path d={`M ${SIZE / 2 - 8} 260 Q ${SIZE / 2 - 12} 300 ${SIZE / 2} 305 Q ${SIZE / 2 + 12} 300 ${SIZE / 2 + 8} 260`}
              fill="none" stroke={shade(features.skinTone, -20)} strokeWidth={3} />

        {features.mustache !== "none" && renderMustache(features.mustache)}

        <Mouth openness={mouthOpenness} emotion={emotion} />

        {features.beard !== "none" && renderBeard(features)}

        {/* Gesture overlay: raise-fist */}
        {gesture === "raise-fist" && (
          <g>
            <circle cx={SIZE - 40} cy={SIZE - 100} r={35} fill={features.skinTone} stroke="#000" strokeWidth={3} />
            <text x={SIZE - 40} y={SIZE - 90} textAnchor="middle" fontSize="40">✊</text>
          </g>
        )}
        {/* Gesture overlay: facepalm */}
        {gesture === "facepalm" && (
          <ellipse cx={SIZE / 2} cy={290} rx={120} ry={90} fill={features.skinTone} opacity={0.95} />
        )}
      </g>
    </svg>
  );
};

// --- SilhouetteFigure: bilinmeyen karakterler için stilize gölge ---

const SilhouetteFigure: React.FC<{
  name: string;
  slideOffset: number;
  entryOpacity: number;
  emotion: string;
}> = ({ name, slideOffset, entryOpacity, emotion }) => {
  // Renk paleti: koyu siluet + soft glow
  const fillColor = "#1f2937";  // koyu gri
  const accentColor = emotion === "şaşkın" ? "#fbbf24" : emotion === "sinirli" ? "#ef4444" : "#94a3b8";
  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`} width="100%" height="100%" style={{
      opacity: entryOpacity,
      transform: `translateX(${slideOffset}px)`,
    }}>
      {/* Soft glow halo */}
      <defs>
        <radialGradient id="silGlow">
          <stop offset="0%" stopColor={accentColor} stopOpacity="0.35" />
          <stop offset="100%" stopColor={accentColor} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={SIZE / 2} cy={SIZE * 0.4} r={SIZE * 0.45} fill="url(#silGlow)" />

      {/* Gövde silüeti — soyut omuz + boyun + kafa */}
      <g>
        {/* Omuzlar / üst gövde */}
        <path
          d={`M ${SIZE * 0.15} ${SIZE}
              L ${SIZE * 0.15} ${SIZE * 0.65}
              Q ${SIZE * 0.5} ${SIZE * 0.45} ${SIZE * 0.85} ${SIZE * 0.65}
              L ${SIZE * 0.85} ${SIZE}
              Z`}
          fill={fillColor}
        />
        {/* Boyun */}
        <rect x={SIZE * 0.42} y={SIZE * 0.5} width={SIZE * 0.16} height={SIZE * 0.15} fill={fillColor} />
        {/* Kafa */}
        <ellipse cx={SIZE / 2} cy={SIZE * 0.35} rx={SIZE * 0.18} ry={SIZE * 0.22} fill={fillColor} />
        {/* Vurgu: emotion'a göre ufak '?' veya '!' işareti üstte */}
        <text
          x={SIZE * 0.5}
          y={SIZE * 0.18}
          textAnchor="middle"
          fontSize={SIZE * 0.14}
          fontWeight="bold"
          fill={accentColor}
        >
          {emotion === "şaşkın" ? "?" : emotion === "sinirli" ? "!" : "·"}
        </text>
      </g>

      {/* Karakter ismi alt etiket */}
      <rect
        x={SIZE * 0.2}
        y={SIZE * 0.92}
        width={SIZE * 0.6}
        height={SIZE * 0.06}
        rx={SIZE * 0.03}
        fill="#0f172a"
        opacity={0.85}
      />
      <text
        x={SIZE / 2}
        y={SIZE * 0.965}
        textAnchor="middle"
        fontSize={SIZE * 0.038}
        fill="#f1f5f9"
        fontWeight="600"
      >
        {name}
      </text>
    </svg>
  );
};


// --- Yardımcı bileşenler ---

const Eye: React.FC<{ cx: number; cy: number; openness: number }> = ({ cx, cy, openness }) => (
  <g>
    <ellipse cx={cx} cy={cy} rx={22} ry={18 * openness} fill="#fff" stroke="#222" strokeWidth={2.5} />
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
  const curveDown = emotion === "hüzünlü" || emotion === "sinirli" ? 10 : 0;
  const curveUp = emotion === "alaycı" ? -10 : 0;
  const cy = 380;
  const lipOpen = openness * 30;
  // Vokal görünümü: ağız genişliği amplitude ile değişsin
  const mouthWidth = 40 + openness * 8;
  return (
    <g>
      <path
        d={`M ${SIZE / 2 - mouthWidth} ${cy + curveUp} Q ${SIZE / 2} ${cy - 5 + curveDown + curveUp} ${SIZE / 2 + mouthWidth} ${cy + curveUp}`}
        fill="none" stroke="#5a2a1a" strokeWidth={4} strokeLinecap="round"
      />
      {openness > 0.35 && (
        <ellipse cx={SIZE / 2} cy={cy + lipOpen / 2 + curveDown} rx={mouthWidth - 12} ry={lipOpen / 2} fill="#3a1010" />
      )}
      {/* Diş hint - ağız çok açık ise */}
      {openness > 0.6 && (
        <rect x={SIZE / 2 - (mouthWidth - 18)} y={cy + curveDown + 2} width={(mouthWidth - 18) * 2} height={4} fill="#fff" opacity={0.7} />
      )}
      <path
        d={`M ${SIZE / 2 - mouthWidth + 2} ${cy + 5 + curveUp + lipOpen} Q ${SIZE / 2} ${cy + 12 + curveDown + lipOpen} ${SIZE / 2 + mouthWidth - 2} ${cy + 5 + curveUp + lipOpen}`}
        fill="none" stroke="#5a2a1a" strokeWidth={4} strokeLinecap="round"
      />
    </g>
  );
};

// --- Saç render ---
function renderHair(f: CharacterFeatures, layer: "back" | "front") {
  if (f.hair === "bald") {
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

function shade(hex: string, amt: number): string {
  const num = parseInt(hex.replace("#", ""), 16);
  const r = Math.max(0, Math.min(255, ((num >> 16) & 255) + amt));
  const g = Math.max(0, Math.min(255, ((num >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (num & 255) + amt));
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}
