/**
 * El/kol pose library — Rick & Morty / Disenchantment tarzı SVG çizgi karakter elleri.
 *
 * Karakter görselinin üstüne SVG overlay olarak bindirilir.
 * Pose adı → SVG path + transform animasyon.
 *
 * Kullanım:
 *   <ArmOverlay pose="point" side="right" skinTone="#d4a373" />
 */
import { useCurrentFrame } from "remotion";

export type ArmPose =
  | "neutral"     // yanlarda, gevşek
  | "point"       // işaret parmağı uzatma
  | "wave"        // el sallama
  | "fist_up"     // yumruk yukarı (raise-fist)
  | "phone"       // telefonu kulağa yaslama
  | "facepalm"    // eli yüzde
  | "thinking"    // eli çenede
  | "arms_crossed" // kollar göğsünde
  | "shrug"       // omuzlar yukarı, eller açık
  | "open_arms";  // kollar açık (kucaklama)

export type ArmSide = "left" | "right" | "both";

export interface ArmOverlayProps {
  pose: ArmPose;
  side?: ArmSide;
  skinTone?: string;
  shirtColor?: string;
  /** Sahne içi pozisyon (karakterin gövdesine göre relatif) */
  scale?: number;
  /** Frame bazlı opsiyonel hareket fazı */
  phase?: number;
}

const SKIN_DEFAULT = "#d4a373";
const SHIRT_DEFAULT = "#1f2937";

/** Renkler için yardımcı: tonu koyulaştır (gölge için) */
function darken(hex: string, amount = 0.2): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const adj = (v: number) => Math.max(0, Math.floor(v * (1 - amount)));
  return `#${adj(r).toString(16).padStart(2, "0")}${adj(g).toString(16).padStart(2, "0")}${adj(b).toString(16).padStart(2, "0")}`;
}

/**
 * Tek bir kol SVG'si döner — pose'a göre çizim değişir.
 * Karakter gövdesinin yanında 50% genişliği kaplar.
 */
export const ArmOverlay: React.FC<ArmOverlayProps> = ({
  pose,
  side = "right",
  skinTone = SKIN_DEFAULT,
  shirtColor = SHIRT_DEFAULT,
  scale = 1,
  phase: phaseProp,
}) => {
  const frame = useCurrentFrame();
  const phase = phaseProp ?? frame;
  const skinShadow = darken(skinTone, 0.25);
  const shirtShadow = darken(shirtColor, 0.3);

  // Pose'a göre animasyon parametreleri
  const sway = Math.sin(phase * 0.15) * 2;  // hafif sallanma

  // SVG koordinat sistemi: 200x300 (kol boyu portrait)
  // origin (100, 0) — omuz noktası
  const arms = renderArm(pose, {
    skinTone, skinShadow, shirtColor, shirtShadow, phase,
  });

  // Side'a göre flip
  const flipX = side === "left" ? -1 : 1;
  const positionStyles: React.CSSProperties = side === "left"
    ? { left: "0%", bottom: "10%" }
    : { right: "0%", bottom: "10%" };

  return (
    <div
      style={{
        position: "absolute",
        width: "32%",
        height: "55%",
        ...positionStyles,
        pointerEvents: "none",
        transform: `scale(${scale * flipX}, ${scale}) translateY(${sway}px)`,
        transformOrigin: side === "left" ? "right top" : "left top",
        zIndex: 5,
      }}
    >
      <svg
        viewBox="0 0 200 300"
        width="100%"
        height="100%"
        style={{ filter: "drop-shadow(0 4px 8px rgba(0,0,0,0.35))" }}
      >
        {arms}
      </svg>
    </div>
  );
};


// --- Pose-specific SVG paths ---

interface PoseColors {
  skinTone: string;
  skinShadow: string;
  shirtColor: string;
  shirtShadow: string;
  phase: number;
}

function renderArm(pose: ArmPose, c: PoseColors): React.ReactNode {
  switch (pose) {
    case "point":
      return <PointingArm {...c} />;
    case "wave":
      return <WavingArm {...c} />;
    case "fist_up":
      return <FistUpArm {...c} />;
    case "phone":
      return <PhoneArm {...c} />;
    case "facepalm":
      return <FacepalmArm {...c} />;
    case "thinking":
      return <ThinkingArm {...c} />;
    case "arms_crossed":
      return <CrossedArms {...c} />;
    case "shrug":
      return <ShruggingArm {...c} />;
    case "open_arms":
      return <OpenArms {...c} />;
    case "neutral":
    default:
      return <NeutralArm {...c} />;
  }
}

