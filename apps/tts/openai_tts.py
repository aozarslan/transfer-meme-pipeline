"""OpenAI TTS provider — gpt-4o-mini-tts.

Karakterin tonunu/karakterini ses parametrelerinden çok `instructions` ile
ayarlıyoruz (OpenAI'nin yeni TTS modeli buna izin veriyor).

Sesler (gpt-4o-mini-tts):
  alloy, ash, ballad, coral, echo, fable, nova, onyx, sage, shimmer, verse

Maliyet: ~$0.015 / dakika (1M karakter ~$15)
"""
from __future__ import annotations

import hashlib
from dataclasses import dataclass
from pathlib import Path

from openai import OpenAI

from shared.config import DATA_DIR, settings
from shared.utils.logging import get_logger

log = get_logger(__name__)

CACHE_DIR = DATA_DIR / "cache" / "tts_openai"
CACHE_DIR.mkdir(parents=True, exist_ok=True)

MODEL = "gpt-4o-mini-tts"

# OpenAI seslerini karakter rollerine harita
OPENAI_VOICE_HINTS = {
    "onyx":    "derin, otoriter, yaşlı erkek (Aziz Yıldırım, Şenol Güneş)",
    "echo":    "rezonanslı, kararlı erkek (Ali Koç)",
    "ash":     "sıcak, samimi orta yaşlı (Fatih Terim)",
    "verse":   "enerjik, canlı genç erkek (Sergen Yalçın, Bernardo Silva)",
    "ballad":  "yumuşak, melankolik (İç ses karakterleri)",
    "alloy":   "tarafsız, anlatıcı (default)",
    "sage":    "bilge, sakin (Şota Arveladze)",
    "fable":   "anlatıcı tonlu (haber spikeri)",
    "nova":    "canlı, parlak kadın",
    "shimmer": "yumuşak, ışıltılı kadın",
    "coral":   "sıcak, dostane kadın",
}


@dataclass
class OpenAITTSResult:
    output_path: Path
    cached: bool


def _cache_key(text: str, voice: str, instructions: str) -> str:
    raw = f"{text}|{voice}|{instructions}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]


def synthesize_openai(
    text: str,
    *,
    voice: str = "alloy",
    instructions: str | None = None,
    force: bool = False,
) -> OpenAITTSResult:
    """OpenAI TTS ile mp3 üret.

    Args:
        text: Söylenecek replik.
        voice: alloy|ash|ballad|coral|echo|fable|nova|onyx|sage|shimmer|verse
        instructions: "Ton: hararetli Türk başkanı, masayı yumrukluyor" gibi
            karakter direktifi. OpenAI seslendirme tarzını şekillendirir.
        force: Cache atla.
    """
    if not settings.has_openai:
        raise RuntimeError("OPENAI_API_KEY ayarlı değil")

    cache_input = f"{voice}|{instructions or ''}"
    key = _cache_key(text, voice, cache_input)
    output = CACHE_DIR / f"{key}.mp3"

    if output.exists() and not force:
        return OpenAITTSResult(output_path=output, cached=True)

    log.info(f"[magenta]OpenAI-TTS[/] voice={voice} '{text[:60]}'…")

    client = OpenAI(api_key=settings.openai_api_key)
    kwargs: dict = {
        "model": MODEL,
        "voice": voice,
        "input": text,
    }
    # SDK 1.59 'instructions' parametresini henüz desteklemiyor —
    # extra_body ile JSON gövdesine ekle (gpt-4o-mini-tts API'si destekliyor)
    if instructions:
        kwargs["extra_body"] = {"instructions": instructions}

    with client.audio.speech.with_streaming_response.create(**kwargs) as response:
        response.stream_to_file(str(output))

    return OpenAITTSResult(output_path=output, cached=False)
