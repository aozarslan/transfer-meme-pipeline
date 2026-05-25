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
) -> GenerationResult:
    """Bir haberden senaryo üret, DB'ye kaydet."""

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
    response = provider.complete_json(system_prompt, user_prompt)

    try:
        parsed = json.loads(response.content)
    except json.JSONDecodeError as exc:
        log.error(f"[red]LLM JSON parse edilemedi[/]: {exc}\n{response.content[:500]}")
        raise

    scenario = Scenario(
        news_id=news.id,
        template=template,
        title=parsed.get("title", "(başlıksız)"),
        duration_seconds=parsed.get("duration_seconds", 25),
        scenes=parsed.get("scenes", []),
        raw_prompt=user_prompt,
        raw_response=response.content,
        model=response.model,
        humor_level=settings.humor_level,
        status=ScenarioStatus.DRAFT,
    )
    session.add(scenario)
    session.flush()
    log.info(f"[green]✓[/] Senaryo #{scenario.id} kaydedildi: {scenario.title}")

    return GenerationResult(scenario=scenario, cast=cast, raw_response=response.content)
