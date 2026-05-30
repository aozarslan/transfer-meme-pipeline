"""Expression bank — her karakter için 4 farklı yüz ifadesi.

DALL-E gpt-image-1.edit ile mevcut karakter PNG'sinden:
- neutral (default — zaten karakter PNG'si)
- angry (kaşlar çatık, ağız bükük)
- shocked (gözler büyük, çene düşük)
- happy (gülümseyen, gözler kısık)

Maliyet: ~$0.04 × 3 = $0.12 / karakter (neutral hariç).
Toplam 26 karakter × $0.12 = ~$3.

Bu Rick & Morty / Family Guy tarzı için kritik — sahnedeki emotion'a göre
yüz frame swap yapacağız.
"""
from __future__ import annotations

import base64
from pathlib import Path

import httpx
from openai import OpenAI

from shared.config import DATA_DIR, settings
from shared.db.models import Character
from shared.utils.logging import get_logger

log = get_logger(__name__)


EXPRESSION_PROMPTS = {
    "angry": """\
Modify this character's facial expression to ANGRY/FURIOUS.

CHANGES:
- Eyebrows: heavily furrowed DOWN-INWARD (V-shape angry brows)
- Eyes: narrowed, squinting, intense glare
- Mouth: turned down at corners, possibly showing clenched teeth
- Nostrils: slightly flared
- Face: slight red tint on cheeks/nose (rage)

KEEP UNCHANGED:
- Same character (same hair, beard, skin tone, clothing)
- Same frontal pose, same head angle
- Same background
- Same cartoon style and outline weight

Output: 2D cartoon character with ANGRY expression, looking at camera, frontal pose.
""",

    "shocked": """\
Modify this character's facial expression to SHOCKED/STUNNED.

CHANGES:
- Eyes: VERY WIDE, big pupils, white sclera fully visible
- Eyebrows: raised HIGH (surprise arcs)
- Mouth: hanging open in O-shape, jaw dropped
- Face: pale/white, lightning bolt cheek shading

KEEP UNCHANGED:
- Same character (same hair, beard, skin tone, clothing)
- Same frontal pose
- Same background
- Same cartoon style

Output: 2D cartoon character with SHOCKED expression, mouth wide open, eyes huge.
""",

    "happy": """\
Modify this character's facial expression to HAPPY/SMILING.

CHANGES:
- Eyes: warm, slightly squinted from smile (^^)
- Eyebrows: relaxed, slightly raised
- Mouth: BIG curved smile showing teeth, dimples
- Face: rosy cheeks, glowing
- Optional: small sparkles around face

KEEP UNCHANGED:
- Same character (same hair, beard, skin tone, clothing)
- Same frontal pose
- Same background
- Same cartoon style

Output: 2D cartoon character with HAPPY expression, big smile, joyful.
""",
}


def generate_expression(
    character: Character, expression: str, *, size: str = "1024x1024"
) -> Path:
    """Bir karakter için belirtilen ifadeyi üret.

    Args:
        character: Character DB modeli (image_url dolu olmalı)
        expression: "angry" | "shocked" | "happy"

    Returns:
        Yeni ifadenin PNG path'i.
    """
    if not settings.has_openai:
        raise RuntimeError("OPENAI_API_KEY yok")
    if expression not in EXPRESSION_PROMPTS:
        raise ValueError(f"Bilinmeyen ifade: {expression}")
    if not character.image_url:
        raise ValueError(f"#{character.id} {character.name}: image_url yok")

    src_path = DATA_DIR / character.image_url
    if not src_path.exists():
        raise FileNotFoundError(src_path)

    # PNG'ye çevir (gpt-image-1.edit RGBA PNG ister)
    from PIL import Image
    if src_path.suffix.lower() != ".png":
        raise ValueError("source must be png")
    img = Image.open(src_path).convert("RGBA")
    # Edit için ekstra temizleme — palette PNG sorun olur
    temp_path = src_path.parent / f".tmp_{character.id}.png"
    img.save(temp_path, "PNG")

    log.info(f"[bold cyan]{expression.upper()} üretiliyor[/] {character.name}…")
    client = OpenAI(api_key=settings.openai_api_key)
    try:
        with temp_path.open("rb") as f:
            result = client.images.edit(
                model="gpt-image-1",
                image=f,
                prompt=EXPRESSION_PROMPTS[expression],
                size=size,
                n=1,
            )
    finally:
        temp_path.unlink(missing_ok=True)

    img_data = result.data[0]
    if img_data.b64_json:
        png_bytes = base64.b64decode(img_data.b64_json)
    elif img_data.url:
        resp = httpx.get(img_data.url, timeout=30)
        resp.raise_for_status()
        png_bytes = resp.content
    else:
        raise RuntimeError("OpenAI response'unda b64/url yok")

    # Kaydet: data/character_images/<id>_<expression>.png
    out_path = src_path.parent / f"{character.id}_{expression}.png"
    out_path.write_bytes(png_bytes)
    log.info(f"  ✓ {out_path.name} ({len(png_bytes) // 1024} KB)")
    return out_path


def generate_all_expressions_for_character(character: Character) -> dict[str, str]:
    """Bir karakter için 3 expression üret (neutral hariç, o orjinal görsel).

    Returns:
        {neutral, angry, shocked, happy} → image path (relative to data/)
    """
    result = {
        "neutral": character.image_url,
    }
    for expr in ("angry", "shocked", "happy"):
        try:
            path = generate_expression(character, expr)
            # Path'i relative yap (DATA_DIR'a göre)
            rel = str(path.relative_to(DATA_DIR))
            result[expr] = rel
        except Exception as exc:
            log.warning(f"#{character.id} {character.name} {expr}: {exc}")

    return result


def batch_generate_expressions(limit: int | None = None) -> int:
    """Tüm karakterler için expression set üret (background safe)."""
    from sqlalchemy import select
    from shared.db.base import session_scope

    count = 0
    with session_scope() as s:
        chars = s.scalars(
            select(Character)
            .where(Character.image_url.isnot(None))
            .where(Character.expressions.is_(None))
        ).all()
        if limit:
            chars = chars[:limit]
        log.info(f"[bold]{len(chars)} karakter için expression üretilecek[/]")
        for c in chars:
            try:
                exprs = generate_all_expressions_for_character(c)
                c.expressions = exprs
                s.flush()
                count += 1
            except Exception as exc:
                log.warning(f"#{c.id} {c.name}: {exc}")

    log.info(f"[bold green]✓ {count} karakter expressions kaydedildi[/]")
    return count
