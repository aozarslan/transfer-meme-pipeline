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


def pick_characters(
    clubs: list[Club],
    max_per_club: int = 3,
    session: Session | None = None,
    include_legends: bool = True,
) -> list[Character]:
    """Eşleşen kulüplerin karakterlerinden örnekle.

    Öncelik: önce GÜNCEL aktif karakterler (Mourinho, Buruk, Solskjaer, Saran),
    sonra opsiyonel olarak efsane karakterler (Hagi, Fatih Terim — mizah malzemesi).
    Vefat etmiş 'eski' karakterler default'ta dahil edilmez.
    """
    characters: list[Character] = []
    for club in clubs:
        # Önce aktif (is_active=True) karakterleri al
        active = [c for c in club.characters if c.enabled and c.is_active]
        # Sonra efsaneler (eğer include_legends)
        legends = (
            [c for c in club.characters if c.enabled and not c.is_active and c.era == "efsane"]
            if include_legends else []
        )

        picked = active[:max_per_club]
        # Kalan slotları efsanelerle doldur (mizah malzemesi)
        remaining = max(0, max_per_club - len(picked))
        if remaining and legends:
            picked.extend(legends[:remaining])

        characters.extend(picked)
    return characters


def match_characters_by_name(text: str, session: Session) -> list[Character]:
    """Haberde adı geçen karakterleri bul (kulüpten bağımsız).

    Bernardo Silva, Jorge Mendes, Şeyh Al-Mansour gibi bağımsız karakterler
    bu yolla cast'a girer.
    """
    normalized = _normalize(text)
    matched: list[Character] = []

    all_chars = session.scalars(select(Character)).all()
    for ch in all_chars:
        # Tam ad veya soyad geçiyor mu?
        name_norm = _normalize(ch.name)
        if name_norm in normalized:
            matched.append(ch)
            continue
        # Sadece soyad da kabul (Bernardo Silva → "silva", Al-Mansour → "mansour")
        parts = ch.name.split()
        if len(parts) >= 2:
            last = _normalize(parts[-1])
            if len(last) > 3 and last in normalized:
                matched.append(ch)
    return matched


def match_cast(text: str, session: Session) -> CastMatch:
    clubs = match_clubs(text, session)
    characters = pick_characters(clubs, session=session)

    # Bağımsız karakter eşleşmesi (Bernardo Silva, menejer, Arap yatırımcı vs.)
    by_name = match_characters_by_name(text, session)
    seen_ids = {c.id for c in characters}
    for ch in by_name:
        if ch.id not in seen_ids:
            characters.append(ch)
            seen_ids.add(ch.id)

    return CastMatch(clubs=clubs, characters=characters)
