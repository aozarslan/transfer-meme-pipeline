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
import { getActiveViseme, getVisemeShape } from "../lib/visemes";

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

  // --- Viseme-based mouth shape ---
  // En iyi: viseme'den şekil + amplitude'den dinamik öğelerle harmanlamak
  let mouthOpenness: number;
  let mouthWidth = 0.55; // genişlik (REST default)
  let lipPress = 0;
  let teethVisible = 0;

  if (!talking) {
    mouthOpenness = 0.05;
    mouthWidth = 0.55;
  } else {
    // Viseme bul (word boundaries varsa)
    const viseme = getActiveViseme(wordBoundaries, currentMs);
    const shape = getVisemeShape(viseme);
    mouthOpenness = shape.openness;
    mouthWidth = shape.widthRatio;
    lipPress = shape.lipPress;
    teethVisible = shape.teethVisible;

    // Audio amplitude varsa viseme'in baseline'ı + amplitude varyasyonu
    if (audioAmplitudes && audioAmplitudes.length > 0) {
      const start = Math.max(0, ampIdx - 1);
      const recent = audioAmplitudes.slice(start, ampIdx + 1);
      const smoothed = recent.reduce((a, b) => a + b, 0) / recent.length;
      // Vokal harflerde amplitude'i ön plana al, konsonantlarda viseme şeklini koru
      const vowelLike = viseme === "A" || viseme === "I" || viseme === "O" || viseme === "U";
      if (vowelLike) {
        mouthOpenness = Math.min(1.0, mouthOpenness * 0.5 + smoothed * 0.8);
      } else {
        // Konsonant — viseme şeklini koru, sadece minik scale
        mouthOpenness = Math.min(1.0, mouthOpenness + smoothed * 0.15);
      }
    }
  }
  if (gesture === "laugh") {
    mouthOpenness = Math.max(mouthOpenness, 0.75);
    mouthWidth = 1.0;
    teethVisible = 1.0;
  }
  if (gesture === "facepalm") {
    mouthOpenness = 0.05;
    lipPress = 0.5;
  }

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

        {/* Animasyonlu ağız — viseme-aware */}
        <div style={{
          position: "absolute",
          left: `${mx}%`,
          top: `${my}%`,
          width: `${mw}%`,
          height: `${mh}%`,
        }}>
          {/* Viseme şekli — width ve height ayrı ayrı kontrol */}
          {(() => {
            // Genişlik (mouthWidth=1.0 → kutunun %95'i, =0.4 → %38'i)
            const widthPct = mouthWidth * 95;
            const heightPct = mouthOpenness * 60;
            const leftOffset = (100 - widthPct) / 2;
            const topOffset = 50 - heightPct / 2;
            return (
              <>
                {/* Ağız oyuğu (siyah oval) */}
                <div style={{
                  position: "absolute",
                  left: `${leftOffset}%`,
                  top: `${topOffset}%`,
                  width: `${widthPct}%`,
                  height: `${heightPct}%`,
                  background: "#2a0808",
                  borderRadius: "50% / 60%",
                  boxShadow: "inset 0 -4px 8px rgba(0,0,0,0.5), 0 0 6px rgba(0,0,0,0.4)",
                  transition: "all 30ms linear",
                }}>
                  {/* Diş şeridi — teethVisible'a göre */}
                  {teethVisible > 0.15 && heightPct > 8 && (
                    <div style={{
                      position: "absolute",
                      left: "8%",
                      top: "10%",
                      width: "84%",
                      height: `${teethVisible * 35}%`,
                      background: `rgba(255, 248, 220, ${0.5 + teethVisible * 0.5})`,
                      borderRadius: "20%",
                    }} />
                  )}
                  {/* Dil (alt) — sadece geniş açık viseme'lerde */}
                  {mouthOpenness > 0.45 && heightPct > 15 && (
                    <div style={{
                      position: "absolute",
                      left: "28%",
                      bottom: "8%",
                      width: "44%",
                      height: "32%",
                      background: "#7a2020",
                      borderRadius: "60% 60% 40% 40%",
                      opacity: 0.75,
                    }} />
                  )}
                </div>

                {/* Üst dudak ipucu — bilabial (M/B/P) için */}
                {lipPress > 0.5 && (
                  <div style={{
                    position: "absolute",
                    left: `${leftOffset - 2}%`,
                    top: `${topOffset - 3}%`,
                    width: `${widthPct + 4}%`,
                    height: "8%",
                    background: "rgba(180, 80, 70, 0.6)",
                    borderRadius: "50%",
                    filter: "blur(1px)",
                  }} />
                )}
              </>
            );
          })()}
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
