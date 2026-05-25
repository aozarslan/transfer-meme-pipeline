/**
 * Karakter görsel özellik haritası — SVG karikatür üretimi için.
 *
 * Bu veri Python'daki data/characters.yaml'ın visual_features alanlarından
 * elle damıtıldı. (Faz 2: bunu otomatik LLM çıkarımıyla üretebiliriz.)
 */

export type SkinTone = "#F4D3B2" | "#E8B89A" | "#D4A380" | "#B68A6F";
export type HairStyle =
  | "bald"           // Aziz Yıldırım, Mustafa Cengiz, Süleyman Seba
  | "short-dark"     // Volkan Demirel, Hagi, Hakan Şükür
  | "short-gray"     // Ali Koç
  | "wavy-silver"    // Fatih Terim
  | "curly-dark"     // Pascal Nouma
  | "short-brown"    // Alex de Souza, Sergen Yalçın, Burak Yılmaz
  | "messy-gray"     // Şenol Güneş
  | "neat-white";    // Ahmet Suat Özyazıcı

export type Glasses = "none" | "thick-square" | "thin-round";
export type Mustache = "none" | "thick-black" | "thick-gray" | "thick-white";
export type Beard = "none" | "stubble" | "full-dark";

export interface CharacterFeatures {
  skinTone: SkinTone;
  hair: HairStyle;
  hairColor: string;
  glasses: Glasses;
  mustache: Mustache;
  beard: Beard;
  eyebrowColor: string;
  eyebrowStyle: "thick" | "normal" | "thin";
  /** İsteğe bağlı: kulüp şapkası / forma ekleyebiliriz */
  accessory?: "club-cap" | null;
}

export const CHARACTER_FEATURES: Record<string, CharacterFeatures> = {
  // Fenerbahçe
  "Aziz Yıldırım": {
    skinTone: "#E8B89A", hair: "bald", hairColor: "#888",
    glasses: "thick-square", mustache: "none", beard: "none",
    eyebrowColor: "#222", eyebrowStyle: "thick",
  },
  "Ali Koç": {
    skinTone: "#E8B89A", hair: "short-gray", hairColor: "#3a3a3a",
    glasses: "none", mustache: "none", beard: "none",
    eyebrowColor: "#3a3a3a", eyebrowStyle: "normal",
  },
  "Alex de Souza": {
    skinTone: "#D4A380", hair: "short-brown", hairColor: "#4a2c1a",
    glasses: "none", mustache: "none", beard: "stubble",
    eyebrowColor: "#3a2010", eyebrowStyle: "normal",
  },
  "Volkan Demirel": {
    skinTone: "#E8B89A", hair: "short-dark", hairColor: "#1a1a1a",
    glasses: "none", mustache: "none", beard: "full-dark",
    eyebrowColor: "#1a1a1a", eyebrowStyle: "thick",
  },

  // Galatasaray
  "Fatih Terim": {
    skinTone: "#D4A380", hair: "wavy-silver", hairColor: "#C0C0C0",
    glasses: "none", mustache: "none", beard: "none",
    eyebrowColor: "#666", eyebrowStyle: "thick",
  },
  "Gheorghe Hagi": {
    skinTone: "#E8B89A", hair: "short-dark", hairColor: "#3a3a3a",
    glasses: "none", mustache: "none", beard: "none",
    eyebrowColor: "#222", eyebrowStyle: "thick",
  },
  "Hakan Şükür": {
    skinTone: "#E8B89A", hair: "short-brown", hairColor: "#5a3520",
    glasses: "none", mustache: "none", beard: "stubble",
    eyebrowColor: "#3a2010", eyebrowStyle: "normal",
  },
  "Mustafa Cengiz": {
    skinTone: "#E8B89A", hair: "bald", hairColor: "#aaa",
    glasses: "thin-round", mustache: "thick-white", beard: "none",
    eyebrowColor: "#666", eyebrowStyle: "thick",
  },

  // Beşiktaş
  "Şenol Güneş": {
    skinTone: "#E8B89A", hair: "messy-gray", hairColor: "#ddd",
    glasses: "none", mustache: "thick-white", beard: "none",
    eyebrowColor: "#999", eyebrowStyle: "thick",
  },
  "Sergen Yalçın": {
    skinTone: "#E8B89A", hair: "short-brown", hairColor: "#4a3020",
    glasses: "none", mustache: "none", beard: "stubble",
    eyebrowColor: "#3a2010", eyebrowStyle: "normal",
  },
  "Pascal Nouma": {
    skinTone: "#8B6F47", hair: "curly-dark", hairColor: "#1a1a1a",
    glasses: "none", mustache: "none", beard: "none",
    eyebrowColor: "#1a1a1a", eyebrowStyle: "normal",
  },
  "Süleyman Seba": {
    skinTone: "#E8B89A", hair: "bald", hairColor: "#ccc",
    glasses: "thin-round", mustache: "none", beard: "none",
    eyebrowColor: "#888", eyebrowStyle: "normal",
  },

  // Trabzonspor
  "Şota Arveladze": {
    skinTone: "#D4A380", hair: "short-brown", hairColor: "#2a1a10",
    glasses: "none", mustache: "none", beard: "full-dark",
    eyebrowColor: "#1a1a1a", eyebrowStyle: "thick",
  },
  "Burak Yılmaz": {
    skinTone: "#E8B89A", hair: "short-brown", hairColor: "#3a2010",
    glasses: "none", mustache: "none", beard: "full-dark",
    eyebrowColor: "#1a1a1a", eyebrowStyle: "thick",
  },
  "Ahmet Suat Özyazıcı": {
    skinTone: "#E8B89A", hair: "neat-white", hairColor: "#e8e8e8",
    glasses: "none", mustache: "thick-gray", beard: "none",
    eyebrowColor: "#aaa", eyebrowStyle: "normal",
  },
};

// Default fallback (bilinmeyen karakter için)
export const DEFAULT_FEATURES: CharacterFeatures = {
  skinTone: "#E8B89A", hair: "short-dark", hairColor: "#3a3a3a",
  glasses: "none", mustache: "none", beard: "none",
  eyebrowColor: "#3a3a3a", eyebrowStyle: "normal",
};
