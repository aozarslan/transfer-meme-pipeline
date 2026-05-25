"""transferhaberleri FastAPI backend.

Çalıştır:
    uvicorn apps.api.main:app --reload --port 8000

Endpoints:
    GET    /api/stats                       — Dashboard sayaçları
    GET    /api/news                        — Haber listesi (filtre+arama)
    GET    /api/news/{id}                   — Tek haber
    POST   /api/news/ingest                 — Async ingestion
    GET    /api/scenarios                   — Senaryolar
    GET    /api/scenarios/{id}              — Senaryo + sahneler
    POST   /api/scenarios/generate          — Haberden senaryo üret
    PATCH  /api/scenarios/{id}              — Status update (approve/reject)
    POST   /api/scenarios/{id}/render       — Video render tetikle
    GET    /api/scenarios/{id}/video        — Üretilen mp4'ü servis et
    GET    /api/clubs                       — Kulüpler
    GET    /api/characters                  — Karakterler
"""
from __future__ import annotations

import asyncio
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Literal

from fastapi import BackgroundTasks, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field
from sqlalchemy import and_, desc, func, or_, select

from apps.ingestion.runner import run_ingestion
from apps.scenario.generator import generate_scenario
from apps.scenario.scorer import score_news_and_save
from apps.video.renderer import render_scenario
from shared.config import DATA_DIR, settings
from shared.db.base import session_scope
from shared.db.models import (
    Character,
    Club,
    News,
    NewsStatus,
    Scenario,
    ScenarioStatus,
    ScenarioTemplate,
    Source,
)
from shared.utils.logging import get_logger

log = get_logger(__name__)

