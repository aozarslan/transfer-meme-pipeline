"""Karakter karikatürü üretici: Wikipedia foto referans → gpt-image-1 caricature.

Adımlar:
  1. Karakterin gerçek fotoğrafını Wikipedia'dan çek (tam karşıdan portre).
  2. OpenAI gpt-image-1.images.edit ile o fotoğrafı caricature'a dönüştür.
  3. PNG olarak kaydet.

Bu sayede Einstein/jenerik yaşlı adam çıkmaz — gerçek Şenol Güneş/Fatih Terim/
Aziz Yıldırım'a benzer karikatür çıkar.

Maliyet: ~$0.04 (1024x1024 gpt-image-1 edit).
"""
from __future__ import annotations

import base64
from pathlib import Path
from urllib.parse import quote

import httpx
from openai import OpenAI

from apps.visual.mouth_detect import detect_mouth_box
from shared.config import DATA_DIR, settings
from shared.db.models import Character
from shared.utils.logging import get_logger

log = get_logger(__name__)

CHAR_IMG_DIR = DATA_DIR / "character_images"
CHAR_REF_DIR = DATA_DIR / "character_references"
CHAR_IMG_DIR.mkdir(parents=True, exist_ok=True)
CHAR_REF_DIR.mkdir(parents=True, exist_ok=True)

# Wikipedia'da disambiguation gereken karakterler için override
WIKI_TITLE_OVERRIDES: dict[str, str] = {
    "Alex de Souza": "Alex_(futbolcu)",  # Brezilyalı futbolcu için TR Wikipedia başlığı
    "Süleyman Seba": "Süleyman_Seba",
}

USER_AGENT = "transferhaberleri/0.1 (you@example.com)"


# --- Caricature dönüşüm promptu ---
CARICATURE_PROMPT = """\
Transform this reference photo into a 2D ANIMATION-STYLE CARTOON character —
similar to Rick & Morty, Disenchantment, BoJack Horseman, or premium TikTok meme animations.

CRITICAL: PRESERVE IDENTITY
- This is for an animated cartoon series. The character must be INSTANTLY RECOGNIZABLE
  as the same person in the reference photo
- Keep ALL distinctive features: hair color, hair style, facial hair (mustache/beard/stubble),
  eyebrow shape, eye color/shape, nose shape, jawline, complexion, glasses if any
- If the person has a famous look (specific hair, gray temples, prominent nose) — EMPHASIZE it

CARTOON STYLE
- Bold clean outlines (consistent line weight)
- Flat 2D shading with 2-3 tone gradients (cel-shaded)
- Big expressive eyes — round pupils, white sclera, clear iris color
- Slightly exaggerated head (~1.3× normal proportions)
- Mouth in a neutral closed expression (lips visible, will be animated later)
- Eyebrows slightly raised, neutral resting position
- Symmetrical face, looking STRAIGHT AT CAMERA (frontal portrait, 0° head turn)
- Neck and upper shoulders visible (bust shot), wearing recognizable clothing

CHARACTER POSE — CRITICAL FOR ANIMATION
- Head perfectly straight, no tilt, no rotation
- Eyes wide open, looking forward into camera
- Mouth closed but soft (animator will overlay open mouth shapes)
- Background should be solid soft color (NOT bokeh, NOT scenery) — easy to composite over

QUALITY
- 1024x1024 sharp resolution
- Confident clean linework, no sketchy lines
- Saturated but tasteful colors
- Soft drop shadow under chin for depth

ABSOLUTELY NO:
- Text, watermarks, signatures, logos
- Multiple characters or extra people
- Side-profile or 3/4 view (must be FRONTAL)
- Photo-realistic style (this is CARTOON, not photo)
- Open/screaming mouth (mouth closed/neutral)
- Hand gestures or objects in frame
"""


def _fetch_wikipedia_photo(character_name: str) -> bytes | None:
    """Wikipedia'dan karakterin lead image'ını indir.

    Önce TR, sonra EN Wikipedia. Bulamazsa None.
    """
    title = WIKI_TITLE_OVERRIDES.get(character_name, character_name).replace(" ", "_")
    encoded = quote(title)
    headers = {"User-Agent": USER_AGENT}

    for lang in ("tr", "en"):
        try:
            summary_url = f"https://{lang}.wikipedia.org/api/rest_v1/page/summary/{encoded}"
            r = httpx.get(summary_url, headers=headers, timeout=10, follow_redirects=True)
            if r.status_code != 200:
                log.debug(f"  Wikipedia {lang} status={r.status_code}")
                continue
            data = r.json()
            img_url = (
                data.get("originalimage", {}).get("source")
                or data.get("thumbnail", {}).get("source")
            )
            if not img_url:
                continue
            log.info(f"  [dim]{lang}.wikipedia →[/] {img_url[:80]}…")
            img_resp = httpx.get(img_url, headers=headers, timeout=15, follow_redirects=True)
            img_resp.raise_for_status()
            return img_resp.content
        except Exception as exc:
            log.debug(f"  Wikipedia {lang} hata: {exc}")
            continue
    return None


