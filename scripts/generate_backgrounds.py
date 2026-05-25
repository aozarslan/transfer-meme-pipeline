"""Kulüp arka fon SVG'lerini DB'deki renk/desen verisinden üret.

Üretilen dosyalar `data/visual/backgrounds/<club_slug>_<pattern>.svg`.
Remotion templates bu dosyaları doğrudan kullanabilir.

Çalıştır:
    python -m scripts.generate_backgrounds
"""
from __future__ import annotations

from pathlib import Path

from sqlalchemy import select

from shared.db.base import session_scope
from shared.db.models import Club
from shared.utils.logging import get_logger

log = get_logger(__name__)

WIDTH, HEIGHT = 1080, 1920  # 9:16 mobile

OUTPUT_DIR = Path(__file__).resolve().parent.parent / "data" / "visual" / "backgrounds"


def slug(name: str) -> str:
    return (
        name.lower()
        .replace("ç", "c").replace("ğ", "g").replace("ı", "i")
        .replace("ö", "o").replace("ş", "s").replace("ü", "u")
        .replace(" ", "_")
    )


def render_stripes_vertical(
    name: str, primary: str, secondary: str, stripes: int = 10
) -> str:
    """Dikey çubuklu SVG. İlk çubuk primary, ikinci secondary, alternatif."""
    stripe_w = WIDTH / stripes
    rects = []
    for i in range(stripes):
        color = primary if i % 2 == 0 else secondary
        rects.append(
            f'  <rect x="{i * stripe_w:.2f}" y="0" '
            f'width="{stripe_w:.2f}" height="{HEIGHT}" fill="{color}" />'
        )
    body = "\n".join(rects)
    # Hafif vinyet (dramatik atmosfer)
    vignette = f"""
  <radialGradient id="vignette" cx="50%" cy="50%" r="75%">
    <stop offset="50%" stop-color="black" stop-opacity="0" />
    <stop offset="100%" stop-color="black" stop-opacity="0.45" />
  </radialGradient>
  <rect width="{WIDTH}" height="{HEIGHT}" fill="url(#vignette)" />"""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" '
        f'viewBox="0 0 {WIDTH} {HEIGHT}" '
        f'width="{WIDTH}" height="{HEIGHT}">\n'
        f'  <title>{name} background</title>\n'
        f"{body}\n"
        f"{vignette}\n"
        f"</svg>\n"
    )


def render_stripes_diagonal(
    name: str, primary: str, secondary: str, stripes: int = 14
) -> str:
    # 30° eğimli çubuklar - rect'lerin döndürülmesi yerine pattern kullan
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" '
        f'viewBox="0 0 {WIDTH} {HEIGHT}" '
        f'width="{WIDTH}" height="{HEIGHT}">\n'
        f'  <title>{name} diagonal</title>\n'
        f'  <defs>\n'
        f'    <pattern id="diag" patternUnits="userSpaceOnUse" '
        f'width="200" height="200" patternTransform="rotate(30)">\n'
        f'      <rect width="100" height="200" fill="{primary}"/>\n'
        f'      <rect x="100" width="100" height="200" fill="{secondary}"/>\n'
        f'    </pattern>\n'
        f'  </defs>\n'
        f'  <rect width="{WIDTH}" height="{HEIGHT}" fill="url(#diag)" />\n'
        f"</svg>\n"
    )


def render_solid(name: str, primary: str, secondary: str) -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" '
        f'viewBox="0 0 {WIDTH} {HEIGHT}" '
        f'width="{WIDTH}" height="{HEIGHT}">\n'
        f'  <title>{name} solid</title>\n'
        f'  <defs>\n'
        f'    <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">\n'
        f'      <stop offset="0%" stop-color="{primary}"/>\n'
        f'      <stop offset="100%" stop-color="{secondary}"/>\n'
        f'    </linearGradient>\n'
        f'  </defs>\n'
        f'  <rect width="{WIDTH}" height="{HEIGHT}" fill="url(#g)" />\n'
        f"</svg>\n"
    )


RENDERERS = {
    "stripes-vertical": render_stripes_vertical,
    "stripes-diagonal": render_stripes_diagonal,
    "solid": render_solid,
    "gradient": render_solid,
}


def main() -> None:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    with session_scope() as s:
        clubs = s.scalars(select(Club)).all()
        if not clubs:
            log.warning("Hiç kulüp yok — önce `python -m apps.cli seed` çalıştır.")
            return

        for club in clubs:
            pattern = club.background_pattern or "stripes-vertical"
            renderer = RENDERERS.get(pattern, render_stripes_vertical)
            primary = club.color_primary or "#000000"
            secondary = club.color_secondary or "#FFFFFF"
            svg = renderer(club.name, primary, secondary)
            output_file = OUTPUT_DIR / f"{slug(club.name)}_{pattern}.svg"
            output_file.write_text(svg, encoding="utf-8")
            log.info(
                f"[green]+[/] {output_file.relative_to(OUTPUT_DIR.parent.parent.parent)} "
                f"({primary}/{secondary})"
            )

    log.info(f"[bold green]Bitti.[/] {len(clubs)} arka fon → {OUTPUT_DIR}/")


if __name__ == "__main__":
    main()