app = FastAPI(
    title="transferhaberleri API",
    version="0.1.0",
    description="Türkiye futbol transfer haberlerini AI meme video'larına dönüştüren backend.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

executor = ThreadPoolExecutor(max_workers=2)


# ============ Pydantic schemas ============

class SourceOut(BaseModel):
    id: int
    name: str
    type: str
    enabled: bool

    @classmethod
    def from_orm(cls, s: Source) -> "SourceOut":
        return cls(id=s.id, name=s.name, type=s.type.value, enabled=s.enabled)


class NewsOut(BaseModel):
    id: int
    title: str
    content: str | None = None
    url: str | None = None
    source: str
    status: str
    fetched_at: str
    detected_clubs: list[str] | None = None
    is_transfer: bool | None = None
    viral_score: float | None = None
    summary: str | None = None

    @classmethod
    def from_orm(cls, n: News) -> "NewsOut":
        return cls(
            id=n.id,
            title=n.title,
            content=n.content,
            url=n.url,
            source=n.source.name if n.source else "?",
            status=n.status.value,
            fetched_at=n.fetched_at.isoformat() if n.fetched_at else "",
            detected_clubs=n.detected_clubs,
            is_transfer=n.is_transfer,
            viral_score=n.viral_score,
            summary=n.summary,
        )


class SceneOut(BaseModel):
    scene_id: int
    character: str
    dialog: str
    visual_note: str | None = None
    duration_ms: int
    emotion: str | None = None


class ScenarioOut(BaseModel):
    id: int
    news_id: int
    news_title: str
    title: str
    template: str
    duration_seconds: int
    status: str
    created_at: str
    scenes: list[dict]
    model: str | None = None
    humor_level: int | None = None
    has_video: bool = False
    caption: str | None = None
    hashtags: list[str] | None = None

    @classmethod
    def from_orm(cls, s: Scenario, video_path: Path | None = None) -> "ScenarioOut":
        import json
        caption = None
        hashtags = None
        if s.raw_response:
            try:
                parsed = json.loads(s.raw_response)
                caption = parsed.get("caption")
                hashtags = parsed.get("hashtags")
            except (json.JSONDecodeError, TypeError):
                pass
        return cls(
            id=s.id,
            news_id=s.news_id,
            news_title=s.news.title if s.news else "?",
            title=s.title,
            template=s.template.value,
            duration_seconds=s.duration_seconds,
            status=s.status.value,
            created_at=s.created_at.isoformat() if s.created_at else "",
            scenes=s.scenes or [],
            model=s.model,
            humor_level=s.humor_level,
            has_video=video_path is not None and video_path.exists(),
            caption=caption,
            hashtags=hashtags,
        )


class GenerateRequest(BaseModel):
    news_id: int
    template: Literal[
        "breaking_news", "kulup_toplantisi", "ic_ses", "taraftar_reaksiyon", "part_serisi"
    ] | None = None


class SceneInput(BaseModel):
    scene_id: int
    character: str
    dialog: str
    visual_note: str | None = None
    duration_ms: int = 4000
    emotion: str | None = None
    gesture: str | None = None


class ScenarioUpdateRequest(BaseModel):
    """Senaryo update — alanlar opsiyonel, sadece gönderilenler güncellenir."""
    status: Literal["draft", "approved", "rejected", "produced"] | None = None
    title: str | None = None
    scenes: list[SceneInput] | None = None
    duration_seconds: int | None = None


class ScenarioCreateRequest(BaseModel):
    """Manuel boş senaryo oluştur (UI'dan)."""
    news_id: int
    template: Literal[
        "breaking_news", "kulup_toplantisi", "ic_ses", "taraftar_reaksiyon", "part_serisi"
    ] = "taraftar_reaksiyon"
    title: str | None = None
    scenes: list[SceneInput] = Field(default_factory=list)


class ClubOut(BaseModel):
    id: int
    name: str
    aliases: list[str] | None = None
    color_primary: str | None = None
    color_secondary: str | None = None
    background_pattern: str | None = None
    music_theme: str | None = None
    character_count: int = 0


class CharacterOut(BaseModel):
    id: int
    name: str
    club: str | None = None
    role: str | None = None
    personality: str | None = None
    catchphrases: list[str] | None = None


# ============ Stats ============

@app.get("/api/stats")
def stats() -> dict:
    with session_scope() as s:
        news_total = s.scalar(select(func.count(News.id))) or 0
        news_pending = s.scalar(
            select(func.count(News.id)).where(News.status == NewsStatus.PENDING)
        ) or 0
        scenarios_total = s.scalar(select(func.count(Scenario.id))) or 0
        scenarios_draft = s.scalar(
            select(func.count(Scenario.id)).where(Scenario.status == ScenarioStatus.DRAFT)
        ) or 0
        scenarios_approved = s.scalar(
            select(func.count(Scenario.id)).where(Scenario.status == ScenarioStatus.APPROVED)
        ) or 0
        clubs_count = s.scalar(select(func.count(Club.id))) or 0
        characters_count = s.scalar(select(func.count(Character.id))) or 0
        sources_count = s.scalar(select(func.count(Source.id))) or 0

        # Rendered video sayısı (data/output/*.mp4)
        output_dir = DATA_DIR / "output"
        videos_count = len(list(output_dir.glob("*.mp4"))) if output_dir.exists() else 0

        return {
            "news": {"total": news_total, "pending": news_pending},
            "scenarios": {
                "total": scenarios_total,
                "draft": scenarios_draft,
                "approved": scenarios_approved,
            },
            "videos": {"total": videos_count},
            "clubs": clubs_count,
            "characters": characters_count,
            "sources": sources_count,
        }


# ============ News ============

@app.get("/api/news")
def list_news(
    status: str | None = None,
    search: str | None = None,
    club: str | None = None,
    sort: Literal["recent", "score"] = "recent",
    only_transfers: bool = False,
    limit: int = Query(50, le=200),
    offset: int = 0,
) -> dict:
    with session_scope() as s:
        query = select(News)
        if status:
            try:
                query = query.where(News.status == NewsStatus(status))
            except ValueError:
                raise HTTPException(400, f"Geçersiz status: {status}")
        if search:
            query = query.where(News.title.contains(search))
        if club:
            query = query.where(News.title.contains(club))
        if only_transfers:
            query = query.where(News.is_transfer.is_(True))

        total = s.scalar(select(func.count()).select_from(query.subquery()))

        if sort == "score":
            # viral_score null olanları sona at
            order = (News.viral_score.is_(None), desc(News.viral_score), desc(News.fetched_at))
        else:
            order = (desc(News.fetched_at),)

        rows = s.scalars(query.order_by(*order).limit(limit).offset(offset)).all()
        return {
            "total": total,
            "items": [NewsOut.from_orm(n) for n in rows],
        }


@app.get("/api/news/{news_id}")
def get_news(news_id: int) -> NewsOut:
    with session_scope() as s:
        n = s.get(News, news_id)
        if not n:
            raise HTTPException(404, "Haber bulunamadı")
        return NewsOut.from_orm(n)


@app.post("/api/news/ingest")
def trigger_ingest(background: BackgroundTasks) -> dict:
    """Aktif kaynakları çekmeyi tetikle. Async döner, log'a yazar."""
    background.add_task(run_ingestion)
    return {"status": "started", "message": "İngestion arka planda başladı"}


@app.post("/api/news/{news_id}/score")
def score_single_news(news_id: int) -> NewsOut:
    """Tek haberi LLM ile puanla."""
    with session_scope() as s:
        n = s.get(News, news_id)
        if not n:
            raise HTTPException(404, "Haber bulunamadı")
        try:
            scored = score_news_and_save(n, s)
        except Exception as exc:
            raise HTTPException(500, f"Skor hesaplanamadı: {exc}")
        return NewsOut.from_orm(scored)


@app.post("/api/news/score-all")
def score_all_pending(background: BackgroundTasks, limit: int = Query(20, le=100)) -> dict:
    """Skorsuz haberleri arka planda puanla. limit ile sınırla — maliyet kontrolü."""

    def _run() -> None:
        with session_scope() as s:
            pending = s.scalars(
                select(News)
                .where(News.viral_score.is_(None))
                .order_by(desc(News.fetched_at))
                .limit(limit)
            ).all()
            log.info(f"[bold]Skorlanacak haber:[/] {len(pending)}")
            for n in pending:
                try:
                    score_news_and_save(n, s)
                except Exception as exc:
                    log.warning(f"Skor başarısız (id={n.id}): {exc}")

    background.add_task(_run)
    return {"status": "started", "limit": limit}


# ============ Scenarios ============

def _video_path_for(scenario_id: int) -> Path:
    """Senaryo için bir video çıktı dosyası bul (varsa)."""
    output_dir = DATA_DIR / "output"
    candidates = list(output_dir.glob(f"scenario_{scenario_id}_*.mp4"))
    if candidates:
        # En yeniyi al
        return max(candidates, key=lambda p: p.stat().st_mtime)
    return output_dir / f"scenario_{scenario_id}.mp4"


@app.get("/api/scenarios")
def list_scenarios(
    status: str | None = None,
    template: str | None = None,
    limit: int = Query(50, le=200),
    offset: int = 0,
) -> dict:
    with session_scope() as s:
        query = select(Scenario)
        if status:
            try:
                query = query.where(Scenario.status == ScenarioStatus(status))
            except ValueError:
                raise HTTPException(400, f"Geçersiz status: {status}")
        if template:
            try:
                query = query.where(Scenario.template == ScenarioTemplate(template))
            except ValueError:
                raise HTTPException(400, f"Geçersiz template: {template}")

        total = s.scalar(select(func.count()).select_from(query.subquery()))
        rows = s.scalars(
            query.order_by(desc(Scenario.created_at)).limit(limit).offset(offset)
        ).all()
        items = []
        for sc in rows:
            video = _video_path_for(sc.id)
            items.append(ScenarioOut.from_orm(sc, video_path=video))
        return {"total": total, "items": items}


@app.get("/api/scenarios/{scenario_id}")
def get_scenario(scenario_id: int) -> ScenarioOut:
    with session_scope() as s:
        sc = s.get(Scenario, scenario_id)
        if not sc:
            raise HTTPException(404, "Senaryo bulunamadı")
        video = _video_path_for(sc.id)
        return ScenarioOut.from_orm(sc, video_path=video)


@app.post("/api/scenarios/generate")
def post_generate(req: GenerateRequest) -> ScenarioOut:
    with session_scope() as s:
        news = s.get(News, req.news_id)
        if not news:
            raise HTTPException(404, "Haber bulunamadı")

        tmpl = ScenarioTemplate(req.template) if req.template else None
        try:
            result = generate_scenario(news, s, template=tmpl)
        except Exception as exc:
            log.exception("Senaryo üretim hatası")
            raise HTTPException(500, f"Üretim hatası: {exc}")
        return ScenarioOut.from_orm(result.scenario)


@app.patch("/api/scenarios/{scenario_id}")
def patch_scenario(scenario_id: int, req: ScenarioUpdateRequest) -> ScenarioOut:
    with session_scope() as s:
        sc = s.get(Scenario, scenario_id)
        if not sc:
            raise HTTPException(404, "Senaryo bulunamadı")

        if req.status is not None:
            try:
                sc.status = ScenarioStatus(req.status)
            except ValueError:
                raise HTTPException(400, f"Geçersiz status: {req.status}")

        if req.title is not None:
            sc.title = req.title

        if req.scenes is not None:
            # SceneInput modelinden dict listesine dönüştür, mevcut alanları koru
            new_scenes = []
            for sin in req.scenes:
                scene_dict = sin.model_dump(exclude_none=True)
                # Mevcut sahnede audio_url ve audio_amplitudes varsa koru (dialog değişmediyse)
                old_scene = next((s for s in (sc.scenes or []) if s.get("scene_id") == sin.scene_id), None)
                if old_scene and old_scene.get("dialog") == sin.dialog:
                    for preserve in ("audio_url", "audio_duration_ms", "audio_amplitudes", "word_boundaries"):
                        if preserve in old_scene:
                            scene_dict[preserve] = old_scene[preserve]
                new_scenes.append(scene_dict)
            sc.scenes = new_scenes
            # JSON list mutation tetikle (SQLAlchemy)
            from sqlalchemy.orm.attributes import flag_modified
            flag_modified(sc, "scenes")

        if req.duration_seconds is not None:
            sc.duration_seconds = req.duration_seconds

        s.flush()
        video = _video_path_for(sc.id)
        return ScenarioOut.from_orm(sc, video_path=video)


@app.post("/api/scenarios")
def create_scenario_manual(req: ScenarioCreateRequest) -> ScenarioOut:
    """Boş veya başlangıç sahneleri olan manuel senaryo oluştur."""
    with session_scope() as s:
        news = s.get(News, req.news_id)
        if not news:
            raise HTTPException(404, "Haber bulunamadı")

        scenes = [sin.model_dump(exclude_none=True) for sin in req.scenes]
        total_ms = sum(sc.get("duration_ms", 4000) for sc in scenes) or 15000

        sc = Scenario(
            news_id=req.news_id,
            template=ScenarioTemplate(req.template),
            title=req.title or f"Manuel - {news.title[:60]}",
            duration_seconds=total_ms // 1000,
            scenes=scenes,
            status=ScenarioStatus.DRAFT,
            model="manual",
            humor_level=settings.humor_level,
        )
        s.add(sc)
        s.flush()
        return ScenarioOut.from_orm(sc)


@app.post("/api/scenarios/{scenario_id}/render")
def post_render(scenario_id: int, background: BackgroundTasks) -> dict:
    """Render'ı arka planda başlat. Frontend polling ile durumu izleyebilir."""

    def _run() -> None:
        with session_scope() as s:
            sc = s.get(Scenario, scenario_id)
            if not sc:
                log.error(f"Senaryo bulunamadı: {scenario_id}")
                return
            try:
                render_scenario(sc, s)
            except Exception:
                log.exception(f"Render başarısız: scenario_id={scenario_id}")

    background.add_task(_run)
    return {"status": "started", "scenario_id": scenario_id}


@app.get("/api/scenarios/{scenario_id}/video")
def get_video(scenario_id: int):
    video = _video_path_for(scenario_id)
    if not video.exists():
        raise HTTPException(404, "Video henüz üretilmedi")
    return FileResponse(
        video,
        media_type="video/mp4",
        filename=video.name,
        headers={"Accept-Ranges": "bytes"},
    )


# ============ Render Queue (toplu render) ============

# Global queue state (in-memory; restart ile sıfırlanır)
RENDER_QUEUE_STATE: dict = {
    "running": False,
    "total": 0,
    "completed": 0,
    "current_id": None,
    "errors": [],
}


@app.post("/api/render-queue")
def trigger_render_queue(background: BackgroundTasks) -> dict:
    """Tüm onaylı (status=approved) senaryoları sırayla render et."""
    if RENDER_QUEUE_STATE["running"]:
        return {"status": "already_running", **RENDER_QUEUE_STATE}

    with session_scope() as s:
        approved = s.scalars(
            select(Scenario.id).where(Scenario.status == ScenarioStatus.APPROVED)
        ).all()
        ids = list(approved)

    if not ids:
        return {"status": "empty", "message": "Onaylı senaryo yok"}

    RENDER_QUEUE_STATE.update({
        "running": True,
        "total": len(ids),
        "completed": 0,
        "current_id": None,
        "errors": [],
    })

    def _run() -> None:
        for sid in ids:
            RENDER_QUEUE_STATE["current_id"] = sid
            try:
                with session_scope() as ss:
                    sc = ss.get(Scenario, sid)
                    if sc:
                        render_scenario(sc, ss)
                RENDER_QUEUE_STATE["completed"] += 1
            except Exception as exc:
                RENDER_QUEUE_STATE["errors"].append({"id": sid, "error": str(exc)[:200]})
                log.exception(f"Queue render başarısız: {sid}")
        RENDER_QUEUE_STATE["running"] = False
        RENDER_QUEUE_STATE["current_id"] = None
        log.info(f"[bold green]Render queue tamam[/] {RENDER_QUEUE_STATE['completed']}/{len(ids)}")

    background.add_task(_run)
    return {"status": "started", "total": len(ids)}


@app.get("/api/render-queue/status")
def render_queue_status() -> dict:
    return RENDER_QUEUE_STATE


# ============ Clubs & Characters ============

@app.get("/api/clubs")
def list_clubs() -> list[ClubOut]:
    with session_scope() as s:
        rows = s.scalars(select(Club).order_by(Club.name)).all()
        return [
            ClubOut(
                id=c.id,
                name=c.name,
                aliases=c.aliases,
                color_primary=c.color_primary,
                color_secondary=c.color_secondary,
                background_pattern=c.background_pattern,
                music_theme=c.music_theme,
                character_count=len(c.characters),
            )
            for c in rows
        ]


@app.get("/api/characters")
def list_characters(club: str | None = None) -> list[CharacterOut]:
    with session_scope() as s:
        query = select(Character)
        if club:
            query = query.join(Club).where(Club.name == club)
        rows = s.scalars(query.order_by(Character.name)).all()
        return [
            CharacterOut(
                id=c.id,
                name=c.name,
                club=c.club.name if c.club else None,
                role=c.role,
                personality=c.personality,
                catchphrases=c.catchphrases,
            )
            for c in rows
        ]


@app.get("/")
def root() -> dict:
    return {
        "name": "transferhaberleri",
        "version": "0.1.0",
        "docs": "/docs",
        "frontend": "http://localhost:3000",
    }
