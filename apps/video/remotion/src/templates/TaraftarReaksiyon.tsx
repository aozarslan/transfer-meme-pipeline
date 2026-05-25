import { AbsoluteFill, Img, Sequence, staticFile, useCurrentFrame, interpolate, spring, useVideoConfig } from "remotion";
import type { ScenarioProps, Scene } from "../types";

/**
 * Taraftar Reaksiyon şablonu — Faz 1 MVP versiyonu.
 *
 * Asset durumu:
 * - Arka fon SVG: data/visual/backgrounds/{club_slug}_stripes-vertical.svg
 *   (build sırasında public/backgrounds/'a kopyalanır)
 * - Karakter görseli: HENÜZ YOK (Faz 1d - Flux Pro). Şimdilik isim placeholder.
 * - Ses: HENÜZ YOK (Faz 1c - ElevenLabs). Şimdilik sessiz video.
 */

const FPS = 30;

const sceneDurationFrames = (scene: Scene): number => Math.round((scene.duration_ms / 1000) * FPS);

export const TaraftarReaksiyon: React.FC<ScenarioProps> = (props) => {
  const bgFile = props.club_slug
    ? `backgrounds/${props.club_slug}_stripes-vertical.svg`
    : null;

  let cumulativeFrames = 0;
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {/* Arka fon (kulüp çubuklu) */}
      {bgFile && (
        <AbsoluteFill>
          <Img src={staticFile(bgFile)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </AbsoluteFill>
      )}

      {/* Karanlık gradient overlay - okunabilirlik için */}
      <AbsoluteFill style={{
        background: "linear-gradient(180deg, rgba(0,0,0,0.0) 50%, rgba(0,0,0,0.6) 100%)",
      }} />

      {/* Sahneler */}
      {props.scenes.map((scene) => {
        const from = cumulativeFrames;
        const duration = sceneDurationFrames(scene);
        cumulativeFrames += duration;
        return (
          <Sequence key={scene.scene_id} from={from} durationInFrames={duration}>
            <SceneCard scene={scene} colorPrimary={props.color_primary || "#fff"} />
          </Sequence>
        );
      })}

      {/* Watermark */}
      <AbsoluteFill style={{
        justifyContent: "flex-start",
        alignItems: "flex-end",
        padding: 40,
      }}>
        <div style={{
          color: "rgba(255,255,255,0.6)",
          fontFamily: "system-ui, -apple-system, sans-serif",
          fontSize: 32,
          fontWeight: 600,
        }}>
          @transferhaberleri
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};

const SceneCard: React.FC<{ scene: Scene; colorPrimary: string }> = ({ scene, colorPrimary }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Fade-in animasyonu
  const opacity = interpolate(frame, [0, 8], [0, 1], {
    extrapolateRight: "clamp",
  });
  const slideY = spring({
    frame,
    fps,
    config: { damping: 12, stiffness: 100 },
  });

  return (
    <AbsoluteFill style={{
      opacity,
      justifyContent: "center",
      alignItems: "center",
      padding: 80,
    }}>
      {/* Karakter placeholder kart (Faz 1d'de Flux görselleri buraya gelecek) */}
      <div style={{
        width: 700,
        height: 700,
        borderRadius: 40,
        background: "rgba(255,255,255,0.9)",
        boxShadow: "0 20px 60px rgba(0,0,0,0.4)",
        display: "flex",
        flexDirection: "column",
        justifyContent: "center",
        alignItems: "center",
        marginBottom: 60,
        transform: `translateY(${(1 - slideY) * 40}px)`,
        border: `8px solid ${colorPrimary}`,
      }}>
        <div style={{
          fontFamily: "system-ui, -apple-system, sans-serif",
          fontSize: 120,
          fontWeight: 800,
          color: "#222",
          textAlign: "center",
        }}>
          {scene.character.charAt(0)}
        </div>
        <div style={{
          fontFamily: "system-ui, -apple-system, sans-serif",
          fontSize: 42,
          fontWeight: 700,
          color: "#444",
          marginTop: 20,
          textAlign: "center",
          padding: "0 40px",
        }}>
          {scene.character}
        </div>
      </div>

      {/* Replik */}
      <div style={{
        background: "rgba(0,0,0,0.78)",
        borderRadius: 24,
        padding: "32px 48px",
        maxWidth: 920,
      }}>
        <div style={{
          color: "#fff",
          fontFamily: "system-ui, -apple-system, sans-serif",
          fontSize: 56,
          fontWeight: 700,
          lineHeight: 1.25,
          textAlign: "center",
        }}>
          "{scene.dialog}"
        </div>
        {scene.emotion && (
          <div style={{
            color: colorPrimary,
            fontFamily: "system-ui, -apple-system, sans-serif",
            fontSize: 28,
            fontWeight: 500,
            textAlign: "center",
            marginTop: 16,
            opacity: 0.85,
          }}>
            ({scene.emotion})
          </div>
        )}
      </div>
    </AbsoluteFill>
  );
};
