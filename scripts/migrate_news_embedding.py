"""News.embedding JSON kolonu ekler.

Embedding'leri backfill için ayrı bir komut çalıştırılır
(maliyetli olmasın diye opsiyonel):

    python -m apps.cli embed-news --limit 500
"""
from __future__ import annotations

from sqlalchemy import inspect, text

from shared.db.base import engine
from shared.utils.logging import get_logger

log = get_logger(__name__)


def column_exists(table: str, column: str) -> bool:
    inspector = inspect(engine)
    return column in {c["name"] for c in inspector.get_columns(table)}


def main() -> None:
    if column_exists("news", "embedding"):
        log.info("[dim]✓ news.embedding zaten var[/]")
        return
    with engine.begin() as conn:
        conn.execute(text("ALTER TABLE news ADD COLUMN embedding TEXT"))
    log.info("[green]+ news.embedding eklendi[/]")


if __name__ == "__main__":
    main()
