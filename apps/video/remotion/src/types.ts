/**
 * Senaryo JSON tipleri. Python tarafındaki shared/db/models.py Scenario
 * tablosundaki `scenes` JSON alanıyla uyumlu olmalı.
 */

export type WordBoundary = {
  start_ms: number;
  duration_ms: number;
  text: string;
};

export type Gesture =
  | "nod" | "shake" | "point" | "shrug" | "raise-fist" | "facepalm" | "laugh"
  | "head_turn" | "wave" | "shoulder_shake" | "throw" | "sit_down" | "stand_up"
  | "eye_roll" | "head_back" | "shocked" | "panic";

export type Location =
  | "ofis"
  | "stadyum"
  | "telefon"
  | "havaalani"
  | "ucak"
  | "ev"
  | "restoran"
  | "banka"
  | "sokak"
  | "rop";

export type Action =
  | "konusuyor"
  | "telefonda"
  | "yuruyor"
  | "para_sayiyor"
  | "valiz_cekiyor"
  | "ucaga_biniyor"
  | "el_sikisiyor"
  | "masa_yumrukluyor"
  | "oturuyor"
  | "facepalm"
  | "imza_atiyor";

export type Camera = "wide" | "medium" | "close" | "tracking";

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
  /** Sahne tipi (act structure). LLM doldurur, kamera+SFX bunu kullanır. */
  scene_type?: "intro" | "build" | "climax" | "twist" | "outro";
  /** Fiziksel aksiyon + visual gag notu (LLM'den) — VisualGagVFX bunu okur */
  visual_note?: string;
  /** Karakter gerçek resmi varsa (publicDir altında relatif path) */
  character_image_url?: string;
  /** Karakter PNG'sinin kafa katmanı (head split) */
  character_head_url?: string;
  /** Karakter PNG'sinin gövde katmanı (body split) */
  character_body_url?: string;
  /** Resim varsa ağız bölgesi (0-1 normalize) */
  character_mouth_box?: { x: number; y: number; w: number; h: number };
  /** Live2D rigging için tüm yüz parça haritası (varsa eye blink + brow raise aktif) */
  character_face_parts?: {
    mouth?: { x: number; y: number; w: number; h: number };
    left_eye?: { x: number; y: number; w: number; h: number };
    right_eye?: { x: number; y: number; w: number; h: number };
    left_brow?: { x: number; y: number; w: number; h: number };
    right_brow?: { x: number; y: number; w: number; h: number };
    head_bbox?: { x: number; y: number; w: number; h: number };
    face_center?: { x: number; y: number };
    nose?: { x: number; y: number; w: number; h: number };
  };
  // === HIKAYE şablonu için ek alanlar ===
  language?: string;       // "tr"|"en"|"pt"|"ar"|...
  subtitle_tr?: string;    // yabancı dilse Türkçe altyazı
  location?: Location;
  action?: Action;
  prop?: string;
  camera?: Camera;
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
