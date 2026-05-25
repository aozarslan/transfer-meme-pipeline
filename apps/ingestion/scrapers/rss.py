"""RSS feed scraper. feedparser kullanır."""
from __future__ import annotations

from datetime import datetime
from time import mktime

import feedparser
import httpx
from bs4 import BeautifulSoup

from apps.ingestion.scrapers.base import BaseScraper, RawNewsItem
from shared.utils.logging import get_logger

log = get_logger(__name__)

# Bazı siteler default user-agent'ı bloklar
DEFAULT_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 13_0) AppleWebKit/605.1.15 "
        "(KHTML, like Gecko) Version/16.0 Safari/605.1.15"
    )
}


class RSSScraper(BaseScraper):
    name = "rss"

    def fetch(self) -> list[RawNewsItem]:
        try:
            response = httpx.get(self.source.url, headers=DEFAULT_HEADERS, timeout=15.0, follow_redirects=True)
            response.raise_for_status()
        except httpx.HTTPError as exc:
            log.warning(f"[yellow]RSS hatası[/] {self.source.name}: {exc}")
            return []

        feed = feedparser.parse(response.content)
        if feed.bozo and not feed.entries:
            log.warning(f"[yellow]RSS parse edilemedi[/] {self.source.name}")
            return []

        items: list[RawNewsItem] = []
        for entry in feed.entries:
            link = entry.get("link") or entry.get("id")
            if not link:
                continue

            published_at: datetime | None = None
            for date_field in ("published_parsed", "updated_parsed"):
                value = entry.get(date_field)
                if value:
                    try:
                        published_at = datetime.fromtimestamp(mktime(value))
                        break
                    except (TypeError, ValueError):
                        pass

            raw_content = entry.get("summary") or entry.get("description") or ""
            # RSS summary genelde HTML içerir; tag'leri temizle
            clean_content = BeautifulSoup(raw_content, "lxml").get_text(separator=" ", strip=True)

            items.append(
                RawNewsItem(
                    external_id=link,
                    title=entry.get("title", "").strip(),
                    content=clean_content[:2000],
                    url=link,
                    published_at=published_at,
                )
            )

        log.info(f"[green]RSS[/] {self.source.name}: {len(items)} haber")
        return items
