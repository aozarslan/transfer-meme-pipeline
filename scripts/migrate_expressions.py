"""characters.expressions JSON kolonu ekler."""
from __future__ import annotations
from sqlalchemy import inspect, text
from shared.db.base import engine
from shared.utils.logging import get_logger

log = get_logger(__name__)


def main() -> None:
    cols = {c["name"] for c in inspect(engine).get_columns("characters")}
    if "expressions" in cols:
        log.info("[dim]✓ characters.expressions zaten var[/]")
        return
    with engine.begin() as conn:
        conn.execute(text("ALTER TABLE characters ADD COLUMN expressions TEXT"))
    log.info("[green]+ characters.expressions eklendi[/]")


if __name__ == "__main__":
    main()
