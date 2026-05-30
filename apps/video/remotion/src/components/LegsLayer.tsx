/**
 * Bacak walk cycle SVG katmanı.
 *
 * 3 pose:
 *  - idle: iki bacak yan yana, sabit
 *  - left_step: sol bacak öne (sağa yürürken sol kalkık)
 *  - right_step: sağ bacak öne
 *
 * Walk cycle: frame'lere göre sin wave ile left/right alternatif.
 *
 * Karakter sweater'in ALT KISMINA bağlanır — body image'in altında render.
 */
import React from "react";
import { useCurrentFrame } from "remotion";

export type WalkPose = "idle" | "walking" | "running";

interface LegsLayerProps {
  pose?: WalkPose;
  /** Walk speed multiplier (0.5 = slow, 1.5 = fast) */
  speed?: number;
  /** Karakter rengi (pantolon) */
  pantsColor?: string;
  /** Ayakkabı rengi */
  shoesColor?: string;
  /** Karakter yönü: "right" sağa yürüyor, "left" sola */
  direction?: "left" | "right";
}

export const LegsLayer: React.FC<LegsLayerProps> = ({
  pose = "idle",
  speed = 1.0,
  pantsColor = "#2c3e50",
  shoesColor = "#1a1a1a",
  direction = "right",
}) => {
  const frame = useCurrentFrame();

  if (pose === "idle") {
    return (
      <svg
        viewBox="0 0 200 280"
        style={{
          position: "absolute",
          left: "50%",
          top: "65%",
          width: "55%",
          height: "auto",
          transform: "translateX(-50%)",
          pointerEvents: "none",
        }}
      >
        {/* Sol bacak (statik) */}
        <rect x="50" y="0" width="40" height="200" fill={pantsColor} rx="8" />
        <ellipse cx="70" cy="220" rx="28" ry="14" fill={shoesColor} />
        {/* Sağ bacak (statik) */}
        <rect x="110" y="0" width="40" height="200" fill={pantsColor} rx="8" />
        <ellipse cx="130" cy="220" rx="28" ry="14" fill={shoesColor} />
      </svg>
    );
  }

  // Walking/Running: alternatif bacak hareketi (sin wave)
  const stepFreq = pose === "running" ? 0.5 : 0.3;
  const stepPhase = frame * stepFreq * speed;
  // Sol bacak: sin > 0 öne çıkar (rotate forward), < 0 geriye gider
  const leftLift = Math.sin(stepPhase) * 18;     // Y offset (yukarı kalkma)
  const leftRot = Math.sin(stepPhase) * 12;       // rotation
  const rightLift = Math.sin(stepPhase + Math.PI) * 18; // 180° phase shift
  const rightRot = Math.sin(stepPhase + Math.PI) * 12;

  // Yön (sağa yürürken bacak pozisyonu normal, sola yürürken mirror)
  const mirror = direction === "left" ? -1 : 1;

  return (
    <svg
      viewBox="0 0 200 280"
      style={{
        position: "absolute",
        left: "50%",
        top: "65%",
        width: "55%",
        height: "auto",
        transform: `translateX(-50%) scaleX(${mirror})`,
        pointerEvents: "none",
        transformOrigin: "center top",
      }}
    >
      {/* Sol bacak */}
      <g style={{
        transform: `translateY(${-leftLift}px) rotate(${leftRot}deg)`,
        transformOrigin: "70px 0px",
      }}>
        <rect x="50" y="0" width="40" height="200" fill={pantsColor} rx="8" />
        <ellipse cx="70" cy="220" rx="28" ry="14" fill={shoesColor} />
      </g>
      {/* Sağ bacak */}
      <g style={{
        transform: `translateY(${-rightLift}px) rotate(${rightRot}deg)`,
        transformOrigin: "130px 0px",
      }}>
        <rect x="110" y="0" width="40" height="200" fill={pantsColor} rx="8" />
        <ellipse cx="130" cy="220" rx="28" ry="14" fill={shoesColor} />
      </g>
      {/* Walking shadow (gölge yerde) */}
      <ellipse
        cx="100"
        cy="248"
        rx="60"
        ry="6"
        fill="rgba(0,0,0,0.3)"
        style={{
          opacity: 0.5 + Math.sin(stepPhase * 2) * 0.15,
        }}
      />
    </svg>
  );
};
