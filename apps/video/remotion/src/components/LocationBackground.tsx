/**
 * Lokasyon arka planları — HIKAYE şablonu için.
 * Her mekan kendine özgü renk paleti + basit silüet/gradyan.
 * Karakter fotoğrafı bu arka planın üzerine bindirilir.
 */
import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { Location } from "../types";

const W = 1080;
const H = 1920;

type Props = {
  location?: Location | null;
  // İsteğe bağlı kulüp rengi tonu — bazı sahnelerde fon ipucu
  accentColor?: string;
};

export const LocationBackground: React.FC<Props> = ({ location, accentColor }) => {
  if (!location) return null;
  return (
    <AbsoluteFill style={{ overflow: "hidden", zIndex: 0 }}>
      {location === "ofis" && <OfisBg accent={accentColor} />}
      {location === "stadyum" && <StadyumBg />}
      {location === "telefon" && <TelefonBg />}
      {location === "havaalani" && <HavaalaniBg />}
      {location === "ucak" && <UcakBg />}
      {location === "ev" && <EvBg />}
      {location === "restoran" && <RestoranBg />}
      {location === "banka" && <BankaBg />}
      {location === "sokak" && <SokakBg />}
      {location === "rop" && <RopBg />}
    </AbsoluteFill>
  );
};

// === OFİS — koyu lacivert + altın aksanlı ===
const OfisBg: React.FC<{ accent?: string }> = ({ accent = "#fbbf24" }) => (
  <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="ofis-grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#0f172a" />
        <stop offset="100%" stopColor="#1e293b" />
      </linearGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#ofis-grad)" />
    {/* Pencereler — şehir manzarası */}
    <g opacity="0.18">
      {Array.from({ length: 18 }).map((_, i) => (
        <rect
          key={i}
          x={60 + (i % 6) * 165}
          y={400 + Math.floor(i / 6) * 220}
          width={120}
          height={150}
          fill={accent}
          rx={6}
        />
      ))}
    </g>
    {/* Masa silueti — alt kısım */}
    <rect x="0" y={H - 480} width={W} height={480} fill="#1a1f2e" />
    <rect x="0" y={H - 500} width={W} height={20} fill={accent} opacity="0.4" />
    {/* Kahve fincanı */}
    <g transform={`translate(${W / 2 - 50}, ${H - 380})`}>
      <ellipse cx="50" cy="80" rx="50" ry="14" fill="#3a2818" />
      <path d="M0,80 L0,30 Q0,15 15,15 L85,15 Q100,15 100,30 L100,80 Z" fill="#5a3a25" />
      <ellipse cx="50" cy="22" rx="35" ry="8" fill="#2a1808" />
      <path d="M100,40 Q120,40 120,55 Q120,70 100,70" stroke="#5a3a25" strokeWidth="6" fill="none" />
    </g>
  </svg>
);

// === STADYUM — yeşil saha + spot ışıklar ===
const StadyumBg: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id="stad-grad" cx="0.5" cy="0.3" r="0.9">
          <stop offset="0%" stopColor="#1a4d2e" />
          <stop offset="60%" stopColor="#0a1f12" />
          <stop offset="100%" stopColor="#000" />
        </radialGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#stad-grad)" />
      {/* Saha çizgileri (perspektif) */}
      <g opacity="0.4" stroke="#fff" strokeWidth="3" fill="none">
        <path d={`M${W * 0.15},${H * 0.95} L${W * 0.45},${H * 0.5}`} />
        <path d={`M${W * 0.85},${H * 0.95} L${W * 0.55},${H * 0.5}`} />
        <path d={`M0,${H * 0.5} L${W},${H * 0.5}`} opacity="0.5" />
      </g>
      {/* Spot ışıklar — animasyonlu */}
      {[0.2, 0.5, 0.8].map((x, i) => {
        const flicker = 0.6 + 0.4 * Math.sin((frame + i * 15) / 8);
        return (
          <g key={i}>
            <circle cx={W * x} cy={H * 0.12} r="40" fill="#fffacd" opacity={flicker * 0.4} />
            <path
              d={`M${W * x},${H * 0.12} L${W * (x - 0.15)},${H * 0.6} L${W * (x + 0.15)},${H * 0.6} Z`}
              fill="#fffacd"
              opacity={flicker * 0.08}
            />
          </g>
        );
      })}
    </svg>
  );
};

