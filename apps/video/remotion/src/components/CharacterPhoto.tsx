/**
 * Sinematik karakter resmi — Ken Burns + breathing + glow halo + animasyonlu ağız.
 *
 *  Animasyon katmanları:
 *   - Outer glow halo (kulüp rengi, nefes alıp veren parlama)
 *   - Ken Burns: yavaş zoom 1.0 → 1.08 + hafif pan
 *   - Breathing: subtle scale pulsation (~5 BPM)
 *   - Head bob/tilt (emotion'a göre)
 *   - Slide-in entry
 *   - Mouth overlay (amplitude bazlı)
 *   - Gesture overrides
 */
import { interpolate, useCurrentFrame, useVideoConfig, spring, Img, staticFile, AbsoluteFill } from "remotion";
import type { Gesture, WordBoundary } from "../types";

export interface CharacterPhotoProps {
  imageUrl: string;
  mouthBox: { x: number; y: number; w: number; h: number };
  audioAmplitudes?: number[];
  wordBoundaries?: WordBoundary[];
  emotion?: string;
  gesture?: Gesture;
  talking?: boolean;
  slideIn?: "left" | "right" | "none";
  /** Sahne süresi (frame) — Ken Burns timing'i için */
  durationFrames?: number;
  /** Glow halo rengi (kulüp rengi) */
  glowColor?: string;
}

