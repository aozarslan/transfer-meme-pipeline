/**
 * PART SERİSİ — cliffhanger formatı, son sahnede "DEVAMI YAKINDA" pop.
 *
 *  - Sol üstte sabit "BÖLÜM 1" rozeti
 *  - Tüm sahneler sinematik (Ken Burns + caption + transitions)
 *  - Son sahne ekstra: zoom-in + "▶ DEVAMI YAKINDA" parlayan overlay
 */
import { AbsoluteFill, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ScenarioProps, Scene } from "../types";
import { CharacterDisplay } from "../components/CharacterDisplay";
import { SceneAudio } from "../components/SceneAudio";
import { SharedLayout } from "../components/SharedLayout";
import { AnimatedCaption } from "../components/AnimatedCaption";
import { SceneTransition, PunchZoomWrapper } from "../components/SceneTransition";
import { AutoSceneSfx, SfxBoom, SfxCrowd } from "../components/SoundFx";
import { AutoMockReaction, CornerSticker } from "../components/MockingOverlay";
import { AutoQuickCut } from "../components/QuickCut";

const FPS = 30;
const sceneDurationFrames = (s: Scene) => Math.round((s.duration_ms / 1000) * FPS);

export const PartSerisi: React.FC<ScenarioProps> = (props) => {
  let cumulative = 0;
  const lastIdx = props.scenes.length - 1;
  const totalFrames = props.scenes.reduce((a, s) => a + sceneDurationFrames(s), 0);

  return (
    <SharedLayout scenario={props}>
      <SfxCrowd atFrame={0} volume={0.12} durationFrames={totalFrames} />

      {/* "BÖLÜM 1" rozeti sabit sol üst */}
      <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "flex-start", padding: 40 }}>
        <div style={{
          background: "rgba(0,0,0,0.8)",
          color: "#fff",
          fontFamily: "system-ui, sans-serif",
          fontSize: 30,
          fontWeight: 800,
          padding: "10px 22px",
          borderRadius: 999,
          border: `3px solid ${props.color_primary || "#fff"}`,
          letterSpacing: 1.5,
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
            <PunchZoomWrapper durationInFrames={dur}>
              <PartScene
                scene={scene}
                accent={props.color_primary || "#fff"}
                isLast={idx === lastIdx}
                slideIn={scene.scene_id % 2 === 1 ? "left" : "right"}
                durationFrames={dur}
              />
            </PunchZoomWrapper>
            <CornerSticker scene={scene} sceneDurationFrames={dur} />
            <AutoMockReaction scene={scene} sceneDurationFrames={dur} />
            <AutoQuickCut scene={scene} sceneDurationFrames={dur} />
            <SceneAudio scene={scene} />
            <AutoSceneSfx scene={scene} />
            {idx === lastIdx && <SfxBoom atFrame={Math.max(0, dur - 25)} volume={0.6} />}
            <SceneTransition durationInFrames={dur} />
          </Sequence>
        );
      })}
    </SharedLayout>
  );
};

const PartScene: React.FC<{
  scene: Scene; accent: string; isLast: boolean;
  slideIn: "left" | "right"; durationFrames: number;
}> = ({ scene, accent, isLast, slideIn, durationFrames }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const opacity = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" });

  // Son sahne için dramatic zoom + overlay
  const lastZoom = isLast ? spring({ frame, fps, config: { damping: 15, stiffness: 45 } }) : 0;
  const lastScale = isLast ? interpolate(lastZoom, [0, 1], [1.0, 1.1]) : 1.0;

  return (
    <AbsoluteFill style={{ opacity, transform: `scale(${lastScale})` }}>
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <div style={{ width: "82%", height: "62%", position: "relative" }}>
          <CharacterDisplay
            scene={scene}
            active
            slideIn={slideIn}
            durationFrames={durationFrames}
            glowColor={accent}
          />
        </div>
      </AbsoluteFill>

      <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: 130 }}>
        <div style={{
          background: `linear-gradient(135deg, ${accent} 0%, ${accent}dd 100%)`,
          color: "#fff",
          padding: "12px 32px",
          borderRadius: 999,
          fontFamily: "system-ui, sans-serif",
          fontSize: 36,
          fontWeight: 800,
          letterSpacing: 0.5,
          boxShadow: `0 10px 24px rgba(0,0,0,0.5), 0 0 36px ${accent}55`,
        }}>
          {scene.character}
        </div>
      </AbsoluteFill>

      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 240 }}>
        <AnimatedCaption
          dialog={scene.dialog}
          wordBoundaries={scene.word_boundaries}
          accentColor={accent}
          durationFrames={durationFrames}
          emphasized={isLast}
        />
      </AbsoluteFill>

      {/* Son sahne cliffhanger overlay */}
      {isLast && frame > 35 && (
        <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 100 }}>
          <div style={{
            background: "rgba(0,0,0,0.95)",
            color: accent,
            fontFamily: "system-ui, sans-serif",
            fontSize: 56,
            fontWeight: 900,
            padding: "20px 44px",
            borderRadius: 18,
            letterSpacing: 2,
            opacity: interpolate(frame, [35, 60], [0, 1], { extrapolateRight: "clamp" }),
            border: `4px solid ${accent}`,
            textShadow: `0 0 14px ${accent}aa`,
            boxShadow: `0 0 60px ${accent}55, 0 12px 30px rgba(0,0,0,0.7)`,
            transform: `scale(${interpolate(frame, [35, 50], [0.6, 1], { extrapolateRight: "clamp" })})`,
          }}>
            ▶ DEVAMI YAKINDA
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
