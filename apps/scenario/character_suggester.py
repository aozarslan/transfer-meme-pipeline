"""Karakter önerisi — son haberlerden DB'de olmayan sık geçen isimleri tespit eder.

LLM ile haber metni → named entities → karakterler havuzunda yoksa öner.
"""
from __future__ import annotations

import json
import re
from datetime import datetime, timedelta

from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from apps.scenario.llm import get_provider
from shared.config import settings
from shared.db.models import Character, News
from shared.utils.logging import get_logger

log = get_logger(__name__)


SYSTEM = """\
Sen Türk futbol haber analisti. Verilen haber başlıklarından İSİM tespit et:
- Oyuncu, hoca, başkan, yönetici, yatırımcı isimleri
- Sadece kişi ismi (kulüp ismi değil, ülke değil)
- 2-4 kelimelik isimler (Mehmet Yılmaz, Bernardo Silva, José Mourinho)

JSON formatında dön:
{
  "persons": ["isim1", "isim2", ...]
}

Notlar:
- Sadece haberlerde GERÇEKTEN GEÇEN isimleri yaz, hayal kurma
- "Aziz", "Mehmet" gibi tek-kelime isimleri AT (belirsiz)
- "FC Twente", "AS Roma" gibi kulüpleri AT
"""


def extract_persons_from_news(news_items: list[News], *, max_titles: int = 80) -> list[str]:
    """Haber başlıklarından LLM ile kişi isimleri çıkar."""
    if not settings.has_openai:
        raise RuntimeError("OPENAI_API_KEY yok")

    titles = []
    for n in news_items[:max_titles]:
        title = n.title or ""
        if title.strip():
            titles.append(f"- {title.strip()}")
    if not titles:
        return []

    user = "BAŞLIKLAR:\n" + "\n".join(titles)

    provider = get_provider("openai")
    response = provider.complete_json(
        SYSTEM,
        user,
        model=settings.openai_model_fallback or "gpt-4o-mini",
        temperature=0.2,
    )

    try:
        parsed = json.loads(response.content)
        return parsed.get("persons", [])
    except json.JSONDecodeError:
        log.warning(f"Parse hatası: {response.content[:200]}")
        return []


def suggest_missing_characters(session: Session, *, days: int = 14) -> dict:
    """Son N günde haberlerde geçen isimlerden DB'de olmayan + sık geçenleri öner."""
    cutoff = datetime.utcnow() - timedelta(days=days)
    news_items = session.scalars(
        select(News)
        .where(News.fetched_at >= cutoff)
        .order_by(desc(News.fetched_at))
        .limit(100)
    ).all()

    log.info(f"[bold]{len(news_items)} haber taranıyor...[/]")
    persons = extract_persons_from_news(news_items)
    log.info(f"  → {len(persons)} aday isim")

    # DB'deki karakter isimlerini topla
    db_names = {c.name.lower() for c in session.scalars(select(Character)).all()}
    # Soyadlar da dahil
    for c in session.scalars(select(Character)).all():
        parts = c.name.split()
        for p in parts:
            if len(p) > 3:
                db_names.add(p.lower())

    # Adayları sıkla — kaç kez geçtiği
    title_text = "\n".join(n.title or "" for n in news_items).lower()
    counts: dict[str, int] = {}
    for name in persons:
        nl = name.lower()
        if nl in db_names:
            continue
        # Soyad eşleşmesi (yüzeysel — daha güvenilir için skip eden)
        parts = name.split()
        if len(parts) >= 2 and any(p.lower() in db_names for p in parts if len(p) > 3):
            continue
        # Haber metninde kaç kez geçiyor?
        try:
            cnt = title_text.count(nl)
            if cnt >= 1:
                counts[name] = cnt
        except Exception:
            pass

    sorted_names = sorted(counts.items(), key=lambda x: -x[1])

    return {
        "total_scanned_news": len(news_items),
        "total_persons_extracted": len(persons),
        "suggestions": [
            {"name": name, "mentions": cnt}
            for name, cnt in sorted_names
            if cnt >= 2
        ][:20],
    }
