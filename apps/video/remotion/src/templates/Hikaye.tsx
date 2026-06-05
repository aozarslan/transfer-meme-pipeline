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
import { Audio, Img, staticFile } from "remotion";

const FPS = 30;
const sceneDurationFrames = (s: Scene) => Math.round((s.duration_ms / 1000) * FPS);

// Emotion'a göre caption renk paleti (TikTok meme stili)
function emotionColor(emotion?: string, fallback = "#fbbf24"): string {
  if (emotion === "hararetli" || emotion === "sinirli") return "#ef4444"; // kırmızı öfke
  if (emotion === "dramatik") return "#f97316";                            // turuncu drama
  if (emotion === "şaşkın") return "#fbbf24";                              // sarı şok
  if (emotion === "tutkulu") return "#ec4899";                             // pembe tutku
  if (emotion === "alaycı") return "#22c55e";                              // yeşil sırıtış
  if (emotion === "hüzünlü") return "#60a5fa";                             // mavi hüzün
  return fallback;
}

export const Hikaye: React.FC<ScenarioProps> = (props) => {
  let cumulative = 0;
  const accent = props.color_primary || "#fbbf24";

  // SENARYO'NUN ANA KARAKTERİ (her sahnenin yarısında onun cutaway'i gözükecek)
  // Genelde haberin merkezindeki kişi — en sık geçen karakter
  const charCounts = new Map<string, number>();
  props.scenes.forEach((s) => {
    if (s.character_image_url) {
      charCounts.set(s.character, (charCounts.get(s.character) || 0) + 1);
    }
  });
  // En çok geçen karakteri ana figür say
  const mainCharacter = [...charCounts.entries()]
    .sort((a, b) => b[1] - a[1])[0]?.[0];
  const mainCharacterScene = props.scenes.find((s) => s.character === mainCharacter);
  const mainImageUrl = mainCharacterScene?.character_image_url;
  const mainName = mainCharacter;

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {/* BGM — sahne dinamiğine uygun, hafif yükseltildi */}
      {props.bgm_url && (
        <Audio src={staticFile(props.bgm_url)} volume={props.bgm_volume ?? 0.09} loop />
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
              sceneIdx={idx}
              totalScenes={props.scenes.length}
              accent={accent}
              durationFrames={dur}
              isLast={isLast}
              isPhoneOverlay={isPhone && !!prevScene && prevScene.character !== scene.character}
              groupListeners={groupListeners}
              mainCharacterImage={mainCharacter !== scene.character ? mainImageUrl : undefined}
              mainCharacterName={mainCharacter !== scene.character ? mainName : undefined}
              nextSceneCharacter={
                idx < props.scenes.length - 1
                  ? {
                      name: props.scenes[idx + 1].character,
                      imageUrl: props.scenes[idx + 1].character_image_url,
                    }
                  : undefined
              }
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

      {/* CTA — Son 90 frame "YORUM ⬇" pop-up */}
      <Sequence from={Math.max(0, cumulative - 90)} durationInFrames={90}>
        <CTAOverlay accent={accent} />
      </Sequence>

      {/* Watermark */}
      <AbsoluteFill style={{
        justifyContent: "flex-start", alignItems: "flex-end", padding: 40, pointerEvents: "none", zIndex: 100,
      }}>
        <div style={{
          display: "flex", alignItems: "center", gap: 8,
          background: "rgba(0,0,0,0.45)",
          backdropFilter: "blur(10px)",
          padding: "8px 16px",
          borderRadius: 999,
          border: `1.5px solid ${accent}55`,
          boxShadow: `0 4px 16px rgba(0,0,0,0.4)`,
        }}>
          <span style={{ fontSize: 28 }}>⚽</span>
          <div style={{
            color: "#fff", fontSize: 28, fontWeight: 700,
            textShadow: "0 2px 4px rgba(0,0,0,0.8)",
            letterSpacing: 0.5,
          }}>
            @transferhaberleri
          </div>
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const HikayeScene: React.FC<{
  scene: Scene;
  sceneIdx: number;
  totalScenes: number;
  accent: string;
  durationFrames: number;
  isLast: boolean;
  isPhoneOverlay?: boolean;
  groupListeners?: { url: string; name: string }[];
  /** Ana karakter (Bernardo gibi) — konuşulan kişi. Sahnenin ortasında köşede flash. */
  mainCharacterImage?: string;
  mainCharacterName?: string;
  /** Sonraki sahnedeki karakter — sahne sonunda "haberi alıyor" cutaway. */
  nextSceneCharacter?: { name: string; imageUrl?: string };
}> = ({ scene, sceneIdx, totalScenes, accent, durationFrames, isLast, isPhoneOverlay, groupListeners = [],
       mainCharacterImage, mainCharacterName, nextSceneCharacter }) => {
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
    if (isTwist) return interpolate(camProgress, [0, 1], [1.0, 1.25]);
    if (isClimax) return interpolate(camProgress, [0, 1], [1.08, 1.20]);
    if (isOutro) return interpolate(camProgress, [0, 1], [1.10, 0.95]);
    if (scene.camera === "close") return interpolate(camProgress, [0, 1], [1.05, 1.18]);
    if (scene.camera === "wide") return interpolate(camProgress, [0, 1], [1.0, 1.03]);
    if (scene.camera === "tracking") return interpolate(camProgress, [0, 1], [1.02, 1.08]);
    // YENİ SHOT TYPES
    if (scene.camera === "dolly_left" || scene.camera === "dolly_right") return interpolate(camProgress, [0, 1], [1.05, 1.10]);
    if (scene.camera === "crane_up") return interpolate(camProgress, [0, 1], [1.15, 0.95]); // yukarı çıkarken küçülür
    if (scene.camera === "crane_down") return interpolate(camProgress, [0, 1], [0.95, 1.15]);
    if (scene.camera === "dutch_tilt") return interpolate(camProgress, [0, 1], [1.05, 1.12]);
    if (scene.camera === "slow_zoom") return interpolate(camProgress, [0, 1], [1.0, 1.30]); // yavaş büyük zoom
    if (scene.camera === "whip_pan") return interpolate(camProgress, [0, 1], [1.0, 1.05]);
    return interpolate(camProgress, [0, 1], [1.02, 1.10]);  // medium default
  })();
  // Yatay pan (X) + dikey pan (Y) + tilt (rotation Z)
  const isWalkAction = scene.action === "yuruyor" || scene.action === "kosuyor" || scene.action === "valiz_cekiyor";
  const cameraPanX = (() => {
    if (isOutro) return interpolate(camProgress, [0, 1], [0, 60]);
    if (scene.camera === "tracking") {
      // TRACKING + WALKING SENKRON: kamera karakterle aynı yöne kayar
      // Walking 90 frame'de -50→+200 hareket eder. Kamera -30→+120 paralel.
      if (isWalkAction) return interpolate(frame, [0, 90], [-30, 120], { extrapolateRight: "clamp" });
      return interpolate(camProgress, [0, 1], [-50, 50]);
    }
    if (scene.camera === "dolly_left") return interpolate(camProgress, [0, 1], [80, -80]);
    if (scene.camera === "dolly_right") return interpolate(camProgress, [0, 1], [-80, 80]);
    if (scene.camera === "whip_pan") {
      return interpolate(frame, [0, 12, 25], [200, 30, 0], { extrapolateRight: "clamp" });
    }
    return 0;
  })();
  // Yeni: dikey pan (Y) — crane shot için
  const cameraPanY = (() => {
    if (scene.camera === "crane_up") return interpolate(camProgress, [0, 1], [80, -40]); // aşağıdan yukarı çıkar
    if (scene.camera === "crane_down") return interpolate(camProgress, [0, 1], [-40, 80]);
    return 0;
  })();
  // Yeni: kamera rotasyonu (dutch tilt için)
  const cameraTilt = (() => {
    if (scene.camera === "dutch_tilt") return interpolate(camProgress, [0, 1], [0, 6]); // 6° eğim
    if (isClimax) return interpolate(camProgress, [0, 1], [0, 3]); // dramatik anlarda hafif eğim
    return 0;
  })();
  // Kamera shake KAPALI — kullanıcı isteği üzerine ekran sallanması yok
  const cameraShakeX = 0;
  const cameraShakeY = 0;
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
          translate(${cameraPanX + cameraShakeX}px, ${cameraPanY + cameraShakeY}px)
          rotate(${cameraTilt}deg)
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

      {/* Karakter — pose preset + action transform + sinematik kompozisyon.
          KADEMELI GIRIS: ilk 8 frame sadece BG (establishing shot),
          sonra karakter slide-in. Pozisyon sahne index'ine göre çeşitlenir. */}
      {(() => {
        // SAHNE KOMPOZISYONU — index'e göre karakter pozisyonu çeşitlenir
        // Klasik kısa film: farklı planlar (sol/orta/sağ) — AbsoluteFill flexDirection:row
        // → justifyContent yatay, alignItems dikey
        const composition = (() => {
          if (isPhoneOverlay) return { justify: "center", align: "flex-end" };
          if (sceneIdx === totalScenes - 1) return { justify: "center", align: "center" }; // outro merkez
          const mod = sceneIdx % 4;
          if (mod === 0) return { justify: "flex-start", align: "center" };  // SOL
          if (mod === 1) return { justify: "center", align: "center" };       // ORTA
          if (mod === 2) return { justify: "flex-end", align: "center" };     // SAĞ
          return { justify: "center", align: "center" };                       // ORTA
        })();
        // Establishing shot: ilk 8 frame karakter görünmez (sadece BG)
        const charOpacity = interpolate(frame, [6, 16], [0, 1], { extrapolateRight: "clamp" });
        // Slide-in direction: pozisyona göre (sağ → sağdan gelir, sol → soldan gelir)
        const slideStart =
          composition.justify === "flex-start" ? -200 :
          composition.justify === "flex-end" ? 200 : 0;
        const slideX = interpolate(frame, [6, 18], [slideStart, 0], { extrapolateRight: "clamp" });
        // Sol/sağ pozisyonda kenar paddingi (karakter ekranda kalsın)
        const sidePadding = composition.justify !== "center" ? "5%" : 0;
        return (
          <AbsoluteFill
            style={{
              justifyContent: composition.justify as React.CSSProperties["justifyContent"],
              alignItems: composition.align as React.CSSProperties["alignItems"],
              zIndex: 5,
              paddingBottom: isPhoneOverlay ? "8%" : 0,
              paddingLeft: sidePadding,
              paddingRight: sidePadding,
              opacity: charOpacity,
            }}
          >
            {(() => {
              const pose = getPosePreset({
                emotion: scene.emotion,
                action: scene.action,
                gesture: scene.gesture,
                location: scene.location || undefined,
              });
              const combinedTransform = `translateX(${slideX}px) ${transform} ${poseTransform(pose)}`.trim();
              return (
                <div
                  style={{
                    width: isPhoneOverlay ? "55%" : "80%",
                    height: isPhoneOverlay ? "42%" : "auto",
                    aspectRatio: isPhoneOverlay ? undefined : "1 / 1",
                    maxHeight: isPhoneOverlay ? "42%" : "85%",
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
                    slideIn="none"
                    durationFrames={durationFrames}
                    glowColor={accent}
                  />
                </div>
              );
            })()}
          </AbsoluteFill>
        );
      })()}

      {/* Prop overlay */}
      <PropOverlay prop={scene.prop} />

      {/* Action emoji overlay */}
      <ActionLayer action={scene.action} />

      {/* MAIN CHARACTER CUTAWAY — konuşulan ana kişinin yüzü köşede flash
          Sahnenin %35-55 aralığında 30 frame görünür (Bernardo gibi).
          Bu sahnenin karakteri ana karakter değilse aktif olur. */}
      {mainCharacterImage && (() => {
        const startFrame = Math.floor(durationFrames * 0.35);
        const endFrame = Math.floor(durationFrames * 0.55);
        if (frame < startFrame || frame > endFrame) return null;
        const localF = frame - startFrame;
        const dur = endFrame - startFrame;
        const op = interpolate(localF, [0, 6, dur - 8, dur], [0, 1, 1, 0], { extrapolateRight: "clamp" });
        const sc = interpolate(localF, [0, 8], [0.7, 1.0], { extrapolateRight: "clamp" });
        return (
          <div style={{
            position: "absolute",
            top: 320,
            right: 40,
            width: 220,
            height: 220,
            borderRadius: "50%",
            overflow: "hidden",
            border: `4px solid ${accent}`,
            boxShadow: `0 8px 24px rgba(0,0,0,0.6)`,
            opacity: op,
            transform: `scale(${sc})`,
            zIndex: 30,
            pointerEvents: "none",
            background: "#1f2937",
          }}>
            <Img src={staticFile(mainCharacterImage)} style={{
              width: "100%",
              height: "auto",
              objectFit: "cover",
              objectPosition: "center top",
              transform: "scale(2.2) translateY(8%)",
            }} />
            <div style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              background: "linear-gradient(180deg, transparent, rgba(0,0,0,0.85))",
              padding: "20px 8px 8px",
              fontSize: 16,
              fontWeight: 800,
              color: "#fff",
              textAlign: "center",
              textShadow: "0 1px 2px rgba(0,0,0,0.9)",
            }}>
              {mainCharacterName}
            </div>
          </div>
        );
      })()}

      {/* NEXT SCENE PREVIEW — sahnenin son 20 frame'inde sonraki karakter
          küçük inset olarak gözükür (haberi alıyor cuesi). */}
      {nextSceneCharacter?.imageUrl && (() => {
        const startFrame = durationFrames - 22;
        if (frame < startFrame) return null;
        const localF = frame - startFrame;
        const op = interpolate(localF, [0, 4, 18, 22], [0, 0.9, 0.9, 0], { extrapolateRight: "clamp" });
        const slideX = interpolate(localF, [0, 8], [60, 0], { extrapolateRight: "clamp" });
        return (
          <div style={{
            position: "absolute",
            top: 220,
            left: 40,
            width: 140,
            height: 140,
            borderRadius: 16,
            overflow: "hidden",
            border: `3px solid #fff`,
            boxShadow: `0 6px 16px rgba(0,0,0,0.6)`,
            opacity: op,
            transform: `translateX(${slideX}px)`,
            zIndex: 30,
            pointerEvents: "none",
            background: "#1f2937",
          }}>
            <Img src={staticFile(nextSceneCharacter.imageUrl)} style={{
              width: "100%",
              height: "auto",
              objectFit: "cover",
              objectPosition: "center top",
              transform: "scale(2.0) translateY(8%)",
            }} />
            <div style={{
              position: "absolute",
              top: 4,
              left: 4,
              background: accent,
              color: "#000",
              padding: "2px 8px",
              borderRadius: 4,
              fontSize: 11,
              fontWeight: 800,
              letterSpacing: 1,
            }}>
              SIRADA
            </div>
          </div>
        );
      })()}

      {/* SCENE TITLE CARD — sadece İLK sahnede ve sahne ORTAsında bir kez (akt-break)
          Bug fix: useCurrentFrame Sequence içinde tutarsız davranıyor —
          frame < 22 her sahnede tetiklenmiyor düzgün. Sadece sceneIdx 0 ve 4'te göster. */}
      {(sceneIdx === 0 || sceneIdx === Math.floor(totalScenes / 2)) && frame < 22 && (() => {
        const cardOpacity = interpolate(frame, [0, 6, 14, 22], [0, 1, 1, 0], { extrapolateRight: "clamp" });
        return (
          <AbsoluteFill style={{
            justifyContent: "center",
            alignItems: "center",
            pointerEvents: "none",
            zIndex: 25,
            opacity: cardOpacity,
          }}>
            <div style={{
              background: "rgba(0,0,0,0.55)",
              backdropFilter: "blur(12px)",
              padding: "16px 36px",
              borderRadius: 12,
              border: `2px solid ${accent}`,
              color: "#fff",
              fontSize: 36,
              fontWeight: 800,
              letterSpacing: 2,
              textShadow: `0 2px 8px rgba(0,0,0,0.8)`,
              boxShadow: `0 8px 32px rgba(0,0,0,0.6)`,
            }}>
              <span style={{ color: accent, marginRight: 12 }}>Bölüm {sceneIdx + 1}</span>
              <span style={{ opacity: 0.7, fontSize: 28 }}>/ {totalScenes}</span>
            </div>
          </AbsoluteFill>
        );
      })()}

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
          <div style={{ width: "90%", textAlign: "center" }}>
            <div style={{
              color: "rgba(255,255,255,0.9)",
              fontSize: 42,
              fontStyle: "italic",
              marginBottom: 24,
              textShadow: "0 2px 8px rgba(0,0,0,0.9)",
              fontWeight: 600,
            }}>
              "{scene.dialog}"
            </div>
            <AnimatedCaption
              dialog={scene.subtitle_tr}
              wordBoundaries={undefined}
              accentColor={emotionColor(scene.emotion, accent)}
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

// === CTA Overlay — son sahnede "YORUM ⬇" pop-up
const CTAOverlay: React.FC<{ accent: string }> = ({ accent }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 10, 80, 90], [0, 1, 1, 0], { extrapolateRight: "clamp" });
  const bounce = 1 + Math.sin(frame / 6) * 0.08;
  return (
    <AbsoluteFill style={{
      justifyContent: "flex-end", alignItems: "center", paddingBottom: 100,
      pointerEvents: "none", zIndex: 95, opacity,
    }}>
      <div style={{
        display: "flex", alignItems: "center", gap: 12,
        background: `linear-gradient(135deg, ${accent} 0%, ${accent}cc 100%)`,
        color: "#0f172a",
        padding: "14px 28px",
        borderRadius: 999,
        fontSize: 28, fontWeight: 900,
        boxShadow: `0 12px 32px rgba(0,0,0,0.6)`,
        transform: `scale(${bounce})`,
        letterSpacing: 1,
      }}>
        <span style={{ fontSize: 36 }}>👇</span>
        YORUMLARDA GÖRELİM
      </div>
    </AbsoluteFill>
  );
};
