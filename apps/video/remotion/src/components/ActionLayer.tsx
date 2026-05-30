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
      // Aşağı yumruk vuruşu — ritmik
      const punch = Math.sin(frame / 6) * 14;
      return `translateY(${punch}px) rotate(${punch * 0.3}deg)`;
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
      return "scale(0.96)";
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

  // Bob KAPALI — ekran sallanması olmasın
  return (
    <div
      style={{
        position: "absolute",
        right: 80,
        top: 1100,
        fontSize: 70,
        opacity: 0.85,
        zIndex: 8,
        pointerEvents: "none",
        filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.5))",
      }}
    >
      {emoji}
    </div>
  );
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
