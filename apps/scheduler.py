"""Otomatik scheduler — periyodik haber çekme + skorlama + enrich.

Threading kullanır (basit, dış bağımlılık yok). Production için systemd timer
veya cron daha güvenli ama bu development/single-user için yeterli.
"""
from __future__ import annotations

import threading
import time
from dataclasses import dataclass

from shared.db.base import session_scope
from shared.utils.logging import get_logger
from shared.utils.run_log import log_run

log = get_logger(__name__)


@dataclass
class SchedulerState:
    running: bool = False
    ingest_interval_minutes: int = 60     # her saat
    score_interval_minutes: int = 90      # 1.5 saatte bir
    enrich_interval_minutes: int = 120    # 2 saatte bir
    last_ingest_at: float | None = None
    last_score_at: float | None = None
    last_enrich_at: float | None = None
    error_count: int = 0


STATE = SchedulerState()
_stop_event = threading.Event()
_thread: threading.Thread | None = None


def _loop() -> None:
    log.info("[bold cyan]Auto-scheduler başladı[/]")
    while not _stop_event.is_set():
        now = time.time()

        # 1) Ingest
        if STATE.last_ingest_at is None or (now - STATE.last_ingest_at) >= STATE.ingest_interval_minutes * 60:
            try:
                from apps.ingestion.runner import run_ingestion
                log.info("[cyan]Auto-ingest başlıyor...[/]")
                summary = run_ingestion()
                STATE.last_ingest_at = now
                log.info(f"  ✓ {summary.total_new} yeni haber")
            except Exception as exc:
                log.warning(f"Auto-ingest hata: {exc}")
                STATE.error_count += 1
                log_run(kind="scheduler", status="error", message=f"ingest: {exc}")

        # 2) Score (pending haberler)
        if STATE.last_score_at is None or (now - STATE.last_score_at) >= STATE.score_interval_minutes * 60:
            try:
                from apps.scenario.scorer import score_news_and_save
                from shared.db.models import News
                from sqlalchemy import desc as sa_desc, select
                with session_scope() as s:
                    pending = s.scalars(
                        select(News)
                        .where(News.viral_score.is_(None))
                        .order_by(sa_desc(News.fetched_at))
                        .limit(10)
                    ).all()
                    log.info(f"[cyan]Auto-score {len(pending)} haberi puanlıyor...[/]")
                    for n in pending:
                        try:
                            score_news_and_save(n, s)
                        except Exception as exc:
                            log.warning(f"  Score #{n.id} hata: {exc}")
                STATE.last_score_at = now
            except Exception as exc:
                log.warning(f"Auto-score hata: {exc}")
                STATE.error_count += 1

        # 3) Enrich (özet yok olanlar)
        if STATE.last_enrich_at is None or (now - STATE.last_enrich_at) >= STATE.enrich_interval_minutes * 60:
            try:
                from apps.ingestion.enricher import enrich_pending
                with session_scope() as s:
                    result = enrich_pending(s, limit=10)
                STATE.last_enrich_at = now
                log.info(f"[cyan]Auto-enrich: {result.get('success', 0)}/{result.get('processed', 0)}[/]")
            except Exception as exc:
                log.warning(f"Auto-enrich hata: {exc}")

        # Sleep 60s arası check
        _stop_event.wait(60)

    log.info("[bold cyan]Auto-scheduler durdu[/]")
    STATE.running = False


def start() -> None:
    """Scheduler'ı başlat (thread)."""
    global _thread
    if STATE.running:
        log.info("Scheduler zaten çalışıyor")
        return
    _stop_event.clear()
    STATE.running = True
    _thread = threading.Thread(target=_loop, daemon=True, name="auto-scheduler")
    _thread.start()


def stop() -> None:
    """Scheduler'ı durdur."""
    _stop_event.set()
    STATE.running = False
