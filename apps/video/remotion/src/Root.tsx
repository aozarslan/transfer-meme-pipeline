import { Composition } from "remotion";
import { TaraftarReaksiyon } from "./templates/TaraftarReaksiyon";
import type { ScenarioProps } from "./types";

const DEMO_PROPS: ScenarioProps = {
  title: "Leao Galatasaray'a mı Geliyor? İşte Taraftarın Tepkisi!",
  duration_seconds: 28,
  club_slug: "galatasaray",
  color_primary: "#FFA500",
  color_secondary: "#A90432",
  scenes: [
    {
      scene_id: 1,
      character: "Gheorghe Hagi",
      dialog: "Bre, Leao Galatasaray'a mı geliyormuş?",
      duration_ms: 4000,
      emotion: "şaşkın",
    },
    {
      scene_id: 2,
      character: "Fatih Terim",
      dialog: "Allah'ın izniyle, bu iş olur.",
      duration_ms: 5000,
      emotion: "dramatik",
    },
    {
      scene_id: 3,
      character: "Gheorghe Hagi",
      dialog: "Valla bre, Leao bizim için biçilmiş kaftan.",
      duration_ms: 6000,
      emotion: "tutkulu",
    },
    {
      scene_id: 4,
      character: "Fatih Terim",
      dialog: "Biz Galatasaray'ız, biz aslanız! İnşallah kupayı kaldıracağız.",
      duration_ms: 7000,
      emotion: "hararetli",
    },
    {
      scene_id: 5,
      character: "Gheorghe Hagi",
      dialog: "O zamanlarda da böyle heyecanlar vardı, valla.",
      duration_ms: 6000,
      emotion: "sakin",
    },
  ],
  caption: "Leao'nun Galatasaray'a transferi konuşuluyor!",
  hashtags: ["#Galatasaray", "#LeaoTransfer", "#Futbol"],
};

const FPS = 30;
const durationFromScenes = (props: ScenarioProps): number => {
  const totalMs = props.scenes.reduce((sum, s) => sum + s.duration_ms, 0);
  return Math.ceil((totalMs / 1000) * FPS);
};

export const RemotionRoot = () => (
  <>
    <Composition
      id="taraftar-reaksiyon"
      component={TaraftarReaksiyon}
      durationInFrames={durationFromScenes(DEMO_PROPS)}
      fps={FPS}
      width={1080}
      height={1920}
      defaultProps={DEMO_PROPS}
      calculateMetadata={({ props }) => ({
        durationInFrames: durationFromScenes(props),
      })}
    />
  </>
);
