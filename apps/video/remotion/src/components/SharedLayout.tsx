/**
 * Tüm şablonların ortak iskeleti: arka fon SVG + atmosfer + BGM + hook + watermark.
 * Atmosfer ışıkları + particle alanı tüm sahnelerin arkasında akar (akıcı hissi).
 */
import { AbsoluteFill, Audio, Img, staticFile, useCurrentFrame, interpolate } from "remotion";
import type { ScenarioProps } from "../types";
import { HookBanner } from "./HookBanner";
import { AtmosphereLayer } from "./AtmosphereLayer";

export interface SharedLayoutProps {
  scenario: ScenarioProps;
  children: React.ReactNode;
  showHook?: boolean;
  atmosphere?: "low" | "high";
}

export const SharedLayout: React.FC<SharedLayoutProps> = ({
  scenario,
  children,
  showHook = true,
  atmosphere = "high",
}) => {
  const frame = useCurrentFrame();
  const bgFile = scenario.club_slug
    ? `backgrounds/${scenario.club_slug}_stripes-vertical.svg`
    : null;
  const primary = scenario.color_primary || "#fbbf24";
  const secondary = scenario.color_secondary || "#003e7e";

  // Background slow parallax drift
  const bgX = Math.sin(frame * 0.005) * 20;
  const bgScale = 1.05 + Math.sin(frame * 0.004) * 0.02;

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {/* Arka fon SVG — yavaş parallax */}
      {bgFile && (
        <AbsoluteFill style={{
          transform: `translateX(${bgX}px) scale(${bgScale})`,
        }}>
          <Img
            src={staticFile(bgFile)}
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </AbsoluteFill>
      )}

      {/* Atmosfer katmanı: spotlight + particles + lens flare */}
      <AtmosphereLayer primary={primary} secondary={secondary} intensity={atmosphere} />

      {/* BGM */}
      {scenario.bgm_url && (
        <Audio src={staticFile(scenario.bgm_url)} volume={scenario.bgm_volume ?? 0.08} loop />
      )}

      {/* Karanlık alt gradient — caption readability */}
      <AbsoluteFill style={{
        background: "linear-gradient(180deg, rgba(0,0,0,0) 55%, rgba(0,0,0,0.7) 100%)",
      }} />

      {/* Şablon-spesifik sahneler */}
      {children}

      {/* Hook banner */}
      {showHook && (
        <HookBanner
          text={scenario.hook || scenario.title}
          label={scenario.hook_label || "SON DAKİKA"}
          accentColor={primary}
        />
      )}

      {/* Watermark */}
      <AbsoluteFill style={{
        justifyContent: "flex-start",
        alignItems: "flex-end",
        padding: 40,
        pointerEvents: "none",
      }}>
        <div style={{
          color: "rgba(255,255,255,0.7)",
          fontFamily: "system-ui, -apple-system, sans-serif",
          fontSize: 32,
          fontWeight: 700,
          textShadow: "0 2px 4px rgba(0,0,0,0.8)",
        }}>
          @transferhaberleri
        </div>
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
