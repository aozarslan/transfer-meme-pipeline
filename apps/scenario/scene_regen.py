"""Tek sahne yeniden yazıcı.

Mevcut bir senaryodaki SAHNEYİ yeniden üretir. Tüm senaryoyu değiştirmek yerine
tek sahnenin replik+visual_note alanlarını LLM ile yeniler. Karakter, emotion,
gesture, duration korunur (override istenmediği sürece).

Kullanım:
    new_scene = regenerate_scene(scenario, scene_idx=2, session=s)
"""
from __future__ import annotations

import json

from sqlalchemy.orm import Session

from apps.scenario.llm import get_provider
from apps.scenario.memory import build_memory_block
from shared.config import settings
from shared.db.models import News, Scenario
from shared.utils.logging import get_logger

log = get_logger(__name__)


def _build_regen_prompt(
    scenario: Scenario,
    target_idx: int,
    *,
    hint: str | None = None,
    session: Session,
) -> tuple[str, str]:
    """Tek sahne için system + user prompt üret.

    Returns:
        (system_prompt, user_prompt)
    """
    scenes = scenario.scenes or []
    if target_idx < 0 or target_idx >= len(scenes):
        raise ValueError(f"Sahne index hatalı: {target_idx} (toplam {len(scenes)})")

    target = scenes[target_idx]

    # Bağlam: önceki ve sonraki sahneler
    prev_scene = scenes[target_idx - 1] if target_idx > 0 else None
    next_scene = scenes[target_idx + 1] if target_idx < len(scenes) - 1 else None

    news = scenario.news
    news_title = news.title if news else "(haber yok)"

    system = (
        "Sen Türk futbol mizahı yazan bir senaristsin. Tek bir sahne için yeni replik üreteceksin.\n"
        "Mizah kuralları:\n"
        "- ABARTI MERDİVENİ: küçük olaydan büyük benzetmeye çıkar\n"
        "- PUNCHLINE TWIST: ciddi başla, son cümlede twist yap\n"
        "- SOKAK AĞZI: kısa, vurucu, gündelik konuşma\n"
        "- CATCHPHRASE TWIST: karakterin bilinen kalıbını ters yüz et\n"
        "- GÜNDELİK KÖPRÜ: futbol terimini günlük hayata bağla\n\n"
        "Yanıtın SADECE şu JSON formatında olsun:\n"
        '{"dialog": "...", "visual_note": "..."}\n'
        "Replik 80-180 karakter arası. visual_note kamera/sahne yönü için kısa İngilizce/Türkçe karışık not."
    )

    parts = [
        f"# Haber\n{news_title}",
        f"\n# Senaryo başlığı\n{scenario.title}",
        f"\n# Şablon\n{scenario.template.value if scenario.template else '?'}",
    ]

    if prev_scene:
        parts.append(
            f"\n# Önceki sahne ({prev_scene.get('character', '?')})\n"
            f'"{prev_scene.get("dialog", "")}"'
        )

    parts.append(
        f"\n# Yenilenecek sahne\n"
        f"Karakter: {target.get('character', '?')}\n"
        f"Duygu: {target.get('emotion', 'normal')}\n"
        f"Mevcut replik (BUNU TEKRAR ETME): \"{target.get('dialog', '')}\"\n"
    )

    if next_scene:
        parts.append(
            f"\n# Sonraki sahne ({next_scene.get('character', '?')})\n"
            f'"{next_scene.get("dialog", "")}"'
        )

    if hint:
        parts.append(f"\n# KULLANICI YÖNERGESİ\n{hint}")

    # Karakter memory — geçmiş repliklere de dikkat
    memory = build_memory_block([target.get("character", "")], session, per_char_limit=4)
    if memory:
        parts.append(memory)

    parts.append(
        "\n# Görev\n"
        f"`{target.get('character', '?')}` karakteri için YENİ ve TAZE bir replik yaz. "
        "Önceki/sonraki sahneye bağlantılı ama akıcı. Mevcut replikten farklı yapı + farklı punchline."
    )

    return system, "\n".join(parts)


def regenerate_scene(
    scenario: Scenario,
    scene_idx: int,
    session: Session,
    *,
    hint: str | None = None,
    provider_name: str = "openai",
) -> dict:
    """Tek sahnenin replik+visual_note alanlarını yeniler.

    Args:
        hint: Kullanıcının "daha alaycı yap", "Aziz Yıldırım'a sataş" gibi yönergesi

    Returns:
        Güncellenmiş sahne dict'i (orijinal alanlar + yeni dialog/visual_note)
    """
    system, user = _build_regen_prompt(scenario, scene_idx, hint=hint, session=session)

    log.info(
        f"[bold]Sahne yenileniyor[/] senaryo={scenario.id} idx={scene_idx} "
        f"karakter={scenario.scenes[scene_idx].get('character', '?')}"
    )

    provider = get_provider(provider_name)
    response = provider.complete_json(system, user, temperature=0.9)

    try:
        parsed = json.loads(response.content)
    except json.JSONDecodeError:
        log.error(f"[red]JSON parse hatası[/]: {response.content[:300]}")
        raise

    if "dialog" not in parsed:
        raise ValueError(f"LLM 'dialog' döndürmedi: {parsed}")

    # Sadece dialog ve visual_note'u güncelle, diğer alanlar korunur
    original = scenario.scenes[scene_idx].copy()
    original["dialog"] = parsed["dialog"]
    if "visual_note" in parsed and parsed["visual_note"]:
        original["visual_note"] = parsed["visual_note"]

    log.info(f"[green]✓ Sahne {scene_idx} yenilendi[/]: {parsed['dialog'][:80]}")
    return original
