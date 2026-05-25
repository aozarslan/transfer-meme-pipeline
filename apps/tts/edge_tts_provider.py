"""edge-tts ile ücretsiz Türkçe TTS.

Bir sahnedeki replik için mp3 üretir, içerik+karakter+profile hash'ine göre
cache'ler (aynı replik tekrar üretilmez).
"""
from __future__ import annotations

import asyncio
import hashlib
from dataclasses import dataclass
from pathlib import Path

import edge_tts

from apps.tts.voice_profiles import VoiceProfile, get_voice_profile
from shared.config import DATA_DIR
from shared.utils.logging import get_logger

log = get_logger(__name__)

CACHE_DIR = DATA_DIR / "cache" / "tts"
CACHE_DIR.mkdir(parents=True, exist_ok=True)


@dataclass
class TTSResult:
    output_path: Path
    duration_estimate_ms: int
    cached: bool


def _cache_key(text: str, profile: VoiceProfile) -> str:
    """text + profile → kararlı hash."""
    raw = f"{text}|{profile.voice}|{profile.rate}|{profile.pitch}|{profile.volume}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]


async def _generate_async(text: str, profile: VoiceProfile, output_path: Path) -> None:
    communicate = edge_tts.Communicate(
        text=text,
        voice=profile.voice,
        rate=profile.rate,
        pitch=profile.pitch,
        volume=profile.volume,
    )
    await communicate.save(str(output_path))


def synthesize(
    text: str, character_name: str | None = None, *, force: bool = False
) -> TTSResult:
    """Tek replik için mp3 üret.

    Args:
        text: Söylenecek replik.
        character_name: Profile lookup için (None → default).
        force: True ise cache atla.
    """
    profile = get_voice_profile(character_name) if character_name else VoiceProfile()
    key = _cache_key(text, profile)
    output = CACHE_DIR / f"{key}.mp3"

    if output.exists() and not force:
        return TTSResult(output_path=output, duration_estimate_ms=_estimate_ms(text), cached=True)

    log.info(
        f"[cyan]TTS[/] {character_name or '?'} "
        f"({profile.voice} rate={profile.rate} pitch={profile.pitch}): "
        f"{text[:60]!r}…"
    )
    asyncio.run(_generate_async(text, profile, output))
    return TTSResult(output_path=output, duration_estimate_ms=_estimate_ms(text), cached=False)


def _estimate_ms(text: str) -> int:
    """Kaba bir tahmin: ortalama 165 wpm (Türkçe konuşma)."""
    words = max(1, len(text.split()))
    return int((words / 165) * 60 * 1000)