// === TELEFON — split screen siyah ===
const TelefonBg: React.FC = () => (
  <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
    <rect width="100%" height="100%" fill="#000" />
    {/* Üst yarı — gradient */}
    <defs>
      <linearGradient id="phone-top" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#1e1b4b" />
        <stop offset="100%" stopColor="#0f0e2e" />
      </linearGradient>
      <linearGradient id="phone-bot" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#581c87" />
        <stop offset="100%" stopColor="#2e0e44" />
      </linearGradient>
    </defs>
    <rect x="0" y="0" width={W} height={H / 2 - 10} fill="url(#phone-top)" />
    <rect x="0" y={H / 2 + 10} width={W} height={H / 2 - 10} fill="url(#phone-bot)" />
    {/* Orta bant */}
    <rect x="0" y={H / 2 - 10} width={W} height="20" fill="#ffd700" opacity="0.3" />
    {/* Telefon ikonları — dalga */}
    {[0, 1, 2].map((i) => (
      <circle
        key={i}
        cx={W / 2}
        cy={H / 2}
        r={50 + i * 60}
        fill="none"
        stroke="#fff"
        strokeWidth="2"
        opacity={0.15 - i * 0.04}
      />
    ))}
  </svg>
);

// === HAVAALANI — terminal cam tavan + uçak silueti ===
const HavaalaniBg: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="hav-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#dbeafe" />
          <stop offset="60%" stopColor="#bfdbfe" />
          <stop offset="100%" stopColor="#93c5fd" />
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#hav-grad)" />
      {/* Cam tavan kafesi */}
      <g stroke="#475569" strokeWidth="3" opacity="0.5" fill="none">
        {Array.from({ length: 10 }).map((_, i) => (
          <line key={`v-${i}`} x1={i * (W / 10)} y1="0" x2={i * (W / 10)} y2={H * 0.3} />
        ))}
        {Array.from({ length: 4 }).map((_, i) => (
          <line key={`h-${i}`} x1="0" y1={i * (H * 0.3 / 4)} x2={W} y2={i * (H * 0.3 / 4)} />
        ))}
      </g>
      {/* Uçak silueti — hareket */}
      <g transform={`translate(${(frame * 3) % (W + 400) - 200}, ${H * 0.18}) scale(0.6)`}>
        <path
          d="M0,30 L60,20 L120,15 L180,20 L240,30 L180,40 L120,45 L60,40 Z M120,15 L130,-10 L150,-10 L160,15 M60,20 L40,5 L50,20 M180,20 L200,5 L190,20"
          fill="#1e293b"
          opacity="0.4"
        />
      </g>
      {/* Yer — gradyan koridor */}
      <rect x="0" y={H * 0.7} width={W} height={H * 0.3} fill="#cbd5e1" />
      {/* Bagaj bandı çizgi */}
      <rect x="0" y={H - 200} width={W} height="80" fill="#475569" opacity="0.5" />
      <rect x="0" y={H - 195} width={W} height="6" fill="#fbbf24" />
    </svg>
  );
};

// === UÇAK — kabin içi ===
const UcakBg: React.FC = () => (
  <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="cabin-grad" x1="0.5" y1="0" x2="0.5" y2="1">
        <stop offset="0%" stopColor="#fef3c7" />
        <stop offset="100%" stopColor="#fde68a" />
      </linearGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#cabin-grad)" />
    {/* Kavisli kabin tavanı */}
    <path d={`M0,0 L0,${H * 0.15} Q${W / 2},${H * 0.05} ${W},${H * 0.15} L${W},0 Z`} fill="#fff7ed" />
    {/* Pencereler — yan dizilim */}
    {[0.2, 0.4, 0.6, 0.8].map((y) => (
      <g key={y} transform={`translate(${W * 0.78}, ${H * y})`}>
        <rect width="180" height="220" rx="80" fill="#3b82f6" opacity="0.8" />
        <rect x="20" y="20" width="140" height="180" rx="60" fill="#dbeafe" opacity="0.6" />
        {/* Bulutlar pencereden */}
        <ellipse cx="90" cy="80" rx="50" ry="20" fill="#fff" opacity="0.7" />
        <ellipse cx="90" cy="130" rx="60" ry="25" fill="#fff" opacity="0.5" />
      </g>
    ))}
    {/* Koltuk silueti — alt */}
    <rect x="0" y={H - 320} width={W} height={320} fill="#92400e" opacity="0.8" />
    <rect x="0" y={H - 320} width={W} height="20" fill="#451a03" opacity="0.6" />
  </svg>
);

