/**
 * Sahne içi sound effects — whoosh (entry), boom (dramatic), ding (hook),
 * crowd_cheer (atmosphere).
 *
 * Her biri Sequence + Audio kombinasyonu. Sahne başında ilgili frame'de
 * tetiklenir.
 */
import { Audio, Sequence, staticFile } from "remotion";
import type { Scene } from "../types";

export const SfxWhoosh: React.FC<{ atFrame?: number; volume?: number }> = ({ atFrame = 0, volume = 0.6 }) => (
  <Sequence from={atFrame} durationInFrames={15}>
    <Audio src={staticFile("sfx/whoosh.mp3")} volume={volume} />
  </Sequence>
);

export const SfxBoom: React.FC<{ atFrame?: number; volume?: number }> = ({ atFrame = 0, volume = 0.7 }) => (
  <Sequence from={atFrame} durationInFrames={22}>
    <Audio src={staticFile("sfx/boom.mp3")} volume={volume} />
  </Sequence>
);

export const SfxDing: React.FC<{ atFrame?: number; volume?: number }> = ({ atFrame = 0, volume = 0.5 }) => (
  <Sequence from={atFrame} durationInFrames={12}>
    <Audio src={staticFile("sfx/ding.mp3")} volume={volume} />
  </Sequence>
);

export const SfxCrowd: React.FC<{ atFrame?: number; volume?: number; durationFrames?: number }> = ({
  atFrame = 0, volume = 0.25, durationFrames = 60,
}) => (
  <Sequence from={atFrame} durationInFrames={durationFrames}>
    <Audio src={staticFile("sfx/crowd_cheer.mp3")} volume={volume} loop />
  </Sequence>
);

/**
 * Sahne için "otomatik" SFX — emotion + gesture'a göre uygun ses.
 *  - Her sahnenin başında whoosh (entry)
 *  - emotion=hararetli veya gesture=raise-fist/laugh → boom
 *  - emotion=şaşkın → ding
 */
export const AutoSceneSfx: React.FC<{ scene: Scene }> = ({ scene }) => {
  const dramatic =
    scene.emotion === "hararetli" ||
    scene.emotion === "sinirli" ||
    scene.gesture === "raise-fist" ||
    scene.gesture === "laugh";
  const surprise = scene.emotion === "şaşkın" || scene.gesture === "facepalm";

  return (
    <>
      <SfxWhoosh atFrame={0} volume={0.45} />
      {dramatic && <SfxBoom atFrame={4} volume={0.55} />}
      {surprise && <SfxDing atFrame={2} volume={0.4} />}
    </>
  );
};
