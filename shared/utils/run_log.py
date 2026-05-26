"""RunLog helper — sistem aktivitelerini ve hatalarını tutar.

Kullanım:
    with run_log_block("render", target_type="scenario", target_id=12) as log_ctx:
        # iş
        log_ctx.add_meta(output_size_mb=12.4)

veya manuel:
    log_run(kind="tts", status="error", target_type="scenario", target_id=12,
            message=str(exc), duration_ms=420)
"""
from __future__ import annotations

import time
from contextlib import contextmanager
from dataclasses import dataclass, field
from typing import Any, Iterator

from shared.db.base import session_scope
from shared.db.models import RunLog
from shared.utils.logging import get_logger

log = get_logger(__name__)


def log_run(
    *,
    kind: str,
    status: str,
    target_type: str | None = None,
    target_id: int | None = None,
    message: str | None = None,
    duration_ms: int | None = None,
    metadata: dict | None = None,
) -> None:
    """Tek RunLog satırı yaz."""
    try:
        with session_scope() as s:
            s.add(RunLog(
                kind=kind,
                status=status,
                target_type=target_type,
                target_id=target_id,
                message=(message or "")[:2000] if message else None,
                duration_ms=duration_ms,
                metadata_json=metadata,
            ))
    except Exception as exc:  # log yazımı kendisi hata vermesin
        log.warning(f"[yellow]RunLog yazılamadı: {exc}[/]")


@dataclass
class RunLogContext:
    kind: str
    target_type: str | None
    target_id: int | None
    metadata: dict[str, Any] = field(default_factory=dict)
    start: float = field(default_factory=time.perf_counter)

    def add_meta(self, **kwargs: Any) -> None:
        self.metadata.update(kwargs)


@contextmanager
def run_log_block(
    kind: str,
    *,
    target_type: str | None = None,
    target_id: int | None = None,
) -> Iterator[RunLogContext]:
    """Süreyi ve durumu otomatik yakalayan context manager."""
    ctx = RunLogContext(kind=kind, target_type=target_type, target_id=target_id)
    try:
        yield ctx
    except Exception as exc:
        dur = int((time.perf_counter() - ctx.start) * 1000)
        log_run(
            kind=kind, status="error",
            target_type=target_type, target_id=target_id,
            message=str(exc), duration_ms=dur,
            metadata=ctx.metadata or None,
        )
        raise
    dur = int((time.perf_counter() - ctx.start) * 1000)
    log_run(
        kind=kind, status="ok",
        target_type=target_type, target_id=target_id,
        duration_ms=dur,
        metadata=ctx.metadata or None,
    )


def with_retry(
    fn,
    *,
    max_attempts: int = 3,
    initial_delay: float = 1.0,
    backoff: float = 2.0,
    on_error: str | None = None,
):
    """Exponential backoff retry decorator.

    Sadece tek-arg fonksiyonları için sade halde. Geliştirilebilir.
    """
    def wrapper(*args, **kwargs):
        delay = initial_delay
        last_exc = None
        for attempt in range(1, max_attempts + 1):
            try:
                return fn(*args, **kwargs)
            except Exception as exc:
                last_exc = exc
                log.warning(
                    f"[yellow]{fn.__name__} attempt {attempt}/{max_attempts} hata: {exc}[/]"
                )
                if attempt < max_attempts:
                    time.sleep(delay)
                    delay *= backoff
        if on_error == "raise" and last_exc:
            raise last_exc
        return None
    return wrapper
