"""transferhaberleri CLI.

Komutlar:
    init-db       — tabloları oluştur
    seed          — characters.yaml + sources.yaml verilerini yükle
    ingest        — kaynaklardan haber çek
    list-news     — son haberleri listele
    generate ID   — bir haber için senaryo üret
    demo          — uçtan-uca demo (ingest yoksa ilk haberi al, senaryo üret)

Kullanım:
    python -m apps.cli demo
"""
from __future__ import annotations

import json

import click
from rich.console import Console
from rich.panel import Panel
from rich.table import Table
from sqlalchemy import desc, select

from apps.ingestion.runner import run_ingestion
from apps.scenario.generator import generate_scenario
from apps.video.renderer import render_scenario
from shared.db.base import init_db, session_scope
from shared.db.models import News, NewsStatus, Scenario, ScenarioTemplate
from shared.db.seed import seed_all
from shared.utils.logging import get_logger

log = get_logger(__name__)
console = Console()


@click.group()
def cli() -> None:
    """transferhaberleri — futbol meme pipeline."""


@cli.command("init-db")
def cmd_init_db() -> None:
    """Veritabanı tablolarını oluştur."""
    init_db()
    console.print("[bold green]✓[/] Veritabanı hazır.")


@cli.command()
def seed() -> None:
    """data/characters.yaml + data/sources.yaml'i DB'ye yükle."""
    init_db()
    seed_all()


@cli.command()
@click.option("--source", "source_name", help="Sadece bu kaynağı çek", default=None)
def ingest(source_name: str | None) -> None:
    """Aktif kaynaklardan haberleri çek."""
    summary = run_ingestion(source_names=[source_name] if source_name else None)
    console.print(
        Panel.fit(
            f"[bold]Kaynaklar:[/] {summary.total_sources}\n"
            f"[bold]Çekilen:[/] {summary.total_fetched}\n"
            f"[bold green]Yeni:[/] {summary.total_new}\n"
            f"[dim]Atlanan (dedup):[/] {summary.total_skipped}\n"
            f"[red]Hatalar:[/] {len(summary.errors)}",
            title="Ingestion Özeti",
            border_style="cyan",
        )
    )


@cli.command("list-news")
@click.option("--limit", default=20, help="Kaç haber gösterilsin")
@click.option("--status", default=None, help="Status filtresi (pending/scored/generated/ignored)")
def list_news(limit: int, status: str | None) -> None:
    """Son haberleri tablo olarak göster."""
    with session_scope() as s:
        q = select(News).order_by(desc(News.fetched_at)).limit(limit)
        if status:
            q = q.where(News.status == NewsStatus(status))
        rows = s.scalars(q).all()

        if not rows:
            console.print("[yellow]Hiç haber yok. `ingest` çalıştır.[/]")
            return

        table = Table(title=f"Son {len(rows)} haber", show_lines=False)
        table.add_column("ID", style="dim")
        table.add_column("Kaynak", style="cyan")
        table.add_column("Başlık")
        table.add_column("Status", style="magenta")
        table.add_column("Tarih", style="dim")

        for n in rows:
            table.add_row(
                str(n.id),
                n.source.name if n.source else "?",
                n.title[:80],
                n.status.value,
                n.fetched_at.strftime("%Y-%m-%d %H:%M") if n.fetched_at else "?",
            )
        console.print(table)


@cli.command()
@click.argument("news_id", type=int)
@click.option("--template", type=click.Choice([t.value for t in ScenarioTemplate]), default=None)
@click.option("--dry-run", is_flag=True, help="LLM'i çağırmadan sadece prompt'u önizle (API key gerektirmez)")
def generate(news_id: int, template: str | None, dry_run: bool) -> None:
    """Bir haber için senaryo üret."""
    with session_scope() as s:
        news = s.get(News, news_id)
        if not news:
            console.print(f"[red]Haber bulunamadı: id={news_id}[/]")
            raise click.Abort()

        tmpl = ScenarioTemplate(template) if template else None
        if dry_run:
            _dry_run_preview(news, s, template=tmpl)
            return

        result = generate_scenario(news, s, template=tmpl)
        _print_scenario(result.scenario)


@cli.command()
@click.argument("scenario_id", type=int)
@click.option("--output", "output_name", default=None, help="Çıktı dosya adı")
def render(scenario_id: int, output_name: str | None) -> None:
    """Bir senaryoyu video'ya render et (Remotion)."""
    with session_scope() as s:
        scenario = s.get(Scenario, scenario_id)
        if not scenario:
            console.print(f"[red]Senaryo bulunamadı: id={scenario_id}[/]")
            raise click.Abort()

        result = render_scenario(scenario, s, output_name=output_name)
        console.print(
            Panel.fit(
                f"[bold]Video hazır![/]\n"
                f"Dosya: [cyan]{result.output_path}[/]\n"
                f"Süre: {result.duration_seconds:.1f}s  •  Boyut: {result.size_mb:.1f} MB",
                title="Render",
                border_style="green",
            )
        )