// === EV — oturma odası ===
const EvBg: React.FC = () => (
  <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="ev-grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#fef3c7" />
        <stop offset="60%" stopColor="#fbbf24" stopOpacity="0.3" />
        <stop offset="100%" stopColor="#92400e" stopOpacity="0.5" />
      </linearGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#ev-grad)" />
    {/* Duvar */}
    <rect width={W} height={H * 0.7} fill="#fef3c7" />
    {/* Tablo */}
    <rect x={W * 0.1} y={H * 0.15} width={W * 0.3} height={H * 0.2} fill="#92400e" stroke="#451a03" strokeWidth="6" />
    <rect x={W * 0.1 + 20} y={H * 0.15 + 20} width={W * 0.3 - 40} height={H * 0.2 - 40} fill="#dcfce7" />
    {/* Pencere */}
    <rect x={W * 0.55} y={H * 0.12} width={W * 0.35} height={H * 0.3} fill="#dbeafe" stroke="#92400e" strokeWidth="8" />
    <line x1={W * 0.725} y1={H * 0.12} x2={W * 0.725} y2={H * 0.42} stroke="#92400e" strokeWidth="6" />
    <line x1={W * 0.55} y1={H * 0.27} x2={W * 0.9} y2={H * 0.27} stroke="#92400e" strokeWidth="6" />
    {/* Koltuk */}
    <rect x="0" y={H * 0.7} width={W} height={H * 0.3} fill="#7c2d12" />
    <rect x="0" y={H * 0.7} width={W} height="40" fill="#451a03" />
    {/* Halı */}
    <ellipse cx={W / 2} cy={H * 0.95} rx={W * 0.45} ry="40" fill="#dc2626" opacity="0.5" />
  </svg>
);

// === RESTORAN ===
const RestoranBg: React.FC = () => (
  <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="res-grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#1c1917" />
        <stop offset="100%" stopColor="#451a03" />
      </linearGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#res-grad)" />
    {/* Avize ışıkları */}
    {[0.25, 0.5, 0.75].map((x, i) => (
      <g key={i}>
        <circle cx={W * x} cy={H * 0.18} r="80" fill="#fde047" opacity="0.4" />
        <circle cx={W * x} cy={H * 0.18} r="30" fill="#fef9c3" />
        <line x1={W * x} y1="0" x2={W * x} y2={H * 0.13} stroke="#78350f" strokeWidth="3" />
      </g>
    ))}
    {/* Masa */}
    <ellipse cx={W / 2} cy={H * 0.78} rx={W * 0.45} ry="80" fill="#7c2d12" />
    <ellipse cx={W / 2} cy={H * 0.77} rx={W * 0.43} ry="60" fill="#fff7ed" />
    {/* Şarap kadehi */}
    <g transform={`translate(${W * 0.7}, ${H * 0.5})`}>
      <path d="M0,0 Q-30,30 -30,80 Q-30,120 0,140 Q30,120 30,80 Q30,30 0,0 Z" fill="#7f1d1d" opacity="0.8" />
      <rect x="-3" y="140" width="6" height="60" fill="#94a3b8" />
      <ellipse cx="0" cy="200" rx="30" ry="6" fill="#94a3b8" />
    </g>
  </svg>
);

