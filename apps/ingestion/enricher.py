"""Haber zenginleştirme — LLM ile özet + key entities + olay tipi.

Skoring'in yanı sıra haberi semantic olarak işle:
  - summary_short: 1-2 cümle Türkçe özet
  - key_persons:   ["Bernardo Silva", "Aziz Yıldırım", ...]
  - main_player:   transferi olan oyuncu (varsa)
  - event_type:    "transfer-rumor" | "transfer-confirmed" | "ayrilik" | "sakatlik" | ...
  - urgency:       0-10 (kaç saatte mizaha dönüşmeli)

Tek tek veya batch çağırılabilir.
"""
from __future__ import annotations

import json

from sqlalchemy.orm import Session

from apps.scenario.llm import get_provider
from shared.config import settings
from shared.db.models import News
from shared.utils.logging import get_logger

log = get_logger(__name__)


SYSTEM_PROMPT = """\
Sen bir Türk futbol haber editörüsün. Verilen ham haber metnini analiz et ve
SADECE şu JSON formatında dön:

{
  "summary_short": "1-2 cümlelik Türkçe özet (max 200 karakter)",
  "key_persons": ["isim1", "isim2"],
  "main_player": "transfer eden/edilen oyuncu adı veya null",
  "from_club": "geldiği kulüp adı veya null",
  "to_club": "gideceği kulüp adı veya null",
  "event_type": "transfer-rumor|transfer-confirmed|ayrilik|sakatlik|teknik-direktor|skandal|aciklama|maric-onyizleme",
  "urgency": 0-10,
  "is_evergreen": true/false
}

Kurallar:
- key_persons: maximum 5 isim (en önemli kişiler)
- main_player: sadece "OYUNCU bir kulübe gitti/gidiyor" ise dolu, başkan/hoca için boş
- is_evergreen: bu haber 2 hafta sonra hala konuşulabilir mi (klasik mı yoksa anlık mı)
- urgency 10 = anında video; 5 = bugün; 1 = haftaya bakılır
"""


def enrich_news(news: News, session: Session, *, provider_name: str = "openai") -> dict:
    """Haberi LLM'le zenginleştir ve News objesine yaz.

    Returns:
        enrichment dict (JSON parse edilmiş).
    """
    if not settings.has_openai:
        raise RuntimeError("OPENAI_API_KEY ayarlı değil")

    content = (news.content or "")[:1500]
    user = f"BAŞLIK: {news.title}\n\nİÇERİK: {content}"

    log.info(f"[cyan]Enrich[/] #{news.id} {news.title[:50]}…")

    provider = get_provider(provider_name)
    response = provider.complete_json(
        SYSTEM_PROMPT,
        user,
        # Skoring zaten yapılıyor — daha hafif model
        model=settings.openai_model_fallback or "gpt-4o-mini",
        temperature=0.3,
    )

    try:
        parsed = json.loads(response.content)
    except json.JSONDecodeError:
        log.warning(f"[yellow]Parse hatası: {response.content[:200]}[/]")
        return {}

    # News objesine yaz
    news.summary = parsed.get("summary_short") or news.summary
    # Yeni alanları JSON formatında ek bir yere koymak yerine
    # detected_players'a main_player'ı ekle (geriye uyumlu)
    if parsed.get("main_player"):
        existing = news.detected_players or []
        if parsed["main_player"] not in existing:
            existing.append(parsed["main_player"])
        news.detected_players = existing

    log.info(
        f"  → main_player={parsed.get('main_player')} "
        f"event={parsed.get('event_type')} urgency={parsed.get('urgency')}"
    )
    return parsed


def enrich_pending(session: Session, *, limit: int = 30) -> dict:
    """Henüz özet'i olmayan haberleri toplu zenginleştir."""
    from sqlalchemy import select
    rows = session.scalars(
        select(News).where(News.summary.is_(None)).limit(limit)
    ).all()

    log.info(f"[bold]Zenginleştirilecek haber:[/] {len(rows)}")
    success = 0
    errors = []
    for n in rows:
        try:
            enrich_news(n, session)
            success += 1
        except Exception as exc:
            errors.append(f"#{n.id}: {str(exc)[:80]}")
            log.warning(f"Hata #{n.id}: {exc}")

    return {"processed": len(rows), "success": success, "errors": errors}
