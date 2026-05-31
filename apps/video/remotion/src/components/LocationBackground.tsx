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
const OfisBg: React.FC<{ accent?: string }> = ({ accent = "#fbbf24" }) => {
  const frame = useCurrentFrame();
  // Monitor flicker — sürekli text güncelleme hissi
  const monitorBright = 0.85 + 0.15 * Math.sin(frame / 8);
  // Kahve buharı yukarı çıkar
  const steamY = (frame * 2) % 60;
  return (
  <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="ofis-grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#1a253a" />
        <stop offset="100%" stopColor="#2a3447" />
      </linearGradient>
      <linearGradient id="ofis-wood" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#5b3e2b" />
        <stop offset="100%" stopColor="#3a281b" />
      </linearGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#ofis-grad)" />

    {/* Sol duvar: kitap raf + dosyalar */}
    <g transform="translate(40, 250)">
      <rect width="200" height="700" fill="#3d2818" rx="6" />
      {/* Raflar */}
      {[0, 1, 2, 3].map(i => (
        <g key={i}>
          <rect x="10" y={i * 175 + 10} width="180" height="8" fill="#5b3e2b" />
          {/* Kitaplar */}
          {[0, 1, 2, 3, 4, 5].map(j => (
            <rect
              key={j}
              x={20 + j * 28}
              y={i * 175 + 25}
              width={22}
              height={120}
              fill={["#a83232", "#3261a8", "#3a8a32", "#a87f32", "#7a32a8", "#a83278"][j % 6]}
              opacity="0.85"
            />
          ))}
        </g>
      ))}
    </g>

    {/* Sağ duvar: Çerçeveli portre + kupa */}
    <g transform={`translate(${W - 280}, 240)`}>
      {/* Şampiyonluk kupası raf */}
      <rect width="240" height="20" fill="#5b3e2b" />
      {/* Kupa */}
      <g transform="translate(50, -120)">
        <path d="M30,0 L110,0 L100,80 Q100,120 70,120 Q40,120 40,80 Z" fill={accent} stroke="#806020" strokeWidth="3" />
        <rect x="50" y="115" width="40" height="25" fill={accent} />
        <rect x="30" y="135" width="80" height="15" fill="#806020" />
        {/* Kulplar */}
        <path d="M30,15 Q5,15 5,40 Q5,65 30,65" stroke={accent} strokeWidth="6" fill="none" />
        <path d="M110,15 Q135,15 135,40 Q135,65 110,65" stroke={accent} strokeWidth="6" fill="none" />
      </g>
      {/* Çerçeveli foto */}
      <g transform="translate(140, -130)">
        <rect width="100" height="130" fill="#1a1208" />
        <rect x="6" y="6" width="88" height="118" fill="#2a3a55" />
        {/* Stilize spor sahnesi */}
        <circle cx="50" cy="60" r="22" fill="#fff" opacity="0.6" />
        <circle cx="50" cy="60" r="14" fill="#1a253a" />
      </g>
    </g>

    {/* Masa — alt kısım */}
    <rect x="0" y={H - 480} width={W} height={480} fill="url(#ofis-wood)" />
    <rect x="0" y={H - 500} width={W} height={20} fill={accent} opacity="0.5" />
    {/* Masa parlak refleksi */}
    <rect x="0" y={H - 480} width={W} height={40} fill="#fff" opacity="0.06" />

    {/* Bilgisayar (sol) */}
    <g transform={`translate(80, ${H - 400})`}>
      <rect x="-10" y="0" width="240" height="160" fill="#1a1a1f" rx="6" />
      <rect x="0" y="10" width="220" height="140" fill="#0a2540" rx="2" />
      <rect x="10" y="20" width="200" height="6" fill={accent} opacity="0.8" />
      <rect x="10" y="35" width="160" height="4" fill="#fff" opacity="0.5" />
      <rect x="10" y="45" width="180" height="4" fill="#fff" opacity="0.4" />
      <rect x="10" y="55" width="130" height="4" fill="#fff" opacity="0.4" />
      {/* Stand */}
      <rect x="100" y="160" width="20" height="20" fill="#1a1a1f" />
      <rect x="70" y="180" width="80" height="8" fill="#1a1a1f" />
    </g>

    {/* Kahve fincanı (orta) */}
    <g transform={`translate(${W / 2 - 50}, ${H - 380})`}>
      <ellipse cx="50" cy="80" rx="50" ry="14" fill="#2a1808" />
      <path d="M0,80 L0,30 Q0,15 15,15 L85,15 Q100,15 100,30 L100,80 Z" fill="#6b4a2c" />
      <ellipse cx="50" cy="22" rx="35" ry="8" fill="#3a2010" />
      <path d="M100,40 Q120,40 120,55 Q120,70 100,70" stroke="#6b4a2c" strokeWidth="6" fill="none" />
      {/* Buhar */}
      <path d="M30,15 Q25,5 30,-5 Q35,-15 30,-25" stroke="#fff" strokeWidth="2" fill="none" opacity="0.3" />
      <path d="M60,15 Q55,5 60,-5 Q65,-15 60,-25" stroke="#fff" strokeWidth="2" fill="none" opacity="0.3" />
    </g>

    {/* Dosya yığını (sağ) */}
    <g transform={`translate(${W - 280}, ${H - 360})`}>
      <rect x="0" y="0" width="160" height="20" fill="#c08040" />
      <rect x="0" y="22" width="160" height="20" fill="#a07030" />
      <rect x="0" y="44" width="160" height="20" fill="#c08040" />
      <rect x="0" y="66" width="160" height="20" fill="#806020" />
      {/* Etiket */}
      <rect x="15" y="5" width="40" height="10" fill="#fff" />
      <rect x="15" y="27" width="40" height="10" fill="#fff" />
      <rect x="15" y="49" width="40" height="10" fill="#fff" />
    </g>

    {/* Monitor flicker — yanıp sönüyor */}
    <rect
      x={80}
      y={H - 400}
      width="220"
      height="160"
      fill={accent}
      opacity={monitorBright * 0.15}
    />

    {/* Kahve buharı — yukarı çıkan duman */}
    <g opacity="0.4" transform={`translate(${W / 2 - 30}, ${H - 380 - steamY})`}>
      <ellipse cx="0" cy="0" rx="15" ry="20" fill="#fff" opacity={1 - steamY / 60} />
      <ellipse cx="20" cy="-10" rx="12" ry="18" fill="#fff" opacity={1 - steamY / 60} />
    </g>
  </svg>
  );
};

