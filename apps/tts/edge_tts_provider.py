"""edge-tts ile ücretsiz Türkçe TTS.

Bir sahnedeki replik için mp3 üretir, içerik+karakter+profile hash'ine göre
cache'ler (aynı replik tekrar üretilmez).
"""
from __future__ import annotations

import asyncio
import hashlib
import json
from dataclasses import dataclass, field
from pathlib import Path

import edge_tts

from apps.tts.voice_profiles import VoiceProfile, get_voice_profile
from shared.config import DATA_DIR
from shared.utils.logging import get_logger

log = get_logger(__name__)

CACHE_DIR = DATA_DIR / "cache" / "tts"
CACHE_DIR.mkdir(parents=True, exist_ok=True)


@dataclass
class WordBoundary:
    """Kelimenin başlangıç ve süresi (ms)."""
    start_ms: int
    duration_ms: int
    text: str


@dataclass
class TTSResult:
    output_path: Path
    duration_estimate_ms: int
    cached: bool
    word_boundaries: list[WordBoundary] = field(default_factory=list)


def _cache_key(text: str, profile: VoiceProfile) -> str:
    """text + profile → kararlı hash."""
    raw = f"{text}|{profile.voice}|{profile.rate}|{profile.pitch}|{profile.volume}"
    return hashlib.sha256(raw.encode("utf-8")).hexdigest()[:16]


async def _generate_async(
    text: str, profile: VoiceProfile, output_path: Path
) -> None:
    """Sadece audio üret. WordBoundary edge-tts 7.x'te artık dönmüyor —
    kelime zamanlamalarını metin+gerçek süreden tahmin ediyoruz (estimate_word_boundaries)."""
    communicate = edge_tts.Communicate(
        text=text,
        voice=profile.voice,
        rate=profile.rate,
        pitch=profile.pitch,
        volume=profile.volume,
    )
    with output_path.open("wb") as f:
        async for chunk in communicate.stream():
            if chunk.get("type") == "audio":
                f.write(chunk["data"])


def estimate_word_boundaries(text: str, total_duration_ms: int) -> list[WordBoundary]:
    """Kelime sınırlarını karaktere oransal olarak tahmin et.

    Mantık: konuşma hızı karaktere yakın orantılı. Kelimeler arası ortalama bir
    karakter boyutu kadar boşluk (pause) varsayılır. Punctuation noktada
    küçük pause eklenir.
    """
    import re
    words = re.findall(r"\S+", text)
    if not words:
        return []

    def punctuation_bonus(word: str) -> float:
        if word.endswith((",", ";")):
            return 1.5
        if word.endswith((".", "!", "?", ":")):
            return 2.0
        return 1.0

    char_units = sum(len(w) + punctuation_bonus(w) for w in words)
    ms_per_unit = total_duration_ms / max(char_units, 1)

    boundaries: list[WordBoundary] = []
    pos_ms = 0
    for word in words:
        speak_units = len(word)
        pause_units = punctuation_bonus(word)
        speak_ms = int(speak_units * ms_per_unit)
        pause_ms = int(pause_units * ms_per_unit)
        boundaries.append(WordBoundary(
            start_ms=pos_ms,
            duration_ms=speak_ms,
            text=word,
        ))
        pos_ms += speak_ms + pause_ms
    return boundaries


def synthesize(
    text: str,
    character_name: str | None = None,
    *,
    language: str | None = None,
    force: bool = False,
) -> TTSResult:
    """Tek replik için mp3 üret. Provider'a göre dispatch eder.

    Args:
        text: Söylenecek replik.
        character_name: Profile lookup için.
        language: Sahne dili (HIKAYE için — Bernardo "en" konuşursa İngiliz sesi).
        force: True ise cache atla.
    """
    profile = (
        get_voice_profile(character_name, language=language) if character_name
        else VoiceProfile()
    )

    if profile.provider == "openai":
        return _synthesize_openai_dispatch(text, profile, character_name, force=force)

    # edge-tts yolu
    key = _cache_key(text, profile)
    output = CACHE_DIR / f"{key}.mp3"

    if output.exists() and not force:
        return TTSResult(
            output_path=output,
            duration_estimate_ms=_estimate_ms(text),
            cached=True,
            word_boundaries=[],
        )

    log.info(
        f"[cyan]edge-TTS[/] {character_name or '?'} "
        f"({profile.voice} rate={profile.rate} pitch={profile.pitch}): "
        f"{text[:60]!r}…"
    )
    asyncio.run(_generate_async(text, profile, output))
    return TTSResult(
        output_path=output,
        duration_estimate_ms=_estimate_ms(text),
        cached=False,
        word_boundaries=[],
    )


def _synthesize_openai_dispatch(
    text: str,
    profile: VoiceProfile,
    character_name: str | None,
    *,
    force: bool,
) -> TTSResult:
    """OpenAI TTS yolu — fail olursa edge-tts'e fallback."""
    try:
        from apps.tts.openai_tts import synthesize_openai
        result = synthesize_openai(
            text,
            voice=profile.voice,
            instructions=profile.instructions,
            force=force,
        )
        return TTSResult(
            output_path=result.output_path,
            duration_estimate_ms=_estimate_ms(text),
            cached=result.cached,
            word_boundaries=[],
        )
    except Exception as exc:
        log.warning(
            f"[yellow]OpenAI TTS başarısız ({character_name}): {exc} — edge-tts'e fallback[/]"
        )
        # Fallback: edge-tts default Türkçe ses
        fallback_profile = VoiceProfile(
            voice="tr-TR-AhmetNeural",
            rate="+25%",
        )
        key = _cache_key(text, fallback_profile)
        output = CACHE_DIR / f"{key}.mp3"
        if not output.exists() or force:
            asyncio.run(_generate_async(text, fallback_profile, output))
        return TTSResult(
            output_path=output,
            duration_estimate_ms=_estimate_ms(text),
            cached=False,
            word_boundaries=[],
        )


def _estimate_ms(text: str) -> int:
    """Kaba bir tahmin: ortalama 165 wpm (Türkçe konuşma)."""
    words = max(1, len(text.split()))
    return int((words / 165) * 60 * 1000)
