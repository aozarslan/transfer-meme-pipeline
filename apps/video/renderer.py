"""Python ↔ Remotion köprüsü.

Bir Scenario'yu DB'den okur, Remotion template'ine uygun props JSON'ı oluşturur
ve `npx remotion render` subprocess'ini çalıştırır.
"""
from __future__ import annotations

import json
import subprocess
import unicodedata
from dataclasses import dataclass
from pathlib import Path

from sqlalchemy.orm import Session

from apps.scenario.matcher import match_clubs
from shared.db.models import Scenario, ScenarioTemplate
from shared.utils.logging import get_logger

log = get_logger(__name__)

REMOTION_DIR = Path(__file__).resolve().parent / "remotion"
OUTPUT_DIR = Path(__file__).resolve().parent.parent.parent / "data" / "output"

# Şablon → Remotion composition id eşlemesi
COMPOSITION_IDS = {
    ScenarioTemplate.TARAFTAR_REAKSIYON: "taraftar-reaksiyon",
    # Diğerleri faz 1'in ilerleyen aşamalarında eklenecek
    # ScenarioTemplate.BREAKING_NEWS: "breaking-news",
    # ScenarioTemplate.KULUP_TOPLANTISI: "kulup-toplantisi",
    # ScenarioTemplate.IC_SES: "ic-ses",
    # ScenarioTemplate.PART_SERISI: "part-serisi",
}


@dataclass
class RenderResult:
    output_path: Path
    duration_seconds: float
    size_mb: float


def _slug(text: str) -> str:
    """Türkçe karakterleri ASCII'ye normalize et."""
    nfkd = unicodedata.normalize("NFKD", text)
    ascii_only = nfkd.encode("ascii", "ignore").decode("ascii")
    return (
        ascii_only.lower()
        .replace("ç", "c").replace("ğ", "g").replace("ı", "i")
        .replace("ö", "o").replace("ş", "s").replace("ü", "u")
        .replace(" ", "_")
    )


def build_props(scenario: Scenario, session: Session) -> dict:
    """Scenario'yu Remotion'ın beklediği props JSON formatına çevir."""
    news = scenario.news
    text = f"{news.title} {news.content or ''}"
    clubs = match_clubs(text, session)
    primary_club = clubs[0] if clubs else None

    return {
        "title": scenario.title,
        "duration_seconds": scenario.duration_seconds,
        "scenes": scenario.scenes or [],
        "caption": _try_field(scenario.raw_response, "caption"),
        "hashtags": _try_field(scenario.raw_response, "hashtags") or [],
        "club_slug": _slug(primary_club.name) if primary_club else None,
        "color_primary": primary_club.color_primary if primary_club else None,
        "color_secondary": primary_club.color_secondary if primary_club else None,
    }


def _try_field(raw_json: str | None, field: str):
    if not raw_json:
        return None
    try:
        return json.loads(raw_json).get(field)
    except (json.JSONDecodeError, TypeError):
        return None


def render_scenario(scenario: Scenario, session: Session, *, output_name: str | None = None) -> RenderResult:
    """Senaryoyu video'ya render et."""
    if scenario.template not in COMPOSITION_IDS:
        raise ValueError(
            f"Şablon henüz Remotion'da implement değil: {scenario.template.value}"
        )

    composition_id = COMPOSITION_IDS[scenario.template]
    props = build_props(scenario, session)

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    output_filename = output_name or f"scenario_{scenario.id}_{composition_id}.mp4"
    output_path = OUTPUT_DIR / output_filename

    log.info(
        f"[bold]Render başlıyor[/] composition={composition_id} "
        f"→ {output_path.relative_to(OUTPUT_DIR.parent.parent)}"
    )

    cmd = [
        "npx",
        "--no-install",
        "remotion",
        "render",
        composition_id,
        str(output_path),
        f"--props={json.dumps(props)}",
    ]
    proc = subprocess.run(
        cmd, cwd=REMOTION_DIR, capture_output=True, text=True
    )
    if proc.returncode != 0:
        log.error(f"[red]Remotion render başarısız:[/]\n{proc.stderr[-2000:]}")
        raise RuntimeError(f"Render failed with exit {proc.returncode}")

    size_mb = output_path.stat().st_size / (1024 * 1024)
    duration = sum(s.get("duration_ms", 0) for s in props["scenes"]) / 1000.0

    log.info(
        f"[bold green]✓ Render tamam[/] "
        f"{output_path.name} ({size_mb:.1f} MB, {duration:.1f}s)"
    )
    return RenderResult(output_path=output_path, duration_seconds=duration, size_mb=size_mb)