// Helper: omuz başlangıç noktası
const SHOULDER = "M 40 30 Q 40 0 100 0 Q 160 0 160 30";

// --- POSE: Neutral (yanda gevşek) ---
const NeutralArm: React.FC<PoseColors> = ({ skinTone, skinShadow, shirtColor, shirtShadow }) => (
  <g>
    {/* Üst kol (omuz → dirsek) */}
    <path
      d="M 80 20 Q 70 80 75 150 L 110 150 Q 115 80 100 20 Z"
      fill={shirtColor} stroke={shirtShadow} strokeWidth="3" strokeLinejoin="round"
    />
    {/* Ön kol (dirsek → bilek) */}
    <path
      d="M 75 150 Q 78 200 82 250 L 105 250 Q 110 200 110 150 Z"
      fill={shirtColor} stroke={shirtShadow} strokeWidth="3" strokeLinejoin="round"
    />
    {/* El */}
    <ellipse cx="92" cy="270" rx="14" ry="18" fill={skinTone} stroke={skinShadow} strokeWidth="2.5" />
  </g>
);

// --- POSE: Pointing (ileri uzanan kol + işaret parmağı) ---
const PointingArm: React.FC<PoseColors> = ({ skinTone, skinShadow, shirtColor, shirtShadow, phase }) => {
  // Hafif yukarı aşağı vurgu
  const lift = Math.sin(phase * 0.2) * 3;
  return (
    <g transform={`translate(0, ${lift})`}>
      {/* Üst kol — diagonal (omuz → dirsek dışa) */}
      <path
        d="M 75 25 Q 110 60 140 90 L 165 75 Q 130 40 100 15 Z"
        fill={shirtColor} stroke={shirtShadow} strokeWidth="3" strokeLinejoin="round"
      />
      {/* Ön kol — düz uzatılmış */}
      <path
        d="M 140 90 L 195 110 L 195 132 L 140 115 Z"
        fill={skinTone} stroke={skinShadow} strokeWidth="3" strokeLinejoin="round"
      />
      {/* Yumruk (parmaklar büküktü) */}
      <circle cx="195" cy="121" r="14" fill={skinTone} stroke={skinShadow} strokeWidth="2.5" />
      {/* İşaret parmağı */}
      <rect x="200" y="116" width="22" height="10" rx="5" fill={skinTone} stroke={skinShadow} strokeWidth="2.5" />
    </g>
  );
};

// --- POSE: Waving (el sallama) ---
const WavingArm: React.FC<PoseColors> = ({ skinTone, skinShadow, shirtColor, shirtShadow, phase }) => {
  const wave = Math.sin(phase * 0.6) * 18;
  return (
    <g>
      {/* Üst kol — yukarı (omuz seviyesi) */}
      <path
        d="M 75 25 Q 90 15 130 5 L 145 25 Q 110 40 90 50 Z"
        fill={shirtColor} stroke={shirtShadow} strokeWidth="3" strokeLinejoin="round"
      />
      {/* Ön kol — animate sallama */}
      <g transform={`rotate(${wave} 130 25)`}>
        <path
          d="M 130 5 L 165 -45 L 180 -35 L 155 25 Z"
          fill={skinTone} stroke={skinShadow} strokeWidth="3" strokeLinejoin="round"
        />
        {/* El açık — 5 parmak */}
        <g transform="translate(173, -50)">
          <ellipse cx="0" cy="0" rx="16" ry="20" fill={skinTone} stroke={skinShadow} strokeWidth="2.5" />
          <line x1="-10" y1="-18" x2="-10" y2="-30" stroke={skinShadow} strokeWidth="3" strokeLinecap="round" />
          <line x1="-3" y1="-20" x2="-3" y2="-34" stroke={skinShadow} strokeWidth="3" strokeLinecap="round" />
          <line x1="5" y1="-20" x2="5" y2="-32" stroke={skinShadow} strokeWidth="3" strokeLinecap="round" />
          <line x1="12" y1="-15" x2="14" y2="-26" stroke={skinShadow} strokeWidth="3" strokeLinecap="round" />
        </g>
      </g>
    </g>
  );
};

