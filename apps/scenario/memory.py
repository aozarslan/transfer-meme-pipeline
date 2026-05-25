"""Karakter konuşma memory — son N senaryoda söylediklerini tekrar ettirmemek için.

Senaryo üretirken her karakter için geçmişten replikleri çek, prompt'a
"Bu replikleri TEKRAR ETME" diye ekle. Daha çeşitli içerik.
"""
from __future__ import annotations

from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from shared.db.models import Scenario


def get_character_recent_dialogs(
    character_name: str,
    session: Session,
    limit: int = 5,
) -> list[str]:
    """Son N senaryoda bu karakterin söylediği replikleri toplar."""
    recent = session.scalars(
        select(Scenario)
        .order_by(desc(Scenario.created_at))
        .limit(limit * 3)  # bir senaryoda bu karakter olmayabilir, fazla çek
    ).all()

    dialogs: list[str] = []
    for sc in recent:
        for scene in sc.scenes or []:
            if scene.get("character") == character_name:
                dialog = scene.get("dialog", "").strip()
                if dialog:
                    dialogs.append(dialog)
        if len(dialogs) >= limit * 2:
            break

    # Son N tanesini al
    return dialogs[:limit * 2]


def build_memory_block(character_names: list[str], session: Session, per_char_limit: int = 3) -> str:
    """Birden fazla karakter için memory bloku oluştur (prompt'a eklenir)."""
    blocks = []
    for name in character_names:
        recent = get_character_recent_dialogs(name, session, limit=per_char_limit)
        if recent:
            lines = "\n".join(f'  - "{d[:120]}"' for d in recent[:per_char_limit])
            blocks.append(f"{name} GEÇMİŞ REPLİKLER (BUNLARI TEKRAR ETME):\n{lines}")
    if not blocks:
        return ""
    return (
        "\n\n📚 KARAKTER MEMORY (önceki senaryolardan):\n"
        + "\n\n".join(blocks)
        + "\n\nYukarıdaki replikleri TEKRAR ETME. Aynı catchphrase'leri kullanabilirsin ama "
        "tam aynı cümleyi/yapıyı kurma. Çeşitlilik şart."
    )
