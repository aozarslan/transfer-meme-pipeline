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
import { ArmOverlayPair, type ArmPose } from "./ArmPoses";
import { LegsLayer, type WalkPose } from "./LegsLayer";

type BBox = { x: number; y: number; w: number; h: number };

// Gesture → Arm pose mapping
function gestureToArmPose(gesture?: Gesture): ArmPose | null {
  if (!gesture) return null;
  switch (gesture) {
    case "point":         return "point";
    case "raise-fist":    return "fist_up";
    case "facepalm":      return "facepalm";
    case "shrug":         return "shrug";
    case "wave":          return "wave";
    case "head_turn":     return "neutral";
    case "shoulder_shake": return "neutral";
    case "throw":         return "point";
    case "sit_down":      return "arms_crossed";
    case "stand_up":      return "open_arms";
    case "shocked":       return "open_arms";
    case "nod":           return "neutral";
    case "shake":         return "neutral";
    case "laugh":         return "neutral";
    case "panic":         return "open_arms";
    default:              return null;
  }
}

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
  /** Multi-layer mode: kafa PNG (varsa bağımsız 3D dönme + sallanma) */
  headUrl?: string;
  /** Multi-layer mode: gövde PNG (varsa bağımsız nefes + sway) */
  bodyUrl?: string;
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
  /** Karakter eylemi — "yuruyor" ise walk cycle aktif */
  action?: string;
  /** Pantolon rengi (walk cycle bacakları için) */
  pantsColor?: string;
}

