/**
 * BREAKING NEWS şablonu — dramatik haber sunumu.
 *
 * Karakter merkezde, üst banda kırmızı pulse "BREAKING NEWS" overlay.
 * Karakter sahneye dramatik zoom-in ile girer.
 */
import { AbsoluteFill, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ScenarioProps, Scene } from "../types";
import { CharacterAvatar } from "../components/CharacterAvatar";
import { SceneAudio } from "../components/SceneAudio";
import { SharedLayout } from "../components/SharedLayout";

const FPS = 30;
const sceneDurationFrames = (s: Scene) => Math.round((s.duration_ms / 1000) * FPS);

export const BreakingNews: React.FC<ScenarioProps> = (props) => {
  let cumulative = 0;
  return (
    <SharedLayout scenario={props}>
      {props.scenes.map((scene) => {
        const from = cumulative;
        const dur = sceneDurationFrames(scene);
        cumulative += dur;
        return (
          <Sequence key={scene.scene_id} from={from} durationInFrames={dur}>
            <BreakingNewsScene scene={scene} accent={props.color_primary || "#FFD000"} />
            <SceneAudio scene={scene} />
          </Sequence>
        );
      })}
    </SharedLayout>
  );
};

const BreakingNewsScene: React.FC<{ scene: Scene; accent: string }> = ({ scene, accent }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  // Dramatic zoom-in (1.0 → 1.05)
  const zoomProgress = spring({ frame, fps, config: { damping: 18, stiffness: 60 } });
  const scale = interpolate(zoomProgress, [0, 1], [0.85, 1.0]);
  const opacity = interpolate(frame, [0, 6], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ opacity, justifyContent: "center", alignItems: "center", padding: 50 }}>
      {/* Kırmızı BREAKING etiketi - üstte sabit */}
      <div style={{
        position: "absolute", top: 140, left: "50%", transform: "translateX(-50%)",
        background: "#E00000", color: "#fff",
        fontFamily: "system-ui, sans-serif", fontSize: 56, fontWeight: 900,
        padding: "14px 40px", borderRadius: 8, letterSpacing: 3,
        boxShadow: "0 8px 20px rgba(0,0,0,0.5)",
        opacity: 0.7 + 0.3 * Math.sin(frame * 0.4),  // pulse
      }}>
        🔴 BREAKING
      </div>

      {/* Karakter dramatic merkez */}
      <div style={{
        width: 680, height: 680,
        borderRadius: "50%",
        background: "rgba(255,255,255,0.95)",
        boxShadow: `0 25px 70px rgba(0,0,0,0.6), inset 0 0 0 12px ${accent}`,
        display: "flex", justifyContent: "center", alignItems: "center",
        transform: `scale(${scale})`,
        marginTop: 120, marginBottom: 60,
      }}>
        <div style={{ width: 600, height: 600 }}>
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
      </div>

      {/* İsim plakası */}
      <div style={{
        background: accent, color: "#fff",
        padding: "12px 36px", borderRadius: 999,
        fontFamily: "system-ui, sans-serif", fontSize: 38, fontWeight: 800,
        marginTop: -30, marginBottom: 28,
        boxShadow: "0 6px 16px rgba(0,0,0,0.4)",
      }}>
        {scene.character}
      </div>

      {/* Replik */}
      <div style={{
        background: "rgba(0,0,0,0.85)", color: "#fff",
        fontFamily: "system-ui, sans-serif", fontSize: 52, fontWeight: 700,
        lineHeight: 1.25, textAlign: "center",
        padding: "28px 44px", borderRadius: 24, maxWidth: 940,
        borderTop: `6px solid ${accent}`,
      }}>
        "{scene.dialog}"
      </div>
    </AbsoluteFill>
  );
};
