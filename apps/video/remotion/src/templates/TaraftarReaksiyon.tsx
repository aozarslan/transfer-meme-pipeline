/**
 * Sinematik Taraftar Reaksiyon — Ken Burns + word caption + scene transitions + atmosfer.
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

export const TaraftarReaksiyon: React.FC<ScenarioProps> = (props) => {
  let cumulative = 0;
  const totalFrames = props.scenes.reduce((a, s) => a + sceneDurationFrames(s), 0);
  return (
    <SharedLayout scenario={props}>
      {/* Tüm video boyunca düşük seviye stadyum tezahürat ambiyansı */}
      <SfxCrowd atFrame={0} volume={0.13} durationFrames={totalFrames} />

      {props.scenes.map((scene, idx) => {
        const from = cumulative;
        const dur = sceneDurationFrames(scene);
        cumulative += dur;
        const isLastScene = idx === props.scenes.length - 1;
        return (
          <Sequence key={scene.scene_id} from={from} durationInFrames={dur}>
            <PunchZoomWrapper durationInFrames={dur}>
              <CinematicSceneCard
                scene={scene}
                accent={props.color_primary || "#fff"}
                slideIn={scene.scene_id % 2 === 1 ? "left" : "right"}
                durationFrames={dur}
                emphasized={isLastScene}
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

const CinematicSceneCard: React.FC<{
  scene: Scene;
  accent: string;
  slideIn: "left" | "right";
  durationFrames: number;
  emphasized?: boolean;
}> = ({ scene, accent, slideIn, durationFrames, emphasized = false }) => {
  const frame = useCurrentFrame();
  const opacity = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ opacity }}>
      {/* Karakter — büyük, ekranı dolduran */}
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center", padding: 0 }}>
        <div style={{ width: "85%", height: "60%", position: "relative" }}>
          <CharacterDisplayWithKB
            scene={scene}
            slideIn={slideIn}
            durationFrames={durationFrames}
            glowColor={accent}
          />
        </div>
      </AbsoluteFill>

      {/* İsim plakası — üstte, hafif */}
      <AbsoluteFill style={{
        justifyContent: "flex-start",
        alignItems: "center",
        paddingTop: 110,
      }}>
        <div style={{
          background: `linear-gradient(135deg, ${accent} 0%, ${accent}cc 100%)`,
          color: "#fff",
          padding: "14px 36px",
          borderRadius: 999,
          fontFamily: "system-ui, sans-serif",
          fontSize: 38,
          fontWeight: 800,
          letterSpacing: 1,
          boxShadow: `0 10px 30px rgba(0,0,0,0.5), 0 0 40px ${accent}66`,
          textShadow: "0 2px 4px rgba(0,0,0,0.4)",
          transform: `translateY(${interpolate(frame, [0, 10], [-40, 0], { extrapolateRight: "clamp" })}px)`,
        }}>
          {scene.character}
        </div>
      </AbsoluteFill>

      {/* Word-by-word caption — alt orta */}
      <AbsoluteFill style={{
        justifyContent: "flex-end",
        alignItems: "center",
        paddingBottom: 220,
      }}>
        <AnimatedCaption
          dialog={scene.dialog}
          wordBoundaries={scene.word_boundaries}
          accentColor={accent}
          durationFrames={durationFrames}
          emphasized={emphasized}
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

// CharacterDisplay'i Ken Burns'lü versiyona yönlendirme — direkt props.durationFrames + glowColor pasla
const CharacterDisplayWithKB: React.FC<{
  scene: Scene;
  slideIn: "left" | "right" | "none";
  durationFrames: number;
  glowColor: string;
}> = ({ scene, slideIn, durationFrames, glowColor }) => {
  return (
    <CharacterDisplay
      scene={scene}
      active
      slideIn={slideIn}
      durationFrames={durationFrames}
      glowColor={glowColor}
    />
  );
};
