/**
 * Tüm şablonların ortak iskeleti: arka fon SVG + BGM + hook banner + watermark.
 * Her şablon kendi <Scene> render mantığını alt olarak ekler.
 */
import { AbsoluteFill, Audio, Img, staticFile } from "remotion";
import type { ScenarioProps } from "../types";
import { HookBanner } from "./HookBanner";

export interface SharedLayoutProps {
  scenario: ScenarioProps;
  /** Şablon-spesifik içerik (sahneler) */
  children: React.ReactNode;
  /** Hook banner gösterilsin mi (true default; ic-ses gibi sade şablonlarda false) */
  showHook?: boolean;
}

export const SharedLayout: React.FC<SharedLayoutProps> = ({ scenario, children, showHook = true }) => {
  const bgFile = scenario.club_slug
    ? `backgrounds/${scenario.club_slug}_stripes-vertical.svg`
    : null;

  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      {/* Arka fon SVG */}
      {bgFile && (
        <AbsoluteFill>
          <Img src={staticFile(bgFile)} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </AbsoluteFill>
      )}

      {/* BGM (ducking ile) */}
      {scenario.bgm_url && (
        <Audio src={staticFile(scenario.bgm_url)} volume={scenario.bgm_volume ?? 0.08} loop />
      )}

      {/* Karanlık vinyet overlay (okunabilirlik) */}
      <AbsoluteFill style={{
        background: "linear-gradient(180deg, rgba(0,0,0,0.0) 50%, rgba(0,0,0,0.6) 100%)",
      }} />

      {/* Şablon-spesifik sahneler */}
      {children}

      {/* Hook banner (ilk ~2.5s) */}
      {showHook && (
        <HookBanner
          text={scenario.hook || scenario.title}
          label={scenario.hook_label || "SON DAKİKA"}
          accentColor={scenario.color_primary || "#FF2222"}
        />
      )}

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
