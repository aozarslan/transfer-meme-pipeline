"""HTML scraper temel sınıfı.

RSS sağlamayan siteler için. Her site için ayrı bir alt sınıf yazılır:
apps/ingestion/scrapers/sites/<sitename>.py
"""
from __future__ import annotations

import httpx
from bs4 import BeautifulSoup

from apps.ingestion.scrapers.base import BaseScraper, RawNewsItem
from apps.ingestion.scrapers.rss import DEFAULT_HEADERS
from shared.utils.logging import get_logger

log = get_logger(__name__)


class HTMLScraper(BaseScraper):
    """Default HTML scraper — site-spesifik sınıflar bunu override eder."""
    name = "html"

    def fetch(self) -> list[RawNewsItem]:
        try:
            response = httpx.get(
                self.source.url, headers=DEFAULT_HEADERS, timeout=15.0, follow_redirects=True
            )
            response.raise_for_status()
        except httpx.HTTPError as exc:
            log.warning(f"[yellow]HTML hatası[/] {self.source.name}: {exc}")
            return []

        soup = BeautifulSoup(response.text, "lxml")
        return self.parse(soup)

    def parse(self, soup: BeautifulSoup) -> list[RawNewsItem]:
        """Alt sınıflar bunu override eder. Default: tüm <a> elementlerinden başlık çıkar (zayıf)."""
        items: list[RawNewsItem] = []
        for a in soup.find_all("a", href=True):
            href = a["href"]
            text = a.get_text(strip=True)
            if not text or len(text) < 20 or len(text) > 200:
                continue
            if href.startswith("/"):
                from urllib.parse import urljoin
                href = urljoin(self.source.url, href)
            items.append(
                RawNewsItem(external_id=href, title=text, url=href)
            )
        log.info(f"[green]HTML[/] {self.source.name}: {len(items)} aday haber (filtre öncesi)")
        return items
