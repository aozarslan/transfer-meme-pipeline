"""Karakter PNG'sini bağımsız animate edilebilen katmanlara böl.

Mevcut DALL-E PNG → 2 PNG:
  - <id>_head.png  → kafa (saç + kulak + yüz + boyun üstü)
  - <id>_body.png  → gövde (boyun altı + omuz + göğüs + kollar)

Her parça transparent background ile + soft mask blend.
Remotion bunları ayrı katman olarak yükler → kafa bağımsız döner, gövde bağımsız nefes alır.

Bu Rick & Morty / Disenchantment animasyon mantığının temeli.
"""
from __future__ import annotations

from pathlib import Path

from PIL import Image

from shared.utils.logging import get_logger

log = get_logger(__name__)


# Head/Body kesim noktası — face_parts varsa head_bbox.y + head_bbox.h kullan,
# yoksa default 0.55 (üst %55 kafa).
DEFAULT_HEAD_RATIO = 0.55
# Blend zone (soft mask) — yüzde olarak
BLEND_HEIGHT_PCT = 0.06


def split_character_image(
    image_path: Path,
    *,
    head_bottom_y: float | None = None,
    output_dir: Path | None = None,
) -> tuple[Path, Path]:
    """Karakter PNG'sini kafa + gövde olarak böl.

    Args:
        image_path: Kaynak PNG (data/character_images/<id>.png)
        head_bottom_y: Kafa alt sınırı (0-1 normalize). None ise DEFAULT_HEAD_RATIO.
            face_parts'tan head_bbox.y + head_bbox.h kullanılabilir.
        output_dir: Çıktı dizini. None ise image_path'in kardeşi.

    Returns:
        (head_path, body_path) — _head.png ve _body.png
    """
    img = Image.open(image_path).convert("RGBA")
    w, h = img.size

    cut_ratio = head_bottom_y if head_bottom_y is not None else DEFAULT_HEAD_RATIO
    cut_ratio = max(0.35, min(0.75, cut_ratio))  # safety bounds
    cut_y = int(h * cut_ratio)
    blend_h = int(h * BLEND_HEIGHT_PCT)

    # Head: 0 → cut_y + blend_h (overlap)
    head = img.crop((0, 0, w, min(h, cut_y + blend_h)))
    # Body: cut_y - blend_h → h (overlap)
    body = img.crop((0, max(0, cut_y - blend_h), w, h))

    # Head: alt kısmı soft fade (transparency'e doğru)
    head = _apply_bottom_fade(head, blend_h * 2)
    # Body: üst kısmı soft fade
    body = _apply_top_fade(body, blend_h * 2)

    # Output paths
    out_dir = output_dir or image_path.parent
    stem = image_path.stem
    head_path = out_dir / f"{stem}_head.png"
    body_path = out_dir / f"{stem}_body.png"

    head.save(head_path, "PNG")
    body.save(body_path, "PNG")

    log.info(
        f"  [green]Split:[/] {image_path.name} → "
        f"head ({head.size[0]}x{head.size[1]}) + body ({body.size[0]}x{body.size[1]}) "
        f"@ y={cut_ratio:.2f}"
    )
    return head_path, body_path


def _apply_bottom_fade(img: Image.Image, fade_height: int) -> Image.Image:
    """Alt kısma transparency gradient — body ile pürüzsüz birleşim."""
    w, h = img.size
    fade_height = min(fade_height, h)
    pixels = img.load()
    for y in range(h - fade_height, h):
        # 1.0 (üst) → 0.0 (alt)
        alpha_mult = 1.0 - (y - (h - fade_height)) / fade_height
        for x in range(w):
            r, g, b, a = pixels[x, y]
            pixels[x, y] = (r, g, b, int(a * alpha_mult))
    return img


def _apply_top_fade(img: Image.Image, fade_height: int) -> Image.Image:
    """Üst kısma transparency gradient — head ile pürüzsüz birleşim."""
    w, h = img.size
    fade_height = min(fade_height, h)
    pixels = img.load()
    for y in range(0, fade_height):
        # 0.0 (üst) → 1.0 (alt)
        alpha_mult = y / fade_height
        for x in range(w):
            r, g, b, a = pixels[x, y]
            pixels[x, y] = (r, g, b, int(a * alpha_mult))
    return img


def batch_split_all_characters() -> int:
    """Tüm karakterlerin head/body split'ini üret. face_parts varsa kullan."""
    from sqlalchemy import select
    from shared.db.base import session_scope
    from shared.db.models import Character
    from shared.config import DATA_DIR

    count = 0
    with session_scope() as s:
        chars = s.scalars(select(Character).where(Character.image_url.isnot(None))).all()
        for c in chars:
            img_path = DATA_DIR / c.image_url
            if not img_path.exists():
                continue

            # face_parts'tan head_bbox al
            head_bottom_y = None
            if c.face_parts and isinstance(c.face_parts, dict):
                head_bbox = c.face_parts.get("head_bbox")
                if head_bbox:
                    head_bottom_y = head_bbox.get("y", 0) + head_bbox.get("h", 0)

            try:
                split_character_image(img_path, head_bottom_y=head_bottom_y)
                count += 1
            except Exception as exc:
                log.warning(f"#{c.id} {c.name}: split başarısız: {exc}")

    log.info(f"[bold green]✓ {count} karakter split edildi[/]")
    return count


if __name__ == "__main__":
    batch_split_all_characters()
