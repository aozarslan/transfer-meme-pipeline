"""NeoSpor site-spesifik HTML scraper.

NeoSpor ana sayfası kart bazlı; her kart bir <a> ile detay sayfasına.
Link pattern: /xxx-haber-id veya /kategori/slug

Çoğu haber link'i 30+ karakter title içeriyor, navigation link'leri kısa.
"""
from __future__ import annotations

import re
from urllib.parse import urljoin

from bs4 import BeautifulSoup

from apps.ingestion.scrapers.base import RawNewsItem
from apps.ingestion.scrapers.html import HTMLScraper
from shared.utils.logging import get_logger

log = get_logger(__name__)

# NeoSpor URL pattern — slug bazlı, içinde tire ve uzun ifadeler
SLUG_PATTERN = re.compile(r"/[a-z0-9\-]{20,}")


class NeoSporScraper(HTMLScraper):
    name = "neospor"

    def parse(self, soup: BeautifulSoup) -> list[RawNewsItem]:
        items: list[RawNewsItem] = []
        seen: set[str] = set()

        for a in soup.find_all("a", href=True):
            href = a["href"].strip()
            # Çok kısa ya da navigation
            if len(href) < 20:
                continue
            # Sadece slug uzunluğunda olanlar
            if not SLUG_PATTERN.search(href):
                continue

            full_url = urljoin(self.source.url, href)
            if full_url in seen:
                continue
            seen.add(full_url)

            # Başlık extraction
            title = ""
            img = a.find("img")
            if img and img.get("alt"):
                title = img["alt"].strip()
            if not title:
                for hx in ("h2", "h3", "h4", "p", "span"):
                    el = a.find(hx)
                    if el and el.get_text(strip=True):
                        title = el.get_text(strip=True)
                        break
            if not title:
                title = a.get_text(strip=True)

            if not title or len(title) < 15 or len(title) > 250:
                continue

            items.append(RawNewsItem(
                external_id=full_url,
                title=title,
                url=full_url,
            ))

        log.info(f"[green]NeoSpor[/] {self.source.name}: {len(items)} haber")
        return items
