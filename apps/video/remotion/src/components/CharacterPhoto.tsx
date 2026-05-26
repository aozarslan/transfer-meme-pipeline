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

type BBox = { x: number; y: number; w: number; h: number };

export interface FaceParts {
  mouth?: BBox;
  left_eye?: BBox;
  right_eye?: BBox;
  left_brow?: BBox;
  right_brow?: BBox;
  head_bbox?: BBox;
  face_center?: { x: number; y: number };
  nose?: BBox;
}

export interface CharacterPhotoProps {
  imageUrl: string;
  mouthBox: { x: number; y: number; w: number; h: number };
  /** Live2D rigging için tam yüz parça haritası (varsa eye blink + brow raise aktif) */
  faceParts?: FaceParts;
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
  faceParts,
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

  // --- Gesture-driven animation (klasik + yeni çizgi film gestures) ---
  let bodyScale = 1.0;
  let xShake = 0;
  if (gesture === "nod") bobY = Math.sin(frame * 0.35) * 14;
  else if (gesture === "shake") tilt = Math.sin(frame * 0.45) * 10;
  else if (gesture === "laugh") {
    bobY = Math.sin(frame * 0.55) * 10;
    tilt = Math.sin(frame * 0.4) * 3;
  } else if (gesture === "facepalm") {
    tilt = 14; bobY = 10;
  } else if (gesture === "shrug") bobY = -8;
  // YENİ ÇİZGİ FİLM GESTURES
  else if (gesture === "head_turn") {
    tilt = Math.sin(frame * 0.12) * 12;  // yavaş sola sağa kafa
  } else if (gesture === "wave") {
    tilt = Math.sin(frame * 0.5) * 4;
    bobY = Math.sin(frame * 0.5) * 3;
  } else if (gesture === "shoulder_shake") {
    bodyScale = 1 + Math.sin(frame * 0.6) * 0.025; // omuz silkme
    bobY = Math.sin(frame * 0.6) * 4;
  } else if (gesture === "throw") {
    // İlk 6 frame yukarı/öne, sonra geri (eşya fırlatıyor)
    if (frame < 8) {
      bobY = -interpolate(frame, [0, 8], [0, 30]);
      tilt = -interpolate(frame, [0, 8], [0, 20]);
    } else {
      bobY = interpolate(Math.min(frame - 8, 20), [0, 20], [-30, 5]);
      tilt = interpolate(Math.min(frame - 8, 20), [0, 20], [-20, 2]);
    }
  } else if (gesture === "sit_down") {
    bobY = interpolate(Math.min(frame, 20), [0, 20], [-20, 8]);
    bodyScale = interpolate(Math.min(frame, 20), [0, 20], [1.0, 0.95]);
  } else if (gesture === "stand_up") {
    bobY = interpolate(Math.min(frame, 20), [0, 20], [20, -5]);
    bodyScale = interpolate(Math.min(frame, 20), [0, 20], [0.95, 1.02]);
  } else if (gesture === "eye_roll") {
    tilt = Math.sin(frame * 0.2) * 5; // hafif eğim eye_roll FaceAnim'de
  } else if (gesture === "head_back") {
    tilt = -interpolate(Math.min(frame, 16), [0, 16], [0, 15]);
    bobY = -interpolate(Math.min(frame, 16), [0, 16], [0, 10]);
  } else if (gesture === "shocked") {
    // şok dondu efekti — minik vibrate
    xShake = Math.sin(frame * 1.2) * 3;
    bobY = -5;
    bodyScale = 1.04; // hafif büyüme
  } else if (gesture === "panic") {
    // titreme — sürekli vibrate
    xShake = Math.sin(frame * 1.5) * 5;
    bobY = Math.sin(frame * 1.3) * 4;
    tilt = Math.sin(frame * 1.4) * 3;
  }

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

