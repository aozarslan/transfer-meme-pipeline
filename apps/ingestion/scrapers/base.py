"""Scraper temel sınıfı.

Her scraper bir Source verilince haber listesi döndürür. DB'ye yazma sorumluluğu
ingestion runner'ında, scraper sadece veriyi normalize eder.
"""
from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass
from datetime import datetime

from shared.db.models import Source


@dataclass
class RawNewsItem:
    """Scraper'ların ürettiği normalize edilmiş haber kaydı."""
    external_id: str            # Kaynak içinde tekil id (URL, tweet id, ...)
    title: str
    content: str | None = None
    url: str | None = None
    published_at: datetime | None = None


class BaseScraper(ABC):
    name: str

    def __init__(self, source: Source):
        self.source = source

    @abstractmethod
    def fetch(self) -> list[RawNewsItem]:
        """Kaynaktan haberleri çek ve normalize edilmiş liste döndür."""
        ...
