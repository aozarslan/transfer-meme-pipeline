"""Üretilen senaryo için kalite skoru.

LLM kendi ürettiği veya başka bir LLM'in ürettiği senaryoyu 0-10 arası puanlar.
Düşük skorlu senaryolar otomatik yeniden üretilebilir.

Skor kriterleri:
  - Mizah seviyesi (Türk mahalle ağzı, abartı, twist)
  - Karakter tutarlılığı (catchphrase'leri TWIST ile kullanılmış mı?)
  - Hook gücü
  - Punchline (son sahne)
  - Sahne çeşitliliği (HIKAYE şablonu)
"""
from __future__ import annotations

import json
from dataclasses import dataclass

from apps.scenario.llm import get_provider
from shared.config import settings
from shared.db.models import Scenario
from shared.utils.logging import get_logger

log = get_logger(__name__)


@dataclass
class QualityScore:
    overall: float       # 0-10 toplam
    humor: float         # mizah etkisi
    hook: float          # ilk sahne çekiciliği
    punchline: float     # son sahne twist'i
    diversity: float     # karakter/mekan çeşitliliği
    feedback: str        # 1-2 cümle eleştiri/öneri
    raw: dict


SYSTEM = """\
Sen Türk futbol meme dünyasını bilen bir kıdemli içerik editörüsün.
Verilen senaryoyu okuyup 4 boyutta puan veriyor + 1 cümle özet feedback yazıyorsun.

JSON formatında dön:
{
  "humor": 0-10,        # Türk mahalle mizahı, abartı, sürpriz (10 = patladım gülmekten)
  "hook": 0-10,         # ilk sahne tutar mı, scroll engelliyor mu (10 = kesin durdurur)
  "punchline": 0-10,    # son sahne TWIST var mı, düz mü (10 = tam ironi)
  "diversity": 0-10,    # karakterler/mekanlar/dialoglar tekrar ediyor mu (10 = her sahne taze)
  "overall": 0-10,      # toplam izlenebilirlik (yukarıdakilerin ağırlıklı ortalaması)
  "feedback": "1-2 cümle: ne iyi, ne eksik"
}

Notlar:
- 7+ = yayınlanabilir
- 5-6 = küçük düzeltmeyle olur
- 5 altı = yeniden yaz
- "Aziz Yıldırım gündemde" gibi GÜNCEL OLMAYAN referansı varsa overall -1.5 ceza
"""


def score_scenario(scenario: Scenario, *, provider_name: str = "openai") -> QualityScore:
    """Bir senaryoyu LLM ile puanla."""
    if not settings.has_openai:
        raise RuntimeError("OPENAI_API_KEY yok")

    scenes_summary = []
    for i, sc in enumerate(scenario.scenes or [], 1):
        char = sc.get("character", "?")
        dialog = sc.get("dialog", "")
        loc = sc.get("location", "")
        scenes_summary.append(f'{i}. [{char}{" / " + loc if loc else ""}] "{dialog}"')

    user = (
        f"BAŞLIK: {scenario.title}\n"
        f"ŞABLON: {scenario.template.value}\n"
        f"SÜRE: {scenario.duration_seconds}s\n\n"
        f"SAHNELER:\n" + "\n".join(scenes_summary)
    )

    provider = get_provider(provider_name)
    response = provider.complete_json(
        SYSTEM,
        user,
        model=settings.openai_model_fallback or "gpt-4o-mini",
        temperature=0.3,
    )

    try:
        parsed = json.loads(response.content)
    except json.JSONDecodeError:
        log.warning(f"Parse hatası: {response.content[:200]}")
        # Tarafsız default
        return QualityScore(
            overall=5.0, humor=5.0, hook=5.0, punchline=5.0, diversity=5.0,
            feedback="(parse hatası)", raw={},
        )

    return QualityScore(
        overall=float(parsed.get("overall", 5.0)),
        humor=float(parsed.get("humor", 5.0)),
        hook=float(parsed.get("hook", 5.0)),
        punchline=float(parsed.get("punchline", 5.0)),
        diversity=float(parsed.get("diversity", 5.0)),
        feedback=parsed.get("feedback", ""),
        raw=parsed,
    )
