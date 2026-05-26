"""Embedding-based semantic dedup.

OpenAI text-embedding-3-small ile haber başlığı + kısa içerik embed et.
Cosine similarity ile semantik yakınlık hesapla.

Maliyet: ~$0.02 / 1M token (haber başına çok ucuz, ~$0.00002).
"""
from __future__ import annotations

import math
from typing import Sequence

from openai import OpenAI
from sqlalchemy import select
from sqlalchemy.orm import Session

from shared.config import settings
from shared.db.models import News
from shared.utils.logging import get_logger

log = get_logger(__name__)

EMBEDDING_MODEL = "text-embedding-3-small"
EMBEDDING_DIM = 1536


_client_cache: OpenAI | None = None


def _get_client() -> OpenAI:
    global _client_cache
    if _client_cache is None:
        if not settings.has_openai:
            raise RuntimeError("OPENAI_API_KEY ayarlı değil")
        _client_cache = OpenAI(api_key=settings.openai_api_key)
    return _client_cache


def embed_text(text: str) -> list[float]:
    """Tek text'i embed et."""
    client = _get_client()
    response = client.embeddings.create(
        model=EMBEDDING_MODEL,
        input=text[:8000],  # token limiti güvenliği
    )
    return response.data[0].embedding


def embed_batch(texts: list[str], *, batch_size: int = 50) -> list[list[float]]:
    """Toplu embed (API tek çağrıda 2048 input alır)."""
    client = _get_client()
    results: list[list[float]] = []
    for i in range(0, len(texts), batch_size):
        chunk = [t[:8000] for t in texts[i : i + batch_size]]
        response = client.embeddings.create(
            model=EMBEDDING_MODEL,
            input=chunk,
        )
        results.extend(r.embedding for r in response.data)
    return results


def cosine_similarity(a: Sequence[float], b: Sequence[float]) -> float:
    """İki vektör arasında cosine similarity, 0-1 arası (negatif olabilir ama haberlerde olmaz)."""
    if len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    if na == 0 or nb == 0:
        return 0.0
    return dot / (na * nb)


def embed_news(news: News) -> list[float]:
    """Bir habere embedding ekle (zaten varsa atla)."""
    if news.embedding:
        return news.embedding
    text = f"{news.title}\n\n{(news.content or '')[:1000]}"
    emb = embed_text(text)
    news.embedding = emb
    return emb


def fill_missing_embeddings(session: Session, *, limit: int = 500) -> int:
    """Embedding'i olmayan haberlere ekle (batch'li, ucuz)."""
    rows = session.scalars(
        select(News).where(News.embedding.is_(None)).limit(limit)
    ).all()
    if not rows:
        return 0

    log.info(f"[bold]{len(rows)} haber için embedding üretiliyor...[/]")
    texts = [f"{n.title}\n\n{(n.content or '')[:1000]}" for n in rows]
    try:
        embeddings = embed_batch(texts, batch_size=50)
    except Exception as exc:
        log.error(f"Batch embed başarısız: {exc}")
        raise

    for n, emb in zip(rows, embeddings):
        n.embedding = emb
    log.info(f"[green]✓ {len(rows)} embedding kaydedildi[/]")
    return len(rows)


def find_semantic_duplicates(
    title: str,
    session: Session,
    *,
    threshold: float = 0.90,
    lookback_days: int = 7,
    exclude_id: int | None = None,
) -> tuple[bool, int | None, float]:
    """Verilen başlığa semantik olarak çok yakın haber var mı?

    Returns:
        (is_dup, matched_news_id, similarity)
    """
    from datetime import datetime, timedelta

    try:
        query_emb = embed_text(title)
    except Exception as exc:
        log.warning(f"Embed başarısız (atlandı): {exc}")
        return (False, None, 0.0)

    cutoff = datetime.utcnow() - timedelta(days=lookback_days)
    rows = session.scalars(
        select(News)
        .where(News.fetched_at >= cutoff)
        .where(News.embedding.isnot(None))
    ).all()

    best_sim = 0.0
    best_id: int | None = None
    for n in rows:
        if exclude_id is not None and n.id == exclude_id:
            continue
        if not n.embedding:
            continue
        sim = cosine_similarity(query_emb, n.embedding)
        if sim > best_sim:
            best_sim = sim
            best_id = n.id

    return (best_sim >= threshold, best_id, best_sim)
