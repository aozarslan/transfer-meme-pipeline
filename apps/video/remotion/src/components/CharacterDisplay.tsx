/**
 * Akıllı karakter görüntüleyici — resim varsa CharacterPhoto, yoksa SVG CharacterAvatar.
 * Templates buna delegate eder, hangisi olacağına karar vermek için.
 */
import type { Scene } from "../types";
import { CharacterAvatar } from "./CharacterAvatar";
import { CharacterPhoto } from "./CharacterPhoto";

export interface CharacterDisplayProps {
  scene: Scene;
  /** Bu sahnedeki karakter aktif mi (konuşuyor mu) */
  active?: boolean;
  slideIn?: "left" | "right" | "none";
}

export const CharacterDisplay: React.FC<CharacterDisplayProps> = ({ scene, active = true, slideIn = "none" }) => {
  if (scene.character_image_url && scene.character_mouth_box) {
    return (
      <CharacterPhoto
        imageUrl={scene.character_image_url}
        mouthBox={scene.character_mouth_box}
        audioAmplitudes={active ? scene.audio_amplitudes : undefined}
        wordBoundaries={active ? scene.word_boundaries : undefined}
        emotion={scene.emotion}
        gesture={active ? scene.gesture : undefined}
        talking={active}
        slideIn={slideIn}
      />
    );
  }

  // Fallback: programatik SVG karikatür
  return (
    <CharacterAvatar
      name={scene.character}
      emotion={scene.emotion}
      gesture={active ? scene.gesture : undefined}
      talking={active}
      wordBoundaries={active ? scene.word_boundaries : undefined}
      audioAmplitudes={active ? scene.audio_amplitudes : undefined}
      slideIn={slideIn}
    />
  );
};
