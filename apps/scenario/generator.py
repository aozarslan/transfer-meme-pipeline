"""Senaryo üretici. Haber → şablon seçimi → LLM çağrısı → DB'ye kayıt."""
from __future__ import annotations

import json
import random
from dataclasses import dataclass

from sqlalchemy.orm import Session

from apps.scenario.llm import get_provider
from apps.scenario.matcher import CastMatch, match_cast
from apps.scenario.memory import build_memory_block
from apps.scenario.prompts import build_system_prompt, build_user_prompt
from shared.config import settings
from shared.db.models import News, Scenario, ScenarioStatus, ScenarioTemplate
from shared.utils.logging import get_logger
from shared.utils.run_log import log_run

log = get_logger(__name__)


@dataclass
class GenerationResult:
    scenario: Scenario
    cast: CastMatch
    raw_response: str


def pick_template(news: News) -> ScenarioTemplate:
    """Hangi şablonu kullanacağımıza basit bir heuristic.

    İleride: haberin türüne göre (kesin transfer, söylenti, sözleşme, sakatlık)
    daha akıllı seçim. Şimdilik rastgele ama "Here we go" gibi kesin haberlerde
    BREAKING_NEWS'a meylet.
    """
    title = (news.title or "").lower()
    if any(k in title for k in ("son dakika", "şok", "resmi", "imza", "here we go")):
        return ScenarioTemplate.BREAKING_NEWS
    return random.choice(
        [
            ScenarioTemplate.BREAKING_NEWS,
            ScenarioTemplate.KULUP_TOPLANTISI,
            ScenarioTemplate.IC_SES,
            ScenarioTemplate.TARAFTAR_REAKSIYON,
        ]
    )


def generate_scenario(
    news: News,
    session: Session,
    *,
    template: ScenarioTemplate | None = None,
    provider_name: str = "openai",
    quality_threshold: float = 6.5,
    max_attempts: int = 2,
) -> GenerationResult:
    """Bir haberden senaryo üret, DB'ye kaydet.

    Args:
        quality_threshold: 0-10. Üretilen senaryo bu skorun altındaysa yeniden üretilir.
        max_attempts: Toplam deneme sayısı (1 = sadece bir kez, regen yok).
    """
    template = template or pick_template(news)
    log.info(f"[bold]Senaryo üretiliyor[/] news={news.id} template={template.value}")

    cast = match_cast(f"{news.title} {news.content or ''}", session)
    if not cast.characters:
        log.warning(
            "[yellow]Hiç kulüp/karakter eşleşmedi[/] — free agents kullanılacak (TODO)"
        )

    system_prompt = build_system_prompt(template, settings.humor_level)
    user_prompt = build_user_prompt(
        news_title=news.title,
        news_content=news.content,
        cast=cast.characters,
        clubs=cast.clubs,
    )
    # Karakter memory — geçmiş replikleri tekrar etmesin
    char_names = [c.name for c in cast.characters]
    memory = build_memory_block(char_names, session)
    if memory:
        user_prompt = user_prompt + memory

    provider = get_provider(provider_name)

    best_scenario: Scenario | None = None
    best_score = -1.0
    best_feedback = ""

    for attempt in range(1, max_attempts + 1):
        attempt_user = user_prompt
        if attempt > 1 and best_feedback:
            attempt_user = (
                user_prompt
                + f"\n\n## ÖNCEKİ DENEMENİN KUSURU\n{best_feedback}\n"
                "Bu sefer daha iyi yap — özellikle bu eleştirilere dikkat et."
            )

        response = provider.complete_json(system_prompt, attempt_user)
        try:
            parsed = json.loads(response.content)
        except json.JSONDecodeError as exc:
            log.error(f"[red]LLM JSON parse edilemedi[/] (deneme {attempt}): {exc}")
            continue

        scenario = Scenario(
            news_id=news.id,
            template=template,
            title=parsed.get("title", "(başlıksız)"),
            duration_seconds=parsed.get("duration_seconds", 25),
            scenes=parsed.get("scenes", []),
            raw_prompt=attempt_user,
            raw_response=response.content,
            model=response.model,
            humor_level=settings.humor_level,
            status=ScenarioStatus.DRAFT,
        )
        session.add(scenario)
        session.flush()

        # Kalite ölç
        try:
            from apps.scenario.quality import score_scenario
            quality = score_scenario(scenario, provider_name=provider_name)
            log.info(
                f"  ⓘ Deneme {attempt} kalite: overall={quality.overall:.1f} "
                f"(humor={quality.humor:.0f} hook={quality.hook:.0f} "
                f"punchline={quality.punchline:.0f} div={quality.diversity:.0f})"
            )
            log.info(f"    feedback: {quality.feedback}")
        except Exception as exc:
            log.warning(f"Quality score hata: {exc}")
            quality_overall = 5.0
            quality_feedback = ""
        else:
            quality_overall = quality.overall
            quality_feedback = quality.feedback

        # MIN SAHNE penalty — HIKAYE şablonu için 10 sahne ZORUNLU
        # 10'un altında her sahne için 1.5 puan ceza → auto-regen tetikler
        scene_count = len(parsed.get("scenes", []))
        if template == ScenarioTemplate.HIKAYE and scene_count < 10:
            penalty = (10 - scene_count) * 1.5
            quality_overall = max(0, quality_overall - penalty)
            log.info(f"  ⚠ HIKAYE sahne sayısı={scene_count} < 10 → penalty -{penalty:.1f}")

        # En iyi sonucu tut
        if quality_overall > best_score:
            if best_scenario is not None:
                # Eskiyi sil (daha kötüymüş)
                session.delete(best_scenario)
            best_scenario = scenario
            best_score = quality_overall
            best_feedback = quality_feedback
        else:
            # Yeni daha kötüyse, yeni olanı sil
            session.delete(scenario)

        # Yeterince iyi mi?
        if best_score >= quality_threshold:
            log.info(f"[green]✓[/] Eşiği geçti (>= {quality_threshold})")
            break

    if best_scenario is None:
        log_run(
            kind="scenario", status="error",
            target_type="news", target_id=news.id,
            message="Hiçbir denemede valid senaryo üretilemedi",
        )
        raise RuntimeError("Hiçbir denemede valid senaryo üretilemedi")

    log.info(
        f"[green]✓[/] Senaryo #{best_scenario.id} kaydedildi "
        f"(kalite={best_score:.1f}): {best_scenario.title}"
    )
    log_run(
        kind="scenario", status="ok",
        target_type="scenario", target_id=best_scenario.id,
        message=f"template={template.value} quality={best_score:.1f}",
        metadata={
            "template": template.value,
            "scenes": len(best_scenario.scenes or []),
            "quality_score": best_score,
        },
    )

    return GenerationResult(
        scenario=best_scenario,
        cast=cast,
        raw_response=best_scenario.raw_response or "",
    )
