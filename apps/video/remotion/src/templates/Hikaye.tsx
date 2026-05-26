/**
 * HIKAYE — Çok mekanlı, aksiyonlu mini-film şablonu.
 *
 * Özelliği:
 *   - Her sahnenin location'ına göre arka plan değişir (ofis/havaalanı/uçak/...)
 *   - Karaktere action'a göre transform uygulanır (yürüme, yumruk, vs.)
 *   - Prop varsa overlay (para, telefon, valiz, sözleşme)
 *   - Yabancı karakter ise subtitle_tr alta gösterilir
 */
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import type { ScenarioProps, Scene } from "../types";
import { CharacterDisplay } from "../components/CharacterDisplay";
import { SceneAudio } from "../components/SceneAudio";
import { AnimatedCaption } from "../components/AnimatedCaption";
import { LocationBackground } from "../components/LocationBackground";
import { PropOverlay } from "../components/PropOverlay";
import { ActionLayer, useActionTransform } from "../components/ActionLayer";
import { HookBanner } from "../components/HookBanner";
import { AutoSceneSfx } from "../components/SoundFx";
import { SceneTransition, type TransitionType } from "../components/SceneTransition";
import { SplitTelephone } from "../components/SplitTelephone";
import { ParallaxForeground } from "../components/ParallaxForeground";
import { getPosePreset, poseTransform } from "../lib/posePresets";
import { VisualGagVFX } from "../components/VisualGagVFX";
import { EmotionMicroFX } from "../components/EmotionMicroFX";
import { GroupListeners } from "../components/GroupListeners";
import { ReactionFlash } from "../components/ReactionFlash";

/** Sahnedeki karakterin hangi yönden gireceği — alternatif değişir (variation) */
function pickSlideIn(scene: Scene): "left" | "right" | "none" {
  const sid = scene.scene_id || 1;
  // İlk sahne ortadan gir (none)
  if (sid === 1) return "none";
  // Telefon sahneleri: alternatif yönden (split-screen hissi)
  if (scene.location === "telefon") return sid % 2 === 0 ? "right" : "left";
  // Havaalanı/uçak: tracking, yandan
  if (scene.location === "havaalani") return "right";
  if (scene.location === "ucak") return "left";
  // Diğer: scene_id'ye göre dönüşümlü
  return sid % 2 === 0 ? "right" : "left";
}

/** Sahne tipine göre uygun geçiş efekti seç (sinematik his) */
function pickTransition(scene: Scene, idx: number): TransitionType {
  // Lokasyon değişimi → whip-pan
  if (scene.location === "havaalani" || scene.location === "ucak") return "whip_pan";
  // Yabancı karakter sahnesi → comic-book zoom (vurgu)
  if (scene.language && scene.language !== "tr") return "comic_zoom";
  // Sinirli/hararetli → glitch
  if (scene.emotion === "sinirli" || scene.emotion === "hararetli") return "glitch";
  // Drama → fade
  if (scene.emotion === "dramatik" || scene.emotion === "hüzünlü") return "fade";
  // İlk + son sahne → flash (klasik)
  if (idx === 0) return "flash";
  // Her 3 sahnede bir paper-tear (variasyon)
  if (idx % 3 === 0) return "paper_tear";
  return "flash";
}
import { Audio, staticFile } from "remotion";

const FPS = 30;
const sceneDurationFrames = (s: Scene) => Math.round((s.duration_ms / 1000) * FPS);

