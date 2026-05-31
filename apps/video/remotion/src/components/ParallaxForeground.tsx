/**
 * 2.5D Parallax foreground — lokasyona göre ön plan dekorasyonu.
 *
 * LocationBackground arka katman.
 * Bu komponent ön katman: bulanık objeler, ışık parçacıkları,
 * yakın silüetler. Kamera shake/zoom ile farklı hızda hareket eder
 * → derinlik hissi.
 */
import { AbsoluteFill, useCurrentFrame, interpolate } from "remotion";
import type { Location } from "../types";

type Props = {
  location?: Location | null;
  /** Kamera horizontal offset (px) — pan etkisi için */
  cameraX?: number;
  /** Sahne içi progresi (0-1) — ön plan animasyon için */
  progress?: number;
};

export const ParallaxForeground: React.FC<Props> = ({ location, cameraX = 0, progress = 0 }) => {
  const frame = useCurrentFrame();
  if (!location) return null;

  // Yakın katman 3.5x daha hızlı hareket eder (kameraya tepki belirgin)
  const nearX = cameraX * 3.5;
  // Orta katman 2x
  const midX = cameraX * 2.0;

  return (
    <AbsoluteFill style={{ pointerEvents: "none", zIndex: 8 }}>
      {location === "ofis" && <OfisForeground frame={frame} nearX={nearX} />}
      {location === "havaalani" && <HavaalaniForeground frame={frame} nearX={nearX} midX={midX} />}
      {location === "ucak" && <UcakForeground frame={frame} nearX={nearX} />}
      {location === "stadyum" && <StadyumForeground frame={frame} nearX={nearX} midX={midX} />}
      {location === "banka" && <BankaForeground frame={frame} nearX={nearX} />}
      {location === "restoran" && <RestoranForeground frame={frame} nearX={nearX} />}
      {location === "sokak" && <SokakForeground frame={frame} nearX={nearX} midX={midX} progress={progress} />}
    </AbsoluteFill>
  );
};

// === OFİS — masa kenarı + kalem holder ===
const OfisForeground: React.FC<{ frame: number; nearX: number }> = ({ frame, nearX }) => {
  // Subtle floating dust particles (ön plan)
  return (
    <>
      {/* Masa kenarı silüeti — alt */}
      <div
        style={{
          position: "absolute",
          bottom: -50,
          left: -100,
          width: "120%",
          height: 280,
          background: "linear-gradient(to bottom, transparent 0%, rgba(0,0,0,0.65) 50%, rgba(0,0,0,0.9) 100%)",
          transform: `translateX(${nearX}px)`,
          filter: "blur(2px)",
        }}
      />
      {/* Sağda kalem holder */}
      <div
        style={{
          position: "absolute",
          bottom: 200,
          right: 60,
          width: 80,
          height: 130,
          background: "linear-gradient(135deg, #1a1a1a 0%, #2a2a2a 60%, #1a1a1a 100%)",
          borderRadius: "6px 6px 12px 12px",
          transform: `translateX(${nearX * 1.2}px)`,
          boxShadow: "0 8px 16px rgba(0,0,0,0.6)",
        }}
      />
      {/* Toz parçacıkları */}
      {Array.from({ length: 8 }).map((_, i) => {
        const y = ((frame * 0.4 + i * 240) % 1920);
        const x = (i * 137) % 1080;
        return (
          <div
            key={i}
            style={{
              position: "absolute",
              left: x + nearX * 0.5,
              top: y,
              width: 3 + (i % 3),
              height: 3 + (i % 3),
              background: "rgba(255, 230, 100, 0.4)",
              borderRadius: "50%",
              filter: "blur(0.8px)",
            }}
          />
        );
      })}
    </>
  );
};

// === HAVAALANI — bagaj arabaları + insan silüetleri ===
const HavaalaniForeground: React.FC<{ frame: number; nearX: number; midX: number }> = ({
  frame, nearX, midX,
}) => (
  <>
    {/* Sol alt: bagaj arabası silüeti */}
    <div
      style={{
        position: "absolute",
        bottom: 150,
        left: -80 + nearX,
        width: 320,
        height: 240,
        background: "rgba(0,0,0,0.7)",
        borderRadius: "20px 20px 0 0",
        clipPath: "polygon(0 100%, 0 30%, 30% 30%, 30% 0, 70% 0, 70% 30%, 100% 30%, 100% 100%)",
        filter: "blur(1px)",
      }}
    />
    {/* Sağ üst: gate ekranı (yanan ışık) */}
    <div
      style={{
        position: "absolute",
        top: 200,
        right: 40 + midX,
        width: 180,
        height: 100,
        background: `linear-gradient(135deg, rgba(251,191,36,${0.5 + Math.sin(frame * 0.3) * 0.2}) 0%, rgba(239,68,68,0.4) 100%)`,
        borderRadius: 8,
        filter: "blur(3px)",
      }}
    />
  </>
);

