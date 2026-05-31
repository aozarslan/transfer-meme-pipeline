/**
 * Aksiyon katmanı — karakterin DURUŞUNU değil, AKSİYONUNU temsil eder.
 * Karakterin yanına/üstüne küçük emoji + hareket overlay ekler.
 *
 * Karakter fotoğrafına TRANSFORM uygulamak istersek (yürürken sallanma vs.)
 * useActionTransform() helper'ı kullan.
 */
import { interpolate, useCurrentFrame } from "remotion";
import type { Action } from "../types";

type Props = {
  action?: Action | null;
};

/**
 * Karakter fotoğrafına uygulanan transform (CSS) — yürüme, telefon, vs.
 * Returns CSS string ("translateX(10px) rotate(2deg)" gibi).
 */
export function useActionTransform(action?: Action | null): string {
  const frame = useCurrentFrame();
  if (!action) return "";

  switch (action) {
    case "yuruyor": {
      // Yürüme: hafif zıplama + hafif sallanma + sağa doğru ilerleme
      const bob = Math.abs(Math.sin(frame / 4)) * 18;
      const sway = Math.sin(frame / 4) * 4;
      const forward = interpolate(frame, [0, 60], [0, 40], { extrapolateRight: "clamp" });
      return `translate(${forward + sway}px, ${-bob}px) rotate(${sway * 0.5}deg)`;
    }
    case "telefonda": {
      // Hafif yana eğilme + minik nefes
      const breath = Math.sin(frame / 30) * 4;
      return `translateX(-10px) rotate(-3deg) translateY(${breath}px)`;
    }
    case "masa_yumrukluyor": {
      // Aşağı yumruk vuruşu — daha güçlü ritim
      const punch = Math.abs(Math.sin(frame / 5)) * 28;
      const rot = Math.sin(frame / 5) * 5;
      return `translateY(${punch}px) rotate(${rot}deg)`;
    }
    case "valiz_cekiyor": {
      // Yürüme + eğik
      const bob = Math.abs(Math.sin(frame / 5)) * 12;
      const sway = Math.sin(frame / 5) * 3;
      return `translateY(${-bob}px) rotate(-4deg) translateX(${sway}px)`;
    }
    case "ucaga_biniyor": {
      // Yukarı doğru hareket
      const ascent = interpolate(frame, [0, 90], [0, -40], { extrapolateRight: "clamp" });
      const sway = Math.sin(frame / 6) * 3;
      return `translateY(${ascent}px) translateX(${sway}px)`;
    }
    case "para_sayiyor": {
      // Eller hızlı titreme
      const tremor = Math.sin(frame / 2) * 2;
      return `translateX(${tremor}px) rotate(${tremor * 0.5}deg)`;
    }
    case "facepalm": {
      // Hafif eğilme aşağı
      const sink = Math.min(frame / 4, 10);
      return `translateY(${sink}px) rotate(-3deg)`;
    }
    case "el_sikisiyor": {
      // Kararlı duruş, hafif eğilme öne
      return `rotate(2deg)`;
    }
    case "imza_atiyor": {
      // El hareketleri
      const wiggle = Math.sin(frame / 5) * 4;
      return `rotate(${wiggle}deg)`;
    }
    case "oturuyor": {
      // Sahne içinde aşağı doğru iniş — koltuğa otururken
      const sit = interpolate(frame, [0, 30], [0, 40], { extrapolateRight: "clamp" });
      const scale = interpolate(frame, [0, 30], [1.0, 0.92], { extrapolateRight: "clamp" });
      return `translateY(${sit}px) scale(${scale})`;
    }
    case "konusuyor":
    default:
      return "";
  }
}

/**
 * Aksiyon emoji'si — karakter yanında oynar (foreground).
 */
export const ActionLayer: React.FC<Props> = ({ action }) => {
  const frame = useCurrentFrame();
  if (!action || action === "konusuyor" || action === "oturuyor") return null;

  const emoji = ACTION_EMOJI[action];
  if (!emoji) return null;

  // Action tipine göre boyut + ritim (sallanma değil, sahne içi vurgu)
  const config = ACTION_PRESENTATION[action] || { size: 80, top: 1100, right: 80 };
  // Entry pop sahnenin başında, sonra durur
  const popScale = interpolate(frame, [0, 8, 16], [0, 1.3, 1.0], { extrapolateRight: "clamp" });
  // Yumruk/imza için ritmik scale (frame-based)
  const beatScale =
    action === "masa_yumrukluyor" ? 1 + Math.abs(Math.sin(frame / 6)) * 0.25 :
    action === "imza_atiyor" ? 1 + Math.sin(frame / 5) * 0.12 :
    action === "para_sayiyor" ? 1 + Math.sin(frame / 4) * 0.15 :
    1;
  return (
    <div
      style={{
        position: "absolute",
        right: config.right,
        top: config.top,
        fontSize: config.size,
        opacity: 0.95,
        zIndex: 8,
        pointerEvents: "none",
        filter: "drop-shadow(0 6px 14px rgba(0,0,0,0.55))",
        transform: `scale(${popScale * beatScale})`,
        transformOrigin: "center center",
      }}
    >
      {emoji}
    </div>
  );
};

// Action başına göre boyut + konum (action breakdown güçlendirme)
const ACTION_PRESENTATION: Partial<Record<Action, { size: number; top: number; right: number }>> = {
  masa_yumrukluyor: { size: 140, top: 980, right: 70 },     // büyük yumruk
  para_sayiyor:     { size: 100, top: 1000, right: 60 },    // para gösterimi
  telefonda:        { size: 90, top: 950, right: 100 },     // telefon küçük
  el_sikisiyor:     { size: 110, top: 1020, right: 80 },
  imza_atiyor:      { size: 100, top: 1040, right: 70 },
  ucaga_biniyor:    { size: 110, top: 900, right: 80 },
  facepalm:         { size: 100, top: 980, right: 80 },
};

const ACTION_EMOJI: Partial<Record<Action, string>> = {
  // yuruyor: ❌ devre dışı — karakter zaten translateX ile yürüyor, emoji gereksiz
  telefonda: "📞",
  para_sayiyor: "💰",
  // valiz_cekiyor: zaten valiz PROP'unda var, duplicate
  ucaga_biniyor: "🛫",
  el_sikisiyor: "🤝",
  masa_yumrukluyor: "💥",
  facepalm: "🤦",
  imza_atiyor: "✍️",
};
