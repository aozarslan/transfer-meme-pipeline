/**
 * Sahne geçiş overlay'i — sahnenin son ve ilk 6 frame'inde efekt.
 *
 *  - Son 6 frame: zoom-out + fade-to-white (Sequence içinden çağrılırsa)
 *  - İlk 6 frame: white flash → fade-in
 *  - Orta: punch zoom (subtle scale pulse)
 *
 *  Bu komponent <SharedLayout>'ta her sahne için kullanılır.
 */
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";

export interface SceneTransitionProps {
  durationInFrames: number;
}

export const SceneTransition: React.FC<SceneTransitionProps> = ({ durationInFrames }) => {
  const frame = useCurrentFrame();

  // İlk 6 frame: white flash fade out
  const flashStart = interpolate(frame, [0, 6], [0.85, 0], { extrapolateRight: "clamp" });
  // Son 6 frame: white flash fade in
  const flashEnd = interpolate(
    frame,
    [durationInFrames - 6, durationInFrames],
    [0, 0.7],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const flashAmount = Math.max(flashStart, flashEnd);

  return (
    <AbsoluteFill style={{ pointerEvents: "none", zIndex: 50 }}>
      <AbsoluteFill style={{ background: "#fff", opacity: flashAmount }} />
    </AbsoluteFill>
  );
};

/**
 * Sahne içeriğini punch-zoom ile saran wrapper.
 * Sahnenin başlangıcında zoom-in (1.05 → 1.0), sonunda zoom-out (1.0 → 0.95).
 */
export const PunchZoomWrapper: React.FC<{ durationInFrames: number; children: React.ReactNode }> = ({
  durationInFrames,
  children,
}) => {
  const frame = useCurrentFrame();
  const entryScale = interpolate(frame, [0, 10], [1.06, 1.0], { extrapolateRight: "clamp" });
  const exitScale = interpolate(
    frame,
    [durationInFrames - 8, durationInFrames],
    [1.0, 0.96],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  const scale = Math.min(entryScale, exitScale);
  return (
    <div style={{ width: "100%", height: "100%", transform: `scale(${scale})`, transformOrigin: "center" }}>
      {children}
    </div>
  );
};
