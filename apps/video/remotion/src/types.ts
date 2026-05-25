/**
 * Senaryo JSON tipleri. Python tarafındaki shared/db/models.py Scenario
 * tablosundaki `scenes` JSON alanıyla uyumlu olmalı.
 */

export type WordBoundary = {
  start_ms: number;
  duration_ms: number;
  text: string;
};

export type Gesture = "nod" | "shake" | "point" | "shrug" | "raise-fist" | "facepalm" | "laugh";

export type Scene = {
  scene_id: number;
  character: string;
  dialog: string;
  visual_note?: string;
  duration_ms: number;
  emotion?: string;
  gesture?: Gesture;
  /** Public folder altında ses dosyası yolu (örn. "audio/abc123.mp3") */
  audio_url?: string;
  audio_duration_ms?: number;
  /** Kelime sınırları (lip-sync mouth animation için — yedek) */
  word_boundaries?: WordBoundary[];
  /** Frame başına audio RMS amplitude (0-1) — gerçek lip-sync kaynağı */
  audio_amplitudes?: number[];
  /** Karakter gerçek resmi varsa (publicDir altında relatif path) */
  character_image_url?: string;
  /** Resim varsa ağız bölgesi (0-1 normalize) */
  character_mouth_box?: { x: number; y: number; w: number; h: number };
};

export type ScenarioProps = {
  title: string;
  /** İlk 2 saniyede gösterilecek "açılış cümlesi". LLM üretir. */
  hook?: string;
  /** Hook banner üstünde gösterilecek etiket (örn. "SON DAKİKA") */
  hook_label?: string;
  duration_seconds: number;
  scenes: Scene[];
  caption?: string;
  hashtags?: string[];
  /** Hangi kulüp arka fonu (besiktas, fenerbahce, galatasaray, trabzonspor) */
  club_slug?: string;
  /** Kulübün ana ve ikincil renkleri (caption styling için) */
  color_primary?: string;
  color_secondary?: string;
  /** Arka fon müzik dosyası yolu (örn. "music/galatasaray.mp3") */
  bgm_url?: string;
  /** BGM ses seviyesi (0-1, default 0.08 = ~-22dB ducking) */
  bgm_volume?: number;
};
