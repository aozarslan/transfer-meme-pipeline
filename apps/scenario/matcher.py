"""Haber → Kulüp → Karakter eşleştirici.

Yaklaşım:
  1. Önce string match: kulüp adı ve takma adları (aliases) haber metninde geçiyor mu?
  2. Eşleşen her kulüp için karakterler listesi.
  3. Hiç kulüp eşleşmezse free_agents (Rıdvan Dilmen vb.) kullanılır.

İleride LLM ile semantic match eklenebilir (oyuncu isminden kulüp çıkarma vs.)
"""
from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.orm import Session

from shared.db.models import Character, Club


@dataclass
class CastMatch:
    """Bir habere atanmış kulüp + karakter takımı."""
    clubs: list[Club]
    characters: list[Character]


def _normalize(text: str) -> str:
    """Türkçe büyük/küçük harf duyarsız karşılaştırma için."""
    return text.lower().replace("i̇", "i").replace("İ", "i").replace("I", "ı")


def match_clubs(text: str, session: Session) -> list[Club]:
    """Metinde geçen kulüpleri bul."""
    normalized = _normalize(text)
    matched: list[Club] = []

    clubs = session.scalars(select(Club)).all()
    for club in clubs:
        names_to_check = [club.name] + (club.aliases or [])
        for name in names_to_check:
            if _normalize(name) in normalized:
                matched.append(club)
                break
    return matched


def pick_characters(clubs: list[Club], max_per_club: int = 2, session: Session | None = None) -> list[Character]:
    """Eşleşen kulüplerin karakterlerinden örnekle.

    Şimdilik: her kulüpten ilk `max_per_club` enabled karakter.
    İleride: kulüp+template kombinasyonuna göre daha akıllı seçim (örn. Aziz
    Yıldırım "BREAKING_NEWS" şablonu için daha uygun).
    """
    characters: list[Character] = []
    for club in clubs:
        club_chars = [c for c in club.characters if c.enabled][:max_per_club]
        characters.extend(club_chars)
    return characters


def match_cast(text: str, session: Session) -> CastMatch:
    clubs = match_clubs(text, session)
    characters = pick_characters(clubs, session=session)
    return CastMatch(clubs=clubs, characters=characters)
