"""Kulüpler, karakterler ve haber kaynaklarını DB'ye yükler.

Veri data/characters.yaml ve data/sources.yaml dosyalarından okunur.
"""
from pathlib import Path

import yaml
from sqlalchemy import select

from shared.config import DATA_DIR
from shared.db.base import session_scope
from shared.db.models import Character, Club, Source, SourceType
from shared.utils.logging import get_logger

log = get_logger(__name__)

CHARACTERS_FILE = DATA_DIR.parent / "data" / "characters.yaml"
SOURCES_FILE = DATA_DIR.parent / "data" / "sources.yaml"


def seed_clubs_and_characters(path: Path = CHARACTERS_FILE) -> None:
    if not path.exists():
        log.warning(f"characters.yaml bulunamadı: {path}")
        return

    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    with session_scope() as s:
        for club_data in data.get("clubs", []):
            club = s.scalar(select(Club).where(Club.name == club_data["name"]))
            if not club:
                club = Club(
                    name=club_data["name"],
                    aliases=club_data.get("aliases", []),
                    color_primary=club_data.get("color_primary"),
                    color_secondary=club_data.get("color_secondary"),
                    background_pattern=club_data.get("background_pattern"),
                    music_theme=club_data.get("music_theme"),
                    visual_style_notes=club_data.get("visual_style_notes"),
                )
                s.add(club)
                s.flush()
                log.info(f"[green]+[/] Kulüp eklendi: {club.name}")
            else:
                # Mevcut kulübü tema alanlarıyla güncelle (idempotent)
                club.aliases = club_data.get("aliases", club.aliases)
                club.color_primary = club_data.get("color_primary", club.color_primary)
                club.color_secondary = club_data.get("color_secondary", club.color_secondary)
                club.background_pattern = club_data.get("background_pattern", club.background_pattern)
                club.music_theme = club_data.get("music_theme", club.music_theme)
                club.visual_style_notes = club_data.get("visual_style_notes", club.visual_style_notes)

            for char_data in club_data.get("characters", []):
                existing = s.scalar(
                    select(Character).where(
                        Character.name == char_data["name"], Character.club_id == club.id
                    )
                )
                if existing:
                    # Görsel ve kişilik alanlarını güncelle (idempotent re-seed)
                    existing.role = char_data.get("role", existing.role)
                    existing.personality = char_data.get("personality", existing.personality)
                    existing.catchphrases = char_data.get("catchphrases", existing.catchphrases)
                    existing.visual_features = char_data.get("visual_features", existing.visual_features)
                    continue
                char = Character(
                    club_id=club.id,
                    name=char_data["name"],
                    role=char_data.get("role"),
                    personality=char_data.get("personality"),
                    catchphrases=char_data.get("catchphrases", []),
                    visual_features=char_data.get("visual_features"),
                )
                s.add(char)
                log.info(f"  [cyan]+[/] {char.name} ({club.name})")


def seed_sources(path: Path = SOURCES_FILE) -> None:
    if not path.exists():
        log.warning(f"sources.yaml bulunamadı: {path}")
        return

    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    with session_scope() as s:
        for src in data.get("rss", []):
            existing = s.scalar(select(Source).where(Source.name == src["name"]))
            if existing:
                continue
            s.add(Source(name=src["name"], type=SourceType.RSS, url=src["url"]))
            log.info(f"[green]+ RSS[/] {src['name']}")

        for src in data.get("twitter", []):
            existing = s.scalar(select(Source).where(Source.name == src["name"]))
            if existing:
                continue
            s.add(
                Source(
                    name=src["name"],
                    type=SourceType.TWITTER,
                    url=f"https://twitter.com/{src['handle']}",
                    handle=src["handle"],
                )
            )
            log.info(f"[green]+ Twitter[/] @{src['handle']} ({src['name']})")

        for src in data.get("html", []):
            existing = s.scalar(select(Source).where(Source.name == src["name"]))
            if existing:
                continue
            s.add(Source(name=src["name"], type=SourceType.HTML, url=src["url"]))
            log.info(f"[green]+ HTML[/] {src['name']}")


def seed_all() -> None:
    log.info("[bold]Kulüpler ve karakterler yükleniyor…[/]")
    seed_clubs_and_characters()
    log.info("[bold]Kaynaklar yükleniyor…[/]")
    seed_sources()
    log.info("[bold green]Seed tamamlandı.[/]")
