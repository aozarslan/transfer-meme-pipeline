"""Ingestion orchestrator.

Tüm aktif kaynakları dolaşır, scraper'ları çalıştırır, sonuçları DB'ye
yazar. Dedup (source_id, external_id) bazlı.

Kullanım:
    from apps.ingestion.runner import run_ingestion
    summary = run_ingestion()
"""
from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime

from sqlalchemy import select

from apps.ingestion.dedup import is_duplicate
from apps.ingestion.scrapers.factory import make_scraper
from apps.ingestion.tagger import tag_news
from shared.db.base import session_scope
from shared.db.models import News, NewsStatus, Source
from shared.utils.logging import get_logger
from shared.utils.run_log import log_run

log = get_logger(__name__)


@dataclass
class IngestionSummary:
    total_sources: int = 0
    total_fetched: int = 0
    total_new: int = 0
    total_skipped: int = 0
    total_duplicates: int = 0
    errors: list[str] = field(default_factory=list)


def run_ingestion(source_names: list[str] | None = None) -> IngestionSummary:
    """Aktif kaynakları çek ve yeni haberleri DB'ye yaz.

    Args:
        source_names: Belirli kaynak isimlerini filtrele. None ise hepsi.
    """
    summary = IngestionSummary()

    with session_scope() as s:
        query = select(Source).where(Source.enabled.is_(True))
        if source_names:
            query = query.where(Source.name.in_(source_names))
        sources = s.scalars(query).all()
        summary.total_sources = len(sources)

        if not sources:
            log.warning("Aktif kaynak yok — `python -m apps.cli seed` ile yükle.")
            return summary

        for source in sources:
            log.info(f"[bold]→[/] {source.name} ({source.type.value})")
            try:
                scraper = make_scraper(source)
                items = scraper.fetch()
            except Exception as exc:
                msg = f"{source.name}: {exc}"
                summary.errors.append(msg)
                log.exception(f"[red]Scraper hatası[/] {msg}")
                continue

            summary.total_fetched += len(items)

            # Batch-içi dedup: aynı external_id birden fazla geçebilir (özellikle HTML scraper'da)
            seen_in_batch: set[str] = set()
            for item in items:
                if item.external_id in seen_in_batch:
                    summary.total_skipped += 1
                    continue
                seen_in_batch.add(item.external_id)

                existing = s.scalar(
                    select(News).where(
                        News.source_id == source.id, News.external_id == item.external_id
                    )
                )
                if existing:
                    summary.total_skipped += 1
                    continue

                # Semantic dedup — başka kaynaktan benzer haber var mı?
                dup, dup_id, sim = is_duplicate(item.title, s, threshold=0.80, lookback_days=3)
                if dup:
                    summary.total_duplicates += 1
                    log.debug(
                        f"[dim]Dup skip: '{item.title[:50]}...' ~ news#{dup_id} (sim={sim:.2f})[/]"
                    )
                    continue

                tags = tag_news(item.title or "", item.content)
                news = News(
                    source_id=source.id,
                    external_id=item.external_id,
                    title=item.title or "(başlıksız)",
                    content=item.content,
                    url=item.url,
                    published_at=item.published_at,
                    status=NewsStatus.PENDING,
                    tags=tags or None,
                )
                s.add(news)
                summary.total_new += 1

            source.last_fetched_at = datetime.utcnow()

    log.info(
        f"[bold green]✓ Ingestion tamamlandı[/] "
        f"kaynak={summary.total_sources} "
        f"çekilen={summary.total_fetched} "
        f"yeni={summary.total_new} "
        f"dup={summary.total_duplicates} "
        f"atlanan={summary.total_skipped} "
        f"hata={len(summary.errors)}"
    )
    log_run(
        kind="ingest",
        status="error" if summary.errors else "ok",
        message=(
            f"{summary.total_new} yeni, {summary.total_duplicates} dup, "
            f"{summary.total_skipped} skip"
        ),
        metadata={
            "sources": summary.total_sources,
            "fetched": summary.total_fetched,
            "new": summary.total_new,
            "duplicates": summary.total_duplicates,
            "skipped": summary.total_skipped,
            "error_count": len(summary.errors),
        },
    )
    return summary
