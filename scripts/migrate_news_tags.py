"""News.tags JSON kolonunu ekler + mevcut haberleri geriye dönük etiketler.

Idempotent: tags zaten varsa atlanır, NULL tags olan haberler backfill edilir.

Kullanım:
    python -m scripts.migrate_news_tags
"""
from __future__ import annotations

from sqlalchemy import inspect, select, text

from apps.ingestion.tagger import tag_news
from shared.db.base import engine, session_scope
from shared.db.models import News
from shared.utils.logging import get_logger

log = get_logger(__name__)


def column_exists(table: str, column: str) -> bool:
    inspector = inspect(engine)
    return column in {c["name"] for c in inspector.get_columns(table)}


def add_column_if_missing() -> bool:
    if column_exists("news", "tags"):
        log.info("[dim]✓ news.tags zaten var[/]")
        return False
    with engine.begin() as conn:
        conn.execute(text("ALTER TABLE news ADD COLUMN tags TEXT"))
    log.info("[green]+ news.tags eklendi[/]")
    return True


def backfill_tags() -> int:
    """tags NULL olan haberleri etiketle. Var olan etiketleri override etmez."""
    updated = 0
    with session_scope() as s:
        rows = s.scalars(select(News).where(News.tags.is_(None))).all()
        log.info(f"[bold]Backfill: {len(rows)} haber etiketlenecek[/]")
        for n in rows:
            tags = tag_news(n.title or "", n.content)
            if tags:
                n.tags = tags
                updated += 1
    log.info(f"[bold green]✓ {updated} haber etiketlendi[/]")
    return updated


def main() -> None:
    add_column_if_missing()
    backfill_tags()


if __name__ == "__main__":
    main()