// === STADYUM — yeşil saha + tribün + spot ışıklar ===
const StadyumBg: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
      <defs>
        <radialGradient id="stad-grad" cx="0.5" cy="0.4" r="0.9">
          <stop offset="0%" stopColor="#2a6b3e" />
          <stop offset="40%" stopColor="#1a4d2e" />
          <stop offset="100%" stopColor="#0a1f12" />
        </radialGradient>
        <linearGradient id="stad-stand" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#1a253a" />
          <stop offset="100%" stopColor="#0a1525" />
        </linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#stad-grad)" />

      {/* Üst tribün — koyu sıralar */}
      <rect x="0" y="0" width={W} height={H * 0.42} fill="url(#stad-stand)" />

      {/* Tribün seyirci silüetleri + MEXICAN WAVE — sıra sıra zıplar */}
      <g opacity="0.7">
        {[0.08, 0.18, 0.28].map((rowY, rowIdx) => (
          <g key={rowIdx}>
            {Array.from({ length: 36 }).map((_, i) => {
              const colors = ["#a83232", "#fbbf24", "#3261a8", "#a83232", "#3a8a32", "#fbbf24"];
              const colorIdx = (i + rowIdx * 7) % colors.length;
              // MEXICAN WAVE — sola doğru ilerleyen dalga
              const wavePhase = (frame - i * 1.5) % 60;
              const isJumping = wavePhase > 0 && wavePhase < 20;
              const jumpHeight = isJumping ? Math.sin((wavePhase / 20) * Math.PI) * 18 : 0;
              return (
                <circle
                  key={i}
                  cx={30 + i * (W / 36)}
                  cy={H * rowY + (i % 3) * 6 - jumpHeight}
                  r={isJumping ? 13 : 11}
                  fill={colors[colorIdx]}
                  opacity={0.4 + (i % 3) * 0.2 + (isJumping ? 0.2 : 0)}
                />
              );
            })}
          </g>
        ))}
      </g>

      {/* Tribün bayrakları — dalga gibi sallanır */}
      <g opacity="0.45">
        {[0.1, 0.35, 0.6, 0.85].map((x, i) => {
          const sway = Math.sin((frame + i * 12) / 10) * 8;
          return (
            <g key={`flag${i}`} transform={`translate(${W * x}, ${H * 0.04})`}>
              <line x1="0" y1="0" x2="0" y2="50" stroke="#1a1410" strokeWidth="2" />
              <path
                d={`M0,0 L${30 + sway},${5 + sway * 0.3} L${30 + sway},${25 + sway * 0.3} L0,30 Z`}
                fill={i % 2 === 0 ? "#fbbf24" : "#a83232"}
              />
            </g>
          );
        })}
      </g>

      {/* Skor tabelası — sağ üst */}
      <g transform={`translate(${W - 280}, 240)`}>
        <rect width="220" height="100" fill="#1a1a1a" stroke="#fbbf24" strokeWidth="3" rx="8" />
        <text x="20" y="50" fill="#fbbf24" fontSize="38" fontWeight="900" fontFamily="monospace">FB</text>
        <text x="90" y="50" fill="#fff" fontSize="44" fontWeight="900" fontFamily="monospace">2-1</text>
        <text x="180" y="50" fill="#a83232" fontSize="38" fontWeight="900" fontFamily="monospace">GS</text>
        <rect x="20" y="65" width="180" height="20" fill="#fbbf24" opacity="0.6" />
        <text x="40" y="81" fill="#000" fontSize="14" fontWeight="bold">CANLI</text>
      </g>

      {/* Saha çizgileri (perspektif) */}
      <g opacity="0.55" stroke="#fff" strokeWidth="4" fill="none">
        <path d={`M${W * 0.12},${H * 0.98} L${W * 0.4},${H * 0.45}`} />
        <path d={`M${W * 0.88},${H * 0.98} L${W * 0.6},${H * 0.45}`} />
        <path d={`M${W * 0.0},${H * 0.55} L${W},${H * 0.55}`} opacity="0.5" />
        <path d={`M${W * 0.0},${H * 0.75} L${W},${H * 0.75}`} opacity="0.4" />
        {/* Penaltı yarım daire */}
        <path d={`M ${W * 0.35},${H * 0.55} Q ${W * 0.5},${H * 0.65} ${W * 0.65},${H * 0.55}`} opacity="0.6" />
      </g>

      {/* Çim çizgi gölgeleri */}
      <g opacity="0.15">
        {[0.55, 0.65, 0.75, 0.85, 0.95].map((y, i) => (
          <rect key={i} x="0" y={H * y} width={W} height="2" fill="#fff" />
        ))}
      </g>

      {/* Spot ışıklar — animasyonlu (3 ışık) */}
      {[0.2, 0.5, 0.8].map((x, i) => {
        const flicker = 0.7 + 0.3 * Math.sin((frame + i * 15) / 8);
        return (
          <g key={i}>
            {/* Işık halkası */}
            <circle cx={W * x} cy={H * 0.06} r="50" fill="#fffacd" opacity={flicker * 0.5} />
            <circle cx={W * x} cy={H * 0.06} r="25" fill="#fff" opacity={flicker * 0.8} />
            {/* Işık huzmesi */}
            <path
              d={`M${W * x},${H * 0.08} L${W * (x - 0.18)},${H * 0.7} L${W * (x + 0.18)},${H * 0.7} Z`}
              fill="#fffacd"
              opacity={flicker * 0.12}
            />
          </g>
        );
      })}

      {/* Kale (sahnenin dibinde) */}
      <g transform={`translate(${W * 0.4}, ${H * 0.48})`} opacity="0.7">
        <rect width={W * 0.2} height="6" fill="#fff" />
        <rect x="0" y="0" width="6" height="60" fill="#fff" />
        <rect x={W * 0.2 - 6} y="0" width="6" height="60" fill="#fff" />
        {/* File desen */}
        <g stroke="#fff" strokeWidth="1" opacity="0.6">
          {[15, 30, 45].map(y => <line key={y} x1="6" x2={W * 0.2 - 6} y1={y} y2={y} />)}
          {[40, 80, 120, 160].map(x => <line key={x} x1={x} x2={x} y1="6" y2="60" />)}
        </g>
      </g>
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

