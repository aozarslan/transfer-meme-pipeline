/**
 * Group chat ekstra karakterler — Climax/build sahnesinde toplantıdaki
 * diğer karakterleri arkada küçük göster.
 *
 * Klasik çizgi film tropic: "ofiste 3 kişi var, biri konuşuyor,
 * diğer 2 si onaylıyor".
 *
 * Sahne içinde scene.character zaten konuşan. Bu component diğer 2 karakteri
 * arka planda küçük gösterir (alt yarıda yan yana silüet).
 */
import { Img, staticFile, AbsoluteFill, useCurrentFrame } from "remotion";

type Props = {
  /** Diğer karakter görselleri (max 3) */
  listenerImageUrls: string[];
  /** Karakter isimleri (etiket için) */
  listenerNames?: string[];
};

export const GroupListeners: React.FC<Props> = ({ listenerImageUrls, listenerNames = [] }) => {
  const frame = useCurrentFrame();
  if (listenerImageUrls.length === 0) return null;
  const count = Math.min(listenerImageUrls.length, 3);

  return (
    <AbsoluteFill style={{ pointerEvents: "none", zIndex: 4 }}>
      {/* Alt yarıda yan yana 3 küçük dinleyici */}
      <div
        style={{
          position: "absolute",
          bottom: 320,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "space-around",
          alignItems: "flex-end",
          padding: "0 8%",
          pointerEvents: "none",
        }}
      >
        {listenerImageUrls.slice(0, count).map((url, i) => {
          // Subtle idle bob — her karakter farklı faz
          const bob = Math.sin(frame * 0.08 + i * 1.4) * 3;
          // BÜYÜTÜLDÜ — multi-character tek planda daha net görünür (M2 → D iyileştirme)
          const sizeFactor = i === 1 ? 1.4 : 1.15;  // 220 → 308 / 253 px
          const opacity = i === 1 ? 0.85 : 0.7;     // daha belirgin
          return (
            <div
              key={i}
              style={{
                position: "relative",
                width: 220 * sizeFactor,
                height: 220 * sizeFactor,
                transform: `translateY(${bob}px)`,
                filter: `blur(${i === 1 ? 0 : 1}px) brightness(0.95)`,
                opacity,
              }}
            >
              <Img
                src={staticFile(url)}
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  borderRadius: 16,
                }}
              />
              {listenerNames[i] && (
                <div
                  style={{
                    position: "absolute",
                    bottom: -28,
                    left: "50%",
                    transform: "translateX(-50%)",
                    background: "rgba(0,0,0,0.75)",
                    color: "#fff",
                    padding: "3px 8px",
                    borderRadius: 4,
                    fontSize: 16,
                    fontWeight: 700,
                    whiteSpace: "nowrap",
                  }}
                >
                  {listenerNames[i]}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};
