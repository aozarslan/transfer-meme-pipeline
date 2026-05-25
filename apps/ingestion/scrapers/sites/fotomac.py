"""Fotomaç site-spesifik HTML scraper.

Fotomaç haber link yapısı: `/<kategori>/<yıl>/<ay>/<gün>/<slug>`
ÖRNEK: /fenerbahce/2026/05/25/salah-transferinde-son-durum

Bu pattern'e uyan link'ler haber sayfası, diğerleri navigasyon/kategori.
"""
from __future__ import annotations

import re
from datetime import datetime
from urllib.parse import urljoin

from bs4 import BeautifulSoup

from apps.ingestion.scrapers.base import RawNewsItem
from apps.ingestion.scrapers.html import HTMLScraper
from shared.utils.logging import get_logger

log = get_logger(__name__)

# /kategori/YYYY/MM/DD/slug pattern
DATE_PATTERN = re.compile(r"/(?:[a-z-]+)/(\d{4})/(\d{2})/(\d{2})/[a-z0-9-]+")

# Önemli kategoriler — Fotomaç URL prefix'leri
RELEVANT_CATEGORIES = {
    "fenerbahce", "galatasaray", "besiktas", "trabzonspor",
    "spor", "transfer", "futbol", "futbol-haberleri",
}


class FotomacScraper(HTMLScraper):
    name = "fotomac"

    def parse(self, soup: BeautifulSoup) -> list[RawNewsItem]:
        items: list[RawNewsItem] = []
        seen: set[str] = set()

        for a in soup.find_all("a", href=True):
            href = a["href"].strip()
            # Sadece /YYYY/MM/DD/ pattern içeren linkler haber
            match = DATE_PATTERN.search(href)
            if not match:
                continue

            # Kategoriyi extract et — /xxx/2026/...
            category_match = re.match(r"/([a-z-]+)/", href)
            if category_match and category_match.group(1) not in RELEVANT_CATEGORIES:
                continue

            full_url = urljoin(self.source.url, href)
            if full_url in seen:
                continue
            seen.add(full_url)

            # Başlık extraction: img alt, h3, h2, text content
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
            # "Devamı için tıklayınız" gibi gürültüleri at
            if any(noise in title.lower() for noise in ("devamı için", "tıklayınız", "daha fazla")):
                continue

            # Tarih parse — URL'den
            try:
                year, month, day = int(match.group(1)), int(match.group(2)), int(match.group(3))
                pub_date = datetime(year, month, day, 12, 0, 0)
            except ValueError:
                pub_date = None

            items.append(RawNewsItem(
                external_id=full_url,
                title=title,
                url=full_url,
                published_at=pub_date,
            ))

        log.info(f"[green]Fotomaç[/] {self.source.name}: {len(items)} haber (date pattern filtreli)")
        return items
