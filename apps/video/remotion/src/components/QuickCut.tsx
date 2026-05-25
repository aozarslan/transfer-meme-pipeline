/**
 * Quick-cut efektleri — sahne içinde "punch" anlarında hızlı kesik / zoom / shake.
 *
 * Sahnenin %40-55 arasında (TikTok'un dikkat çekme noktası) tetiklenen
 * mini-efektler:
 *  - PunchZoom: 4-frame ani zoom-in + 6-frame yumuşak çıkış
 *  - WhiteFlash: 2-frame beyaz flash + kararma
 *  - ChromaShift: 3-frame RGB kanal kayması (glitch hissi)
 *  - ShakeImpact: dramatic moment'ta kısa shake (4 frame)
 *
 * AutoQuickCut: scene.emotion/gesture'a göre uygun efekti otomatik seçer.
 */
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import type { Scene } from "../types";

export interface QuickCutEffect {
  type: "zoom" | "flash" | "shake" | "chroma";
  startFrame: number;
  durationFrames: number;
}

// =========================
//   PunchZoom — sahnenin diğer her şeyini wrap eder
// =========================

export const PunchZoomEffect: React.FC<{ startFrame: number; durationFrames?: number; children: React.ReactNode }> = ({
  startFrame, durationFrames = 10, children,
}) => {
  const frame = useCurrentFrame();
  const local = frame - startFrame;
  let scale = 1.0;
  if (local >= 0 && local <= durationFrames) {
    // Ani zoom up, yumuşak iniş
    const half = durationFrames / 2;
    if (local < half) {
      scale = interpolate(local, [0, half], [1.0, 1.15], { extrapolateRight: "clamp" });
    } else {
      scale = interpolate(local, [half, durationFrames], [1.15, 1.0], { extrapolateRight: "clamp" });
    }
  }
  return <div style={{ width: "100%", height: "100%", transform: `scale(${scale})`, transformOrigin: "center center" }}>{children}</div>;
};

// =========================
//   WhiteFlash overlay
// =========================

export const WhiteFlash: React.FC<{ startFrame: number; durationFrames?: number; color?: string }> = ({
  startFrame, durationFrames = 4, color = "#fff",
}) => {
  const frame = useCurrentFrame();
  const local = frame - startFrame;
  if (local < 0 || local > durationFrames) return null;
  const opacity = interpolate(local, [0, 1, durationFrames], [0, 0.85, 0], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: color, opacity, pointerEvents: "none", zIndex: 100 }} />
  );
};

// =========================
//   ShakeImpact overlay (wrapper)
// =========================

export const ShakeImpact: React.FC<{ startFrame: number; durationFrames?: number; children: React.ReactNode }> = ({
  startFrame, durationFrames = 8, children,
}) => {
  const frame = useCurrentFrame();
  const local = frame - startFrame;
  let dx = 0, dy = 0;
  if (local >= 0 && local <= durationFrames) {
    const intensity = interpolate(local, [0, durationFrames], [20, 0], { extrapolateRight: "clamp" });
    dx = Math.sin(local * 3.7) * intensity;
    dy = Math.cos(local * 4.3) * intensity * 0.7;
  }
  return <div style={{ width: "100%", height: "100%", transform: `translate(${dx}px, ${dy}px)` }}>{children}</div>;
};

// =========================
//   ChromaShift overlay (glitch effect)
// =========================

export const ChromaShift: React.FC<{ startFrame: number; durationFrames?: number }> = ({
  startFrame, durationFrames = 5,
}) => {
  const frame = useCurrentFrame();
  const local = frame - startFrame;
  if (local < 0 || local > durationFrames) return null;
  const offset = interpolate(local, [0, durationFrames / 2, durationFrames], [12, 6, 0]);
  return (
    <AbsoluteFill style={{
      pointerEvents: "none",
      zIndex: 99,
      mixBlendMode: "screen",
    }}>
      <div style={{
        position: "absolute", inset: 0,
        background: "rgba(255, 0, 0, 0.3)",
        transform: `translateX(${offset}px)`,
        mixBlendMode: "screen",
      }} />
      <div style={{
        position: "absolute", inset: 0,
        background: "rgba(0, 255, 255, 0.3)",
        transform: `translateX(${-offset}px)`,
        mixBlendMode: "screen",
      }} />
    </AbsoluteFill>
  );
};

// =========================
//   AutoQuickCut — emotion/gesture'a göre otomatik
// =========================

export const AutoQuickCut: React.FC<{ scene: Scene; sceneDurationFrames: number }> = ({
  scene, sceneDurationFrames,
}) => {
  // Punch noktası sahnenin ~%45'i
  const punchFrame = Math.round(sceneDurationFrames * 0.45);

  // Dramatic/hararetli sahnelerde flash + chroma
  const dramatic =
    scene.emotion === "dramatik" ||
    scene.emotion === "hararetli" ||
    scene.emotion === "sinirli" ||
    scene.gesture === "raise-fist";

  // Sürpriz sahnelerinde sadece flash
  const surprise = scene.emotion === "şaşkın" || scene.gesture === "facepalm";

  if (dramatic) {
    return (
      <>
        <WhiteFlash startFrame={punchFrame} durationFrames={4} />
        <ChromaShift startFrame={punchFrame + 4} durationFrames={5} />
      </>
    );
  }
  if (surprise) {
    return <WhiteFlash startFrame={punchFrame} durationFrames={3} color="#fbbf24" />;
  }
  return null;
};
