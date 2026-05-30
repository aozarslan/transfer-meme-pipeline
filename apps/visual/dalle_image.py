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
Transform this reference photo into a FULL-BODY 2D ANIMATION CHARACTER —
in the style of Rick & Morty, Family Guy, South Park, or BoJack Horseman.

CRITICAL: FULL BODY STANDING POSE
- Show the ENTIRE CHARACTER head-to-toe (not just face/bust!)
- Character standing upright, frontal pose, arms relaxed at sides
- Head should be ~25-30% of total height (slightly larger for caricature)
- Body proportions: head + neck + torso + 2 arms + 2 legs ALL VISIBLE
- Frame the WHOLE CHARACTER from head to feet, with small padding

IDENTITY PRESERVATION
- INSTANTLY RECOGNIZABLE as the same person in reference photo
- Keep ALL distinctive features: hair color/style, facial hair, eyebrow shape,
  eye color, nose, jawline, complexion, glasses if any
- Emphasize famous traits (gray temples, prominent nose, particular hair)

CARTOON STYLE
- Bold clean black outlines (consistent line weight)
- Flat 2D shading with 2-3 tone gradients (cel-shaded)
- Big expressive eyes — round pupils, white sclera, clear iris
- Mouth closed neutral (lips visible — animator will overlay)
- Symmetrical face, looking STRAIGHT AT CAMERA (0° head/body turn)

CLOTHING (use real reference)
- Wearing iconic outfit (suit, sweater, jersey — whatever fits the person)
- Shoes visible, pants visible
- Optional accessories: watch, glasses, club badge

CHARACTER POSE FOR ANIMATION
- Standing straight, neutral pose
- Both arms slightly forward, hanging at sides (NOT in pockets)
- Legs straight, slight stance
- Head straight, no tilt
- Background: PLAIN SOFT COLOR (not white, not scene) — easy to composite

QUALITY
- 1024x1024 sharp resolution
- Confident clean linework
- Saturated tasteful colors
- Soft drop shadow under feet

ABSOLUTELY NO:
- Text, watermarks, signatures, logos
- Multiple characters or extra people
- Side-profile / 3/4 view (must be FRONTAL)
- Photo-realistic style (CARTOON only)
- Open/screaming mouth (closed/neutral)
- Hand gestures, objects, props in hands
- Bust/portrait only (MUST BE FULL BODY)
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