// === BANKA / KASA ===
const BankaBg: React.FC = () => (
  <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="bank-grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#064e3b" />
        <stop offset="100%" stopColor="#022c22" />
      </linearGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#bank-grad)" />
    {/* Kasalar — duvarda mermer örüntü */}
    <g>
      {Array.from({ length: 5 }).map((_, i) =>
        Array.from({ length: 7 }).map((_, j) => (
          <rect
            key={`${i}-${j}`}
            x={j * 160 + 20}
            y={i * 200 + 200}
            width="130"
            height="170"
            fill="#16a34a"
            opacity="0.15"
            stroke="#22c55e"
            strokeWidth="2"
          />
        ))
      )}
    </g>
    {/* $ ikonları */}
    {Array.from({ length: 14 }).map((_, i) => (
      <text
        key={i}
        x={50 + (i % 4) * 280}
        y={300 + Math.floor(i / 4) * 380}
        fill="#fde047"
        fontSize="120"
        opacity="0.1"
        fontWeight="bold"
      >
        $
      </text>
    ))}
    {/* Alt masa */}
    <rect x="0" y={H - 360} width={W} height={360} fill="#1c1917" />
    <rect x="0" y={H - 380} width={W} height="20" fill="#fde047" opacity="0.6" />
  </svg>
);

// === SOKAK ===
const SokakBg: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="sok-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#0c4a6e" />
          <stop offset="50%" stopColor="#0e7490" />
          <stop offset="100%" stopColor="#1c1917" />
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#sok-grad)" />
      {/* Binalar */}
      {[0, 1, 2, 3].map((i) => (
        <rect
          key={i}
          x={i * (W / 4)}
          y={H * 0.3 - i * 30}
          width={W / 4}
          height={H * 0.5 + i * 30}
          fill={`hsl(${30 + i * 20}, 30%, ${15 + i * 5}%)`}
        />
      ))}
      {/* Sokak lambaları */}
      {[0.15, 0.5, 0.85].map((x, i) => (
        <g key={i}>
          <line x1={W * x} y1={H * 0.55} x2={W * x} y2={H * 0.85} stroke="#1c1917" strokeWidth="6" />
          <circle cx={W * x} cy={H * 0.55} r="25" fill="#fef9c3" opacity={0.8 + 0.2 * Math.sin((frame + i * 30) / 10)} />
          <circle cx={W * x} cy={H * 0.55} r="60" fill="#fef9c3" opacity="0.15" />
        </g>
      ))}
      {/* Asfalt */}
      <rect x="0" y={H * 0.85} width={W} height={H * 0.15} fill="#1c1917" />
      {/* Yol çizgileri */}
      {[0, 1, 2, 3].map((i) => (
        <rect
          key={i}
          x={i * (W / 4) + 100}
          y={H * 0.93}
          width="80"
          height="10"
          fill="#fef9c3"
          opacity="0.7"
        />
      ))}
    </svg>
  );
};

// === RÖPORTAJ — basın mikrofonları ===
const RopBg: React.FC = () => (
  <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
    <defs>
      <radialGradient id="rop-grad" cx="0.5" cy="0.3" r="0.7">
        <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.3" />
        <stop offset="100%" stopColor="#0f172a" />
      </radialGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#rop-grad)" />
    {/* Flash patlamaları */}
    {[0.2, 0.4, 0.6, 0.8].map((x, i) => (
      <g key={i}>
        <circle cx={W * x} cy={H * 0.25} r="14" fill="#fff" />
        <circle cx={W * x} cy={H * 0.25} r="40" fill="#fff" opacity="0.2" />
      </g>
    ))}
    {/* Mikrofonlar alttan yukarı */}
    {[0.25, 0.4, 0.5, 0.6, 0.75].map((x, i) => (
      <g key={i} transform={`translate(${W * x}, ${H * 0.75}) rotate(${(i - 2) * 8})`}>
        <rect x="-12" y="0" width="24" height="200" fill="#1c1917" />
        <ellipse cx="0" cy="-10" rx="40" ry="55" fill="#374151" />
        <ellipse cx="0" cy="-10" rx="32" ry="45" fill="#1c1917" />
        <rect x="-20" y={-50 - i * 5} width="40" height={20 + i * 3} fill="#dc2626" rx="3" />
      </g>
    ))}
  </svg>
);
