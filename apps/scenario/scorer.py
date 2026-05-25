"""Haber → viral skor (0-10) hesaplayıcı.

LLM'e haberin transfer olduğu mu + viral potansiyeli sorulur.
Düşük skorlu haberler senaryo üretimine girmez (zaman/maliyet tasarrufu).
"""
from __future__ import annotations

import json
from dataclasses import dataclass

from sqlalchemy.orm import Session

from apps.scenario.llm import get_provider
from shared.db.models import News, NewsStatus
from shared.utils.logging import get_logger

log = get_logger(__name__)

SCORING_SYSTEM_PROMPT = """\
Sen Türk futbolu içerik üretim uzmanısın. Verilen haberin transfer/futbol meme
içeriği için viral potansiyelini değerlendiriyorsun.

Skala 0-10:
  0-3 → düşük: jenerik istatistik, idari haber, ilgisiz, yabancı lig
  4-5 → orta: bir kulübün maçtan haberi, sakatlık, basit haber
  6-7 → yüksek: somut transfer söylentisi, oyuncu açıklaması, kavga
  8-10 → çok yüksek: kesin transfer, büyük yıldız, drama, "here we go", iç saha krizi

KRİTERLER:
- Transfer haberi mi? (öncelikli; değilse 0-3 puan)
- Büyük kulüp mü? (FB/GS/BJK/TS = +1)
- Tanınmış oyuncu mu? (uluslararası yıldız = +2)
- Drama/Çekişme/Kavga var mı? (+1-2)
- Türk taraftarının ilgisini çeker mi? (genel)

JSON döner:
{
  "is_transfer": true/false,
  "viral_score": 0-10 integer,
  "reasoning": "kısa açıklama (1-2 cümle, neden bu skor)",
  "detected_clubs": ["Fenerbahçe", ...] (haberle ilgili kulüpler)
}

ÖRNEKLER:
"Mohamed Salah Galatasaray'a geliyor!" → {"viral_score": 9, ...}
"Galatasaray U19 takımı maçı kazandı" → {"viral_score": 2, ...}
"Burak Yılmaz Beşiktaş'a dönüyor iddiası" → {"viral_score": 7, ...}
"""


@dataclass
class ScoreResult:
    is_transfer: bool
    viral_score: float
    reasoning: str
    detected_clubs: list[str]


def score_news(news: News, *, provider_name: str = "openai") -> ScoreResult:
    """Bir haberi puanla — LLM tek atış."""
    provider = get_provider(provider_name)
    content = (news.content or "")[:800]
    user_prompt = f"BAŞLIK: {news.title}\n\nİÇERİK: {content or '(boş)'}"

    # Faster + cheaper model for scoring — gpt-4o-mini kullan
    from shared.config import settings
    response = provider.complete_json(
        SCORING_SYSTEM_PROMPT, user_prompt,
        model=settings.openai_model_fallback,  # gpt-4o-mini default
        temperature=0.2,
    )

    try:
        parsed = json.loads(response.content)
    except json.JSONDecodeError:
        log.warning(f"[yellow]Skor parse edilemedi: {news.id}[/]")
        return ScoreResult(False, 0.0, "parse hatası", [])

    return ScoreResult(
        is_transfer=bool(parsed.get("is_transfer", False)),
        viral_score=float(parsed.get("viral_score", 0)),
        reasoning=str(parsed.get("reasoning", "")),
        detected_clubs=list(parsed.get("detected_clubs", [])),
    )


def score_news_and_save(news: News, session: Session, *, provider_name: str = "openai") -> News:
    """Skoru hesapla ve News kaydına yaz."""
    result = score_news(news, provider_name=provider_name)
    news.is_transfer = result.is_transfer
    news.viral_score = result.viral_score
    news.detected_clubs = result.detected_clubs
    news.summary = result.reasoning
    news.status = NewsStatus.SCORED if result.is_transfer else NewsStatus.IGNORED
    session.flush()
    log.info(
        f"[cyan]Skor[/] #{news.id} → {result.viral_score:.0f}/10 "
        f"({'transfer' if result.is_transfer else 'değil'}): {news.title[:60]!r}"
    )
    return news