// --- POSE: Fist up (yumruk yukarı — yengi gesture) ---
const FistUpArm: React.FC<PoseColors> = ({ skinTone, skinShadow, shirtColor, shirtShadow, phase }) => {
  const pump = Math.sin(phase * 0.5) * 8;
  return (
    <g transform={`translate(0, ${-pump})`}>
      {/* Üst kol yukarı */}
      <path
        d="M 75 25 Q 90 10 120 -30 L 145 -20 Q 115 20 95 45 Z"
        fill={shirtColor} stroke={shirtShadow} strokeWidth="3" strokeLinejoin="round"
      />
      {/* Ön kol dik yukarı */}
      <rect x="115" y="-90" width="28" height="68" fill={skinTone} stroke={skinShadow} strokeWidth="3" rx="6" />
      {/* Yumruk */}
      <circle cx="129" cy="-105" r="18" fill={skinTone} stroke={skinShadow} strokeWidth="3" />
      {/* Yumruk parmak çizgileri */}
      <line x1="118" y1="-110" x2="140" y2="-110" stroke={skinShadow} strokeWidth="2" />
      <line x1="118" y1="-100" x2="140" y2="-100" stroke={skinShadow} strokeWidth="2" />
    </g>
  );
};

// --- POSE: Phone (telefonu kulağa yaslamış) ---
const PhoneArm: React.FC<PoseColors> = ({ skinTone, skinShadow, shirtColor, shirtShadow }) => (
  <g>
    {/* Üst kol bükük yukarı */}
    <path
      d="M 75 25 Q 100 15 130 5 L 145 35 Q 110 45 85 55 Z"
      fill={shirtColor} stroke={shirtShadow} strokeWidth="3" strokeLinejoin="round"
    />
    {/* Ön kol — kulağa doğru */}
    <path
      d="M 130 5 Q 140 -10 145 -35 L 165 -35 Q 165 -5 155 30 Z"
      fill={skinTone} stroke={skinShadow} strokeWidth="3" strokeLinejoin="round"
    />
    {/* El (telefonu tutuyor) */}
    <ellipse cx="155" cy="-35" rx="14" ry="18" fill={skinTone} stroke={skinShadow} strokeWidth="2.5" />
    {/* Telefon */}
    <rect x="148" y="-58" width="14" height="28" rx="3" fill="#222" stroke="#000" strokeWidth="2" />
    <rect x="150" y="-55" width="10" height="20" rx="2" fill="#3b82f6" />
  </g>
);

// --- POSE: Facepalm (eli yüzde — utanç anı) ---
const FacepalmArm: React.FC<PoseColors> = ({ skinTone, skinShadow, shirtColor, shirtShadow }) => (
  <g>
    {/* Üst kol */}
    <path
      d="M 75 25 Q 100 10 125 -5 L 145 25 Q 115 40 90 50 Z"
      fill={shirtColor} stroke={shirtShadow} strokeWidth="3" strokeLinejoin="round"
    />
    {/* Ön kol — yüze doğru çapraz */}
    <path
      d="M 125 -5 Q 105 -30 75 -50 L 60 -30 Q 80 -10 110 25 Z"
      fill={skinTone} stroke={skinShadow} strokeWidth="3" strokeLinejoin="round"
    />
    {/* El (yüze yapışmış) */}
    <ellipse cx="65" cy="-50" rx="22" ry="20" fill={skinTone} stroke={skinShadow} strokeWidth="3" />
    {/* Parmaklar yaygın */}
    <ellipse cx="50" cy="-65" rx="6" ry="14" fill={skinTone} stroke={skinShadow} strokeWidth="2" />
    <ellipse cx="65" cy="-72" rx="6" ry="14" fill={skinTone} stroke={skinShadow} strokeWidth="2" />
    <ellipse cx="80" cy="-68" rx="6" ry="14" fill={skinTone} stroke={skinShadow} strokeWidth="2" />
  </g>
);

// --- POSE: Thinking (eli çenede) ---
const ThinkingArm: React.FC<PoseColors> = ({ skinTone, skinShadow, shirtColor, shirtShadow }) => (
  <g>
    {/* Üst kol bükük */}
    <path
      d="M 80 25 Q 80 70 90 110 L 120 110 Q 115 70 105 25 Z"
      fill={shirtColor} stroke={shirtShadow} strokeWidth="3" strokeLinejoin="round"
    />
    {/* Ön kol yukarı (dirsekten kıvrılma) */}
    <path
      d="M 95 110 Q 90 60 70 20 L 90 5 Q 110 50 120 110 Z"
      fill={skinTone} stroke={skinShadow} strokeWidth="3" strokeLinejoin="round"
    />
    {/* El çenede */}
    <ellipse cx="80" cy="10" rx="16" ry="14" fill={skinTone} stroke={skinShadow} strokeWidth="2.5" />
    {/* İşaret parmağı yukarıda (klasik düşünme pozu) */}
    <rect x="75" y="-15" width="10" height="20" rx="5" fill={skinTone} stroke={skinShadow} strokeWidth="2" />
  </g>
);

