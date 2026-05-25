/**
 * Türkçe viseme sistemi — harf → ağız şekli eşleştirmesi.
 *
 * Disney pattern'de 8-12 viseme yeterlidir. Türkçe için 8 viseme:
 *  - REST   → kapalı düz (boşluk, durak)
 *  - M      → dudak kapalı (m, b, p)
 *  - A      → geniş açık oval (a, e)
 *  - I      → yatay gerilmiş (ı, i)
 *  - O      → yuvarlak orta (o, ö)
 *  - U      → küçük yuvarlak (u, ü)
 *  - F      → alt dudak üst diş (f, v)
 *  - SZ     → dişler sıkı yarı açık (s, z, ş, j, ç, c)
 *  - LN     → orta açık, dil görünür (l, n, t, d, r)
 *  - KG     → medium açık (k, g, h, y)
 */

export type Viseme = "REST" | "M" | "A" | "I" | "O" | "U" | "F" | "SZ" | "LN" | "KG";

const LETTER_TO_VISEME: Record<string, Viseme> = {
  // sesli harfler
  "a": "A", "â": "A",
  "e": "A",
  "ı": "I",
  "i": "I", "î": "I",
  "o": "O",
  "ö": "O",
  "u": "U", "û": "U",
  "ü": "U",
  // bilabial — dudak kapalı
  "m": "M", "b": "M", "p": "M",
  // labiodental — alt dudak üst diş
  "f": "F", "v": "F",
  // sibilant — dişler sıkı
  "s": "SZ", "z": "SZ", "ş": "SZ", "j": "SZ", "ç": "SZ", "c": "SZ",
  // dental / alveolar — dil görünür
  "l": "LN", "n": "LN", "t": "LN", "d": "LN", "r": "LN",
  // velar / glottal — medium açık
  "k": "KG", "g": "KG", "ğ": "KG", "h": "KG", "y": "KG",
  // diğer (apostrof, tire, sayı, vb.)
};

const REST_CHARS = new Set([" ", ".", ",", "!", "?", ";", ":", "-", "—", "'", "’"]);

export function letterToViseme(letter: string): Viseme {
  if (REST_CHARS.has(letter)) return "REST";
  return LETTER_TO_VISEME[letter.toLowerCase()] || "KG";
}

/**
 * Frame'de hangi viseme aktif — word boundaries'e ve kelime içindeki harf
 * pozisyonuna göre hesaplar.
 */
export interface WordBoundary {
  start_ms: number;
  duration_ms: number;
  text: string;
}

export function getActiveViseme(
  wordBoundaries: WordBoundary[] | undefined,
  currentMs: number
): Viseme {
  if (!wordBoundaries || wordBoundaries.length === 0) return "REST";

  const active = wordBoundaries.find(
    (w) => currentMs >= w.start_ms && currentMs < w.start_ms + w.duration_ms
  );
  if (!active || !active.text) return "REST";

  // Kelime içindeki harf pozisyonu
  const progress = (currentMs - active.start_ms) / active.duration_ms;
  const cleanText = active.text.toLowerCase();
  if (cleanText.length === 0) return "REST";

  const charIdx = Math.min(
    Math.floor(progress * cleanText.length),
    cleanText.length - 1
  );
  const letter = cleanText[charIdx];
  return letterToViseme(letter);
}

/**
 * Bir viseme'in ağız "openness", "width" ve "lipShape" değerlerini döndürür.
 * CharacterPhoto bunu kullanarak şekli çizer.
 */
export interface VisemeShape {
  /** 0-1, ağız yüksekliği (0=kapalı, 1=çok açık) */
  openness: number;
  /** 0-1, ağız genişliği (0=dar, 1=geniş) */
  widthRatio: number;
  /** Üst dudak inceltme (bilabial için) */
  lipPress: number;
  /** Diş görünürlüğü 0-1 */
  teethVisible: number;
}

const VISEME_SHAPES: Record<Viseme, VisemeShape> = {
  REST: { openness: 0.05, widthRatio: 0.55, lipPress: 0.0, teethVisible: 0 },
  M:    { openness: 0.02, widthRatio: 0.60, lipPress: 1.0, teethVisible: 0 },
  A:    { openness: 0.85, widthRatio: 0.95, lipPress: 0.0, teethVisible: 0.3 },
  I:    { openness: 0.35, widthRatio: 1.00, lipPress: 0.0, teethVisible: 0.9 },
  O:    { openness: 0.60, widthRatio: 0.55, lipPress: 0.0, teethVisible: 0.1 },
  U:    { openness: 0.40, widthRatio: 0.42, lipPress: 0.0, teethVisible: 0.0 },
  F:    { openness: 0.20, widthRatio: 0.65, lipPress: 0.5, teethVisible: 0.8 },
  SZ:   { openness: 0.30, widthRatio: 0.75, lipPress: 0.0, teethVisible: 1.0 },
  LN:   { openness: 0.55, widthRatio: 0.70, lipPress: 0.0, teethVisible: 0.4 },
  KG:   { openness: 0.50, widthRatio: 0.65, lipPress: 0.0, teethVisible: 0.3 },
};

export function getVisemeShape(viseme: Viseme): VisemeShape {
  return VISEME_SHAPES[viseme];
}

/** Önceki viseme'den yeniye yumuşak geçiş (15ms smoothing) */
export function blendVisemeShapes(prev: VisemeShape, next: VisemeShape, t: number): VisemeShape {
  const tt = Math.max(0, Math.min(1, t));
  return {
    openness: prev.openness * (1 - tt) + next.openness * tt,
    widthRatio: prev.widthRatio * (1 - tt) + next.widthRatio * tt,
    lipPress: prev.lipPress * (1 - tt) + next.lipPress * tt,
    teethVisible: prev.teethVisible * (1 - tt) + next.teethVisible * tt,
  };
}
