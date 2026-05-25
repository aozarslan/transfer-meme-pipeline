import { Audio, staticFile } from "remotion";
import type { Scene } from "../types";

export const SceneAudio: React.FC<{ scene: Scene }> = ({ scene }) => {
  if (!scene.audio_url) return null;
  return <Audio src={staticFile(scene.audio_url)} />;
};
