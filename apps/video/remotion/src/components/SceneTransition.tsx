/**
 * Sahne geçiş efektleri — sinematik çizgi film tarzı.
 *
 *   - flash: beyaz parlama (default)
 *   - whip_pan: yatay swoosh blur (klasik animasyon geçişi)
 *   - paper_tear: yırtık kağıt overlay
 *   - glitch: chromatic aberration + shake
 *   - comic_zoom: noktalı (halftone) zoom out
 */
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";

export type TransitionType = "flash" | "whip_pan" | "paper_tear" | "glitch" | "comic_zoom" | "fade";

export interface SceneTransitionProps {
  durationInFrames: number;
  /** Bu sahnenin ÇIKIŞINDA hangi efekt? */
  exitType?: TransitionType;
  /** Bu sahnenin GİRİŞİNDE hangi efekt? */
  entryType?: TransitionType;
}

export const SceneTransition: React.FC<SceneTransitionProps> = ({
  durationInFrames,
  exitType = "flash",
  entryType = "flash",
}) => {
  const frame = useCurrentFrame();
  // Geçiş süresi: 10 frame (daha akıcı, yumuşak fade)
  const T = 10;
  const isEntry = frame < T;
  const isExit = frame > durationInFrames - T;

  if (!isEntry && !isExit) return null;

  const t = isEntry
    ? frame / T                                       // 0→1 (entry: efekt sönüyor)
    : (durationInFrames - frame) / T;                 // 1→0 (exit: efekt dolar)

  // Aktif efekt
  const type = isEntry ? entryType : exitType;

  return (
    <AbsoluteFill style={{ pointerEvents: "none", zIndex: 50 }}>
      {type === "flash" && <FlashLayer t={t} />}
      {type === "whip_pan" && <WhipPanLayer t={t} direction={isEntry ? "in" : "out"} />}
      {type === "paper_tear" && <PaperTearLayer t={t} direction={isEntry ? "in" : "out"} />}
      {type === "glitch" && <GlitchLayer t={t} />}
      {type === "comic_zoom" && <ComicZoomLayer t={t} direction={isEntry ? "in" : "out"} />}
      {type === "fade" && <FadeLayer t={t} />}
    </AbsoluteFill>
  );
};

const FlashLayer: React.FC<{ t: number }> = ({ t }) => (
  // Daha yumuşak flash: maksimum %50, t=0 başlangıçta yarı saydam
  <AbsoluteFill style={{ background: "#fff", opacity: 0.5 - t * 0.5 }} />
);

const FadeLayer: React.FC<{ t: number }> = ({ t }) => (
  <AbsoluteFill style={{ background: "#000", opacity: 1 - t }} />
);

const WhipPanLayer: React.FC<{ t: number; direction: "in" | "out" }> = ({ t, direction }) => {
  // Yumuşatılmış geçiş — büyük yatay kayma yerine hafif fade
  const offset = direction === "in"
    ? interpolate(t, [0, 1], [-200, 0])
    : interpolate(t, [0, 1], [0, 200]);
  return (
    <div style={{
      position: "absolute",
      inset: 0,
      background: "linear-gradient(90deg, transparent 0%, rgba(0,0,0,0.55) 40%, rgba(0,0,0,0.55) 60%, transparent 100%)",
      transform: `translateX(${offset}px)`,
      filter: "blur(10px)",
      opacity: 0.6,
    }} />
  );
};

const PaperTearLayer: React.FC<{ t: number; direction: "in" | "out" }> = ({ t, direction }) => {
  // SVG yırtık kağıt — diagonal
  const offset = direction === "in"
    ? interpolate(t, [0, 1], [-100, 0])
    : interpolate(t, [0, 1], [0, 100]);
  return (
    <svg
      width="100%"
      height="100%"
      viewBox="0 0 1080 1920"
      preserveAspectRatio="none"
      style={{ position: "absolute", inset: 0 }}
    >
      <defs>
        <linearGradient id="paperGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f8f1e4" />
          <stop offset="100%" stopColor="#d4c5a2" />
        </linearGradient>
      </defs>
      <path
        d={`M ${offset}% -10 L ${offset}% 30 L ${offset + 5}% 50 L ${offset + 2}% 70 L ${offset + 8}% 110 L -10 110 Z`
          .replace(/(\d+(?:\.\d+)?)%/g, (_, n) => String(parseFloat(n) * 10.8))}
        fill="url(#paperGrad)"
        stroke="#2a1810"
        strokeWidth="3"
      />
    </svg>
  );
};

const GlitchLayer: React.FC<{ t: number }> = ({ t }) => {
  const intensity = (1 - t) * 0.7;
  return (
    <>
      <AbsoluteFill style={{
        background: "#ff0040",
        opacity: intensity * 0.3,
        mixBlendMode: "screen",
        transform: `translateX(${(1 - t) * 8}px)`,
      }} />
      <AbsoluteFill style={{
        background: "#00ffff",
        opacity: intensity * 0.3,
        mixBlendMode: "screen",
        transform: `translateX(-${(1 - t) * 8}px)`,
      }} />
    </>
  );
};

const ComicZoomLayer: React.FC<{ t: number; direction: "in" | "out" }> = ({ t, direction }) => {
  const opacity = direction === "in" ? 1 - t : 1 - t;
  return (
    <div style={{
      position: "absolute",
      inset: 0,
      backgroundImage: "radial-gradient(circle, transparent 30%, rgba(0,0,0,0.9) 100%)",
      backgroundSize: `${(1 - t) * 200 + 50}% ${(1 - t) * 200 + 50}%`,
      backgroundPosition: "center",
      opacity,
    }} />
  );
};

/**
 * Sahne içeriğini punch-zoom ile saran wrapper.
 * Sahnenin başlangıcında zoom-in (1.05 → 1.0), sonunda zoom-out (1.0 → 0.95).
 */
export const PunchZoomWrapper: React.FC<{ durationInFrames: number; children: React.ReactNode }> = ({
  durationInFrames,
  children,
}) => {
  const frame = useCurrentFrame();
  const entryScale = interpolate(frame, [0, 10], [1.06, 1.0], { extrapolateRight: "clamp" });
  const exitScale = interpolate(
    frame,
    [durationInFrames - 8, durationInFrames],
    [1.0, 0.96],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const scale = Math.min(entryScale, exitScale);
  return (
    <div style={{ width: "100%", height: "100%", transform: `scale(${scale})`, transformOrigin: "center" }}>
      {children}
    </div>
  );
};