// --- POSE: Arms crossed (her iki kol göğsünde) ---
const CrossedArms: React.FC<PoseColors> = ({ skinTone, skinShadow, shirtColor, shirtShadow }) => (
  <g>
    {/* Üst kol */}
    <path
      d="M 75 30 Q 100 50 130 75 L 145 50 Q 120 30 95 15 Z"
      fill={shirtColor} stroke={shirtShadow} strokeWidth="3" strokeLinejoin="round"
    />
    {/* Ön kol diagonal göğüse doğru */}
    <path
      d="M 130 75 Q 90 85 30 80 L 30 105 Q 100 110 145 105 Z"
      fill={shirtColor} stroke={shirtShadow} strokeWidth="3" strokeLinejoin="round"
    />
    {/* El (kıvrık) */}
    <ellipse cx="35" cy="92" rx="14" ry="14" fill={skinTone} stroke={skinShadow} strokeWidth="2.5" />
  </g>
);

// --- POSE: Shrugging (omuzlar yukarı, eller açık dışa) ---
const ShruggingArm: React.FC<PoseColors> = ({ skinTone, skinShadow, shirtColor, shirtShadow, phase }) => {
  const lift = Math.sin(phase * 0.4) * 4;
  return (
    <g transform={`translate(0, ${-lift})`}>
      {/* Üst kol yukarı yan */}
      <path
        d="M 75 25 Q 70 -5 100 -10 L 130 -5 Q 135 30 110 50 Z"
        fill={shirtColor} stroke={shirtShadow} strokeWidth="3" strokeLinejoin="round"
      />
      {/* Ön kol dışa açık */}
      <path
        d="M 110 50 Q 145 75 175 95 L 195 80 Q 165 55 130 30 Z"
        fill={skinTone} stroke={skinShadow} strokeWidth="3" strokeLinejoin="round"
      />
      {/* Açık el — palm up */}
      <ellipse cx="180" cy="92" rx="16" ry="14" fill={skinTone} stroke={skinShadow} strokeWidth="2.5" />
      {/* Parmaklar açık */}
      <line x1="180" y1="80" x2="172" y2="65" stroke={skinShadow} strokeWidth="3" strokeLinecap="round" />
      <line x1="187" y1="80" x2="187" y2="62" stroke={skinShadow} strokeWidth="3" strokeLinecap="round" />
      <line x1="195" y1="83" x2="200" y2="68" stroke={skinShadow} strokeWidth="3" strokeLinecap="round" />
    </g>
  );
};

// --- POSE: Open arms (kucaklama hareketi) ---
const OpenArms: React.FC<PoseColors> = ({ skinTone, skinShadow, shirtColor, shirtShadow }) => (
  <g>
    <path
      d="M 75 25 Q 50 30 25 60 L 35 90 Q 65 60 95 50 Z"
      fill={shirtColor} stroke={shirtShadow} strokeWidth="3" strokeLinejoin="round"
    />
    <path
      d="M 25 60 Q 10 80 0 100 L 18 120 Q 30 95 45 90 Z"
      fill={skinTone} stroke={skinShadow} strokeWidth="3" strokeLinejoin="round"
    />
    <ellipse cx="12" cy="115" rx="16" ry="14" fill={skinTone} stroke={skinShadow} strokeWidth="2.5" />
  </g>
);


// =============================================================================
// ArmOverlayPair — Hem sol hem sağ kolu otomatik çizen kolay wrapper
// =============================================================================

export interface ArmOverlayPairProps {
  pose: ArmPose;
  skinTone?: string;
  shirtColor?: string;
  /** Sadece tek tarafa pose koy — örn point sadece sağ olur */
  asymmetric?: boolean;
}

export const ArmOverlayPair: React.FC<ArmOverlayPairProps> = ({
  pose, skinTone, shirtColor, asymmetric,
}) => {
  // Asymmetric pose'lar: point, phone, wave, thinking → sadece bir tarafta
  // Symmetric: facepalm, fist_up, arms_crossed, shrug, open_arms → her iki kol
  const asymmPoses: ArmPose[] = ["point", "phone", "wave", "thinking"];
  const isAsymmetric = asymmetric ?? asymmPoses.includes(pose);

  if (isAsymmetric) {
    return (
      <>
        <ArmOverlay pose={pose} side="right" skinTone={skinTone} shirtColor={shirtColor} />
        <ArmOverlay pose="neutral" side="left" skinTone={skinTone} shirtColor={shirtColor} />
      </>
    );
  }

  return (
    <>
      <ArmOverlay pose={pose} side="left" skinTone={skinTone} shirtColor={shirtColor} />
      <ArmOverlay pose={pose} side="right" skinTone={skinTone} shirtColor={shirtColor} />
    </>
  );
};
