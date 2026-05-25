"""Haber semantik dedup — başlık benzerliği bazlı.

Birden fazla kaynak aynı haberi farklı başlıklarla yayınlayabilir.
Token-set + character n-gram similarity ile %85+ benzer başlıkları yakala.
"""
from __future__ import annotations

import re
from difflib import SequenceMatcher
from datetime import datetime, timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from shared.db.models import News

# Türkçe stop-word'ler — başlık tokenize ederken at
STOP_WORDS = {
    "ve", "ile", "de", "da", "ki", "için", "mi", "mı", "mu", "mü",
    "bu", "bir", "ne", "ama", "fakat", "dolayı",
    "the", "a", "an", "of", "in", "on", "to",
}


def _normalize(title: str) -> str:
    """Başlığı normalize: lower, punctuation kaldır, fazla boşluk."""
    title = title.lower()
    # Türkçe karakterleri ASCII'ye normalize (karşılaştırma için)
    repl = str.maketrans({
        "ı": "i", "İ": "i", "ş": "s", "Ş": "s", "ğ": "g", "Ğ": "g",
        "ü": "u", "Ü": "u", "ö": "o", "Ö": "o", "ç": "c", "Ç": "c",
    })
    title = title.translate(repl)
    # Sadece harf+boşluk bırak
    title = re.sub(r"[^a-z0-9\s]", " ", title)
    title = re.sub(r"\s+", " ", title).strip()
    return title


def _tokens(title: str) -> set[str]:
    """Stop-word'leri eleyerek token seti."""
    normalized = _normalize(title)
    return {t for t in normalized.split() if t and t not in STOP_WORDS and len(t) > 2}


def title_similarity(t1: str, t2: str) -> float:
    """0-1 arası benzerlik. Token-set Jaccard + SequenceMatcher karışımı."""
    if not t1 or not t2:
        return 0.0
    # Quick same-check
    n1, n2 = _normalize(t1), _normalize(t2)
    if n1 == n2:
        return 1.0
    # Token-set Jaccard
    s1, s2 = _tokens(t1), _tokens(t2)
    if not s1 or not s2:
        jaccard = 0.0
    else:
        jaccard = len(s1 & s2) / len(s1 | s2)
    # SequenceMatcher ratio
    seq_ratio = SequenceMatcher(None, n1, n2).ratio()
    # Karışım: token-set'e daha çok ağırlık
    return 0.6 * jaccard + 0.4 * seq_ratio


def is_duplicate(
    title: str,
    session: Session,
    *,
    threshold: float = 0.78,
    lookback_days: int = 7,
    exclude_id: int | None = None,
) -> tuple[bool, int | None, float]:
    """Geçmişte (son N gün) bu başlıkla yüksek benzerlik var mı?

    Returns:
        (is_dup, matched_news_id, similarity)
    """
    cutoff = datetime.utcnow() - timedelta(days=lookback_days)
    query = select(News).where(News.fetched_at >= cutoff)
    if exclude_id is not None:
        query = query.where(News.id != exclude_id)
    rows = session.scalars(query.order_by(News.fetched_at.desc()).limit(500)).all()

    best_sim = 0.0
    best_id: int | None = None
    for n in rows:
        sim = title_similarity(title, n.title)
        if sim > best_sim:
            best_sim = sim
            best_id = n.id

    return (best_sim >= threshold, best_id, best_sim)
