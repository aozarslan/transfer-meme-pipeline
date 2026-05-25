/**
 * BREAKING NEWS — sinematik dramatik sunum.
 *
 *  - Üstte sabit "🔴 BREAKING" pulse banner (ilk sahne hariç, hook'tan sonra)
 *  - Karakter Ken Burns ile zoom + glow halo
 *  - TikTok word caption alta
 *  - SfxBoom dramatik anlarda
 */
import { AbsoluteFill, interpolate, Sequence, useCurrentFrame } from "remotion";
import type { ScenarioProps, Scene } from "../types";
import { CharacterDisplay } from "../components/CharacterDisplay";
import { SceneAudio } from "../components/SceneAudio";
import { SharedLayout } from "../components/SharedLayout";
import { AnimatedCaption } from "../components/AnimatedCaption";
import { SceneTransition, PunchZoomWrapper } from "../components/SceneTransition";
import { AutoSceneSfx, SfxCrowd } from "../components/SoundFx";
import { AutoMockReaction, CornerSticker } from "../components/MockingOverlay";
import { AutoQuickCut } from "../components/QuickCut";

const FPS = 30;
const sceneDurationFrames = (s: Scene) => Math.round((s.duration_ms / 1000) * FPS);

export const BreakingNews: React.FC<ScenarioProps> = (props) => {
  let cumulative = 0;
  const totalFrames = props.scenes.reduce((a, s) => a + sceneDurationFrames(s), 0);
  return (
    <SharedLayout scenario={props}>
      <SfxCrowd atFrame={0} volume={0.1} durationFrames={totalFrames} />

      {props.scenes.map((scene, idx) => {
        const from = cumulative;
        const dur = sceneDurationFrames(scene);
        cumulative += dur;
        const isLast = idx === props.scenes.length - 1;
        return (
          <Sequence key={scene.scene_id} from={from} durationInFrames={dur}>
            <PunchZoomWrapper durationInFrames={dur}>
              <BreakingScene
                scene={scene}
                accent={props.color_primary || "#FF3333"}
                isFirst={idx === 0}
                isLast={isLast}
                durationFrames={dur}
              />
            </PunchZoomWrapper>
            <CornerSticker scene={scene} sceneDurationFrames={dur} />
            <AutoMockReaction scene={scene} sceneDurationFrames={dur} />
            <AutoQuickCut scene={scene} sceneDurationFrames={dur} />
            <SceneAudio scene={scene} />
            <AutoSceneSfx scene={scene} />
            <SceneTransition durationInFrames={dur} />
          </Sequence>
        );
      })}
    </SharedLayout>
  );
};

const BreakingScene: React.FC<{
  scene: Scene; accent: string; isFirst: boolean; isLast?: boolean; durationFrames: number;
}> = ({ scene, accent, isFirst, isLast = false, durationFrames }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 6], [0, 1], { extrapolateRight: "clamp" });
  const bannerPulse = 0.85 + 0.15 * Math.sin(frame * 0.5);

  return (
    <AbsoluteFill style={{ opacity }}>
      {/* Karakter merkezde */}
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <div style={{ width: "82%", height: "62%", position: "relative" }}>
          <CharacterDisplay
            scene={scene}
            active
            slideIn="none"
            durationFrames={durationFrames}
            glowColor={accent}
          />
        </div>
      </AbsoluteFill>

      {/* Üst "BREAKING" banner — ilk sahne dışında (hook overlap eder) */}
      {!isFirst && (
        <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: 90 }}>
          <div style={{
            background: "#E00000",
            opacity: bannerPulse,
            color: "#fff",
            fontFamily: "system-ui, sans-serif",
            fontSize: 52,
            fontWeight: 900,
            padding: "12px 36px",
            borderRadius: 10,
            letterSpacing: 3,
            boxShadow: "0 8px 28px rgba(0,0,0,0.65), 0 0 50px rgba(224,0,0,0.55)",
          }}>
            🔴 BREAKING
          </div>
        </AbsoluteFill>
      )}

      {/* İsim plakası altta-orta */}
      <AbsoluteFill style={{
        justifyContent: "flex-end", alignItems: "center", paddingBottom: 320,
      }}>
        <div style={{
          background: `linear-gradient(135deg, ${accent} 0%, ${accent}cc 100%)`,
          color: "#fff",
          padding: "10px 32px",
          borderRadius: 999,
          fontFamily: "system-ui, sans-serif",
          fontSize: 32,
          fontWeight: 800,
          letterSpacing: 0.5,
          boxShadow: `0 8px 20px rgba(0,0,0,0.5), 0 0 40px ${accent}66`,
        }}>
          {scene.character}
        </div>
      </AbsoluteFill>

      {/* Word caption en altta */}
      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 180 }}>
        <AnimatedCaption
          dialog={scene.dialog}
          wordBoundaries={scene.word_boundaries}
          accentColor={accent}
          durationFrames={durationFrames}
          emphasized={isLast}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
