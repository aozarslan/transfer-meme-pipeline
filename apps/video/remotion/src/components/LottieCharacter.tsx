/**
 * LottieCharacter — Generic karakterler için Lottie animasyon overlay'i.
 *
 * Kullanım:
 *   public/lotties/<animation>.json dosyalarını LottieFiles'tan indir.
 *   Aşağıdaki ANIMATION_MAP'i güncelle.
 *
 * Generic karakterler (Şaşkın Taraftar, Arap Yatırımcı vb.) için
 * silüet yerine animated Lottie figürü göster.
 *
 * Lottie asset'leri için ücretsiz kaynak:
 *   - https://lottiefiles.com/featured (CC0 + free licensed)
 *   - https://lottiefiles.com/blog/free-lottie-animations
 *
 * NOT: Dosyalar public/lotties/'e MANUEL koymanız gerekiyor.
 * (Auto mode external download'a izin vermez.)
 */
import { useEffect, useState } from "react";
import { staticFile } from "remotion";
import { Lottie } from "@remotion/lottie";

interface LottieCharacterProps {
  /** Karakter ismi (Şaşkın Taraftar, Arap Yatırımcı vs.) */
  name: string;
  /** Hangi animasyon (LottieFiles JSON adı) — public/lotties/<file>.json */
  animation?: string;
  /** Renk filtresi (opsiyonel) */
  tint?: string;
  /** Boyut (px) */
  size?: number;
}

// Generic karakter → Lottie animasyon mapping
// User public/lotties/'e dosyaları koyduğunda bunları aktif olur
const ANIMATION_MAP: Record<string, string> = {
  "Şaşkın Taraftar": "surprised",
  "Genç Taraftar":   "thinking",
  "Mahalle Annesi":  "waiting",
  "Dolmuş Şoförü":   "driving",
  "Arap Yatırımcı":  "money",
  "Şeyh Hamid":      "thinking",
  "Generic":         "idle",
};

/**
 * Lottie animasyonu yüklenip kontrolü yapar.
 * Asset yoksa fallback olarak null döner.
 */
export const LottieCharacter: React.FC<LottieCharacterProps> = ({
  name,
  animation,
  tint,
  size = 540,
}) => {
  const animKey = animation || ANIMATION_MAP[name] || "idle";
  const animPath = `lotties/${animKey}.json`;
  const [animationData, setAnimationData] = useState<object | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch(staticFile(animPath))
      .then((r) => {
        if (!r.ok) throw new Error(`Lottie not found: ${animPath}`);
        return r.json();
      })
      .then((data) => {
        if (!cancelled) setAnimationData(data);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [animPath]);

  if (failed) return null;
  if (!animationData) return null;

  return (
    <div
      style={{
        width: size,
        height: size,
        position: "relative",
        filter: tint ? `drop-shadow(0 0 8px ${tint})` : undefined,
      }}
    >
      <Lottie animationData={animationData} loop playbackRate={1} />
    </div>
  );
};

/**
 * Helper: Animasyon dosyası var mı kontrol et (CharacterDisplay'de kullanılır)
 */
export function hasLottieAnimation(name: string): boolean {
  return name in ANIMATION_MAP;
}