// === RESTORAN — sıcak ışık + ahşap + sofra + diğer masalar ===
const RestoranBg: React.FC = () => (
  <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="res-grad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#2a1810" />
        <stop offset="50%" stopColor="#3a2818" />
        <stop offset="100%" stopColor="#5a3525" />
      </linearGradient>
      <linearGradient id="res-wood" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#7c4a2a" />
        <stop offset="100%" stopColor="#5a3525" />
      </linearGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#res-grad)" />

    {/* Arka duvar: tuğla desen */}
    <g opacity="0.18">
      {Array.from({ length: 8 }).map((_, row) =>
        Array.from({ length: 10 }).map((_, col) => (
          <rect
            key={`${row}-${col}`}
            x={col * 110 + (row % 2 === 0 ? 0 : 55)}
            y={row * 60}
            width="100"
            height="50"
            fill="none"
            stroke="#7c2d12"
            strokeWidth="2"
          />
        ))
      )}
    </g>

    {/* Avize ışıkları — 3 büyük lamba */}
    {[0.25, 0.5, 0.75].map((x, i) => (
      <g key={i}>
        <line x1={W * x} y1="0" x2={W * x} y2={H * 0.13} stroke="#78350f" strokeWidth="3" />
        <ellipse cx={W * x} cy={H * 0.18} rx="35" ry="30" fill="#5a3525" />
        <ellipse cx={W * x} cy={H * 0.20} rx="30" ry="25" fill="#fef9c3" />
        {/* Işık halesi */}
        <circle cx={W * x} cy={H * 0.18} r="100" fill="#fde047" opacity="0.18" />
        <circle cx={W * x} cy={H * 0.18} r="50" fill="#fef9c3" opacity="0.4" />
      </g>
    ))}

    {/* Arka plan: diğer masalar — silüet */}
    <g opacity="0.45">
      <ellipse cx={W * 0.18} cy={H * 0.55} rx="120" ry="25" fill="#1a0f08" />
      <ellipse cx={W * 0.82} cy={H * 0.55} rx="120" ry="25" fill="#1a0f08" />
      {/* Sandalye silüetleri */}
      <rect x={W * 0.13} y={H * 0.50} width="20" height="40" fill="#1a0f08" />
      <rect x={W * 0.86} y={H * 0.50} width="20" height="40" fill="#1a0f08" />
    </g>

    {/* Ön plan: ana masa — daha büyük, daha ayrıntılı */}
    <ellipse cx={W / 2} cy={H * 0.92} rx={W * 0.5} ry="100" fill="#2a1810" opacity="0.7" />
    <ellipse cx={W / 2} cy={H * 0.86} rx={W * 0.5} ry="85" fill="url(#res-wood)" />
    <ellipse cx={W / 2} cy={H * 0.83} rx={W * 0.46} ry="65" fill="#fff7ed" />

    {/* Sofra: tabak */}
    <g transform={`translate(${W * 0.25}, ${H * 0.83})`}>
      <ellipse cx="0" cy="0" rx="65" ry="20" fill="#fff" />
      <ellipse cx="0" cy="-3" rx="55" ry="14" fill="#f5f0e0" />
      {/* Yemek */}
      <ellipse cx="0" cy="-3" rx="30" ry="8" fill="#92400e" />
    </g>

    {/* Şarap şişesi */}
    <g transform={`translate(${W * 0.55}, ${H * 0.65})`}>
      <path d="M-15,0 L-12,40 L-12,180 L12,180 L12,40 L15,0 Z" fill="#1a4d2e" />
      <rect x="-12" y="0" width="24" height="15" fill="#7f1d1d" />
      <rect x="-10" y="50" width="20" height="35" fill="#fef9c3" opacity="0.8" />
    </g>

    {/* Şarap kadehi */}
    <g transform={`translate(${W * 0.7}, ${H * 0.6})`}>
      <path d="M0,0 Q-30,30 -30,80 Q-30,120 0,140 Q30,120 30,80 Q30,30 0,0 Z" fill="#7f1d1d" opacity="0.85" />
      <rect x="-3" y="140" width="6" height="60" fill="#cbd5e1" />
      <ellipse cx="0" cy="200" rx="30" ry="6" fill="#cbd5e1" />
    </g>

    {/* Çatal-bıçak */}
    <g transform={`translate(${W * 0.4}, ${H * 0.87})`} opacity="0.7">
      <rect x="-30" y="-30" width="3" height="40" fill="#cbd5e1" />
      <rect x="-32" y="-32" width="7" height="8" fill="#cbd5e1" />
      <rect x="20" y="-30" width="3" height="40" fill="#cbd5e1" />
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
          <stop offset="0%" stopColor="#1a2842" />
          <stop offset="60%" stopColor="#2a3f5f" />
          <stop offset="100%" stopColor="#1c1917" />
        </linearGradient>
        <radialGradient id="sok-fog" cx="0.5" cy="0.7" r="0.6">
          <stop offset="0%" stopColor="#fef9c3" stopOpacity="0.15" />
          <stop offset="100%" stopColor="transparent" />
        </radialGradient>
      </defs>
      <rect width="100%" height="100%" fill="url(#sok-grad)" />

      {/* Uzaktaki binalar (siluet) */}
      {[
        { x: 0, w: 140, h: 540, color: "#0f1729" },
        { x: 140, w: 180, h: 680, color: "#152038" },
        { x: 320, w: 110, h: 480, color: "#0f1729" },
        { x: 430, w: 200, h: 620, color: "#152038" },
        { x: 630, w: 160, h: 580, color: "#0f1729" },
        { x: 790, w: 220, h: 720, color: "#152038" },
        { x: 1010, w: 70, h: 460, color: "#0f1729" },
      ].map((b, i) => (
        <g key={i}>
          <rect x={b.x} y={H * 0.4 - b.h * 0.3} width={b.w} height={b.h} fill={b.color} />
          {/* Pencereler */}
          {Array.from({ length: Math.floor(b.h / 40) }).map((_, row) =>
            Array.from({ length: Math.floor(b.w / 30) }).map((_, col) => {
              const isLit = (i + row + col) % 3 === 0;
              return (
                <rect
                  key={`${row}-${col}`}
                  x={b.x + 8 + col * 30}
                  y={H * 0.4 - b.h * 0.3 + 20 + row * 40}
                  width="14"
                  height="22"
                  fill={isLit ? "#fde047" : "#1a253a"}
                  opacity={isLit ? 0.85 : 0.5}
                />
              );
            })
          )}
        </g>
      ))}

      {/* Sokak lambaları (3 adet) */}
      {[0.18, 0.5, 0.82].map((x, i) => (
        <g key={i}>
          <line x1={W * x} y1={H * 0.5} x2={W * x} y2={H * 0.86} stroke="#1c1917" strokeWidth="8" />
          {/* Lamba kafa */}
          <rect x={W * x - 30} y={H * 0.46} width="60" height="20" fill="#1c1917" />
          <ellipse cx={W * x} cy={H * 0.5} rx="30" ry="20" fill="#fef9c3" opacity={0.85 + 0.15 * Math.sin((frame + i * 30) / 10)} />
          {/* Işık halesi */}
          <circle cx={W * x} cy={H * 0.5} r="80" fill="#fef9c3" opacity="0.18" />
          <ellipse cx={W * x} cy={H * 0.7} rx="120" ry="200" fill="url(#sok-fog)" />
        </g>
      ))}

      {/* Asfalt */}
      <rect x="0" y={H * 0.86} width={W} height={H * 0.14} fill="#1a1410" />
      <rect x="0" y={H * 0.86} width={W} height="6" fill="#3a2818" opacity="0.6" />

      {/* Yol çizgileri (orta şerit) */}
      {[0, 1, 2, 3, 4].map((i) => (
        <rect
          key={i}
          x={i * (W / 5) + 80}
          y={H * 0.93}
          width="120"
          height="8"
          fill="#fef9c3"
          opacity="0.7"
        />
      ))}

      {/* Park edilmiş araba silüetleri + farı yanıp söner */}
      <g transform={`translate(${W * 0.05}, ${H * 0.78})`} opacity="0.65">
        <rect x="0" y="20" width="180" height="40" rx="4" fill="#0a0810" />
        <path d="M30,20 L40,0 L140,0 L160,20 Z" fill="#0a0810" />
        <rect x="55" y="5" width="35" height="14" fill="#1a253a" />
        <rect x="100" y="5" width="35" height="14" fill="#1a253a" />
        <circle cx="35" cy="62" r="14" fill="#1c1917" />
        <circle cx="145" cy="62" r="14" fill="#1c1917" />
        {/* Far — pulse animasyon */}
        <circle cx="175" cy="35" r={4 + Math.sin(frame / 8) * 1.5} fill="#fef9c3" opacity={0.8 + 0.2 * Math.sin(frame / 8)} />
        <circle cx="175" cy="35" r="20" fill="#fef9c3" opacity={0.15 + 0.1 * Math.sin(frame / 8)} />
      </g>

      <g transform={`translate(${W * 0.7}, ${H * 0.78})`} opacity="0.6">
        <rect x="0" y="20" width="180" height="40" rx="4" fill="#0a0810" />
        <path d="M30,20 L40,0 L140,0 L160,20 Z" fill="#0a0810" />
        <rect x="55" y="5" width="35" height="14" fill="#1a253a" />
        <rect x="100" y="5" width="35" height="14" fill="#1a253a" />
        <circle cx="35" cy="62" r="14" fill="#1c1917" />
        <circle cx="145" cy="62" r="14" fill="#1c1917" />
      </g>

      {/* Yaya geçidi */}
      {[0, 1, 2, 3, 4].map((i) => (
        <rect
          key={`pg${i}`}
          x={W * 0.35 + i * 50}
          y={H * 0.88}
          width="35"
          height={H * 0.1}
          fill="#fef9c3"
          opacity="0.3"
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
