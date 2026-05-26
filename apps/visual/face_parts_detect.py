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
You are analyzing a CARTOON CARICATURE ILLUSTRATION (not a photo, not a real person).
This is a hand-drawn fictional cartoon character — like Adventure Time or The Simpsons.
Your task is purely geometric: find where the drawn features are located in the image.

Yüzün tüm anatomi noktalarını JSON olarak döndür.

Tüm koordinatlar 0.0-1.0 normalize (resim boyutuna göre).
Bounding box: {x, y, w, h} formatında.

Format (SADECE JSON, markdown yok):
{
  "face_center": {"x": 0.50, "y": 0.40},
  "head_bbox": {"x": 0.20, "y": 0.10, "w": 0.60, "h": 0.55},
  "mouth": {"x": 0.42, "y": 0.55, "w": 0.16, "h": 0.10},
  "left_eye": {"x": 0.35, "y": 0.32, "w": 0.10, "h": 0.06},
  "right_eye": {"x": 0.55, "y": 0.32, "w": 0.10, "h": 0.06},
  "left_brow": {"x": 0.33, "y": 0.26, "w": 0.12, "h": 0.04},
  "right_brow": {"x": 0.55, "y": 0.26, "w": 0.12, "h": 0.04},
  "nose": {"x": 0.45, "y": 0.42, "w": 0.10, "h": 0.10}
}

Notlar:
- left_eye = karakterin SOL gözü (izleyicinin sağında)
- right_eye = karakterin SAĞ gözü (izleyicinin solunda)
- Sol göz x > Sağ göz x olmalı (karakter perspektifinden)
- Brow'lar gözlerin hemen üstünde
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

    client = OpenAI(api_key=settings.openai_api_key)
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
