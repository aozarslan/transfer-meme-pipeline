"""run_logs tablosunu oluştur (idempotent)."""
from __future__ import annotations

from sqlalchemy import inspect

from shared.db.base import Base, engine
from shared.utils.logging import get_logger

log = get_logger(__name__)


def main() -> None:
    inspector = inspect(engine)
    if "run_logs" in inspector.get_table_names():
        log.info("[dim]✓ run_logs zaten var[/]")
        return
    # SQLAlchemy create_all sadece eksik olanları yapar
    from shared.db import models  # noqa: F401
    Base.metadata.create_all(bind=engine, tables=[models.RunLog.__table__])
    log.info("[green]+ run_logs oluşturuldu[/]")


if __name__ == "__main__":
    main()
