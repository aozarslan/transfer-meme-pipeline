/**
 * Karakter pose preset library.
 *
 * emotion + action + gesture kombinasyonu için bir
 * "tam-paket pose": transform + scale + tilt + body offset + filter.
 *
 * Hikaye sahnelerinde karakterin "ne yaptığı" daha net görülsün diye:
 *   Mourinho hararetli + masa_yumrukluyor + raise-fist → eğik, öne sıçrar, vinyet
 *   Bernardo şaşkın + telefonda → yana eğiliyor, gözleri büyük
 *   Aziz facepalm + ev → omuzlar düşük, hafif sallanır
 */

import type { Gesture } from "../types";

export type PoseOverride = {
  /** Karakter resmi container'ı için ek scale */
  scale?: number;
  /** Karakter resmi container'ı için ek X translation (px) */
  translateX?: number;
  /** Y translation */
  translateY?: number;
  /** Ek rotation (deg) */
  rotate?: number;
  /** transform-origin override */
  transformOrigin?: string;
  /** CSS filter ek (örn brightness, saturate) */
  filter?: string;
  /** Açıklayıcı debug etiketi */
  label?: string;
};

type PoseInputs = {
  emotion?: string;
  action?: string;
  gesture?: Gesture | string;
  location?: string;
};

/**
 * Inputs → pose override haritalama.
 *
 * Sıralama önemli: en spesifik en üstte (action+gesture+emotion kombo'su),
 * sonra daha genel kurallar. İlk eşleşen kullanılır.
 */
const POSE_RULES: Array<{ when: PoseInputs; pose: PoseOverride }> = [
  // === Emotion'a göre genel filter — DAHA AGRESİF (EE batch)
  // Önce spesifik kombolar, sonra emotion-only filter
  // === Yumruk ATMA — masada + hararetli ===
  {
    when: { action: "masa_yumrukluyor", emotion: "hararetli" },
    pose: {
      scale: 1.12,                                          // 1.08→1.12 daha büyük
      translateY: 14,
      rotate: -3,
      filter: "saturate(1.4) contrast(1.15) hue-rotate(-5deg)", // kırmızımsı
      label: "rage-punch",
    },
  },
  {
    when: { action: "masa_yumrukluyor" },
    pose: { scale: 1.05, translateY: 8, rotate: -1, label: "punch-table" },
  },

  // === Para sayıyor — yan eğik, parlak ===
  {
    when: { action: "para_sayiyor" },
    pose: {
      scale: 1.0,
      translateY: 4,
      rotate: 2,
      filter: "brightness(1.05) saturate(1.15)",
      label: "money-count",
    },
  },

  // === Telefonda ===
  {
    when: { action: "telefonda", emotion: "sinirli" },
    pose: { scale: 1.03, translateX: 8, rotate: -3, label: "angry-phone" },
  },
  {
    when: { action: "telefonda", emotion: "alaycı" },
    pose: { scale: 1.0, rotate: 3, label: "snarky-phone" },
  },
  {
    when: { action: "telefonda" },
    pose: { scale: 1.02, translateX: -6, rotate: -2, label: "on-phone" },
  },

  // === Valiz çekiyor — öne eğilmiş ===
  {
    when: { action: "valiz_cekiyor" },
    pose: { scale: 1.05, translateY: 10, rotate: 4, label: "luggage-pull" },
  },
  // === Uçağa biniyor — yukarı bakar ===
  {
    when: { action: "ucaga_biniyor" },
    pose: { scale: 0.98, translateY: -8, rotate: -3, label: "boarding" },
  },

  // === Yürüyor — hafif eğiklik (location'a göre) ===
  {
    when: { action: "yuruyor", location: "sokak" },
    pose: { scale: 1.0, translateX: -10, label: "street-walk" },
  },
  {
    when: { action: "yuruyor" },
    pose: { scale: 1.0, label: "walk" },
  },

  // === El sıkışıyor (kucaklaşma) ===
  {
    when: { action: "el_sikisiyor" },
    pose: { scale: 1.02, translateY: -4, label: "handshake" },
  },

  // === Facepalm — kapalı poz ===
  {
    when: { gesture: "facepalm" },
    pose: {
      scale: 0.96,
      translateY: 10,
      rotate: 8,
      filter: "saturate(0.85)",
      label: "facepalm",
    },
  },

  // === SHOCK / SHOCKED ===
  {
    when: { gesture: "shocked" },
    pose: {
      scale: 1.12,
      translateY: -6,
      filter: "saturate(1.3) contrast(1.1)",
      label: "shocked",
    },
  },
  // === PANIC — küçük büyük titreşim ===
  {
    when: { gesture: "panic" },
    pose: {
      scale: 1.03,
      filter: "saturate(1.2) hue-rotate(-5deg)",
      label: "panic",
    },
  },
  // === HEAD BACK (gülmek) ===
  {
    when: { gesture: "head_back" },
    pose: { scale: 1.0, translateY: -8, rotate: -10, label: "head-back" },
  },

  // === Emotion bazlı default'lar ===
  {
    when: { emotion: "şaşkın" },
    pose: { scale: 1.06, translateY: -4, label: "surprised" },
  },
  {
    when: { emotion: "dramatik" },
    pose: { scale: 1.04, filter: "saturate(1.1) contrast(1.1)", label: "dramatic" },
  },
  {
    when: { emotion: "hararetli" },
    pose: { scale: 1.04, rotate: -1, label: "fired-up" },
  },
  {
    when: { emotion: "hüzünlü" },
    pose: { scale: 0.97, translateY: 6, filter: "saturate(0.8)", label: "sad" },
  },
];

function matches(rule: PoseInputs, input: PoseInputs): boolean {
  if (rule.emotion && rule.emotion !== input.emotion) return false;
  if (rule.action && rule.action !== input.action) return false;
  if (rule.gesture && rule.gesture !== input.gesture) return false;
  if (rule.location && rule.location !== input.location) return false;
  return true;
}

export function getPosePreset(input: PoseInputs): PoseOverride {
  for (const r of POSE_RULES) {
    if (matches(r.when, input)) {
      return r.pose;
    }
  }
  return { label: "default" };
}

/** Pose override'ı CSS transform string'ine çevir */
export function poseTransform(pose: PoseOverride): string {
  const parts: string[] = [];
  if (pose.scale !== undefined) parts.push(`scale(${pose.scale})`);
  if (pose.translateX || pose.translateY) {
    parts.push(`translate(${pose.translateX || 0}px, ${pose.translateY || 0}px)`);
  }
  if (pose.rotate) parts.push(`rotate(${pose.rotate}deg)`);
  return parts.join(" ");
}
