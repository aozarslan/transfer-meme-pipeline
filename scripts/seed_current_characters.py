"""2026 sezonu güncel teknik direktörleri ve önemli figürleri ekle.

Notlar:
- Mevcut DB veya güncel kadroya göre güncellenebilir.
- Idempotent — varsa atlanır.
"""
from __future__ import annotations

from sqlalchemy import select

from shared.db.base import session_scope
from shared.db.models import Character, Club
from shared.utils.logging import get_logger

log = get_logger(__name__)


CURRENT = [
    # Fenerbahçe — güncel
    {
        "name": "José Mourinho",
        "club": "Fenerbahçe",
        "role": "Fenerbahçe teknik direktörü (2024-)",
        "personality": (
            "Portekizli efsane teknik direktör. Mahcup gülümsemeli, "
            "ironi yüklü, basın-savaşı uzmanı. Türkçeye 'doğru bilgi' "
            "kalıbını öğrendi. Hakemlere kıvrak laflar atar."
        ),
        "catchphrases": [
            "Doğru bilgi.",
            "Ben Special One'ım, kompliman değil.",
            "Bu maçtan sonra UEFA'ya gideceğim.",
            "Beni rahat bırakın, ben hakemim mi?",
        ],
        "visual_features": (
            "Gri saçlı, sürekli ciddi yüz, FB takım elbisesi veya antrenman üst, "
            "Portekizli aksanlı Türkçe. 60'lı yaşlar."
        ),
        "language_hint": "tr",  # Türkçe konuşuyor artık (mahalleli)
        "is_active": True,
        "era": "guncel",
    },
    # Fenerbahçe yönetim
    {
        "name": "Sadettin Saran",
        "club": "Fenerbahçe",
        "role": "Fenerbahçe başkan adayı / iş insanı",
        "personality": (
            "Beyaz saçlı, gözlüklü, yatırımcı. Sakin, kurumsal ama "
            "sosyal medyada açık. 'Bilanço başkanı' olarak tanınıyor."
        ),
        "catchphrases": [
            "Bilançoyu konuşalım.",
            "Saydam yönetim diyoruz.",
            "Aziz Bey'in ekolünden gelmiyorum.",
        ],
        "visual_features": "Beyaz saçlı, takım elbiseli, gözlüklü, 60'lı yaşlar",
        "is_active": True,
        "era": "guncel",
    },
    # Galatasaray — güncel
    {
        "name": "Okan Buruk",
        "club": "Galatasaray",
        "role": "Galatasaray teknik direktörü (2022-), 2 üst üste şampiyon",
        "personality": (
            "Sakin, ölçülü, az konuşan teknik direktör. "
            "Saha içi tepkisiz, basında 'kazanmaya devam' tavrı. "
            "Sade ama disiplinli."
        ),
        "catchphrases": [
            "Önümüzdeki maça odaklanıyoruz.",
            "Şampiyonluk yolundayız.",
            "Oyuncularıma güveniyorum.",
        ],
        "visual_features": "Eski oyuncu vücudu, sakin yüz, GS antrenman üst, 50'li yaşlar",
        "is_active": True,
        "era": "guncel",
    },
    # Beşiktaş — güncel
    {
        "name": "Ole Gunnar Solskjaer",
        "club": "Beşiktaş",
        "role": "Beşiktaş teknik direktörü (2024-)",
        "personality": (
            "Norveçli sakin teknik direktör. United efsanesi olmak hala "
            "ona ağır geliyor. Türk taraftar baskısına şaşırmış."
        ),
        "catchphrases": [
            "We need to be patient.",
            "Beşiktaş is a big club.",
            "I came from Manchester, this is different.",
        ],
        "visual_features": "Sarışın, fit, BJK antrenman üst, Norveçli aksanı, 50'li yaşlar",
        "language_hint": "en",
        "is_active": True,
        "era": "guncel",
    },
    # Beşiktaş başkan
    {
        "name": "Hasan Arat",
        "club": "Beşiktaş",
        "role": "Beşiktaş başkanı (2024-)",
        "personality": (
            "Cesur, çıkışçı, kameralarda saldırgan. Camia adamı, "
            "sokağın dilini iyi konuşur ama yönetim dünyasında sert."
        ),
        "catchphrases": [
            "Vereceğiz, alacağız.",
            "Camianın kararıdır.",
            "Bu sezon kimseye fırsat yok.",
        ],
        "visual_features": "Kel/seyrek saçlı, fit, siyah-beyaz takım elbise, 60'lı yaşlar",
        "is_active": True,
        "era": "guncel",
    },
    # Trabzonspor — güncel
    {
        "name": "Şenol Güneş (Trabzon dönüşü)",
        "club": "Trabzonspor",
        "role": "Trabzonspor teknik direktörü (2024 dönüşü)",
        "personality": (
            "Baba figürü, yaşlı, ağır konuşan. Karadeniz şivesi. "
            "Felsefi cümleler ve ders verici. 'Yavaş yavaş gençler' diyen abi."
        ),
        "catchphrases": [
            "Yavaş yavaş gençler.",
            "Sabırlı olun.",
            "Trabzon'da her şey olur.",
        ],
        "visual_features": "Yaşlı, gri-beyaz saç, ciddi yüz, Trabzon eşofman, 70'li yaşlar",
        "is_active": True,
        "era": "guncel",
    },
    # Milli takım — Montella
    {
        "name": "Vincenzo Montella",
        "club": None,  # Milli takım — bağımsız
        "role": "A Milli Takım teknik direktörü, İtalyan eski golcü",
        "personality": (
            "İtalyan, sakin, esprili, basında rahat. Türkçe öğreniyor. "
            "Romantik futbol seven, savunmadan çok hücum."
        ),
        "catchphrases": [
            "Bella Italia... no, bella Türkiye!",
            "Forza, ragazzi!",
            "Türk futbolu çok hızlı.",
        ],
        "visual_features": "İtalyan, esmer, parlak gözler, A Milli üst, 50'li yaşlar",
        "language_hint": "it",
        "is_active": True,
        "era": "guncel",
    },
]


def seed() -> None:
    with session_scope() as s:
        clubs = {c.name: c for c in s.scalars(select(Club)).all()}
        existing = {c.name for c in s.scalars(select(Character)).all()}

        added = 0
        for item in CURRENT:
            if item["name"] in existing:
                log.info(f"[dim]✓ {item['name']} zaten var[/]")
                continue
            club_name = item.pop("club", None)
            language_hint = item.pop("language_hint", None)  # voice_profiles için ipucu
            club = clubs.get(club_name) if club_name else None
            c = Character(
                club_id=club.id if club else None,
                **{k: v for k, v in item.items() if k in {
                    "name", "role", "personality", "catchphrases",
                    "visual_features", "is_active", "era",
                }},
            )
            s.add(c)
            log.info(f"[green]+ {item['name']} eklendi ({club.name if club else '—'})[/]")
            added += 1

        log.info(f"[bold green]✓ Bitti.[/] {added} yeni karakter")


if __name__ == "__main__":
    seed()
