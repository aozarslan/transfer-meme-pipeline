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
 * Sahne için "otomatik" SFX — emotion + location + action bazlı kompozisyon.
 *
 * D2: Sahne-spesifik SFX library
 *   - Her sahnenin başında whoosh (entry)
 *   - location=banka → 3x ding hızlı (cha-ching)
 *   - location=havaalani → whoosh + boom (kalkış)
 *   - location=ucak → uzun whoosh (motor uğultusu)
 *   - location=stadyum → crowd cheer döngü
 *   - action=masa_yumrukluyor → boom anında
 *   - action=para_sayiyor → 4x ding sıralı (para sayım)
 *   - action=valiz_cekiyor → whoosh (tekerlek)
 *   - emotion=hararetli/sinirli → boom
 *   - emotion=şaşkın → ding
 */
export const AutoSceneSfx: React.FC<{ scene: Scene }> = ({ scene }) => {
  const dramatic =
    scene.emotion === "hararetli" ||
    scene.emotion === "sinirli" ||
    scene.gesture === "raise-fist" ||
    scene.gesture === "laugh";
  const surprise = scene.emotion === "şaşkın" || scene.gesture === "facepalm";

  // Location bazlı SFX
  const loc = scene.location;
  const action = scene.action;
  const visualNote = (scene.visual_note || "").toLowerCase();

  // Visual note → patlama/yıkım sesleri
  const noteShatter = /telefon.*parçalan|kırıl|shatter|patla/i.test(visualNote);
  const noteMoney = /para.*fışkır|para.*yağmur|para.*saçıl/i.test(visualNote);
  const noteTear = /belge.*yırt|kağıt.*yırt/i.test(visualNote);

  return (
    <>
      {/* Sahne girişi whoosh */}
      <SfxWhoosh atFrame={0} volume={0.45} />

      {/* Dramatic emotion → boom */}
      {dramatic && <SfxBoom atFrame={4} volume={0.55} />}
      {surprise && <SfxDing atFrame={2} volume={0.4} />}

      {/* Banka cha-ching — 3x ding hızlı */}
      {loc === "banka" && (
        <>
          <SfxDing atFrame={8} volume={0.55} />
          <SfxDing atFrame={14} volume={0.5} />
          <SfxDing atFrame={20} volume={0.45} />
        </>
      )}

      {/* Para sayıyor — 4x ding (cash counting) */}
      {action === "para_sayiyor" && (
        <>
          <SfxDing atFrame={6} volume={0.4} />
          <SfxDing atFrame={12} volume={0.4} />
          <SfxDing atFrame={18} volume={0.4} />
          <SfxDing atFrame={24} volume={0.45} />
        </>
      )}

      {/* Havaalanı → whoosh + boom (kalkış) */}
      {loc === "havaalani" && (
        <>
          <SfxWhoosh atFrame={10} volume={0.5} />
          <SfxBoom atFrame={30} volume={0.45} />
        </>
      )}

      {/* Uçak → motor uğultusu (extended whoosh) */}
      {loc === "ucak" && (
        <SfxWhoosh atFrame={5} volume={0.35} />
      )}

      {/* Stadyum → crowd cheer */}
      {loc === "stadyum" && (
        <SfxCrowd atFrame={0} volume={0.18} durationFrames={120} />
      )}

      {/* Masa yumrukluyor → boom */}
      {action === "masa_yumrukluyor" && (
        <SfxBoom atFrame={10} volume={0.7} />
      )}

      {/* Valiz çekiyor → whoosh (tekerlek) */}
      {action === "valiz_cekiyor" && (
        <SfxWhoosh atFrame={5} volume={0.4} />
      )}

      {/* YÜRÜYOR → ritmik adım sesleri (4 whoosh, walk cycle ile senkron) */}
      {action === "yuruyor" && (
        <>
          <SfxWhoosh atFrame={10} volume={0.18} />
          <SfxWhoosh atFrame={25} volume={0.18} />
          <SfxWhoosh atFrame={40} volume={0.18} />
          <SfxWhoosh atFrame={55} volume={0.18} />
        </>
      )}
      {action === "kosuyor" && (
        <>
          <SfxWhoosh atFrame={6} volume={0.25} />
          <SfxWhoosh atFrame={14} volume={0.25} />
          <SfxWhoosh atFrame={22} volume={0.25} />
          <SfxWhoosh atFrame={30} volume={0.25} />
          <SfxBoom atFrame={45} volume={0.3} />
        </>
      )}

      {/* TELEFONDA → tek ring giriş + intim atmosfer */}
      {action === "telefonda" && (
        <SfxDing atFrame={3} volume={0.5} />
      )}

      {/* EL SIKIŞIYOR / İMZA → kısa ding (anlaşma) */}
      {(action === "el_sikisiyor" || action === "imza_atiyor") && (
        <SfxDing atFrame={18} volume={0.5} />
      )}

      {/* Uçağa biniyor → boom + whoosh (kalkış) */}
      {action === "ucaga_biniyor" && (
        <>
          <SfxWhoosh atFrame={8} volume={0.5} />
          <SfxBoom atFrame={20} volume={0.55} />
        </>
      )}

      {/* Visual gag → SFX eşleştirme */}
      {noteShatter && <SfxBoom atFrame={2} volume={0.7} />}
      {noteMoney && (
        <>
          <SfxDing atFrame={3} volume={0.5} />
          <SfxDing atFrame={9} volume={0.45} />
          <SfxDing atFrame={15} volume={0.4} />
        </>
      )}
      {noteTear && <SfxWhoosh atFrame={3} volume={0.5} />}
    </>
  );
};
