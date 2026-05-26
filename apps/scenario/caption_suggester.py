"""Senaryo için TikTok caption + hashtag üretici.

Senaryo onayı sırasında bu çağrılır → caption alanına otomatik öneri.
GPT-4o-mini ile ucuz, hızlı.
"""
from __future__ import annotations

import json

from apps.scenario.llm import get_provider
from shared.config import settings
from shared.db.models import Scenario
from shared.utils.logging import get_logger

log = get_logger(__name__)


SYSTEM = """\
Sen Türk futbol TikTok hesabı yönetiyorsun (@transferhaberleri). 1M+ takipçi
hedefliyorsun, mahalle ağzı ama profesyonel.

Verilen senaryo için ENGAGEMENT artıracak:
1. **Caption** (max 220 karakter): merak uyandıran soru/iddia,
   ilk satırda HOOK, 2-3 satıra yayılı, emoji 2-3 tane (abartmadan).
2. **Hashtag** (8 adet): TR futbol viral hashtag'ler + spesifik kulüp/oyuncu.
3. **Best-time hint**: hangi saatte paylaşılmalı (sabah/öğle/akşam/gece).

JSON döndür:
{
  "caption": "...",
  "hashtags": ["#tag1", "#tag2", ...],
  "best_time": "akşam (19:00-22:00)|öğle|sabah|gece"
}

Kurallar:
- Hashtag'ler #futbol #superlig gibi geniş + #fenerbahçe gibi spesifik karışık
- Caption'da SPOILER VER ama tüm twist'i sızdırma
- Türkçe ama 1-2 İngilizce kelime ok (transfer, breaking)
- Spam #'ler atma (max 8)
"""


def suggest_caption(scenario: Scenario) -> dict:
    """Senaryo için caption + hashtag öner."""
    if not settings.has_openai:
        raise RuntimeError("OPENAI_API_KEY yok")

    # Sahnelerden kısa özet
    dialogs = []
    for sc in (scenario.scenes or [])[:6]:
        char = sc.get("character", "?")
        d = sc.get("dialog", "")
        dialogs.append(f'{char}: "{d}"')

    user = (
        f"BAŞLIK: {scenario.title}\n"
        f"ŞABLON: {scenario.template.value}\n\n"
        f"SAHNELER:\n" + "\n".join(dialogs)
    )

    provider = get_provider("openai")
    response = provider.complete_json(
        SYSTEM,
        user,
        model=settings.openai_model_fallback or "gpt-4o-mini",
        temperature=0.7,
    )

    try:
        return json.loads(response.content)
    except json.JSONDecodeError:
        log.warning(f"Caption parse hatası: {response.content[:200]}")
        return {}
