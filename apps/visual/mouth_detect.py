"""GPT-4o Vision ile karakter resminde ağız bounding box'ı tespit.

DALL-E karakter resmi üretildikten sonra otomatik çağrılır → ağız bölgesi
doğru yere ayarlanır → user UI'dan manuel ayar gerekmez.

Maliyet: ~$0.005/karakter (vision call kısa).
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
You are analyzing a caricature portrait image. Your task: locate the MOUTH AREA
and return its bounding box as a JSON object.

Coordinates are normalized 0.0-1.0 (relative to image dimensions):
- x = left edge of mouth area (from left of image)
- y = top edge of mouth area (from top of image)
- w = width of mouth area
- h = height of mouth area

Tips:
- The mouth is typically in the lower-center of the face
- Include lips top to bottom, corner to corner
- For caricatures with exaggerated features, follow the actual drawn mouth
- Common range: x≈0.35-0.50, y≈0.55-0.70, w≈0.10-0.25, h≈0.04-0.12
- Be precise — this controls lip-sync animation overlay

RESPOND WITH ONLY valid JSON, no markdown, no explanation:
{"x": 0.xx, "y": 0.xx, "w": 0.xx, "h": 0.xx}
"""


def detect_mouth_box(image_path: Path) -> dict[str, float] | None:
    """Resimde ağız bbox tespit et. Başarısızsa None döndür."""
    if not settings.has_openai:
        log.warning("OPENAI_API_KEY yok, ağız tespit atlandı")
        return None
    if not image_path.exists():
        log.warning(f"Resim yok: {image_path}")
        return None

    # Read + base64 encode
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
            max_tokens=80,
            temperature=0.1,
        )
    except Exception as exc:
        log.warning(f"Ağız tespit hata: {exc}")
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
        log.warning(f"Ağız bbox parse edilemedi: {text[:100]}")
        return None

    # Validate
    box = {}
    try:
        for k in ("x", "y", "w", "h"):
            v = float(data[k])
            if not 0 <= v <= 1:
                raise ValueError(f"{k}={v} aralık dışı")
            box[k] = v
    except (KeyError, ValueError, TypeError) as exc:
        log.warning(f"Ağız bbox geçersiz: {exc}")
        return None

    # Minimum boyut kontrolü
    if box["w"] < 0.03 or box["h"] < 0.015:
        log.warning(f"Ağız bbox çok küçük: {box}")
        return None

    log.info(f"[green]Ağız tespit:[/] x={box['x']:.3f} y={box['y']:.3f} w={box['w']:.3f} h={box['h']:.3f}")
    return box
