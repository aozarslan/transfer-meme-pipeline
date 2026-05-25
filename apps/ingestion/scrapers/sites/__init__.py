"""Site-spesifik HTML scraper kayıtları.

İleride NeoSpor, Fotomaç, Vole için ayrı sınıflar buraya eklenir.
Şimdilik registry boş — default HTMLScraper kullanılır.
"""
from __future__ import annotations

from apps.ingestion.scrapers.html import HTMLScraper
from apps.ingestion.scrapers.sites.fotomac import FotomacScraper
from apps.ingestion.scrapers.sites.neospor import NeoSporScraper

# Site adı (Source.name) → Scraper sınıfı
SITE_SCRAPERS: dict[str, type[HTMLScraper]] = {
    "Fotomaç": FotomacScraper,
    "NeoSpor": NeoSporScraper,
}


def get_site_scraper(name: str) -> type[HTMLScraper] | None:
    return SITE_SCRAPERS.get(name)
