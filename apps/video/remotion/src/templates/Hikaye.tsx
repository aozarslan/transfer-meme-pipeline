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
import { SceneTransition } from "../components/SceneTransition";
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

        return (
          <Sequence key={scene.scene_id} from={from} durationInFrames={dur}>
            <HikayeScene
              scene={scene}
              accent={accent}
              durationFrames={dur}
              isLast={isLast}
            />
            <SceneAudio scene={scene} />
            <AutoSceneSfx scene={scene} />
            <SceneTransition durationInFrames={dur} />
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
}> = ({ scene, accent, durationFrames, isLast }) => {
  const frame = useCurrentFrame();
  const transform = useActionTransform(scene.action);
  const opacity = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ opacity }}>
      {/* Lokasyon arka planı */}
      <LocationBackground location={scene.location} accentColor={accent} />

      {/* Karakter — action transform ile */}
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", zIndex: 5 }}>
        <div
          style={{
            width: "70%",
            height: "55%",
            position: "relative",
            transform,
            transition: "transform 80ms ease-out",
          }}
        >
          <CharacterDisplay
            scene={scene}
            active
            durationFrames={durationFrames}
            glowColor={accent}
          />
        </div>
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
