/**
 * KULÜP TOPLANTISI şablonu — split-screen 2 karakter karşılıklı.
 *
 * Sahnede konuşan karakter büyük + parlak; diğer karakter küçük + soluk
 * (dim) ama hep ekranda. Konuşma değişince roller değişir.
 */
import { AbsoluteFill, interpolate, Sequence, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { ScenarioProps, Scene } from "../types";
import { CharacterAvatar } from "../components/CharacterAvatar";
import { CharacterDisplay } from "../components/CharacterDisplay";
import { SceneAudio } from "../components/SceneAudio";
import { SharedLayout } from "../components/SharedLayout";

const FPS = 30;
const sceneDurationFrames = (s: Scene) => Math.round((s.duration_ms / 1000) * FPS);

export const KulupToplantisi: React.FC<ScenarioProps> = (props) => {
  // İki ana karakter — ilk iki farklı karakter
  const uniqueCharacters: string[] = [];
  for (const s of props.scenes) {
    if (!uniqueCharacters.includes(s.character)) uniqueCharacters.push(s.character);
    if (uniqueCharacters.length === 2) break;
  }
  const [charA, charB] = uniqueCharacters.length >= 2 ? uniqueCharacters : [uniqueCharacters[0], uniqueCharacters[0]];

  let cumulative = 0;
  return (
    <SharedLayout scenario={props}>
      {props.scenes.map((scene) => {
        const from = cumulative;
        const dur = sceneDurationFrames(scene);
        cumulative += dur;
        const speakingLeft = scene.character === charA;
        return (
          <Sequence key={scene.scene_id} from={from} durationInFrames={dur}>
            <ToplantiScene
              scene={scene}
              accent={props.color_primary || "#fff"}
              characterLeft={charA}
              characterRight={charB}
              speakingLeft={speakingLeft}
            />
            <SceneAudio scene={scene} />
          </Sequence>
        );
      })}
    </SharedLayout>
  );
};

const ToplantiScene: React.FC<{
  scene: Scene; accent: string;
  characterLeft: string; characterRight: string;
  speakingLeft: boolean;
}> = ({ scene, accent, characterLeft, characterRight, speakingLeft }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const fadeIn = interpolate(frame, [0, 6], [0, 1], { extrapolateRight: "clamp" });

  return (
    <AbsoluteFill style={{ opacity: fadeIn }}>
      {/* İki karakter yan yana */}
      <AbsoluteFill style={{
        justifyContent: "center", alignItems: "center",
        flexDirection: "row", gap: 20, paddingTop: 160,
      }}>
        <CharacterColumn
          name={characterLeft}
          emotion={speakingLeft ? scene.emotion : "sakin"}
          gesture={speakingLeft ? scene.gesture : undefined}
          active={speakingLeft}
          accent={accent}
          fps={fps}
          frame={frame}
          wordBoundaries={speakingLeft ? scene.word_boundaries : undefined}
          audioAmplitudes={speakingLeft ? scene.audio_amplitudes : undefined}
          slideIn="left"
        />
        <CharacterColumn
          name={characterRight}
          emotion={!speakingLeft ? scene.emotion : "sakin"}
          gesture={!speakingLeft ? scene.gesture : undefined}
          active={!speakingLeft}
          accent={accent}
          fps={fps}
          frame={frame}
          wordBoundaries={!speakingLeft ? scene.word_boundaries : undefined}
          audioAmplitudes={!speakingLeft ? scene.audio_amplitudes : undefined}
          slideIn="right"
        />
      </AbsoluteFill>

      {/* Aktif karakterin replik kutusu */}
      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", padding: 80, paddingBottom: 200 }}>
        <div style={{
          background: "rgba(0,0,0,0.88)", color: "#fff",
          fontFamily: "system-ui, sans-serif", fontSize: 48, fontWeight: 700,
          lineHeight: 1.25, textAlign: "center",
          padding: "26px 40px", borderRadius: 20, maxWidth: 940,
          borderTop: `6px solid ${accent}`,
        }}>
          <div style={{ fontSize: 24, color: accent, marginBottom: 8, fontWeight: 600 }}>
            {scene.character}:
          </div>
          "{scene.dialog}"
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const CharacterColumn: React.FC<{
  name: string; emotion?: string; active: boolean; accent: string;
  frame: number; fps: number;
  wordBoundaries?: import("../types").WordBoundary[];
  audioAmplitudes?: number[];
  gesture?: import("../types").Gesture;
  slideIn?: "left" | "right" | "none";
}> = ({ name, emotion, active, accent, frame, fps, wordBoundaries, audioAmplitudes, gesture, slideIn }) => {
  const targetScale = active ? 1.0 : 0.78;
  const scale = spring({ frame, fps, config: { damping: 12, stiffness: 80 } }) * (targetScale - 0.78) + 0.78;
  const opacity = active ? 1 : 0.55;

  return (
    <div style={{
      width: 460, height: 460,
      transform: `scale(${scale})`, opacity,
      transition: "all 0.3s ease",
    }}>
      <div style={{
        width: "100%", height: "100%",
        borderRadius: "50%",
        background: "rgba(255,255,255,0.95)",
        boxShadow: active
          ? `0 20px 50px rgba(0,0,0,0.5), inset 0 0 0 10px ${accent}`
          : `0 10px 20px rgba(0,0,0,0.3), inset 0 0 0 6px ${accent}80`,
        display: "flex", justifyContent: "center", alignItems: "center",
      }}>
        <div style={{ width: "85%", height: "85%" }}>
          <CharacterAvatar
            name={name}
            emotion={emotion}
            gesture={gesture}
            talking={active}
            wordBoundaries={wordBoundaries}
            audioAmplitudes={audioAmplitudes}
            slideIn={slideIn}
          />
        </div>
      </div>
      <div style={{
        background: active ? accent : `${accent}80`,
        color: "#fff",
        padding: "8px 24px", borderRadius: 999,
        fontFamily: "system-ui, sans-serif", fontSize: 28, fontWeight: 700,
        textAlign: "center",
        marginTop: -16, width: "fit-content", margin: "-16px auto 0",
        boxShadow: "0 4px 10px rgba(0,0,0,0.3)",
      }}>
        {name}
      </div>
    </div>
  );
};
