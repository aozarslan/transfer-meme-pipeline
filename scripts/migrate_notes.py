"""characters.notes + scenarios.notes kolonlarını ekler (idempotent)."""
from __future__ import annotations

from sqlalchemy import inspect, text

from shared.db.base import engine
from shared.utils.logging import get_logger

log = get_logger(__name__)


def column_exists(table: str, column: str) -> bool:
    inspector = inspect(engine)
    return column in {c["name"] for c in inspector.get_columns(table)}


def main() -> None:
    additions = [
        ("characters", "notes", "TEXT"),
        ("scenarios", "notes", "TEXT"),
    ]
    with engine.begin() as conn:
        for table, column, sql_type in additions:
            if column_exists(table, column):
                log.info(f"[dim]✓ {table}.{column} zaten var[/]")
                continue
            conn.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {sql_type}"))
            log.info(f"[green]+ {table}.{column} eklendi[/]")


if __name__ == "__main__":
    main()
