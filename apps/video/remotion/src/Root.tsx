import { Composition } from "remotion";
import { BreakingNews } from "./templates/BreakingNews";
import { IcSes } from "./templates/IcSes";
import { KulupToplantisi } from "./templates/KulupToplantisi";
import { PartSerisi } from "./templates/PartSerisi";
import { TaraftarReaksiyon } from "./templates/TaraftarReaksiyon";
import { Hikaye } from "./templates/Hikaye";
import type { ScenarioProps } from "./types";

const DEMO_PROPS: ScenarioProps = {
  title: "Leao Galatasaray'a mı Geliyor? İşte Taraftarın Tepkisi!",
  hook: "Dur, ne dedi şimdi?",
  hook_label: "SON DAKİKA",
  duration_seconds: 28,
  club_slug: "galatasaray",
  color_primary: "#FFA500",
  color_secondary: "#A90432",
  scenes: [
    { scene_id: 1, character: "Gheorghe Hagi", dialog: "Bre, Leao Galatasaray'a mı geliyormuş?", duration_ms: 4000, emotion: "şaşkın" },
    { scene_id: 2, character: "Fatih Terim", dialog: "Allah'ın izniyle, bu iş olur.", duration_ms: 5000, emotion: "dramatik" },
    { scene_id: 3, character: "Gheorghe Hagi", dialog: "Valla bre, Leao bizim için biçilmiş kaftan.", duration_ms: 6000, emotion: "tutkulu" },
    { scene_id: 4, character: "Fatih Terim", dialog: "Biz Galatasaray'ız, biz aslanız!", duration_ms: 7000, emotion: "hararetli" },
    { scene_id: 5, character: "Gheorghe Hagi", dialog: "O zamanlarda da böyle heyecanlar vardı, valla.", duration_ms: 6000, emotion: "sakin" },
  ],
};

const FPS = 30;
const durationFromScenes = (props: ScenarioProps): number => {
  const totalMs = props.scenes.reduce((sum, s) => sum + s.duration_ms, 0);
  return Math.ceil((totalMs / 1000) * FPS);
};

const commonCompositionConfig = {
  fps: FPS,
  width: 1080,
  height: 1920,
  defaultProps: DEMO_PROPS,
  calculateMetadata: ({ props }: { props: ScenarioProps }) => ({
    durationInFrames: durationFromScenes(props),
  }),
};

export const RemotionRoot = () => (
  <>
    <Composition
      id="taraftar-reaksiyon"
      component={TaraftarReaksiyon}
      durationInFrames={durationFromScenes(DEMO_PROPS)}
      {...commonCompositionConfig}
    />
    <Composition
      id="breaking-news"
      component={BreakingNews}
      durationInFrames={durationFromScenes(DEMO_PROPS)}
      {...commonCompositionConfig}
    />
    <Composition
      id="kulup-toplantisi"
      component={KulupToplantisi}
      durationInFrames={durationFromScenes(DEMO_PROPS)}
      {...commonCompositionConfig}
    />
    <Composition
      id="ic-ses"
      component={IcSes}
      durationInFrames={durationFromScenes(DEMO_PROPS)}
      {...commonCompositionConfig}
    />
    <Composition
      id="part-serisi"
      component={PartSerisi}
      durationInFrames={durationFromScenes(DEMO_PROPS)}
      {...commonCompositionConfig}
    />
    <Composition
      id="hikaye"
      component={Hikaye}
      durationInFrames={durationFromScenes(DEMO_PROPS)}
      {...commonCompositionConfig}
    />
  </>
);
