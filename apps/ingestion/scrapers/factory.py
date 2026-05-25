"""Source tipine göre uygun scraper'ı döndür."""
from __future__ import annotations

from apps.ingestion.scrapers.base import BaseScraper
from apps.ingestion.scrapers.html import HTMLScraper
from apps.ingestion.scrapers.rss import RSSScraper
from apps.ingestion.scrapers.twitter import TwitterScraper
from shared.db.models import Source, SourceType


def make_scraper(source: Source) -> BaseScraper:
    if source.type == SourceType.RSS:
        return RSSScraper(source)
    if source.type == SourceType.TWITTER:
        return TwitterScraper(source)
    if source.type == SourceType.HTML:
        # Site-spesifik scraper kayıtlı mı kontrol et
        from apps.ingestion.scrapers.sites import get_site_scraper
        custom = get_site_scraper(source.name)
        if custom:
            return custom(source)
        return HTMLScraper(source)
    raise ValueError(f"Bilinmeyen kaynak tipi: {source.type}")
