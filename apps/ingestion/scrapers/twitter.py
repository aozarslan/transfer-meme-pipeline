"""Twitter scraper.

Tercih sırası:
  1. Twitter API v2 (TWITTER_BEARER_TOKEN varsa) — gerçek zamanlı, pahalı
  2. Apify TweetScraper actor (APIFY_TOKEN varsa) — ucuz, daha yavaş
  3. Hiçbiri yoksa — devre dışı

Faz 0'da stub: env yoksa boş döner, log basar. Faz 1'de gerçek implementasyon.
"""
from __future__ import annotations

from apps.ingestion.scrapers.base import BaseScraper, RawNewsItem
from shared.config import settings
from shared.utils.logging import get_logger

log = get_logger(__name__)


class TwitterScraper(BaseScraper):
    name = "twitter"

    def fetch(self) -> list[RawNewsItem]:
        if not settings.has_twitter:
            log.info(
                f"[dim]Twitter atlandı (token yok)[/] {self.source.name} (@{self.source.handle})"
            )
            return []

        if settings.twitter_bearer_token:
            return self._fetch_via_twitter_api()
        if settings.apify_token:
            return self._fetch_via_apify()
        return []

    def _fetch_via_twitter_api(self) -> list[RawNewsItem]:
        # TODO Faz 1: Twitter API v2 entegrasyonu
        # https://api.twitter.com/2/users/by/username/{handle}/tweets
        log.info(f"[dim]Twitter API entegrasyonu henüz yok: @{self.source.handle}[/]")
        return []

    def _fetch_via_apify(self) -> list[RawNewsItem]:
        # TODO Faz 1: Apify actor çağrısı
        log.info(f"[dim]Apify entegrasyonu henüz yok: @{self.source.handle}[/]")
        return []
