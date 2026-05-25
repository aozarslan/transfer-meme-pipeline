/**
 * TARAFTAR REAKSİYON şablonu — temel layout, karakter merkezde, replik altında.
 *
 * Sahne sahne fade-in + spring slide. SharedLayout ortak bileşenleri sağlar.
 */
import { AbsoluteFill, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ScenarioProps, Scene } from "../types";
import { CharacterAvatar } from "../components/CharacterAvatar";
import { SceneAudio } from "../components/SceneAudio";
import { SharedLayout } from "../components/SharedLayout";

const FPS = 30;
const sceneDurationFrames = (s: Scene) => Math.round((s.duration_ms / 1000) * FPS);

export const TaraftarReaksiyon: React.FC<ScenarioProps> = (props) => {
  let cumulative = 0;
  return (
    <SharedLayout scenario={props}>
      {props.scenes.map((scene) => {
        const from = cumulative;
        const dur = sceneDurationFrames(scene);
        cumulative += dur;
        return (
          <Sequence key={scene.scene_id} from={from} durationInFrames={dur}>
            <TaraftarScene scene={scene} accent={props.color_primary || "#fff"} />
            <SceneAudio scene={scene} />
          </Sequence>
        );
      })}
    </SharedLayout>
  );
};

const TaraftarScene: React.FC<{ scene: Scene; accent: string }> = ({ scene, accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const opacity = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" });
  const slideY = spring({ frame, fps, config: { damping: 12, stiffness: 100 } });

  return (
    <AbsoluteFill style={{
      opacity,
      justifyContent: "center", alignItems: "center", padding: 60,
    }}>
      <div style={{
        width: 760, marginBottom: 50,
        transform: `translateY(${(1 - slideY) * 40}px)`,
        display: "flex", flexDirection: "column", alignItems: "center",
      }}>
        <div style={{
          width: 640, height: 640, borderRadius: "50%",
          background: "linear-gradient(135deg, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.85) 100%)",
          boxShadow: `0 20px 60px rgba(0,0,0,0.5), inset 0 0 0 12px ${accent}`,
          display: "flex", justifyContent: "center", alignItems: "center", overflow: "hidden",
        }}>
          <div style={{ width: 580, height: 580 }}>
            <CharacterAvatar
              name={scene.character}
              emotion={scene.emotion}
              gesture={scene.gesture}
              talking
              wordBoundaries={scene.word_boundaries}
              audioAmplitudes={scene.audio_amplitudes}
              slideIn={scene.scene_id % 2 === 1 ? "left" : "right"}
            />
          </div>
        </div>
        <div style={{
          marginTop: -30, background: accent, color: "#fff",
          padding: "16px 44px", borderRadius: 999,
          fontFamily: "system-ui, sans-serif", fontSize: 42, fontWeight: 800,
          letterSpacing: 0.5, boxShadow: "0 8px 20px rgba(0,0,0,0.4)",
          textShadow: "0 2px 4px rgba(0,0,0,0.3)",
        }}>
          {scene.character}
        </div>
      </div>

      <div style={{
        background: "rgba(0,0,0,0.78)", borderRadius: 24,
        padding: "32px 48px", maxWidth: 920,
      }}>
        <div style={{
          color: "#fff",
          fontFamily: "system-ui, sans-serif", fontSize: 56, fontWeight: 700,
          lineHeight: 1.25, textAlign: "center",
        }}>
          "{scene.dialog}"
        </div>
        {scene.emotion && (
          <div style={{
            color: accent, fontFamily: "system-ui, sans-serif", fontSize: 28, fontWeight: 500,
            textAlign: "center", marginTop: 16, opacity: 0.85,
          }}>
            ({scene.emotion})
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