export const Hikaye: React.FC<ScenarioProps> = (props) => {
  let cumulative = 0;
  const accent = props.color_primary || "#fbbf24";

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {/* BGM tüm video boyunca düşük seviyede */}
      {props.bgm_url && (
        <Audio src={staticFile(props.bgm_url)} volume={props.bgm_volume ?? 0.05} loop />
      )}

      {/* Hook banner ilk saniyelerde */}
      <HookBanner
        text={props.hook || props.title}
        label={props.hook_label || "HİKAYE"}
        accentColor={accent}
      />

      {/* Her sahne kendi mekanı + karakteri */}
      {props.scenes.map((scene, idx) => {
        const from = cumulative;
        const dur = sceneDurationFrames(scene);
        cumulative += dur;
        const isLast = idx === props.scenes.length - 1;
        // Sahne tipine göre geçiş efekti seç
        const transitionType = pickTransition(scene, idx);
        // Telefon sahnesi mi? Önceki sahnedeki karakteri al (split-screen için)
        const isPhone = scene.location === "telefon";
        const prevScene = idx > 0 ? props.scenes[idx - 1] : undefined;
        // Group chat: climax/build + ofis/restoran/banka → önceki 2 sahnenin karakterlerini dinleyici yap
        const isGroupable =
          (scene.scene_type === "climax" || scene.scene_type === "build") &&
          (scene.location === "ofis" || scene.location === "restoran" || scene.location === "banka");
        const groupListeners: { url: string; name: string }[] = [];
        if (isGroupable) {
          const seen = new Set<string>([scene.character]);
          for (let i = idx - 1; i >= 0 && groupListeners.length < 2; i--) {
            const s = props.scenes[i];
            if (!seen.has(s.character) && s.character_image_url) {
              groupListeners.push({ url: s.character_image_url, name: s.character });
              seen.add(s.character);
            }
          }
        }

        return (
          <Sequence key={scene.scene_id} from={from} durationInFrames={dur}>
            {isPhone && prevScene && prevScene.character !== scene.character ? (
              <SplitTelephone
                speakerScene={scene}
                listenerImageUrl={prevScene.character_image_url}
                listenerName={prevScene.character}
                durationFrames={dur}
                accent={accent}
              />
            ) : null}
            <HikayeScene
              scene={scene}
              accent={accent}
              durationFrames={dur}
              isLast={isLast}
              isPhoneOverlay={isPhone && !!prevScene && prevScene.character !== scene.character}
              groupListeners={groupListeners}
            />
            <SceneAudio scene={scene} />
            <AutoSceneSfx scene={scene} />
            <SceneTransition
              durationInFrames={dur}
              entryType={transitionType}
              exitType={transitionType}
            />
          </Sequence>
        );
      })}

      {/* Watermark */}
      <AbsoluteFill style={{
        justifyContent: "flex-start", alignItems: "flex-end", padding: 40, pointerEvents: "none", zIndex: 100,
      }}>
        <div style={{
          color: "rgba(255,255,255,0.7)", fontSize: 32, fontWeight: 700,
          textShadow: "0 2px 4px rgba(0,0,0,0.8)",
        }}>
          @transferhaberleri
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const HikayeScene: React.FC<{
  scene: Scene;
  accent: string;
  durationFrames: number;
  isLast: boolean;
  isPhoneOverlay?: boolean;
  groupListeners?: { url: string; name: string }[];
}> = ({ scene, accent, durationFrames, isLast, isPhoneOverlay, groupListeners = [] }) => {
  const frame = useCurrentFrame();
  const transform = useActionTransform(scene.action);
  const opacity = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" });

  // --- KAMERA EFEKTLERİ (sinematik) ---
  // Sahne süresince push-in (yavaş yakınlaşma)
  const camProgress = Math.min(frame / Math.max(durationFrames, 1), 1);

  // Scene_type'a göre kamera preset (act structure)
  const isClimax = scene.scene_type === "climax";
  const isTwist = scene.scene_type === "twist";
  const isOutro = scene.scene_type === "outro";

  const cameraScale = (() => {
    // Twist: dramatik close-up zoom
    if (isTwist) return interpolate(camProgress, [0, 1], [1.0, 1.25]);
    // Climax: agresif push-in
    if (isClimax) return interpolate(camProgress, [0, 1], [1.08, 1.20]);
    // Outro: zoom-out (kapanış)
    if (isOutro) return interpolate(camProgress, [0, 1], [1.10, 0.95]);
    // Camera prop varsa onu kullan
    if (scene.camera === "close") return interpolate(camProgress, [0, 1], [1.05, 1.18]);
    if (scene.camera === "wide") return interpolate(camProgress, [0, 1], [1.0, 1.03]);
    if (scene.camera === "tracking") return interpolate(camProgress, [0, 1], [1.02, 1.08]);
    return interpolate(camProgress, [0, 1], [1.02, 1.10]);  // medium default
  })();
  // Tracking camera VEYA outro → yatay pan
  const cameraPanX = (() => {
    if (isOutro) return interpolate(camProgress, [0, 1], [0, 60]);  // dolly out
    if (scene.camera === "tracking") return interpolate(camProgress, [0, 1], [-30, 30]);
    return 0;
  })();
  // Emotion bazlı kamera shake + scene_type CLIMAX shake
  const shakeEmotion = scene.emotion === "hararetli" || scene.emotion === "sinirli" || isClimax;
  const shakeAmp = isClimax ? 8 : 4;
  const cameraShakeX = shakeEmotion ? Math.sin(frame * 1.4) * shakeAmp : 0;
  const cameraShakeY = shakeEmotion ? Math.cos(frame * 1.2) * (shakeAmp * 0.75) : 0;
  // İlk sahne entry: hafif zoom out (drama)
  const entryZoom = interpolate(frame, [0, 6], [1.08, 1.0], { extrapolateRight: "clamp" });
  // Twist anı için saturate/vignette
  const twistDramaEnter = isTwist
    ? interpolate(frame, [0, 10], [0.7, 1.0], { extrapolateRight: "clamp" })
    : 1;

  return (
    <AbsoluteFill
      style={{
        opacity,
        transform: `
          scale(${cameraScale * entryZoom})
          translate(${cameraPanX + cameraShakeX}px, ${cameraShakeY}px)
        `,
        transformOrigin: "center 50%",
      }}
    >
      {/* Lokasyon arka planı — telefon overlay'inde gizlenir */}
      {!isPhoneOverlay && <LocationBackground location={scene.location} accentColor={accent} />}

      {/* 2.5D parallax ön planı (yakın objeler, kamera shake'le daha hızlı kayar) */}
      {!isPhoneOverlay && (
        <ParallaxForeground
          location={scene.location}
          cameraX={cameraPanX + cameraShakeX}
          progress={camProgress}
        />
      )}

      {/* Visual gag VFX (para yağmuru, telefon kırılma, ❌ vs.) */}
      <VisualGagVFX visualNote={scene.visual_note} durationFrames={durationFrames} />

      {/* Emotion mikro VFX (ter, kalp, yıldız, alev) */}
      <EmotionMicroFX emotion={scene.emotion} gesture={scene.gesture} />

      {/* Group listeners — toplantı sahnelerinde 2 dinleyici */}
      {groupListeners.length > 0 && !isPhoneOverlay && (
        <GroupListeners
          listenerImageUrls={groupListeners.map((g) => g.url)}
          listenerNames={groupListeners.map((g) => g.name)}
        />
      )}

      {/* Reaction flash — twist/shocked/şaşkın anında comic burst */}
      {scene.scene_type === "twist" && (
        <ReactionFlash triggerFrame={Math.floor(durationFrames * 0.55)} variant="twist" />
      )}
      {scene.emotion === "şaşkın" && scene.scene_type !== "twist" && (
        <ReactionFlash triggerFrame={Math.floor(durationFrames * 0.3)} variant="surprise" />
      )}
      {scene.gesture === "shocked" && (
        <ReactionFlash triggerFrame={5} variant="shock" />
      )}

      {/* Karakter — pose preset + action transform.
          Telefon overlay'inde ALT YARI'da, küçük boyutta görünür */}
      <AbsoluteFill
        style={{
          justifyContent: isPhoneOverlay ? "flex-end" : "center",
          alignItems: "center",
          zIndex: 5,
          paddingBottom: isPhoneOverlay ? "8%" : 0,
        }}
      >
        {(() => {
          const pose = getPosePreset({
            emotion: scene.emotion,
            action: scene.action,
            gesture: scene.gesture,
            location: scene.location || undefined,
          });
          const combinedTransform = `${transform} ${poseTransform(pose)}`.trim();
          return (
            <div
              style={{
                width: isPhoneOverlay ? "55%" : "70%",
                height: isPhoneOverlay ? "42%" : "55%",
                position: "relative",
                transform: combinedTransform,
                transformOrigin: pose.transformOrigin || "center center",
                transition: "transform 80ms ease-out",
                filter: pose.filter,
              }}
            >
              <CharacterDisplay
                scene={scene}
                active
                slideIn={pickSlideIn(scene)}
                durationFrames={durationFrames}
                glowColor={accent}
              />
            </div>
          );
        })()}
      </AbsoluteFill>

      {/* Prop overlay */}
      <PropOverlay prop={scene.prop} />

      {/* Action emoji overlay */}
      <ActionLayer action={scene.action} />

      {/* Lokasyon etiketi sol üst */}
      {scene.location && (
        <div
          style={{
            position: "absolute",
            top: 220,
            left: 40,
            background: "rgba(0,0,0,0.7)",
            color: "#fff",
            padding: "8px 16px",
            borderRadius: 8,
            fontSize: 28,
            fontWeight: 700,
            backdropFilter: "blur(8px)",
            zIndex: 20,
          }}
        >
          📍 {LOCATION_LABELS[scene.location] || scene.location}
        </div>
      )}

      {/* Karakter ismi pill */}
      <AbsoluteFill style={{
        justifyContent: "flex-end", alignItems: "center", paddingBottom: 460, pointerEvents: "none", zIndex: 20,
      }}>
        <div style={{
          background: `linear-gradient(135deg, ${accent} 0%, ${accent}cc 100%)`,
          color: "#0f172a",
          padding: "8px 28px",
          borderRadius: 999,
          fontSize: 28,
          fontWeight: 800,
          boxShadow: `0 6px 16px rgba(0,0,0,0.5)`,
        }}>
          {scene.character}
        </div>
      </AbsoluteFill>

      {/* Caption + subtitle_tr (yabancı dil sahnelerinde) */}
      <AbsoluteFill style={{
        justifyContent: "flex-end", alignItems: "center", paddingBottom: 160, zIndex: 20,
      }}>
        {scene.subtitle_tr ? (
          // Yabancı dil sahnesi: orijinal dil küçük üstte, TR altyazı büyük altta
          <div style={{ width: "85%", textAlign: "center" }}>
            <div style={{
              color: "rgba(255,255,255,0.8)",
              fontSize: 34,
              fontStyle: "italic",
              marginBottom: 16,
              textShadow: "0 2px 8px rgba(0,0,0,0.9)",
              fontWeight: 500,
            }}>
              "{scene.dialog}"
            </div>
            <AnimatedCaption
              dialog={scene.subtitle_tr}
              wordBoundaries={undefined}
              accentColor={accent}
              durationFrames={durationFrames}
              emphasized={isLast}
            />
          </div>
        ) : (
          <AnimatedCaption
            dialog={scene.dialog}
            wordBoundaries={scene.word_boundaries}
            accentColor={accent}
            durationFrames={durationFrames}
            emphasized={isLast}
          />
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const LOCATION_LABELS: Record<string, string> = {
  ofis: "OFİS",
  stadyum: "STADYUM",
  telefon: "TELEFON",
  havaalani: "HAVAALANI",
  ucak: "UÇAK İÇİ",
  ev: "EV",
  restoran: "RESTORAN",
  banka: "BANKA",
  sokak: "SOKAK",
  rop: "RÖPORTAJ",
};
