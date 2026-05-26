"""Karakter konuşma memory — son N senaryoda söylediklerini tekrar ettirmemek için.

Senaryo üretirken her karakter için geçmişten replikleri çek, prompt'a
"Bu replikleri TEKRAR ETME" diye ekle. Daha çeşitli içerik.

İyileştirme (2026-05): son 14 gün filtre + tarih-ağırlıklı sıralama (yenisini ön plana al).
"""
from __future__ import annotations

from datetime import datetime, timedelta

from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from shared.db.models import Scenario


def get_character_recent_dialogs(
    character_name: str,
    session: Session,
    limit: int = 5,
    *,
    lookback_days: int = 14,
) -> list[str]:
    """Son N senaryoda bu karakterin söylediği replikleri toplar.

    Args:
        lookback_days: Sadece bu kadar geriye git. 2 hafta önceki replikleri
            tekrar edebilir — taze çıktı için yakın geçmişe odak.
    """
    cutoff = datetime.utcnow() - timedelta(days=lookback_days)
    recent = session.scalars(
        select(Scenario)
        .where(Scenario.created_at >= cutoff)
        .order_by(desc(Scenario.created_at))
        .limit(limit * 3)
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

    # Son N tanesini al — duplikatları temizle (aynı diyalog 2 kez geçebilir)
    seen = set()
    unique = []
    for d in dialogs:
        key = d[:60].lower()
        if key in seen:
            continue
        seen.add(key)
        unique.append(d)
        if len(unique) >= limit * 2:
            break
    return unique


def build_memory_block(
    character_names: list[str],
    session: Session,
    per_char_limit: int = 3,
    *,
    lookback_days: int = 14,
) -> str:
    """Birden fazla karakter için memory bloku oluştur (prompt'a eklenir).

    Args:
        lookback_days: Yakın geçmiş penceresi. Default 14 gün.
    """
    blocks = []
    for name in character_names:
        recent = get_character_recent_dialogs(
            name, session, limit=per_char_limit, lookback_days=lookback_days
        )
        if recent:
            lines = "\n".join(f'  - "{d[:120]}"' for d in recent[:per_char_limit])
            blocks.append(f"{name} GEÇMİŞ REPLİKLER (BUNLARI TEKRAR ETME):\n{lines}")
    if not blocks:
        return ""
    return (
        f"\n\n📚 KARAKTER MEMORY (son {lookback_days} gün):\n"
        + "\n\n".join(blocks)
        + "\n\nYukarıdaki replikleri TEKRAR ETME. Aynı catchphrase'leri kullanabilirsin ama "
        "tam aynı cümleyi/yapıyı kurma. Çeşitlilik şart."
    )


def get_recent_similar_titles(session: Session, *, lookback_days: int = 7, limit: int = 30) -> list[str]:
    """Son N gün senaryo başlıklarını getir (çeşitlilik için)."""
    cutoff = datetime.utcnow() - timedelta(days=lookback_days)
    rows = session.scalars(
        select(Scenario.title)
        .where(Scenario.created_at >= cutoff)
        .order_by(desc(Scenario.created_at))
        .limit(limit)
    ).all()
    return list(rows)
