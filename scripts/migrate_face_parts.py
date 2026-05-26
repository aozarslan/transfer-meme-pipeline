"""characters.face_parts kolonu ekler (idempotent)."""
from __future__ import annotations

from sqlalchemy import inspect, text

from shared.db.base import engine
from shared.utils.logging import get_logger

log = get_logger(__name__)


def main() -> None:
    inspector = inspect(engine)
    cols = {c["name"] for c in inspector.get_columns("characters")}
    if "face_parts" in cols:
        log.info("[dim]✓ characters.face_parts zaten var[/]")
        return
    with engine.begin() as conn:
        conn.execute(text("ALTER TABLE characters ADD COLUMN face_parts TEXT"))
    log.info("[green]+ characters.face_parts eklendi[/]")


if __name__ == "__main__":
    main()