def _save_reference_photo(character: Character, content: bytes) -> Path:
    """Referans fotoğrafı diske kaydet."""
    out_path = CHAR_REF_DIR / f"{character.id}.jpg"
    out_path.write_bytes(content)
    log.info(f"  [green]Referans foto kaydedildi:[/] {out_path.name} ({len(content) // 1024} KB)")
    return out_path


def _convert_to_png(ref_path: Path) -> Path:
    """gpt-image-1.edit PNG/WEBP ister. JPG/diğer formatları PNG'ye çevir."""
    if ref_path.suffix.lower() == ".png":
        return ref_path
    from PIL import Image
    png_path = ref_path.with_suffix(".png")
    img = Image.open(ref_path).convert("RGB")
    img.save(png_path, "PNG")
    return png_path


def _caricature_from_reference(ref_png: Path, character: Character) -> bytes:
    """gpt-image-1.images.edit ile referansı caricature'a dönüştür."""
    client = OpenAI(api_key=settings.openai_api_key)
    # Custom prompt — karakterin tanımlayıcı özelliklerini de hatırlat
    extra = []
    if character.visual_features:
        extra.append(f"Reference notes: {character.visual_features.strip()}")
    full_prompt = CARICATURE_PROMPT + ("\n\n" + "\n".join(extra) if extra else "")

    with ref_png.open("rb") as f:
        result = client.images.edit(
            model="gpt-image-1",
            image=f,
            prompt=full_prompt,
            size="1024x1024",
            n=1,
        )

    img_data = result.data[0]
    if img_data.b64_json:
        return base64.b64decode(img_data.b64_json)
    if img_data.url:
        resp = httpx.get(img_data.url, timeout=30)
        resp.raise_for_status()
        return resp.content
    raise RuntimeError("OpenAI image edit response'unda b64/url yok")


def _caricature_from_scratch(character: Character) -> bytes:
    """Fallback: foto bulunamadıysa text-only generate."""
    client = OpenAI(api_key=settings.openai_api_key)
    parts = [f"A high-quality caricature portrait of {character.name},"]
    parts.append(f"a famous Turkish football {character.role or 'figure'}.")
    if character.visual_features:
        parts.append(f"Features: {character.visual_features.strip()}")
    parts.append(CARICATURE_PROMPT)
    prompt = " ".join(parts)

    result = client.images.generate(
        model="gpt-image-1",
        prompt=prompt,
        size="1024x1024",
        n=1,
    )
    img_data = result.data[0]
    if img_data.b64_json:
        return base64.b64decode(img_data.b64_json)
    if img_data.url:
        resp = httpx.get(img_data.url, timeout=30)
        resp.raise_for_status()
        return resp.content
    raise RuntimeError("OpenAI image gen response'unda b64/url yok")


def generate_character_image(character: Character, *, size: str = "1024x1024") -> Path:
    """Karakter karikatürü üret.

    Akış:
      1. Wikipedia foto fetch dene
      2. Varsa gpt-image-1.edit ile caricature
      3. Yoksa text-only generate fallback
      4. PNG olarak data/character_images/<id>.png kaydet
    """
    if not settings.has_openai:
        raise RuntimeError("OPENAI_API_KEY ayarlı değil")

    log.info(f"[bold cyan]Karikatür üretiliyor[/] {character.name}…")

    # 1. Wikipedia foto çek
    ref_bytes = _fetch_wikipedia_photo(character.name)

    # 2. Caricature üret
    if ref_bytes:
        ref_jpg = _save_reference_photo(character, ref_bytes)
        ref_png = _convert_to_png(ref_jpg)
        log.info("  [cyan]gpt-image-1.edit (referans bazlı)[/]")
        png_bytes = _caricature_from_reference(ref_png, character)
    else:
        log.warning(f"  [yellow]Wikipedia fotoğrafı bulunamadı, text-only fallback[/]")
        png_bytes = _caricature_from_scratch(character)

    # 3. Kaydet
    out_path = CHAR_IMG_DIR / f"{character.id}.png"
    out_path.write_bytes(png_bytes)
    log.info(f"  [bold green]✓ Kaydedildi:[/] {out_path.name} ({len(png_bytes) // 1024} KB)")
    return out_path
