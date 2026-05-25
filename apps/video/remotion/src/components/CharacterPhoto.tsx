/**
 * Gerçek karakter resmi + üstünde animasyonlu ağız overlay.
 *
 * Kullanım:
 *   <CharacterPhoto
 *     imageUrl="character_images/5.png"  (Remotion publicDir altında)
 *     mouthBox={{x: 0.42, y: 0.55, w: 0.16, h: 0.10}}
 *     audioAmplitudes={[...]}
 *     emotion="dramatik"
 *     gesture="raise-fist"
 *   />
 */
import { interpolate, useCurrentFrame, useVideoConfig, spring, Img, staticFile } from "remotion";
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
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentMs = (frame / fps) * 1000;

  // --- Entry slide ---
  const slideProgress = spring({ frame, fps, config: { damping: 14, stiffness: 90 } });
  const slideOffset = slideIn === "left"
    ? interpolate(slideProgress, [0, 1], [-380, 0])
    : slideIn === "right"
      ? interpolate(slideProgress, [0, 1], [380, 0])
      : 0;
  const entryOpacity = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" });

  // --- Head movement (entire image rotates/translates) ---
  const baseBobAmp = emotion === "hararetli" ? 8 : 4;
  const baseBobFreq = emotion === "hararetli" ? 0.18 : 0.08;
  let bobY = Math.sin(frame * baseBobFreq) * baseBobAmp;
  let tilt = (
    emotion === "dramatik" ? -2 :
    emotion === "hüzünlü" ? 3 :
    emotion === "alaycı" ? -3 :
    0
  );

  if (gesture === "nod") {
    bobY = Math.sin(frame * 0.35) * 14;
  } else if (gesture === "shake") {
    tilt = Math.sin(frame * 0.45) * 10;
  } else if (gesture === "laugh") {
    bobY = Math.sin(frame * 0.55) * 10;
    tilt = Math.sin(frame * 0.4) * 3;
  } else if (gesture === "facepalm") {
    tilt = 14;
    bobY = 10;
  } else if (gesture === "shrug") {
    bobY = -8;
  }

  // --- Mouth openness from audio ---
  let mouthOpenness: number;
  if (!talking) {
    mouthOpenness = 0.1;
  } else if (audioAmplitudes && audioAmplitudes.length > 0) {
    const idx = Math.min(frame, audioAmplitudes.length - 1);
    const start = Math.max(0, idx - 2);
    const recent = audioAmplitudes.slice(start, idx + 1);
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

  // Mouth overlay positioning (in % of container)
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
      transform: `translateX(${slideOffset}px) translateY(${bobY}px) rotate(${tilt}deg)`,
      transformOrigin: "center",
    }}>
      {/* Karakter resmi */}
      <Img
        src={staticFile(imageUrl)}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          objectPosition: "center",
        }}
      />

      {/* Ağız overlay — mouth_box bölgesinde */}
      <div style={{
        position: "absolute",
        left: `${mx}%`,
        top: `${my}%`,
        width: `${mw}%`,
        height: `${mh}%`,
      }}>
        {/* Açık ağız simulasyonu — kara oval, amplitude'a göre ölçek */}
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
          {/* Diş şeridi — geniş açıldığında */}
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
          {/* Dil hint */}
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

      {/* Gesture overlay: raise-fist */}
      {gesture === "raise-fist" && (
        <div style={{
          position: "absolute",
          right: "10%",
          bottom: "12%",
          fontSize: "120px",
          textShadow: "0 4px 12px rgba(0,0,0,0.6)",
        }}>
          ✊
        </div>
      )}
    </div>
  );
};