def _dry_run_preview(news: News, session, template: ScenarioTemplate | None) -> None:
    """API key gerektirmeden, LLM'e gidecek prompt'u önizle."""
    from apps.scenario.generator import pick_template
    from apps.scenario.matcher import match_cast
    from apps.scenario.prompts import build_system_prompt, build_user_prompt
    from shared.config import settings

    tmpl = template or pick_template(news)
    cast = match_cast(f"{news.title} {news.content or ''}", session)
    system_prompt = build_system_prompt(tmpl, settings.humor_level)
    user_prompt = build_user_prompt(news.title, news.content, cast.characters, cast.clubs)

    console.print(
        Panel.fit(
            f"[bold]Haber #{news.id}:[/] {news.title}\n"
            f"[dim]Şablon:[/] {tmpl.value}\n"
            f"[dim]Eşleşen kulüpler:[/] {', '.join(c.name for c in cast.clubs) or '(yok)'}\n"
            f"[dim]Seçilen karakterler:[/] {', '.join(c.name for c in cast.characters) or '(yok)'}",
            title="Dry-run Önizleme",
            border_style="yellow",
        )
    )
    console.print(Panel(system_prompt, title="SYSTEM PROMPT", border_style="cyan"))
    console.print(Panel(user_prompt, title="USER PROMPT", border_style="green"))


@cli.command()
@click.option("--api-port", default=8000, help="FastAPI portu")
@click.option("--web-port", default=3000, help="Next.js portu")
def serve(api_port: int, web_port: int) -> None:
    """Dashboard sunucularını başlat (FastAPI + Next.js).

    İki proseti aynı anda çalıştırır:
      - apps.api.main (uvicorn) → http://localhost:8000
      - apps/web (next dev) → http://localhost:3000

    Ctrl+C ile her ikisi de durur.
    """
    import os
    import signal
    import subprocess
    from pathlib import Path
    import time

    project_root = Path(__file__).resolve().parent.parent.parent
    web_dir = project_root / "apps" / "web"
    venv_python = project_root / ".venv" / "bin" / "python"

    console.print(
        Panel.fit(
            f"[bold green]FastAPI:[/]  http://localhost:{api_port}\n"
            f"[bold green]Dashboard:[/] http://localhost:{web_port}\n\n"
            f"[dim]Ctrl+C ile durdur[/]",
            title="🚀 transferhaberleri",
            border_style="green",
        )
    )

    api_proc = subprocess.Popen(
        [str(venv_python), "-m", "uvicorn", "apps.api.main:app", "--port", str(api_port)],
        cwd=str(project_root),
    )
    time.sleep(1)
    web_proc = subprocess.Popen(
        ["npm", "run", "dev", "--", "-p", str(web_port)],
        cwd=str(web_dir),
    )

    def cleanup(*_):
        console.print("\n[yellow]Sunucular durduruluyor...[/]")
        for p in (api_proc, web_proc):
            try:
                p.terminate()
                p.wait(timeout=5)
            except subprocess.TimeoutExpired:
                p.kill()
        os._exit(0)

    signal.signal(signal.SIGINT, cleanup)
    signal.signal(signal.SIGTERM, cleanup)

    try:
        api_proc.wait()
    except KeyboardInterrupt:
        cleanup()


@cli.command()
def demo() -> None:
    """Uçtan-uca demo: gerekirse ingest et, ilk uygun haberi al, senaryo üret."""
    init_db()

    with session_scope() as s:
        existing = s.scalar(select(News).limit(1))
    if not existing:
        console.print("[dim]Hiç haber yok, önce seed + ingest çalıştırılıyor…[/]")
        seed_all()
        run_ingestion()

    with session_scope() as s:
        # Tercihen başlıkta transfer/imza/anlaşma geçen
        candidates = s.scalars(
            select(News).order_by(desc(News.fetched_at)).limit(50)
        ).all()
        target = None
        for n in candidates:
            t = (n.title or "").lower()
            if any(k in t for k in ("transfer", "imza", "anlaşma", "bonservis", "sözleşme")):
                target = n
                break
        target = target or (candidates[0] if candidates else None)

        if not target:
            console.print("[red]Hiç haber bulunamadı.[/]")
            return

        console.print(
            Panel.fit(
                f"[bold]Seçilen Haber[/] #{target.id}\n"
                f"[cyan]{target.source.name if target.source else '?'}[/]\n"
                f"{target.title}",
                title="Demo",
                border_style="green",
            )
        )

        result = generate_scenario(target, s)
        _print_scenario(result.scenario)


def _print_scenario(scenario: Scenario) -> None:
    console.print()
    console.print(
        Panel.fit(
            f"[bold]{scenario.title}[/]\n"
            f"[dim]Şablon: {scenario.template.value}  •  "
            f"Süre: {scenario.duration_seconds}s  •  "
            f"Model: {scenario.model}[/]",
            title=f"Senaryo #{scenario.id}",
            border_style="magenta",
        )
    )

    for scene in scenario.scenes or []:
        char = scene.get("character", "?")
        dialog = scene.get("dialog", "")
        visual = scene.get("visual_note", "")
        emotion = scene.get("emotion", "")
        dur = scene.get("duration_ms", 0)
        console.print(
            f"\n[bold cyan]{scene.get('scene_id', '?')}. {char}[/] "
            f"[dim]({emotion}, {dur}ms)[/]\n"
            f"  [yellow]\"{dialog}\"[/]\n"
            f"  [dim italic]Görsel: {visual}[/]"
        )

    try:
        parsed = json.loads(scenario.raw_response or "{}")
        caption = parsed.get("caption")
        tags = parsed.get("hashtags") or []
        if caption or tags:
            console.print(
                f"\n[bold]Caption:[/] {caption or '-'}\n"
                f"[bold]Hashtags:[/] {' '.join(tags)}"
            )
    except (json.JSONDecodeError, TypeError):
        pass


if __name__ == "__main__":
    cli()