export const CharacterPhoto: React.FC<CharacterPhotoProps> = ({
  imageUrl,
  mouthBox,
  audioAmplitudes,
  wordBoundaries,
  emotion = "sakin",
  gesture,
  talking = true,
  slideIn = "none",
  durationFrames = 150,
  glowColor = "#fbbf24",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentMs = (frame / fps) * 1000;

  // --- Entry walking animation ---
  // Karakter sahneye yürüyerek girer: spring translate + footstep bob (alternating)
  const walkProgress = spring({ frame, fps, config: { damping: 14, stiffness: 70 } });
  const slideOffset = slideIn === "left"
    ? interpolate(walkProgress, [0, 1], [-480, 0])
    : slideIn === "right"
      ? interpolate(walkProgress, [0, 1], [480, 0])
      : 0;
  // Footstep bob — sadece walking sırasında (ilk 16 frame)
  const walkingActive = slideIn !== "none" && frame < 16;
  const footstepBob = walkingActive ? Math.abs(Math.sin(frame * 0.6)) * -8 : 0;
  // Yürüme sırasında hafif eğim (sağa yürürken sol, sola yürürken sağ)
  const walkTilt = walkingActive
    ? (slideIn === "left" ? 2 : slideIn === "right" ? -2 : 0) * (1 - walkProgress)
    : 0;
  const entryOpacity = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" });

  // --- Ken Burns: yavaş zoom + hafif pan sahne boyunca ---
  const kbProgress = interpolate(frame, [0, durationFrames], [0, 1], { extrapolateRight: "clamp" });
  const kbScale = interpolate(kbProgress, [0, 1], [1.0, 1.08]);
  const kbPanX = interpolate(kbProgress, [0, 1], [-15, 15]);
  const kbPanY = interpolate(kbProgress, [0, 1], [-8, 8]);

  // --- Breathing: ~12 BPM scale pulse (subtle) ---
  const breathing = 1 + Math.sin(frame * 0.08) * 0.012;

  // --- Glow halo intensity (pulse + amplitude reactive) ---
  const ampIdx = Math.min(frame, (audioAmplitudes?.length || 1) - 1);
  const currentAmp = audioAmplitudes?.[ampIdx] ?? 0;
  const glowPulse = 0.45 + Math.sin(frame * 0.12) * 0.15 + currentAmp * 0.4;

  // --- Head bob (subtle, emotion bazlı) ---
  const baseBobAmp = emotion === "hararetli" ? 6 : 3;
  const baseBobFreq = emotion === "hararetli" ? 0.18 : 0.08;
  let bobY = Math.sin(frame * baseBobFreq) * baseBobAmp;
  let tilt = (
    emotion === "dramatik" ? -2 :
    emotion === "hüzünlü" ? 3 :
    emotion === "alaycı" ? -3 :
    0
  );

  if (gesture === "nod") bobY = Math.sin(frame * 0.35) * 14;
  else if (gesture === "shake") tilt = Math.sin(frame * 0.45) * 10;
  else if (gesture === "laugh") {
    bobY = Math.sin(frame * 0.55) * 10;
    tilt = Math.sin(frame * 0.4) * 3;
  } else if (gesture === "facepalm") {
    tilt = 14; bobY = 10;
  } else if (gesture === "shrug") bobY = -8;

  // --- Mouth openness ---
  let mouthOpenness: number;
  if (!talking) {
    mouthOpenness = 0.1;
  } else if (audioAmplitudes && audioAmplitudes.length > 0) {
    const start = Math.max(0, ampIdx - 2);
    const recent = audioAmplitudes.slice(start, ampIdx + 1);
    const smoothed = recent.reduce((a, b) => a + b, 0) / recent.length;
    mouthOpenness = Math.min(1.0, smoothed * 1.2);
  } else if (wordBoundaries && wordBoundaries.length > 0) {
    const active = wordBoundaries.find((wb) => currentMs >= wb.start_ms && currentMs < wb.start_ms + wb.duration_ms);
    if (active) {
      const wp = (currentMs - active.start_ms) / active.duration_ms;
      mouthOpenness = 0.2 + Math.sin(wp * Math.PI) * 0.6;
    } else {
      mouthOpenness = 0.1;
    }
  } else {
    mouthOpenness = frame % 8 < 4 ? 0.6 : 0.2;
  }
  if (gesture === "laugh") mouthOpenness = Math.max(mouthOpenness, 0.65);
  if (gesture === "facepalm") mouthOpenness = 0.1;

  const mx = mouthBox.x * 100;
  const my = mouthBox.y * 100;
  const mw = mouthBox.w * 100;
  const mh = mouthBox.h * 100;

  return (
    <div style={{
      position: "relative",
      width: "100%",
      height: "100%",
      opacity: entryOpacity,
      transform: `translateX(${slideOffset}px) translateY(${footstepBob}px) rotate(${walkTilt}deg)`,
    }}>
      {/* Glow halo arkada — kulüp rengi nefes alıyor */}
      <AbsoluteFill style={{
        background: `radial-gradient(circle at 50% 50%, ${glowColor}${Math.round(glowPulse * 255).toString(16).padStart(2, "0")} 0%, transparent 55%)`,
        filter: "blur(8px)",
        transform: `scale(${1.1 + currentAmp * 0.05})`,
      }} />

      {/* Karakter + Ken Burns + bob + tilt + breathing */}
      <div style={{
        position: "absolute",
        inset: 0,
        transform: `
          scale(${kbScale * breathing})
          translate(${kbPanX + 0}px, ${kbPanY + bobY}px)
          rotate(${tilt}deg)
        `,
        transformOrigin: "center 40%",
      }}>
        <Img
          src={staticFile(imageUrl)}
          style={{
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "center",
            filter: "drop-shadow(0 18px 30px rgba(0,0,0,0.55))",
          }}
        />

        {/* Animasyonlu ağız */}
        <div style={{
          position: "absolute",
          left: `${mx}%`,
          top: `${my}%`,
          width: `${mw}%`,
          height: `${mh}%`,
        }}>
          <div style={{
            position: "absolute",
            left: "10%",
            top: `${50 - mouthOpenness * 28}%`,
            width: "80%",
            height: `${mouthOpenness * 56}%`,
            background: "#2a0808",
            borderRadius: "50%",
            boxShadow: "inset 0 -4px 8px rgba(0,0,0,0.5), 0 0 6px rgba(0,0,0,0.4)",
            transition: "all 30ms linear",
          }}>
            {mouthOpenness > 0.55 && (
              <div style={{
                position: "absolute",
                left: "12%",
                top: "12%",
                width: "76%",
                height: "20%",
                background: "rgba(255, 248, 220, 0.95)",
                borderRadius: "20%",
              }} />
            )}
            {mouthOpenness > 0.4 && (
              <div style={{
                position: "absolute",
                left: "30%",
                bottom: "8%",
                width: "40%",
                height: "30%",
                background: "#7a2020",
                borderRadius: "50%",
                opacity: 0.7,
              }} />
            )}
          </div>
        </div>
      </div>

      {/* Gesture overlay: raise-fist */}
      {gesture === "raise-fist" && (
        <div style={{
          position: "absolute",
          right: "10%",
          bottom: "12%",
          fontSize: "120px",
          textShadow: "0 4px 16px rgba(0,0,0,0.7)",
          animation: "none",
          transform: `translateY(${Math.sin(frame * 0.4) * 6}px)`,
        }}>
          ✊
        </div>
      )}
    </div>
  );
};
