/**
 * İÇ SES — duygusal monolog, sinematik soft.
 *
 *  - Tek karakter büyük (ekrana dolu) + radial vinyet
 *  - Yavaş camera zoom + parallax
 *  - Italic Georgia düşünce balonu altta
 *  - Daha az SFX (sadece subtle whoosh entry)
 */
import { AbsoluteFill, interpolate, Sequence, useCurrentFrame } from "remotion";
import type { ScenarioProps, Scene } from "../types";
import { CharacterDisplay } from "../components/CharacterDisplay";
import { SceneAudio } from "../components/SceneAudio";
import { SharedLayout } from "../components/SharedLayout";
import { AnimatedCaption } from "../components/AnimatedCaption";
import { SceneTransition, PunchZoomWrapper } from "../components/SceneTransition";
import { SfxWhoosh } from "../components/SoundFx";

const FPS = 30;
const sceneDurationFrames = (s: Scene) => Math.round((s.duration_ms / 1000) * FPS);

export const IcSes: React.FC<ScenarioProps> = (props) => {
  let cumulative = 0;
  return (
    <SharedLayout scenario={props} atmosphere="low">
      {props.scenes.map((scene, idx) => {
        const from = cumulative;
        const dur = sceneDurationFrames(scene);
        cumulative += dur;
        const isLast = idx === props.scenes.length - 1;
        return (
          <Sequence key={scene.scene_id} from={from} durationInFrames={dur}>
            <PunchZoomWrapper durationInFrames={dur}>
              <IcSesScene
                scene={scene}
                accent={props.color_primary || "#fff"}
                durationFrames={dur}
                emphasized={isLast}
              />
            </PunchZoomWrapper>
            <SceneAudio scene={scene} />
            <SfxWhoosh atFrame={0} volume={0.25} />
            <SceneTransition durationInFrames={dur} />
          </Sequence>
        );
      })}
    </SharedLayout>
  );
};

const IcSesScene: React.FC<{ scene: Scene; accent: string; durationFrames: number; emphasized?: boolean }> = ({
  scene, accent, durationFrames, emphasized = false,
}) => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 14], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ opacity: fadeIn }}>
      {/* Karanlık radial vinyet — close-up hissi */}
      <AbsoluteFill style={{
        background: "radial-gradient(circle, rgba(0,0,0,0) 25%, rgba(0,0,0,0.8) 95%)",
      }} />

      {/* Büyük karakter ekranı dolduran */}
      <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
        <div style={{ width: "90%", height: "72%", position: "relative" }}>
          <CharacterDisplay
            scene={scene}
            active
            slideIn="none"
            durationFrames={durationFrames}
            glowColor={accent}
          />
        </div>
      </AbsoluteFill>

      {/* İsim — küçük üst */}
      <AbsoluteFill style={{ justifyContent: "flex-start", alignItems: "center", paddingTop: 130 }}>
        <div style={{
          background: "rgba(0,0,0,0.6)",
          color: accent,
          padding: "8px 24px",
          borderRadius: 999,
          fontFamily: "Georgia, serif",
          fontSize: 26,
          fontStyle: "italic",
          letterSpacing: 1,
          border: `1px solid ${accent}77`,
        }}>
          — {scene.character} —
        </div>
      </AbsoluteFill>

      {/* Word caption — italic Georgia stilinde altta */}
      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 170 }}>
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
