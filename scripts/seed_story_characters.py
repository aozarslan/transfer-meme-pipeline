"""Hikaye şablonu için ek karakterler.

- Dursun Özbek (Galatasaray güncel başkan)
- Bernardo Silva (Portekizli yıldız oyuncu)
- Arap Yatırımcı (Suudi temsilcisi)
- Generic Menejer (oyuncu menejeri)

Idempotent — varsa atlanır.
"""
from __future__ import annotations

from sqlalchemy import select

from shared.db.base import session_scope
from shared.db.models import Character, Club
from shared.utils.logging import get_logger

log = get_logger(__name__)


def seed() -> None:
    with session_scope() as s:
        # Galatasaray bulunmalı
        gs = s.scalar(select(Club).where(Club.name == "Galatasaray"))

        existing = {c.name for c in s.scalars(select(Character)).all()}

        items = [
            # Galatasaray güncel başkan
            {
                "name": "Dursun Özbek",
                "club_id": gs.id if gs else None,
                "role": "Galatasaray güncel başkan, iş insanı",
                "personality": "Sakin, ölçülü, kurumsal ama köşeli espriler atan",
                "catchphrases": ["İstinye Park'tan...", "Biz şampiyonuz", "Aziz Bey..."],
                "visual_features": "Beyaz saçlı, gözlüklü, sarı-kırmızı kravat, takım elbise",
            },
            # Bernardo Silva — Manchester City Portekizli yıldız
            {
                "name": "Bernardo Silva",
                "club_id": None,  # serbest karakter
                "role": "Portekizli yıldız orta saha, Manchester City",
                "personality": "Türkiye'yi tanımayan, parayı seven, espri anlayan yabancı",
                "catchphrases": [
                    "What Turkey?",
                    "Manchester é melhor",
                    "Money first",
                ],
                "visual_features": "Esmer, sakallı, Portekizli, City forması veya saç tipi 'modern'",
            },
            # Arabistan yatırımcısı
            {
                "name": "Şeyh Al-Mansour",
                "club_id": None,
                "role": "Suudi yatırımcı, Al-Hilal/Al-Nassr scout",
                "personality": "Sakin, gülümseyen, parayla konuşan",
                "catchphrases": [
                    "Naqdan, habibi",  # Arapça: nakit, dostum
                    "Petrol var, sorun yok",
                    "25 milyon az mı?",
                ],
                "visual_features": "Geleneksel beyaz dishdasha (thobe), kefiye, sakallı, parmak yüzükleri",
            },
            # Menejer (futbol oyuncu menejeri)
            {
                "name": "Jorge Mendes",
                "club_id": None,
                "role": "Süper menejer (Gestifute), Cristiano-Mourinho-Bernardo'nun adamı",
                "personality": "Hızlı konuşan, deal kapatan, telefondan inmeyen",
                "catchphrases": [
                    "I'll make it happen",
                    "The number is...",
                    "Trust me on this one",
                ],
                "visual_features": "Takım elbise, kıvırcık saç, telefonu kulağında, takım elbiseli",
            },
        ]

        added = 0
        for item in items:
            if item["name"] in existing:
                log.info(f"[dim]✓ {item['name']} zaten var[/]")
                continue
            c = Character(**item)
            s.add(c)
            log.info(f"[green]+ {item['name']} eklendi[/]")
            added += 1

        log.info(f"[bold green]Bitti.[/] {added} yeni karakter")


if __name__ == "__main__":
    seed()
