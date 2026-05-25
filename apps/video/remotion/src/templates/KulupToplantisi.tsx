/**
 * KULÜP TOPLANTISI — 2 karakter karşılıklı, sahne içinde "diyalog" hissi.
 *
 *  - İki karakter yan yana, aktif konuşan büyük + parlak, dinleyen küçük + dim
 *  - Aktif olan + sahne giriş anında SfxWhoosh
 *  - Caption alta (aktif karakterin sözü)
 *  - Camera "pan" hissi: pasif karakter sahne başında çekilir, aktif öne çıkar
 */
import { AbsoluteFill, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ScenarioProps, Scene } from "../types";
import { CharacterDisplay } from "../components/CharacterDisplay";
import { SceneAudio } from "../components/SceneAudio";
import { SharedLayout } from "../components/SharedLayout";
import { AnimatedCaption } from "../components/AnimatedCaption";
import { SceneTransition, PunchZoomWrapper } from "../components/SceneTransition";
import { AutoSceneSfx, SfxCrowd } from "../components/SoundFx";
import { AutoMockReaction } from "../components/MockingOverlay";

const FPS = 30;
const sceneDurationFrames = (s: Scene) => Math.round((s.duration_ms / 1000) * FPS);

export const KulupToplantisi: React.FC<ScenarioProps> = (props) => {
  // İlk 2 farklı karakter
  const uniqueCharacters: string[] = [];
  for (const s of props.scenes) {
    if (!uniqueCharacters.includes(s.character)) uniqueCharacters.push(s.character);
    if (uniqueCharacters.length === 2) break;
  }
  const [charA, charB] = uniqueCharacters.length >= 2
    ? uniqueCharacters
    : [uniqueCharacters[0], uniqueCharacters[0]];

  let cumulative = 0;
  const totalFrames = props.scenes.reduce((a, s) => a + sceneDurationFrames(s), 0);

  return (
    <SharedLayout scenario={props}>
      <SfxCrowd atFrame={0} volume={0.12} durationFrames={totalFrames} />

      {props.scenes.map((scene, idx) => {
        const from = cumulative;
        const dur = sceneDurationFrames(scene);
        cumulative += dur;
        const speakingLeft = scene.character === charA;
        const isLast = idx === props.scenes.length - 1;
        return (
          <Sequence key={scene.scene_id} from={from} durationInFrames={dur}>
            <PunchZoomWrapper durationInFrames={dur}>
              <ToplantiScene
                scene={scene}
                accent={props.color_primary || "#fff"}
                characterLeft={charA}
                characterRight={charB}
                speakingLeft={speakingLeft}
                durationFrames={dur}
                emphasized={isLast}
              />
            </PunchZoomWrapper>
            <AutoMockReaction scene={scene} sceneDurationFrames={dur} />
            <SceneAudio scene={scene} />
            <AutoSceneSfx scene={scene} />
            <SceneTransition durationInFrames={dur} />
          </Sequence>
        );
      })}
    </SharedLayout>
  );
};

const ToplantiScene: React.FC<{
  scene: Scene; accent: string;
  characterLeft: string; characterRight: string;
  speakingLeft: boolean; durationFrames: number;
  emphasized?: boolean;
}> = ({ scene, accent, characterLeft, characterRight, speakingLeft, durationFrames, emphasized = false }) => {
  const frame = useCurrentFrame();
  const fadeIn = interpolate(frame, [0, 8], [0, 1], { extrapolateRight: "clamp" });

  // Aktif scene karakter bilgileri (her iki kişi için)
  const leftScene: Scene = speakingLeft ? scene : {
    ...scene,
    character: characterLeft,
    audio_amplitudes: undefined,
    word_boundaries: undefined,
    gesture: undefined,
    emotion: "sakin",
  };
  const rightScene: Scene = !speakingLeft ? scene : {
    ...scene,
    character: characterRight,
    audio_amplitudes: undefined,
    word_boundaries: undefined,
    gesture: undefined,
    emotion: "sakin",
  };

  return (
    <AbsoluteFill style={{ opacity: fadeIn }}>
      {/* İki karakter yan yana */}
      <AbsoluteFill style={{
        flexDirection: "row",
        justifyContent: "space-around",
        alignItems: "center",
        paddingTop: 180,
        paddingBottom: 320,
        gap: 0,
      }}>
        <CharacterColumn
          scene={leftScene}
          active={speakingLeft}
          accent={accent}
          fps={30}
          frame={frame}
          slideIn="left"
          durationFrames={durationFrames}
        />
        <CharacterColumn
          scene={rightScene}
          active={!speakingLeft}
          accent={accent}
          fps={30}
          frame={frame}
          slideIn="right"
          durationFrames={durationFrames}
        />
      </AbsoluteFill>

      {/* Konuşan kişinin replik kutusu (caption) */}
      <AbsoluteFill style={{
        justifyContent: "flex-end",
        alignItems: "center",
        paddingBottom: 150,
      }}>
        <div style={{
          background: "rgba(0,0,0,0.85)",
          padding: "20px 32px",
          borderRadius: 24,
          borderTop: `5px solid ${accent}`,
          maxWidth: 940,
        }}>
          <div style={{
            color: accent,
            fontSize: 26,
            fontWeight: 800,
            marginBottom: 10,
            letterSpacing: 0.5,
          }}>
            {scene.character}:
          </div>
          <AnimatedCaption
            dialog={scene.dialog}
            wordBoundaries={scene.word_boundaries}
            accentColor={accent}
            durationFrames={durationFrames}
            emphasized={emphasized}
          />
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const CharacterColumn: React.FC<{
  scene: Scene; active: boolean; accent: string;
  frame: number; fps: number;
  slideIn: "left" | "right";
  durationFrames: number;
}> = ({ scene, active, accent, frame, fps, slideIn, durationFrames }) => {
  const targetScale = active ? 1.0 : 0.7;
  const scale = spring({ frame, fps, config: { damping: 12, stiffness: 80 } }) *
    (targetScale - 0.7) + 0.7;
  const opacity = active ? 1 : 0.5;

  return (
    <div style={{
      width: 480, height: 580,
      transform: `scale(${scale})`,
      opacity,
      transition: "all 0.3s ease",
      position: "relative",
    }}>
      <CharacterDisplay
        scene={scene}
        active={active}
        slideIn={slideIn}
        durationFrames={durationFrames}
        glowColor={accent}
      />
      <div style={{
        position: "absolute",
        bottom: -10,
        left: "50%",
        transform: "translateX(-50%)",
        background: active ? accent : `${accent}80`,
        color: "#fff",
        padding: "6px 22px",
        borderRadius: 999,
        fontFamily: "system-ui, sans-serif",
        fontSize: 26,
        fontWeight: 800,
        whiteSpace: "nowrap",
        boxShadow: active ? `0 6px 16px rgba(0,0,0,0.5)` : "none",
      }}>
        {scene.character}
      </div>
    </div>
  );
};
