/**
 * PART SERİSİ şablonu — cliffhanger, "BÖLÜM 2 yakında" overlay.
 *
 * TaraftarReaksiyon ile aynı görünüm ama:
 *  - Sağ üst köşede "BÖLÜM 1" etiketi sabit
 *  - Son sahnede karakter karaya geçer + dramatic zoom-in + "DEVAMI YARIN" overlay
 */
import { AbsoluteFill, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ScenarioProps, Scene } from "../types";
import { CharacterAvatar } from "../components/CharacterAvatar";
import { SceneAudio } from "../components/SceneAudio";
import { SharedLayout } from "../components/SharedLayout";

const FPS = 30;
const sceneDurationFrames = (s: Scene) => Math.round((s.duration_ms / 1000) * FPS);

export const PartSerisi: React.FC<ScenarioProps> = (props) => {
  let cumulative = 0;
  const lastSceneIdx = props.scenes.length - 1;
  return (
    <SharedLayout scenario={props}>
      {/* Sabit BÖLÜM 1 rozet */}
      <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "flex-start", padding: 40 }}>
        <div style={{
          background: "rgba(0,0,0,0.8)",
          color: "#fff",
          fontFamily: "system-ui, sans-serif", fontSize: 32, fontWeight: 800,
          padding: "10px 24px", borderRadius: 999,
          border: `3px solid ${props.color_primary || "#fff"}`,
          letterSpacing: 1,
        }}>
          BÖLÜM 1
        </div>
      </AbsoluteFill>

      {props.scenes.map((scene, idx) => {
        const from = cumulative;
        const dur = sceneDurationFrames(scene);
        cumulative += dur;
        return (
          <Sequence key={scene.scene_id} from={from} durationInFrames={dur}>
            <PartSerisiScene
              scene={scene}
              accent={props.color_primary || "#fff"}
              isLast={idx === lastSceneIdx}
            />
            <SceneAudio scene={scene} />
          </Sequence>
        );
      })}
    </SharedLayout>
  );
};

const PartSerisiScene: React.FC<{ scene: Scene; accent: string; isLast: boolean }> = ({ scene, accent, isLast }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fadeIn = interpolate(frame, [0, 6], [0, 1], { extrapolateRight: "clamp" });
  const lastZoom = isLast ? spring({ frame, fps, config: { damping: 15, stiffness: 50 } }) : 0;
  const scale = isLast ? interpolate(lastZoom, [0, 1], [1.0, 1.15]) : 1.0;

  return (
    <AbsoluteFill style={{ opacity: fadeIn, justifyContent: "center", alignItems: "center", padding: 60 }}>
      <div style={{
        width: 600, height: 600,
        transform: `scale(${scale})`,
        borderRadius: "50%",
        background: "rgba(255,255,255,0.92)",
        boxShadow: `0 20px 50px rgba(0,0,0,0.5), inset 0 0 0 10px ${accent}`,
        display: "flex", justifyContent: "center", alignItems: "center",
        marginBottom: 40,
      }}>
        <div style={{ width: 540, height: 540 }}>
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
        background: accent, color: "#fff",
        padding: "12px 36px", borderRadius: 999,
        fontFamily: "system-ui, sans-serif", fontSize: 36, fontWeight: 800,
        marginTop: -20, marginBottom: 24,
      }}>
        {scene.character}
      </div>

      <div style={{
        background: "rgba(0,0,0,0.85)", color: "#fff",
        fontFamily: "system-ui, sans-serif", fontSize: 48, fontWeight: 700,
        lineHeight: 1.25, textAlign: "center",
        padding: "24px 40px", borderRadius: 20, maxWidth: 920,
        borderTop: `6px solid ${accent}`,
      }}>
        "{scene.dialog}"
      </div>

      {/* Son sahne cliffhanger overlay */}
      {isLast && frame > 40 && (
        <div style={{
          position: "absolute", bottom: 200,
          background: "rgba(0,0,0,0.95)",
          color: accent,
          fontFamily: "system-ui, sans-serif", fontSize: 52, fontWeight: 900,
          padding: "20px 40px", borderRadius: 16,
          letterSpacing: 2,
          opacity: interpolate(frame, [40, 60], [0, 1], { extrapolateRight: "clamp" }),
          border: `4px solid ${accent}`,
          textShadow: `0 0 12px ${accent}88`,
        }}>
          ▶ DEVAMI YAKINDA
        </div>
      )}
    </AbsoluteFill>
  );
};