// === UÇAK — pencere kenarı + bulutlar ===
const UcakForeground: React.FC<{ frame: number; nearX: number }> = ({ frame, nearX }) => (
  <>
    {/* Pencere oval çerçevesi */}
    <div
      style={{
        position: "absolute",
        inset: 0,
        border: "60px solid #f1f5f9",
        borderRadius: "50%",
        boxShadow: "inset 0 0 100px rgba(0,0,0,0.5), 0 0 100px rgba(0,0,0,0.4)",
        transform: `translateX(${nearX * 0.3}px)`,
        opacity: 0.85,
      }}
    />
    {/* Bulutlar (yatay kayan) */}
    {Array.from({ length: 4 }).map((_, i) => {
      const cloudX = ((frame * 2 + i * 350) % 1400) - 200 + nearX * 0.6;
      return (
        <div
          key={i}
          style={{
            position: "absolute",
            top: 400 + i * 250,
            left: cloudX,
            width: 240,
            height: 80,
            background: "rgba(255,255,255,0.6)",
            borderRadius: "50%",
            filter: "blur(20px)",
          }}
        />
      );
    })}
  </>
);

// === STADYUM — flaş ışıklar + tribün hızlı kayıyor ===
const StadyumForeground: React.FC<{ frame: number; nearX: number; midX: number }> = ({
  frame, nearX, midX,
}) => (
  <>
    {/* Spotlight ışıkları */}
    {Array.from({ length: 6 }).map((_, i) => {
      const flashOn = (frame + i * 12) % 60 < 4;
      return (
        <div
          key={i}
          style={{
            position: "absolute",
            top: 50,
            left: 100 + i * 160 + midX * 0.7,
            width: 60,
            height: 60,
            background: flashOn ? "rgba(255,255,255,0.85)" : "rgba(251,191,36,0.3)",
            borderRadius: "50%",
            filter: `blur(${flashOn ? 8 : 12}px)`,
            boxShadow: flashOn ? "0 0 80px rgba(255,255,255,0.6)" : "none",
          }}
        />
      );
    })}
    {/* Ön plan tribün silüeti */}
    <div
      style={{
        position: "absolute",
        bottom: 0,
        left: -50,
        width: "110%",
        height: 280,
        background: "linear-gradient(to top, rgba(0,0,0,0.9) 0%, rgba(0,0,0,0.5) 60%, transparent 100%)",
        transform: `translateX(${nearX}px)`,
      }}
    />
  </>
);

// === BANKA — para güvelik camı + sayma makinesi LED ===
const BankaForeground: React.FC<{ frame: number; nearX: number }> = ({ frame, nearX }) => {
  const ledBlink = Math.sin(frame * 0.5) > 0;
  return (
    <>
      {/* Cam yansıması (üst yarı) */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "linear-gradient(135deg, rgba(255,255,255,0.08) 0%, transparent 40%, rgba(255,255,255,0.06) 60%, transparent 100%)",
          transform: `translateX(${nearX * 0.4}px)`,
        }}
      />
      {/* LED rakam (sağda) */}
      <div
        style={{
          position: "absolute",
          top: 180,
          right: 80,
          fontFamily: "monospace",
          fontSize: 56,
          color: ledBlink ? "#10b981" : "#059669",
          textShadow: "0 0 20px rgba(16,185,129,0.8)",
          letterSpacing: 4,
          transform: `translateX(${nearX * 1.5}px)`,
        }}
      >
        €25,000,000
      </div>
    </>
  );
};

// === RESTORAN — masa kenarı şarap kadehi ===
const RestoranForeground: React.FC<{ frame: number; nearX: number }> = ({ frame, nearX }) => (
  <>
    {/* Bulanık şarap kadehi (sol alt) */}
    <div
      style={{
        position: "absolute",
        bottom: 180,
        left: 60 + nearX,
        width: 90,
        height: 200,
        background: "linear-gradient(to bottom, rgba(180,30,40,0.55) 0%, rgba(120,20,30,0.65) 60%, rgba(200,200,200,0.3) 90%)",
        borderRadius: "0 0 30px 30px",
        clipPath: "polygon(20% 0, 80% 0, 90% 70%, 80% 100%, 20% 100%, 10% 70%)",
        filter: "blur(2px)",
      }}
    />
    {/* Mum ışığı (sağ alt) */}
    <div
      style={{
        position: "absolute",
        bottom: 220,
        right: 100,
        width: 30,
        height: 60,
        background: `radial-gradient(circle at center top, rgba(255, 230, 120, ${0.7 + Math.sin(frame * 0.6) * 0.2}) 0%, rgba(255,180,80,0.5) 50%, transparent 100%)`,
        filter: "blur(4px)",
        transform: `translateX(${nearX * 1.2}px)`,
      }}
    />
  </>
);

// === SOKAK — yan akan sokak lambaları + araba farı ===
const SokakForeground: React.FC<{
  frame: number; nearX: number; midX: number; progress: number;
}> = ({ frame, nearX, midX, progress }) => (
  <>
    {/* Yan akan sokak lambaları (paralax effect) */}
    {Array.from({ length: 3 }).map((_, i) => {
      const offsetX = ((-frame * 8 - i * 400 + 1200) % 1600) - 200;
      return (
        <div
          key={i}
          style={{
            position: "absolute",
            top: 100,
            left: offsetX + nearX,
            width: 8,
            height: 600,
            background: "linear-gradient(to bottom, #fbbf24 0%, transparent 70%)",
            filter: "blur(2px)",
            opacity: 0.7,
          }}
        />
      );
    })}
    {/* Araba farı patlaması (sahnenin son 30%'inde) */}
    {progress > 0.7 && (
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(circle at 50% 60%, rgba(255,255,255,${(progress - 0.7) * 3}) 0%, transparent 40%)`,
        }}
      />
    )}
  </>
);