export const CharacterPhoto: React.FC<CharacterPhotoProps> = ({
  imageUrl,
  mouthBox,
  faceParts,
  headUrl,
  bodyUrl,
  audioAmplitudes,
  wordBoundaries,
  emotion = "sakin",
  gesture,
  talking = true,
  slideIn = "none",
  durationFrames = 150,
  glowColor = "#fbbf24",
  action,
  pantsColor = "#2c3e50",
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

  // --- Head bob (KAPALI: ekran sallanmasını minimize et) ---
  // Sadece çok hafif breathing motion. Gesture override'larında bobY override edilir.
  const baseBobAmp = 0;
  const baseBobFreq = 0.08;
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

  // --- WALK CYCLE: action="yürüyor" ise karakter sahne içinde A→B yürür ---
  const isWalking = action === "yuruyor" || action === "kosuyor" || action === "walking";
  const walkPose: WalkPose = action === "kosuyor" ? "running" : isWalking ? "walking" : "idle";
  // Yön: emotion'a göre (hararetli/sinirli → sağa hızlı, sakin → sola)
  const walkDirection: "left" | "right" = emotion === "hüzünlü" || emotion === "alaycı" ? "left" : "right";
  // Horizontal travel: sahne boyunca -25% → +25% (sahnenin %50'si)
  const walkTravelProgress = isWalking
    ? interpolate(frame, [12, durationFrames - 5], [0, 1], { extrapolateRight: "clamp" })
    : 0;
  const walkStartX = walkDirection === "right" ? -25 : 25;
  const walkEndX = walkDirection === "right" ? 25 : -25;
  const walkTranslateX = isWalking
    ? interpolate(walkTravelProgress, [0, 1], [walkStartX, walkEndX])
    : 0;
  // Walking sırasında subtle vertical bounce (her adımda 4px aşağı/yukarı)
  const walkBounceY = isWalking ? Math.abs(Math.sin(frame * 0.35)) * 4 - 2 : 0;

  return (
    <div style={{
      position: "relative",
      width: "100%",
      height: "100%",
      opacity: entryOpacity,
      transform: `translateX(${slideOffset + walkTranslateX * 4}px) translateY(${footstepBob + walkBounceY}px) rotate(${walkTilt}deg)`,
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
        {/* MULTI-LAYER MODE: head + body bağımsız katmanlar (Rick & Morty tarzı) */}
        {headUrl && bodyUrl ? (
          <>
            {/* LEGS — DEVRE DIŞI: ekstra bacak SVG karakterin yanında ufak adam
                gibi görünüyor. Walking efekti karakter PNG'sinin TRANSLATEX kayması
                + body bounce ile yapılıyor (daha doğal). */}
            {/* {isWalking && <LegsLayer ... />} */}
            {/* BODY — alt katman: nefes alıyor + hafif sway.
                topOffset: head_bbox bottom - blend*2 → body'nin original Y başlangıç pozisyonu.
                Full-body: ~0.14 (body 14%'ten başlar). Bust-only: ~0.46. */}
            <BodyLayer
              bodyUrl={bodyUrl}
              frame={frame}
              amplitude={currentAmp}
              emotion={emotion}
              gesture={gesture}
              topOffset={
                faceParts?.head_bbox
                  ? Math.max(0, (faceParts.head_bbox.y || 0) + (faceParts.head_bbox.h || 0.3) - 0.16)
                  : 0.14
              }
            />
            {/* ARM POSES — ŞİMDİLİK DEVRE DIŞI: body image içinde kollar zaten var,
                ekstra SVG kollar pozisyonu yanlış çıkıyordu. Yeniden tasarlanacak. */}
            {/* <ArmOverlayPair pose={armPose} /> */}
            {/* HEAD — üst katman: Y rotasyonu + nodding + bağımsız sallanma
                MOUTH + FACE overlay'leri head içinde → kafayla birlikte hareket eder */}
            <DetachedHeadLayer
              headUrl={headUrl}
              frame={frame}
              amplitude={currentAmp}
              emotion={emotion}
              gesture={gesture}
              talking={talking}
              mouthOverlay={
                <MouthOverlay
                  mouthBox={mouthBox}
                  mouthOpenness={mouthOpenness}
                  mouthWidth={mouthWidth}
                  lipPress={lipPress}
                  teethVisible={teethVisible}
                  // Head image karakterin üst kısmı — face_parts.head_bbox + blend*2 kadar
                  // Full-body: head bbox.y+h ~ 0.30, blend 0.08 → head crop ~ 0.46
                  // Bust-only (eski): head bbox.y+h ~ 0.65, blend 0.08 → head crop ~ 0.81
                  // Dinamik: head_bbox varsa onu kullan, yoksa default 0.46 (full-body varsayım)
                  yScale={
                    faceParts?.head_bbox
                      ? Math.min(1.0, (faceParts.head_bbox.y || 0) + (faceParts.head_bbox.h || 0.3) + 0.16)
                      : 0.46
                  }
                />
              }
              faceOverlay={
                faceParts ? (
                  <FaceAnimationLayer
                    faceParts={faceParts}
                    frame={frame}
                    fps={fps}
                    emotion={emotion}
                    gesture={gesture}
                    amplitude={currentAmp}
                    yScale={
                      faceParts?.head_bbox
                        ? Math.min(1.0, (faceParts.head_bbox.y || 0) + (faceParts.head_bbox.h || 0.3) + 0.16)
                        : 0.46
                    }
                  />
                ) : null
              }
            />
          </>
        ) : (
          // SINGLE-LAYER FALLBACK (eski tek PNG yöntem)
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
        )}

        {/* Live2D: Layered head overlay — eski sistem, fallback için */}
        {faceParts?.head_bbox && !headUrl && (
          <HeadLayer
            imageUrl={imageUrl}
            headBbox={faceParts.head_bbox}
            frame={frame}
            talking={talking}
            amplitude={currentAmp}
            emotion={emotion}
          />
        )}

        {/* Live2D: Eye blink + brow raise (face_parts varsa)
            Multi-layer mode'da bu head içinde — burada SADECE single-layer için */}
        {faceParts && !headUrl && (
          <FaceAnimationLayer
            faceParts={faceParts}
            frame={frame}
            fps={fps}
            emotion={emotion}
            gesture={gesture}
            amplitude={currentAmp}
          />
        )}

        {/* Animasyonlu ağız — viseme-aware
            Multi-layer mode'da MouthOverlay head içinde — burada SADECE single-layer */}
        {!headUrl && (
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
            // AGGRESSIVE MOUTH — daha belirgin açıklık + genişlik
            const widthPct = mouthWidth * 110;     // %95 → %110 daha geniş
            const heightPct = mouthOpenness * 85;  // %60 → %85 daha açık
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
        )}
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
  /** Y-scale: head image içinde göstermek için (head_crop_ratio).
   * Full-body: ~0.46, Bust-only: 1.0 (no scaling needed). */
  yScale?: number;
}

const FaceAnimationLayer: React.FC<FaceAnimationLayerProps> = ({
  faceParts, frame, fps, emotion, gesture, amplitude, yScale = 1.0,
}) => {
  // --- EYE BLINK ---
  // Her 3-5 sn'de bir blink. Sin wave threshold yöntemi:
  // sin(t * 0.5) > 0.92 → blink (yaklaşık 4-5 sn aralık)
  const blinkPhase = Math.sin(frame * 0.045);
  const blinking = blinkPhase > 0.92;
  // YÜZDIFADESİ GÜÇLENDİRİLDİ — emotion'a göre belirgin değişim
  const surpriseEyes =
    emotion === "şaşkın" ? 1.35 :          // %35 büyük göz (çene düşmesi anı)
    emotion === "dramatik" ? 1.20 :        // %20 büyük (gerilim)
    emotion === "sinirli" ? 0.75 :         // %25 küçük (kısık göz)
    emotion === "alaycı" ? 0.85 :          // %15 küçük (sırıtış)
    emotion === "hararetli" ? 1.10 :       // hafif büyük
    1.0;
  // facepalm gesture → gözler kapalı (kendine kızıyor)
  const eyesClosed = gesture === "facepalm";
  const eyeScale = eyesClosed ? 0.05 : (blinking ? 0.08 : surpriseEyes);

  // --- BROW MOVEMENT — DAHA AGRESİF (Family Guy stili) ---
  const browBaseY = (() => {
    if (emotion === "sinirli" || gesture === "facepalm") return 6;   // çok aşağı (kaş çatık)
    if (emotion === "şaşkın" || emotion === "dramatik") return -10;  // yüksek (çene düşmesi)
    if (emotion === "alaycı") return -4;                              // sırıtış kaşı
    if (emotion === "hararetli") return 4;                            // düşük (öfke)
    if (emotion === "hüzünlü") return 3;                              // hüzünlü iniş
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
          top: `${(eye.y / yScale) * 100}%`,
          width: `${eye.w * 100}%`,
          height: `${(eye.h / yScale) * 100}%`,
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
          top: `${(brow.y / yScale) * 100}%`,
          width: `${brow.w * 100}%`,
          height: `${(brow.h / yScale) * 100}%`,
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


// =============================================================================
// BodyLayer — Bağımsız gövde katmanı (nefes alma + sway + omuz silkme)
// =============================================================================

interface BodyLayerProps {
  bodyUrl: string;
  frame: number;
  amplitude: number;
  emotion?: string;
  gesture?: Gesture;
  /** Body image'ın container içindeki Y başlangıç pozisyonu (0-1).
   * Full-body karakter: body orijinal Y=0.14'ten başlar → top: 14%.
   * Eski bust-only: body Y=0.46'dan başlar → top: 46%.
   * Default 0 (eski geriye dönük uyumlu). */
  topOffset?: number;
}

const BodyLayer: React.FC<BodyLayerProps> = ({ bodyUrl, frame, amplitude, emotion, gesture, topOffset = 0 }) => {
  // Body breathing — çok hafif (göz yormayacak)
  const breathScale = 1 + Math.sin(frame * 0.06) * 0.008;
  // Sol-sağ sway KAPALI — ekran sallanması olmasın
  let swayX = 0;
  // Omuz silkme — shrug gesture
  let shoulderShake = 0;
  let bodyScaleY = 1;
  if (gesture === "shrug") {
    bodyScaleY = 1 + Math.sin(frame * 0.4) * 0.06;
    shoulderShake = Math.sin(frame * 0.5) * 4;
  }
  // Konuşurken amplitude → omuz hafif yukarı
  const talkLift = amplitude * 5;

  return (
    <Img
      src={staticFile(bodyUrl)}
      style={{
        position: "absolute",
        left: 0,
        // topOffset 0 ise bottom:0 (eski davranış), aksi halde top:topOffset%
        ...(topOffset > 0
          ? { top: `${topOffset * 100}%` }
          : { bottom: 0 }),
        width: "100%",
        height: "auto",
        transform: `
          translateX(${swayX + shoulderShake}px)
          translateY(${-talkLift}px)
          scaleX(${breathScale})
          scaleY(${breathScale * bodyScaleY})
        `,
        transformOrigin: topOffset > 0 ? "center top" : "center bottom",
        filter: "drop-shadow(0 12px 20px rgba(0,0,0,0.45))",
        objectFit: "cover",
      }}
    />
  );
};

// =============================================================================
// DetachedHeadLayer — Bağımsız kafa katmanı
// (3D Y rotasyonu + nodding + bağımsız sallanma — Rick & Morty stili)
// MOUTH + EYES + BROWS bu katmanın İÇİNDE → kafa dönerken birlikte hareket eder
// =============================================================================

interface DetachedHeadLayerProps {
  headUrl: string;
  frame: number;
  amplitude: number;
  emotion?: string;
  gesture?: Gesture;
  talking?: boolean;
  /** Mouth/eyes overlay'leri head içine yerleştir (her zaman head'le birlikte hareket eder) */
  mouthOverlay?: React.ReactNode;
  faceOverlay?: React.ReactNode;
  /** Head bbox karakter PNG'sinin TAMAMINA göre — overlay'leri head'in INSIDE'ına çevirmek için */
  headBboxInSource?: BBox;
}

const DetachedHeadLayer: React.FC<DetachedHeadLayerProps> = ({
  headUrl, frame, amplitude, emotion, gesture, talking,
  mouthOverlay, faceOverlay, headBboxInSource,
}) => {
  // --- 3D Y rotasyonu — kafa sağa-sola dönsün (-12° ↔ +12°) ---
  // Yavaş periyodik sin wave + konuşurken vurgu ile
  const rotYBase = Math.sin(frame * 0.04) * 8;
  // Emotion vurgusu
  const rotYBoost = (
    emotion === "alaycı"   ?  6 :
    emotion === "sinirli"  ? -4 :
    emotion === "şaşkın"   ?  0 :
    emotion === "dramatik" ? -3 :
    0
  );
  const rotY = rotYBase + rotYBoost;

  // --- X rotasyonu (nodding — yukarı aşağı) ---
  // Konuşurken amplitude ile kafa hafif nodlar
  const rotX = (
    talking
      ? Math.sin(frame * 0.18) * 3 + amplitude * 8
      : Math.sin(frame * 0.05) * 1.5
  );

  // --- Z rotasyonu (tilt — sağa sola eğilme) ---
  let rotZ = (
    emotion === "alaycı"   ? -3 :
    emotion === "hüzünlü"  ?  4 :
    emotion === "dramatik" ? -2 :
    Math.sin(frame * 0.05) * 1.5
  );

  // --- Y translate (head bob KAPALI: ekran sallanması olmasın) ---
  // Sadece gesture override'larında bobY aktif olur (nod, laugh vs.)
  let bobY = 0;

  // Gesture overrides
  if (gesture === "nod") {
    bobY = Math.sin(frame * 0.4) * 16;
    rotZ = 0;
  } else if (gesture === "shake" || gesture === "head_turn") {
    rotZ = Math.sin(frame * 0.5) * 12;
  } else if (gesture === "laugh") {
    bobY = Math.sin(frame * 0.55) * 12;
    rotZ = Math.sin(frame * 0.45) * 4;
  } else if (gesture === "facepalm") {
    rotZ = 18; bobY = 12;
  } else if (gesture === "panic") {
    rotZ = Math.sin(frame * 1.4) * 6;
    bobY = Math.sin(frame * 1.5) * 5;
  }

  // --- Head scale (squash & stretch) ---
  let scale = 1;
  if (gesture === "shocked") scale = 1.08;       // şok → büyük göz büyük kafa
  if (gesture === "laugh")   scale = 1.04;
  // Amplitude'a göre talk emphasis (mikro squash)
  scale += amplitude * 0.04;

  // Head'in viewport içindeki pozisyonu (üstte) — overlay'lerin de bu konuma göre yerleşmesi gerek
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        width: "100%",
        height: "auto",
        transformStyle: "preserve-3d",
        perspective: "800px",
        transform: `
          translateY(${bobY}px)
          scale(${scale})
          rotateY(${rotY}deg)
          rotateX(${rotX}deg)
          rotateZ(${rotZ}deg)
        `,
        transformOrigin: "center 75%",
        filter: "drop-shadow(0 14px 22px rgba(0,0,0,0.5))",
      }}
    >
      <Img
        src={staticFile(headUrl)}
        style={{ width: "100%", height: "auto", objectFit: "cover", display: "block" }}
      />
      {/* OVERLAY'LER head içinde — kafa dönerken birlikte döner */}
      {mouthOverlay}
      {faceOverlay}
    </div>
  );
};


// =============================================================================
// MouthOverlay — Viseme-aware mouth shapes (head içinde renderlanır)
// =============================================================================

interface MouthOverlayProps {
  mouthBox: BBox;
  mouthOpenness: number;
  mouthWidth: number;
  lipPress: number;
  teethVisible: number;
  /** Head image içindeki Y koordinatına çevirme oranı. Head image karakter PNG'sinin
   * ÜST KISMI olduğu için mouth_box.y / cut_ratio gibi normalize edilmeli.
   * Genelde 1.0 yeterli — head cut'ı mouth + chin'i içerecek şekilde yapıldığında. */
  yScale?: number;
}

const MouthOverlay: React.FC<MouthOverlayProps> = ({
  mouthBox, mouthOpenness, mouthWidth, lipPress, teethVisible, yScale = 1.0,
}) => {
  const mx = mouthBox.x * 100;
  // Head image karakter PNG'nin üst kısmı — mouth_box.y orijinalde PNG'nin %'si
  // Head image içindeki pozisyon: mouth.y / cut_ratio ≈ mouth.y / 0.7
  // Pratikte cut_ratio ~ 0.7, mouth.y ~ 0.55-0.65 → head içinde y ≈ 0.78-0.92
  // yScale ile fine-tune yapabiliriz
  const my = (mouthBox.y / yScale) * 100;
  const mw = mouthBox.w * 100;
  const mh = (mouthBox.h / yScale) * 100;

  const widthPct = mouthWidth * 95;
  const heightPct = mouthOpenness * 60;
  const leftOffset = (100 - widthPct) / 2;
  const topOffset = 50 - heightPct / 2;

  return (
    <div style={{
      position: "absolute",
      left: `${mx}%`,
      top: `${my}%`,
      width: `${mw}%`,
      height: `${mh}%`,
      pointerEvents: "none",
    }}>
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
    </div>
  );
};
