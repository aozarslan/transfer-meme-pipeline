"""İlk migration: Club + Character tablolarına görsel/müzik alanları.

Bu basit migration scripti; ileride Alembic'e geçeceğiz.
Idempotent: aynı sütun varsa atlanır.
"""
from sqlalchemy import inspect, text

from shared.db.base import engine
from shared.utils.logging import get_logger

log = get_logger(__name__)


def column_exists(table: str, column: str) -> bool:
    inspector = inspect(engine)
    return column in {c["name"] for c in inspector.get_columns(table)}


def main() -> None:
    additions = [
        ("clubs", "background_pattern", "VARCHAR(40)"),
        ("clubs", "music_theme", "VARCHAR(120)"),
        ("clubs", "visual_style_notes", "TEXT"),
        ("characters", "visual_features", "TEXT"),
        ("characters", "image_url", "VARCHAR(500)"),
        ("characters", "mouth_box", "TEXT"),  # JSON as TEXT in SQLite
    ]

    with engine.begin() as conn:
        for table, column, sql_type in additions:
            if column_exists(table, column):
                log.info(f"[dim]✓ {table}.{column} zaten var[/]")
                continue
            conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {sql_type}"))
            log.info(f"[green]+ {table}.{column} eklendi[/]")

    log.info("[bold green]Migration tamam.[/]")


if __name__ == "__main__":
    main()
