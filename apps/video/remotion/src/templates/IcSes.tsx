/**
 * İÇ SES şablonu — tek karakter close-up monolog.
 *
 * Karakter büyük, ekranı dolduran avatar, soft blur ve hafif yavaş zoom.
 * Replik altyazı küçük, atmosfer ağırlıklı.
 */
import { AbsoluteFill, interpolate, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import type { ScenarioProps, Scene } from "../types";
import { CharacterAvatar } from "../components/CharacterAvatar";
import { SceneAudio } from "../components/SceneAudio";
import { SharedLayout } from "../components/SharedLayout";

const FPS = 30;
const sceneDurationFrames = (s: Scene) => Math.round((s.duration_ms / 1000) * FPS);

export const IcSes: React.FC<ScenarioProps> = (props) => {
  let cumulative = 0;
  return (
    <SharedLayout scenario={props}>
      {props.scenes.map((scene) => {
        const from = cumulative;
        const dur = sceneDurationFrames(scene);
        cumulative += dur;
        return (
          <Sequence key={scene.scene_id} from={from} durationInFrames={dur}>
            <IcSesScene scene={scene} accent={props.color_primary || "#fff"} duration={dur} />
            <SceneAudio scene={scene} />
          </Sequence>
        );
      })}
    </SharedLayout>
  );
};

const IcSesScene: React.FC<{ scene: Scene; accent: string; duration: number }> = ({ scene, accent, duration }) => {
  const frame = useCurrentFrame();
  // Yavaş zoom 1.0 → 1.08
  const zoom = interpolate(frame, [0, duration], [1.0, 1.08], { extrapolateRight: "clamp" });
  const fadeIn = interpolate(frame, [0, 12], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ opacity: fadeIn, justifyContent: "center", alignItems: "center", padding: 40 }}>
      {/* Karanlık radial gradient — close-up vinyet hissi */}
      <AbsoluteFill style={{
        background: "radial-gradient(circle, rgba(0,0,0,0) 30%, rgba(0,0,0,0.7) 90%)",
      }} />

      {/* Büyük karakter — ekranı dolduran */}
      <div style={{
        width: 820, height: 820,
        transform: `scale(${zoom})`,
        filter: "drop-shadow(0 30px 60px rgba(0,0,0,0.6))",
      }}>
        <CharacterAvatar
          name={scene.character}
          emotion={scene.emotion}
          gesture={scene.gesture}
          talking
          wordBoundaries={scene.word_boundaries}
          audioAmplitudes={scene.audio_amplitudes}
          slideIn="none"
        />
      </div>

      {/* Düşünce balonu — hafif italic, ince */}
      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", padding: 80, paddingBottom: 180 }}>
        <div style={{
          background: "rgba(0,0,0,0.78)", color: "#fff",
          fontFamily: "Georgia, serif",
          fontSize: 46, fontWeight: 400, fontStyle: "italic",
          lineHeight: 1.4, textAlign: "center",
          padding: "26px 44px", borderRadius: 30, maxWidth: 880,
          borderLeft: `6px solid ${accent}`,
          borderRight: `6px solid ${accent}`,
        }}>
          "{scene.dialog}"
        </div>
        <div style={{
          marginTop: 14, color: accent,
          fontFamily: "Georgia, serif", fontSize: 26, fontStyle: "italic",
        }}>
          — {scene.character}
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
