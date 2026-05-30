"""GPT-4o Vision ile karakter yüzünün tüm parçalarını tespit eder.

Live2D-tarzı rigging için: mouth + eyes + brows + head_tilt + face_center.

Her parça normalize bbox (0-1) + ek meta veri.

Maliyet: ~$0.01/karakter (mouth-only'den biraz pahalı, ama tek seferlik).
"""
from __future__ import annotations

import base64
import json
from pathlib import Path

from openai import OpenAI

from shared.config import settings
from shared.utils.logging import get_logger

log = get_logger(__name__)


DETECT_PROMPT = """\
You are analyzing a CARTOON CARICATURE ILLUSTRATION of a FULL-BODY STANDING CHARACTER
(not a photo, not a real person, not a portrait crop).

This is a hand-drawn fictional cartoon character — like Adventure Time, Family Guy or
Disenchantment — shown HEAD-TO-FEET in standing pose. The character's FACE is in the
TOP 20-30% of the image. Below the face you see: neck, shoulders, torso, arms, legs,
shoes, and a soft background.

Your task is purely geometric: find where the drawn features are located in the FULL
image. All coordinates are normalized 0.0-1.0 RELATIVE TO THE FULL IMAGE (NOT relative
to the face region).

🚨 CRITICAL: For a full-body character:
   - face_center.y is usually 0.10-0.20 (top portion!)
   - mouth.y is usually 0.13-0.22
   - eyes.y is usually 0.08-0.16
   - head_bbox covers approximately y=0.02 to y=0.30 (top ~30%)
   - The body+legs occupy y=0.30 to y=1.0

If you see a small face at the top of the frame, DO NOT report mouth.y=0.5 —
that would be the character's BELT, not the mouth. Look at where the FACE is.

Tüm koordinatlar 0.0-1.0 normalize (FULL resim boyutuna göre).
Bounding box: {x, y, w, h} formatında.

Format (SADECE JSON, markdown yok) — örnek bir FULL-BODY karakter için:
{
  "face_center": {"x": 0.50, "y": 0.15},
  "head_bbox": {"x": 0.35, "y": 0.03, "w": 0.30, "h": 0.27},
  "mouth": {"x": 0.46, "y": 0.20, "w": 0.08, "h": 0.04},
  "left_eye": {"x": 0.53, "y": 0.13, "w": 0.06, "h": 0.04},
  "right_eye": {"x": 0.41, "y": 0.13, "w": 0.06, "h": 0.04},
  "left_brow": {"x": 0.52, "y": 0.10, "w": 0.08, "h": 0.02},
  "right_brow": {"x": 0.40, "y": 0.10, "w": 0.08, "h": 0.02},
  "nose": {"x": 0.47, "y": 0.16, "w": 0.06, "h": 0.05}
}

Notlar:
- left_eye = karakterin SOL gözü (izleyicinin sağında, x değeri büyük)
- right_eye = karakterin SAĞ gözü (izleyicinin solunda, x değeri küçük)
- Sol göz x > Sağ göz x olmalı (karakter perspektifinden)
- Brow'lar gözlerin hemen üstünde (daha küçük y)
- head_bbox = saç dahil tüm baş bölgesi
- face_center = burun ucu yakını (kafa dönme merkezi)
- Karikatür ise abartılı çizilmiş noktayı ver (büyük gözler vs.)
"""


def detect_face_parts(image_path: Path) -> dict | None:
    """Yüz tüm anatomi parçalarını tespit et.

    Returns:
        {face_center, head_bbox, mouth, left_eye, right_eye, left_brow, right_brow, nose}
        Hata varsa None.
    """
    if not settings.has_openai:
        log.warning("OPENAI_API_KEY yok, yüz tespit atlandı")
        return None
    if not image_path.exists():
        log.warning(f"Resim yok: {image_path}")
        return None

    img_bytes = image_path.read_bytes()
    b64 = base64.b64encode(img_bytes).decode("ascii")
    mime = "image/png" if image_path.suffix.lower() == ".png" else "image/jpeg"

    client = OpenAI(api_key=settings.openai_api_key, timeout=45.0, max_retries=1)
    try:
        response = client.chat.completions.create(
            model="gpt-4o",
            messages=[{
                "role": "user",
                "content": [
                    {"type": "text", "text": DETECT_PROMPT},
                    {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{b64}"}},
                ],
            }],
            max_tokens=400,
            temperature=0.1,
        )
    except Exception as exc:
        log.warning(f"Yüz tespit hata: {exc}")
        return None

    text = (response.choices[0].message.content or "").strip()
    # Markdown json wrapper varsa temizle
    if text.startswith("```"):
        text = text.split("\n", 1)[1] if "\n" in text else text
        if text.endswith("```"):
            text = text.rsplit("```", 1)[0]
        text = text.removeprefix("json").strip()

    try:
        data = json.loads(text)
    except json.JSONDecodeError:
        log.warning(f"Yüz parse edilemedi: {text[:200]}")
        return None

    # Validate her bbox
    required_boxes = ("mouth", "left_eye", "right_eye", "left_brow", "right_brow")
    optional_boxes = ("head_bbox", "nose")

    def _validate_box(name: str, raw: dict) -> dict | None:
        try:
            box = {}
            for k in ("x", "y", "w", "h"):
                v = float(raw[k])
                if not 0 <= v <= 1:
                    raise ValueError(f"{name}.{k}={v} aralık dışı")
                box[k] = v
            return box
        except (KeyError, ValueError, TypeError) as exc:
            log.warning(f"Bbox geçersiz ({name}): {exc}")
            return None

    result = {}
    for name in required_boxes:
        if name not in data:
            log.warning(f"Eksik: {name}")
            return None
        box = _validate_box(name, data[name])
        if box is None:
            return None
        result[name] = box

    for name in optional_boxes:
        if name in data:
            box = _validate_box(name, data[name])
            if box:
                result[name] = box

    # face_center (point, bbox değil)
    if "face_center" in data:
        try:
            fc = data["face_center"]
            result["face_center"] = {"x": float(fc["x"]), "y": float(fc["y"])}
        except (KeyError, ValueError, TypeError):
            pass

    log.info(
        f"[green]Yüz parçaları tespit:[/] "
        f"mouth={result['mouth']['x']:.2f},{result['mouth']['y']:.2f} "
        f"L-eye={result['left_eye']['x']:.2f},{result['left_eye']['y']:.2f} "
        f"R-eye={result['right_eye']['x']:.2f},{result['right_eye']['y']:.2f}"
    )
    return result