      {/* Karakter + Ken Burns + bob + tilt + breathing + gesture (shake/scale) */}
      <div style={{
        position: "absolute",
        inset: 0,
        transform: `
          scale(${kbScale * breathing * bodyScale})
          translate(${kbPanX + xShake}px, ${kbPanY + bobY}px)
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

        {/* Live2D: Layered head overlay — bağımsız head sway (Character Animator tarzı) */}
        {faceParts?.head_bbox && (
          <HeadLayer
            imageUrl={imageUrl}
            headBbox={faceParts.head_bbox}
            frame={frame}
            talking={talking}
            amplitude={currentAmp}
            emotion={emotion}
          />
        )}

        {/* Live2D: Eye blink + brow raise (face_parts varsa) */}
        {faceParts && (
          <FaceAnimationLayer
            faceParts={faceParts}
            frame={frame}
            fps={fps}
            emotion={emotion}
            gesture={gesture}
            amplitude={currentAmp}
          />
        )}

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


// =============================================================================
// HeadLayer — bağımsız head sway (talking head animator stili)
// Body container daha sakin durur, head daha agresif sallanır.
// =============================================================================

interface HeadLayerProps {
  imageUrl: string;
  headBbox: BBox;
  frame: number;
  talking?: boolean;
  amplitude: number;
  emotion?: string;
}

const HeadLayer: React.FC<HeadLayerProps> = ({
  imageUrl, headBbox, frame, talking, amplitude, emotion,
}) => {
  // Konuşma sırasında daha hızlı bob, sessizken subtle
  const speakingBob = talking
    ? Math.sin(frame * 0.45) * 5 + amplitude * 8
    : Math.sin(frame * 0.06) * 2;
  // Emotion-driven tilt
  const headTilt = (() => {
    if (emotion === "alaycı") return Math.sin(frame * 0.15) * 4 - 2;
    if (emotion === "şaşkın") return Math.sin(frame * 0.2) * 2;
    if (emotion === "hararetli") return Math.sin(frame * 0.3) * 3;
    return Math.sin(frame * 0.08) * 1.5;  // subtle idle
  })();

  // Head bbox alanını izole edip clip et + daha agresif anim
  return (
    <div
      style={{
        position: "absolute",
        left: `${headBbox.x * 100}%`,
        top: `${headBbox.y * 100}%`,
        width: `${headBbox.w * 100}%`,
        height: `${headBbox.h * 100}%`,
        overflow: "hidden",
        pointerEvents: "none",
        transform: `translate(${0}px, ${speakingBob}px) rotate(${headTilt}deg)`,
        transformOrigin: "center 90%",
        zIndex: 3,
      }}
    >
      {/* Aynı görseli head_bbox'ın içine sığacak şekilde scale + offset ile yerleştir */}
      <Img
        src={staticFile(imageUrl)}
        style={{
          position: "absolute",
          width: `${100 / headBbox.w}%`,
          height: `${100 / headBbox.h}%`,
          left: `-${headBbox.x * (100 / headBbox.w)}%`,
          top: `-${headBbox.y * (100 / headBbox.h)}%`,
          objectFit: "cover",
        }}
      />
    </div>
  );
};


// =============================================================================
// FaceAnimationLayer — Live2D-tarzı yüz parça animasyonu
// =============================================================================

interface FaceAnimationLayerProps {
  faceParts: FaceParts;
  frame: number;
  fps: number;
  emotion?: string;
  gesture?: Gesture;
  amplitude: number;
}

const FaceAnimationLayer: React.FC<FaceAnimationLayerProps> = ({
  faceParts, frame, fps, emotion, gesture, amplitude,
}) => {
  // --- EYE BLINK ---
  // Her 3-5 sn'de bir blink. Sin wave threshold yöntemi:
  // sin(t * 0.5) > 0.92 → blink (yaklaşık 4-5 sn aralık)
  const blinkPhase = Math.sin(frame * 0.045);
  const blinking = blinkPhase > 0.92;
  // Şaşkın emotion'da gözler büyük
  const surpriseEyes = emotion === "şaşkın" ? 1.15 : 1.0;
  // facepalm gesture → gözler kapalı (kendine kızıyor)
  const eyesClosed = gesture === "facepalm";
  const eyeScale = eyesClosed ? 0.05 : (blinking ? 0.08 : surpriseEyes);

  // --- BROW MOVEMENT ---
  // Emotion'a göre kaş yukarı/aşağı + amplitude'e göre konuşurken dinamik
  const browBaseY = (() => {
    if (emotion === "sinirli" || gesture === "facepalm") return 3;   // aşağı
    if (emotion === "şaşkın" || emotion === "dramatik") return -5;   // yukarı
    if (emotion === "alaycı") return -2;                              // hafif yukarı (alaycı kaş)
    return 0;
  })();
  // Konuşma vurgusunda kaş hafif kalkıyor
  const browTalk = amplitude * 4;
  const browYOffset = browBaseY - browTalk;
  // Alaycı'da bir kaş yukarı (asymmetric)
  const browAsymmetric = emotion === "alaycı" ? -3 : 0;

  // Helper: bbox % cinsinden absolute pozisyon
  const renderEye = (eye: BBox | undefined, key: string, side: "L" | "R") => {
    if (!eye) return null;
    return (
      <div
        key={key}
        style={{
          position: "absolute",
          left: `${eye.x * 100}%`,
          top: `${eye.y * 100}%`,
          width: `${eye.w * 100}%`,
          height: `${eye.h * 100}%`,
          // Gözün üzerine "kapalı göz" overlay'i — sadece blink/kapalıyken
          pointerEvents: "none",
        }}
      >
        {/* Eye lid overlay — y-scale 1 (kapalı) → 0 (açık)
            Karakter resminin gözünü kapatmak için göz alanını "cilt rengi" ile boya. */}
        <div style={{
          position: "absolute",
          inset: 0,
          background: "linear-gradient(to bottom, #d4a373 0%, #c9986a 50%, #b8895c 100%)",
          borderRadius: "50% / 30%",
          transform: `scaleY(${1 - eyeScale})`,
          transformOrigin: "center top",
          opacity: blinking || eyesClosed ? 1 : 0,
          transition: "opacity 30ms linear",
          boxShadow: "inset 0 -2px 4px rgba(0,0,0,0.2)",
        }} />
        {/* Hafif kirpik çizgisi (blink anında) */}
        {blinking && (
          <div style={{
            position: "absolute",
            left: "5%",
            right: "5%",
            top: `${100 - eyeScale * 100 * 0.5}%`,
            height: "2px",
            background: "#3a2010",
            borderRadius: "1px",
          }} />
        )}
      </div>
    );
  };

  const renderBrow = (brow: BBox | undefined, key: string, side: "L" | "R") => {
    if (!brow) return null;
    const sideAdjust = side === "L" ? browAsymmetric : 0;
    return (
      <div
        key={key}
        style={{
          position: "absolute",
          left: `${brow.x * 100}%`,
          top: `${brow.y * 100}%`,
          width: `${brow.w * 100}%`,
          height: `${brow.h * 100}%`,
          transform: `translateY(${browYOffset + sideAdjust}px) rotate(${side === "L" ? -browAsymmetric * 0.5 : 0}deg)`,
          transformOrigin: side === "L" ? "right center" : "left center",
          pointerEvents: "none",
        }}
      >
        {/* Kaş çizgisi (üzerine bindirme) — sadece emotion için belirgin durumlarda görünür */}
        {(emotion === "sinirli" || emotion === "şaşkın" || emotion === "dramatik") && (
          <div style={{
            position: "absolute",
            inset: 0,
            background: "#2a1810",
            opacity: 0.85,
            borderRadius: "40%",
            boxShadow: "0 1px 2px rgba(0,0,0,0.4)",
          }} />
        )}
      </div>
    );
  };

  return (
    <>
      {renderEye(faceParts.left_eye, "left-eye", "L")}
      {renderEye(faceParts.right_eye, "right-eye", "R")}
      {renderBrow(faceParts.left_brow, "left-brow", "L")}
      {renderBrow(faceParts.right_brow, "right-brow", "R")}
    </>
  );
};
