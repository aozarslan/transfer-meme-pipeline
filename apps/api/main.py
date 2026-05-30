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
from datetime import datetime, timedelta
from pathlib import Path
from typing import Literal

from fastapi import BackgroundTasks, FastAPI, File, Header, HTTPException, Query, Request, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import String, and_, desc, func, or_, select

from apps.ingestion.runner import run_ingestion
from apps.scenario.generator import generate_scenario
from apps.scenario.scorer import score_news_and_save
from apps.video.renderer import render_scenario
from apps.visual import detect_mouth_box, generate_character_image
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
from shared.utils.run_log import log_run

log = get_logger(__name__)

APP_START_TIME = datetime.utcnow()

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
    tags: list[str] | None = None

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
            tags=n.tags,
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
    news_tags: list[str] | None = None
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
    notes: str | None = None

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
            news_tags=s.news.tags if s.news and s.news.tags else None,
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
            notes=getattr(s, "notes", None),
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
    notes: str | None = None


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
    visual_features: str | None = None
    has_image: bool = False
    image_url: str | None = None
    mouth_box: dict | None = None
    face_parts: dict | None = None
    is_active: bool = True
    era: str | None = None
    notes: str | None = None


class MouthBox(BaseModel):
    x: float = Field(ge=0, le=1)
    y: float = Field(ge=0, le=1)
    w: float = Field(ge=0.01, le=1)
    h: float = Field(ge=0.01, le=1)


class CharacterUpdateRequest(BaseModel):
    mouth_box: MouthBox | None = None
    visual_features: str | None = None
    personality: str | None = None
    catchphrases: list[str] | None = None
    is_active: bool | None = None
    era: str | None = None
    notes: str | None = None


class CharacterCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    club_name: str | None = None
    role: str | None = None
    personality: str | None = None
    catchphrases: list[str] | None = None
    visual_features: str | None = None
    era: str | None = "guncel"
    auto_generate_image: bool = False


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


# ============ Dashboard analytics ============

@app.get("/api/analytics/news-inflow")
def analytics_news_inflow(hours: int = Query(48, ge=1, le=168)) -> dict:
    """Saatlik haber inflow — bar chart için.

    Son N saatte saat başına kaç haber geldi.
    """
    cutoff = datetime.utcnow() - timedelta(hours=hours)
    with session_scope() as s:
        rows = s.scalars(
            select(News.fetched_at).where(News.fetched_at >= cutoff)
        ).all()

        # Saat başına bucket
        buckets: dict[str, int] = {}
        for ts in rows:
            bucket_key = ts.replace(minute=0, second=0, microsecond=0).isoformat()
            buckets[bucket_key] = buckets.get(bucket_key, 0) + 1

        # Boş saatleri 0 ile doldur
        current = datetime.utcnow().replace(minute=0, second=0, microsecond=0)
        series = []
        for i in range(hours, -1, -1):
            ts = current - timedelta(hours=i)
            series.append({
                "hour": ts.isoformat(),
                "count": buckets.get(ts.isoformat(), 0),
            })
        return {"hours": hours, "series": series}


@app.get("/api/analytics/club-distribution")
def analytics_club_distribution(days: int = Query(30, ge=1, le=365)) -> dict:
    """Kulüp bazlı haber dağılımı — pie chart için.

    Son N günde her kulüp hakkında kaç haber var.
    """
    cutoff = datetime.utcnow() - timedelta(days=days)
    from shared.db.models import Club

    with session_scope() as s:
        clubs = s.scalars(select(Club)).all()
        news_rows = s.scalars(
            select(News).where(News.fetched_at >= cutoff)
        ).all()

        result = []
        for club in clubs:
            aliases = [club.name] + (club.aliases or [])
            count = 0
            for n in news_rows:
                text = (n.title or "").lower() + " " + (n.content or "")[:300].lower()
                if any(a.lower() in text for a in aliases):
                    count += 1
            result.append({
                "club": club.name,
                "color": club.color_primary or "#94a3b8",
                "count": count,
            })

        result.sort(key=lambda x: x["count"], reverse=True)

        # Diğer kulüpler ve özel kategori
        total_matched = sum(r["count"] for r in result)
        total_news = len(news_rows)
        if total_news > total_matched:
            result.append({
                "club": "Diğer",
                "color": "#475569",
                "count": total_news - total_matched,
            })

        return {"days": days, "total_news": total_news, "buckets": result}


@app.get("/api/analytics/character-usage")
def analytics_character_usage(limit: int = Query(15, le=50)) -> dict:
    """Her karakterin kaç senaryoda yer aldığı — top N."""
    counts: dict[str, int] = {}
    with session_scope() as s:
        scenarios = s.scalars(select(Scenario)).all()
        for sc in scenarios:
            seen = set()
            for scene in sc.scenes or []:
                name = scene.get("character")
                if name:
                    seen.add(name)
            for name in seen:
                counts[name] = counts.get(name, 0) + 1

        from shared.db.models import Character
        characters = s.scalars(select(Character)).all()
        char_meta = {c.name: {"id": c.id, "is_active": getattr(c, "is_active", True), "era": getattr(c, "era", None)} for c in characters}

        rows = [
            {
                "name": name,
                "count": cnt,
                "id": char_meta.get(name, {}).get("id"),
                "is_active": char_meta.get(name, {}).get("is_active", True),
                "era": char_meta.get(name, {}).get("era"),
            }
            for name, cnt in counts.items()
        ]
        rows.sort(key=lambda x: x["count"], reverse=True)
        return {"total_scenarios": len(scenarios), "characters": rows[:limit]}


@app.get("/api/analytics/scenario-templates")
def analytics_scenario_templates() -> dict:
    """Senaryo şablon dağılımı."""
    counts: dict[str, int] = {}
    with session_scope() as s:
        rows = s.scalars(select(Scenario.template)).all()
        for t in rows:
            key = t.value if hasattr(t, "value") else str(t)
            counts[key] = counts.get(key, 0) + 1
    return {"buckets": [{"template": k, "count": v} for k, v in sorted(counts.items(), key=lambda kv: -kv[1])]}


@app.get("/api/analytics/performance")
def analytics_performance(days: int = Query(7, ge=1, le=30)) -> dict:
    """Render + LLM performans metrikleri.

    - Ortalama render süresi
    - Render success rate
    - Hata sayısı (kind bazlı)
    - En uzun süren render'lar
    """
    from shared.db.models import RunLog
    cutoff = datetime.utcnow() - timedelta(days=days)
    with session_scope() as s:
        # Render istatistik
        renders = s.scalars(
            select(RunLog).where(RunLog.created_at >= cutoff).where(RunLog.kind == "render")
        ).all()
        render_ok = [r for r in renders if r.status == "ok" and r.duration_ms]
        render_err = [r for r in renders if r.status == "error"]

        avg_render_ms = (sum(r.duration_ms for r in render_ok) / len(render_ok)) if render_ok else 0
        total_render_minutes = sum(r.duration_ms for r in render_ok) / 60000.0

        # Slowest renders
        slowest = sorted(render_ok, key=lambda r: -(r.duration_ms or 0))[:5]

        # Scenario stats
        scenarios = s.scalars(
            select(RunLog).where(RunLog.created_at >= cutoff).where(RunLog.kind == "scenario")
        ).all()
        scenario_ok = [r for r in scenarios if r.status == "ok"]
        scenario_err = [r for r in scenarios if r.status == "error"]
        avg_scenario_ms = (sum(r.duration_ms for r in scenario_ok if r.duration_ms) / len(scenario_ok)) if scenario_ok else 0

        # Hata kind dağılımı
        all_errors = s.scalars(
            select(RunLog).where(RunLog.created_at >= cutoff).where(RunLog.status == "error")
        ).all()
        error_by_kind: dict[str, int] = {}
        for r in all_errors:
            error_by_kind[r.kind] = error_by_kind.get(r.kind, 0) + 1

        return {
            "days": days,
            "render": {
                "total": len(renders),
                "success": len(render_ok),
                "errors": len(render_err),
                "success_rate": round(len(render_ok) / max(1, len(renders)) * 100, 1),
                "avg_duration_s": round(avg_render_ms / 1000, 1),
                "total_render_minutes": round(total_render_minutes, 1),
                "slowest": [
                    {
                        "id": r.id,
                        "target_id": r.target_id,
                        "duration_s": round((r.duration_ms or 0) / 1000, 1),
                        "created_at": r.created_at.isoformat() if r.created_at else None,
                    }
                    for r in slowest
                ],
            },
            "scenario_generation": {
                "total": len(scenarios),
                "success": len(scenario_ok),
                "errors": len(scenario_err),
                "avg_duration_s": round(avg_scenario_ms / 1000, 1),
            },
            "errors_by_kind": [
                {"kind": k, "count": v} for k, v in sorted(error_by_kind.items(), key=lambda x: -x[1])
            ],
        }


@app.get("/api/analytics/summary")
def analytics_summary() -> dict:
    """Dashboard için özet kart verisi: son 24sa istatistik."""
    cutoff_24 = datetime.utcnow() - timedelta(hours=24)
    cutoff_7d = datetime.utcnow() - timedelta(days=7)
    with session_scope() as s:
        news_24 = s.scalar(
            select(func.count(News.id)).where(News.fetched_at >= cutoff_24)
        ) or 0
        news_7d = s.scalar(
            select(func.count(News.id)).where(News.fetched_at >= cutoff_7d)
        ) or 0
        scenarios_24 = s.scalar(
            select(func.count(Scenario.id)).where(Scenario.created_at >= cutoff_24)
        ) or 0
        scenarios_7d = s.scalar(
            select(func.count(Scenario.id)).where(Scenario.created_at >= cutoff_7d)
        ) or 0
        scored_24 = s.scalar(
            select(func.count(News.id))
            .where(News.fetched_at >= cutoff_24)
            .where(News.viral_score.isnot(None))
        ) or 0
        avg_score = s.scalar(
            select(func.avg(News.viral_score))
            .where(News.viral_score.isnot(None))
        ) or 0
        from shared.db.models import Character
        active_chars = s.scalar(
            select(func.count(Character.id)).where(Character.is_active.is_(True))
        ) or 0

    return {
        "news_24h": news_24,
        "news_7d": news_7d,
        "scenarios_24h": scenarios_24,
        "scenarios_7d": scenarios_7d,
        "scored_24h": scored_24,
        "avg_viral_score": round(float(avg_score), 1),
        "active_characters": active_chars,
    }


# ============ News ============

@app.get("/api/news")
def list_news(
    status: str | None = None,
    search: str | None = None,
    club: str | None = None,
    tag: str | None = None,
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
            # title VEYA content içinde ara (full-text basit LIKE)
            query = query.where(
                or_(News.title.contains(search), News.content.contains(search))
            )
        if club:
            query = query.where(
                or_(News.title.contains(club), News.content.contains(club))
            )
        if tag:
            # JSON contains — SQLite'da LIKE ile token bul
            query = query.where(News.tags.isnot(None)).where(News.tags.cast(String).contains(f'"{tag}"'))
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


@app.get("/api/news/dedup-analysis")
def news_dedup_analysis(
    threshold: float = Query(0.60, ge=0.40, le=0.95),
    lookback_days: int = Query(7, ge=1, le=30),
    limit: int = Query(200, le=500),
) -> dict:
    """Son N gündeki haberler arasında benzer çift'leri döndür.

    Threshold: 0.60 → orta-eşleşmeleri de göster (0.80+ ingestion'da skip).
    """
    from apps.ingestion.dedup import title_similarity

    cutoff = datetime.utcnow() - timedelta(days=lookback_days)
    with session_scope() as s:
        rows = s.scalars(
            select(News)
            .where(News.fetched_at >= cutoff)
            .order_by(desc(News.fetched_at))
            .limit(limit)
        ).all()

        pairs = []
        for i, a in enumerate(rows):
            for b in rows[i + 1:]:
                sim = title_similarity(a.title, b.title)
                if sim >= threshold:
                    pairs.append({
                        "a": {"id": a.id, "title": a.title, "source": a.source.name if a.source else "?", "at": a.fetched_at.isoformat()},
                        "b": {"id": b.id, "title": b.title, "source": b.source.name if b.source else "?", "at": b.fetched_at.isoformat()},
                        "similarity": round(sim, 3),
                    })

        pairs.sort(key=lambda x: x["similarity"], reverse=True)

        return {
            "scanned": len(rows),
            "threshold": threshold,
            "lookback_days": lookback_days,
            "pairs": pairs[:100],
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


@app.post("/api/news/{news_id}/enrich")
def enrich_single_news(news_id: int) -> dict:
    """Tek haberi LLM ile zenginleştir (özet + key entities + event type)."""
    from apps.ingestion.enricher import enrich_news
    with session_scope() as s:
        n = s.get(News, news_id)
        if not n:
            raise HTTPException(404, "Haber bulunamadı")
        try:
            result = enrich_news(n, s)
        except Exception as exc:
            raise HTTPException(500, f"Zenginleştirme başarısız: {exc}")
        return {"news_id": news_id, "enrichment": result}


@app.post("/api/news/embed-all")
def embed_all_news(background: BackgroundTasks, limit: int = Query(500, le=2000)) -> dict:
    """Embedding'i olmayan haberlere OpenAI ile embedding ekle (semantic dedup için).

    Maliyet: ~$0.00002 / haber. 500 haber ≈ $0.01.
    """
    from apps.ingestion.embedding_dedup import fill_missing_embeddings

    def _run() -> None:
        with session_scope() as s:
            try:
                fill_missing_embeddings(s, limit=limit)
            except Exception as exc:
                log.warning(f"Embed-all hata: {exc}")

    background.add_task(_run)
    return {"status": "started", "limit": limit}


@app.get("/api/news/semantic-dedup")
def semantic_dedup_analysis(
    threshold: float = Query(0.85, ge=0.6, le=0.99),
    lookback_days: int = Query(7, ge=1, le=30),
    limit: int = Query(150, le=500),
) -> dict:
    """Embedding-based semantic dedup — pairwise cosine."""
    from apps.ingestion.embedding_dedup import cosine_similarity

    cutoff = datetime.utcnow() - timedelta(days=lookback_days)
    with session_scope() as s:
        rows = s.scalars(
            select(News)
            .where(News.fetched_at >= cutoff)
            .where(News.embedding.isnot(None))
            .order_by(desc(News.fetched_at))
            .limit(limit)
        ).all()

        pairs = []
        for i, a in enumerate(rows):
            for b in rows[i + 1:]:
                if not a.embedding or not b.embedding:
                    continue
                sim = cosine_similarity(a.embedding, b.embedding)
                if sim >= threshold:
                    pairs.append({
                        "a": {"id": a.id, "title": a.title, "source": a.source.name if a.source else "?"},
                        "b": {"id": b.id, "title": b.title, "source": b.source.name if b.source else "?"},
                        "similarity": round(sim, 3),
                    })
        pairs.sort(key=lambda x: x["similarity"], reverse=True)
        return {
            "scanned": len(rows),
            "threshold": threshold,
            "pairs": pairs[:60],
        }


@app.post("/api/news/enrich-all")
def enrich_all_pending(background: BackgroundTasks, limit: int = Query(30, le=100)) -> dict:
    """Özeti olmayan haberleri toplu zenginleştir (background)."""
    from apps.ingestion.enricher import enrich_pending

    def _run() -> None:
        with session_scope() as s:
            try:
                enrich_pending(s, limit=limit)
            except Exception as exc:
                log.warning(f"Bulk enrich hata: {exc}")

    background.add_task(_run)
    return {"status": "started", "limit": limit}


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


@app.get("/api/news/tags/stats")
def news_tag_stats() -> dict:
    """Etiket sayıları (filter chip UI için). Boş etiketleri sayar."""
    from apps.ingestion.tagger import TAG_LABELS

    counts: dict[str, int] = {k: 0 for k in TAG_LABELS}
    untagged = 0
    with session_scope() as s:
        rows = s.scalars(select(News.tags)).all()
        for tags in rows:
            if not tags:
                untagged += 1
                continue
            for t in tags:
                if t in counts:
                    counts[t] += 1
    return {
        "tags": [
            {"key": k, "label": TAG_LABELS[k], "count": v}
            for k, v in sorted(counts.items(), key=lambda kv: -kv[1])
            if v > 0
        ],
        "untagged": untagged,
    }


# ============ Character relationships ============

@app.post("/api/characters/suggest")
def suggest_characters_endpoint(days: int = Query(14, ge=1, le=30)) -> dict:
    """Son N günde haberlerde geçen ama DB'de olmayan isimleri öner."""
    from apps.scenario.character_suggester import suggest_missing_characters
    with session_scope() as s:
        try:
            return suggest_missing_characters(s, days=days)
        except Exception as exc:
            raise HTTPException(500, f"Öneri başarısız: {exc}")


@app.get("/api/characters/relationships")
def character_relationships(limit: int = Query(15, le=50)) -> dict:
    """Aynı senaryoda birlikte görünen karakter çiftleri.

    Karakter etkileşim grafının kenarları + ağırlıkları.
    """
    from itertools import combinations
    from shared.db.models import Character

    pair_counts: dict[tuple[str, str], int] = {}
    char_solo: dict[str, int] = {}

    with session_scope() as s:
        scenarios = s.scalars(select(Scenario)).all()
        for sc in scenarios:
            chars_in_scenario = set()
            for scene in (sc.scenes or []):
                name = scene.get("character")
                if name:
                    chars_in_scenario.add(name)

            for ch in chars_in_scenario:
                char_solo[ch] = char_solo.get(ch, 0) + 1

            # Pairs
            for a, b in combinations(sorted(chars_in_scenario), 2):
                key = (a, b)
                pair_counts[key] = pair_counts.get(key, 0) + 1

        # Karakter id'leri için lookup
        characters = s.scalars(select(Character)).all()
        char_meta = {c.name: {"id": c.id, "club": c.club.name if c.club else None} for c in characters}

    pairs = [
        {
            "a": a,
            "b": b,
            "a_id": char_meta.get(a, {}).get("id"),
            "b_id": char_meta.get(b, {}).get("id"),
            "a_club": char_meta.get(a, {}).get("club"),
            "b_club": char_meta.get(b, {}).get("club"),
            "count": cnt,
            "same_club": char_meta.get(a, {}).get("club") == char_meta.get(b, {}).get("club"),
        }
        for (a, b), cnt in pair_counts.items()
    ]
    pairs.sort(key=lambda x: x["count"], reverse=True)

    solo = [
        {
            "name": name,
            "id": char_meta.get(name, {}).get("id"),
            "club": char_meta.get(name, {}).get("club"),
            "count": cnt,
        }
        for name, cnt in char_solo.items()
    ]
    solo.sort(key=lambda x: x["count"], reverse=True)

    return {
        "total_scenarios": sum(1 for _ in pair_counts) + len(solo),
        "pairs": pairs[:limit],
        "solo": solo[:limit],
    }


# ============ Trends ============

@app.get("/api/trends")
def trends(window_hours: int = Query(48, ge=1, le=720)) -> dict:
    """Son N saatte en aktif kulüpler / karakterler / etiketler.

    Karakter ismi geçen haberleri sayar (basit substring eşle).
    Karakter sayısı küçük olduğu için (~15) substring her haberi ucuza tarar.
    """
    from datetime import timedelta
    from shared.db.models import Character, Club

    cutoff = datetime.utcnow() - timedelta(hours=window_hours)

    with session_scope() as s:
        news_rows = s.scalars(
            select(News).where(News.fetched_at >= cutoff).order_by(desc(News.fetched_at))
        ).all()
        total_news = len(news_rows)

        characters = s.scalars(select(Character)).all()
        clubs = s.scalars(select(Club)).all()

        char_counts: dict[str, dict] = {}
        for c in characters:
            char_counts[c.name] = {
                "name": c.name,
                "club": c.club.name if c.club else None,
                "id": c.id,
                "count": 0,
                "scores": [],
            }

        club_counts: dict[str, dict] = {}
        for cl in clubs:
            aliases = [cl.name] + (cl.aliases or [])
            club_counts[cl.name] = {
                "name": cl.name,
                "id": cl.id,
                "aliases": aliases,
                "count": 0,
                "scores": [],
            }

        tag_counts: dict[str, dict] = {}
        from apps.ingestion.tagger import TAG_LABELS as TAG_LBL
        for k, lbl in TAG_LBL.items():
            tag_counts[k] = {"key": k, "label": lbl, "count": 0, "scores": []}

        # Tek geçişte say
        for n in news_rows:
            title_low = (n.title or "").lower()
            content_low = (n.content or "")[:500].lower()
            search_text = title_low + " " + content_low

            for cname, slot in char_counts.items():
                if cname.lower() in search_text:
                    slot["count"] += 1
                    if n.viral_score is not None:
                        slot["scores"].append(n.viral_score)

            for cname, slot in club_counts.items():
                for alias in slot["aliases"]:
                    if alias.lower() in search_text:
                        slot["count"] += 1
                        if n.viral_score is not None:
                            slot["scores"].append(n.viral_score)
                        break

            for tag in (n.tags or []):
                if tag in tag_counts:
                    tag_counts[tag]["count"] += 1
                    if n.viral_score is not None:
                        tag_counts[tag]["scores"].append(n.viral_score)

        def _finalize(entries: list[dict], top: int) -> list[dict]:
            out = []
            for e in entries:
                if e["count"] == 0:
                    continue
                avg = sum(e["scores"]) / len(e["scores"]) if e["scores"] else None
                heat = e["count"] * (1.0 + (avg or 0) / 10)
                row = {k: v for k, v in e.items() if k != "scores"}
                row["avg_score"] = round(avg, 1) if avg is not None else None
                row["heat"] = round(heat, 2)
                out.append(row)
            out.sort(key=lambda x: x["heat"], reverse=True)
            return out[:top]

        return {
            "window_hours": window_hours,
            "total_news": total_news,
            "characters": _finalize(list(char_counts.values()), 10),
            "clubs": _finalize(list(club_counts.values()), 6),
            "tags": _finalize(list(tag_counts.values()), 10),
        }


# ============ Scenarios ============

def _video_path_for(scenario_id: int) -> Path:
    """Senaryo için bir video çıktı dosyası bul (varsa)."""
    output_dir = DATA_DIR / "output"
    candidates = list(output_dir.glob(f"scenario_{scenario_id}_*.mp4"))
    if candidates:
        # En yeniyi al
        return max(candidates, key=lambda p: p.stat().st_mtime)
    return output_dir / f"scenario_{scenario_id}.mp4"


def _thumbnail_path_for(scenario_id: int) -> Path | None:
    """Senaryo videosu için thumbnail dosyası bul."""
    video = _video_path_for(scenario_id)
    if not video.exists():
        return None
    # symlink'i takip et
    real_video = video.resolve()
    thumbs_dir = real_video.parent / "thumbnails"
    candidates = list(thumbs_dir.glob(f"{real_video.stem}.jpg"))
    if candidates:
        return candidates[0]
    # Eski formatla da bak
    alt = thumbs_dir / f"scenario_{scenario_id}.jpg"
    return alt if alt.exists() else None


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


@app.get("/api/scenarios/{scenario_id}/thumbnail")
def get_thumbnail(scenario_id: int):
    """Senaryo video'sunun thumbnail jpg'si."""
    thumb = _thumbnail_path_for(scenario_id)
    if not thumb or not thumb.exists():
        raise HTTPException(404, "Thumbnail yok")
    return FileResponse(thumb, media_type="image/jpeg", headers={"Cache-Control": "public, max-age=300"})


@app.get("/api/scenarios/{scenario_id}/scenes/{scene_idx}/thumbnail")
def scenario_scene_thumbnail(scenario_id: int, scene_idx: int) -> FileResponse:
    """Sahne için tek frame thumbnail (videodan ffmpeg ile)."""
    import subprocess

    with session_scope() as s:
        sc = s.get(Scenario, scenario_id)
        if not sc:
            raise HTTPException(404, "Senaryo yok")
        scenes = sc.scenes or []
        if scene_idx < 0 or scene_idx >= len(scenes):
            raise HTTPException(400, "Sahne index hatalı")

        # Cumulative ms hesapla
        cumulative_ms = sum(scenes[i].get("duration_ms", 0) for i in range(scene_idx))
        scene_ms = scenes[scene_idx].get("duration_ms", 4000)
        # Sahnenin %35'i (action sabitleşmiş, caption görünür)
        target_s = (cumulative_ms + scene_ms * 0.35) / 1000

    video = _video_path_for(scenario_id)
    if not video.exists():
        raise HTTPException(404, "Video yok — önce render et")

    thumbs_dir = DATA_DIR / "output" / "scene_thumbnails"
    thumbs_dir.mkdir(parents=True, exist_ok=True)
    thumb = thumbs_dir / f"sc{scenario_id}_s{scene_idx}.jpg"

    # Cache
    if not thumb.exists():
        try:
            subprocess.run(
                [
                    "ffmpeg", "-y", "-ss", str(target_s), "-i", str(video),
                    "-frames:v", "1", "-vf", "scale=270:480",
                    "-q:v", "3", str(thumb),
                ],
                capture_output=True,
                timeout=20,
            )
        except Exception as exc:
            raise HTTPException(500, f"Thumbnail oluşturulamadı: {exc}")

    if not thumb.exists():
        raise HTTPException(500, "ffmpeg frame çıkartamadı")

    return FileResponse(
        thumb,
        media_type="image/jpeg",
        headers={"Cache-Control": "public, max-age=86400"},
    )


@app.get("/api/scenarios/{scenario_id}/scenes/{scene_idx}/audio")
def get_scene_audio(scenario_id: int, scene_idx: int):
    """Bir senaryo sahnesinin TTS mp3'ünü servis et (preview için)."""
    with session_scope() as s:
        sc = s.get(Scenario, scenario_id)
        if not sc:
            raise HTTPException(404, "Senaryo bulunamadı")
        scenes = sc.scenes or []
        if scene_idx < 0 or scene_idx >= len(scenes):
            raise HTTPException(404, "Sahne bulunamadı")
        scene = scenes[scene_idx]
        audio_url = scene.get("audio_url")
        if not audio_url:
            raise HTTPException(404, "Bu sahne için TTS henüz üretilmemiş (render gerekiyor)")
        from pathlib import Path as _P
        remotion_dir = _P(__file__).resolve().parent.parent / "video" / "remotion"
        audio_path = remotion_dir / "public" / audio_url
        if not audio_path.exists():
            raise HTTPException(404, "Audio dosyası diskte yok")
        return FileResponse(audio_path, media_type="audio/mpeg", headers={
            "Cache-Control": "public, max-age=300",
        })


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


class MultiShotRequest(BaseModel):
    news_id: int
    templates: list[Literal[
        "breaking_news", "kulup_toplantisi", "ic_ses", "taraftar_reaksiyon", "part_serisi"
    ]] | None = None  # None → 3 default şablon seç


@app.post("/api/scenarios/multi-shot")
def post_multi_shot(req: MultiShotRequest) -> dict:
    """Bir haberden N farklı şablonda paralel senaryo üret.

    Sonuç: 3 varyant senaryo. Kullanıcı en iyisini seçer.
    """
    DEFAULT_TEMPLATES = ["breaking_news", "kulup_toplantisi", "taraftar_reaksiyon"]
    templates = req.templates or DEFAULT_TEMPLATES

    with session_scope() as s:
        news = s.get(News, req.news_id)
        if not news:
            raise HTTPException(404, "Haber bulunamadı")

        results: list[ScenarioOut] = []
        errors: list[str] = []
        for tmpl_name in templates:
            try:
                tmpl = ScenarioTemplate(tmpl_name)
                result = generate_scenario(news, s, template=tmpl)
                results.append(ScenarioOut.from_orm(result.scenario))
            except Exception as exc:
                log.warning(f"Multi-shot {tmpl_name} hatası: {exc}")
                errors.append(f"{tmpl_name}: {str(exc)[:100]}")

        return {
            "scenarios": results,
            "errors": errors,
            "total": len(results),
        }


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

        if req.notes is not None:
            sc.notes = req.notes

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


class RemixRequest(BaseModel):
    template: Literal[
        "breaking_news", "kulup_toplantisi", "ic_ses", "taraftar_reaksiyon", "part_serisi"
    ]


@app.post("/api/scenarios/{scenario_id}/remix")
def remix_scenario(scenario_id: int, req: RemixRequest) -> ScenarioOut:
    """Mevcut senaryoyu kopyala, sadece template'i değiştir.
    Replikler aynı kalır → farklı şablonda farklı sahneleme.
    """
    with session_scope() as s:
        original = s.get(Scenario, scenario_id)
        if not original:
            raise HTTPException(404, "Senaryo bulunamadı")

        new_template = ScenarioTemplate(req.template)
        if original.template == new_template:
            raise HTTPException(400, "Aynı şablon — remix anlamsız")

        # Sahneleri kopyala (audio_url + amplitudes dahil — TTS cache hit)
        new_scenes = [dict(sc) for sc in (original.scenes or [])]

        copy = Scenario(
            news_id=original.news_id,
            template=new_template,
            title=f"{original.title} (remix)",
            duration_seconds=original.duration_seconds,
            scenes=new_scenes,
            status=ScenarioStatus.DRAFT,
            model=original.model,
            humor_level=original.humor_level,
            raw_prompt=original.raw_prompt,
            raw_response=original.raw_response,
        )
        s.add(copy)
        s.flush()
        log.info(f"[cyan]Remix:[/] #{scenario_id} → #{copy.id} ({new_template.value})")
        return ScenarioOut.from_orm(copy)


@app.post("/api/scenarios/{scenario_id}/suggest-caption")
def suggest_scenario_caption(scenario_id: int) -> dict:
    """Senaryo için TikTok caption + hashtag + best-time öner."""
    from apps.scenario.caption_suggester import suggest_caption
    with session_scope() as s:
        sc = s.get(Scenario, scenario_id)
        if not sc:
            raise HTTPException(404, "Senaryo yok")
        try:
            result = suggest_caption(sc)
        except Exception as exc:
            raise HTTPException(500, f"Caption öneri hatası: {exc}")
        return {
            "scenario_id": scenario_id,
            **result,
        }


class RegenSceneRequest(BaseModel):
    hint: str | None = None


@app.post("/api/scenarios/{scenario_id}/scenes/{scene_idx}/regenerate")
def regenerate_scene_endpoint(
    scenario_id: int,
    scene_idx: int,
    req: RegenSceneRequest,
) -> dict:
    """Tek sahnenin replik+visual_note kısmını LLM ile yenile."""
    from apps.scenario.scene_regen import regenerate_scene

    with session_scope() as s:
        sc = s.get(Scenario, scenario_id)
        if not sc:
            raise HTTPException(404, "Senaryo bulunamadı")
        if scene_idx < 0 or scene_idx >= len(sc.scenes or []):
            raise HTTPException(400, f"Sahne index hatalı: {scene_idx}")

        try:
            new_scene = regenerate_scene(sc, scene_idx, s, hint=req.hint)
        except Exception as exc:
            raise HTTPException(500, f"Yenileme başarısız: {exc}")

        # TTS önbelleğini iptal et — replik değişti, yeniden TTS gerek
        new_scene.pop("audio_path", None)
        new_scene.pop("audio_url", None)
        new_scene.pop("amplitudes", None)

        # Sahneyi güncelle
        updated = list(sc.scenes or [])
        updated[scene_idx] = new_scene
        sc.scenes = updated
        s.flush()

        return {
            "scene": new_scene,
            "scene_idx": scene_idx,
        }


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


@app.api_route("/api/scenarios/{scenario_id}/video", methods=["GET", "HEAD"])
def get_video(scenario_id: int, request: Request, range: str | None = Header(default=None)) -> Response:
    """Video stream — HTML5 <video> için tam Range request desteği.

    HEAD: tarayıcılar oynatma öncesi dosya boyutu/varlık kontrolü için kullanır.
    GET + Range: video player seek ettiğinde byte aralığı ister (206 Partial Content).
    GET (Range yok): tüm dosyayı stream eder.
    """
    video = _video_path_for(scenario_id)
    if not video.exists():
        raise HTTPException(404, "Video henüz üretilmedi")

    video = video.resolve()  # symlink follow
    file_size = video.stat().st_size

    common_headers = {
        "Accept-Ranges": "bytes",
        "Cache-Control": "no-cache, no-store, must-revalidate",
        "Pragma": "no-cache",
        "Expires": "0",
        "Content-Type": "video/mp4",
    }

    if request.method == "HEAD":
        return Response(
            status_code=200,
            headers={**common_headers, "Content-Length": str(file_size)},
        )

    if range:
        try:
            units, rng = range.split("=", 1)
            if units.strip().lower() != "bytes":
                raise ValueError
            start_s, end_s = rng.split("-", 1)
            start = int(start_s) if start_s else 0
            end = int(end_s) if end_s else file_size - 1
            end = min(end, file_size - 1)
            if start < 0 or start > end:
                raise ValueError
        except (ValueError, AttributeError):
            raise HTTPException(416, "Geçersiz Range header")

        chunk_size = end - start + 1

        def iter_file(path: Path, offset: int, length: int, block: int = 64 * 1024):
            remaining = length
            with path.open("rb") as f:
                f.seek(offset)
                while remaining > 0:
                    data = f.read(min(block, remaining))
                    if not data:
                        break
                    remaining -= len(data)
                    yield data

        return StreamingResponse(
            iter_file(video, start, chunk_size),
            status_code=206,
            headers={
                **common_headers,
                "Content-Range": f"bytes {start}-{end}/{file_size}",
                "Content-Length": str(chunk_size),
            },
        )

    # Range yok — tüm dosya
    return FileResponse(
        video,
        media_type="video/mp4",
        headers={**common_headers, "Content-Length": str(file_size)},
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


@app.get("/api/scenarios/list-export")
def list_export_scenarios(format: Literal["csv", "json"] = "csv") -> StreamingResponse:
    """Tüm senaryoların liste-CSV veya liste-JSON çıktısı."""
    import csv as csv_mod
    import io
    import json as json_mod

    with session_scope() as s:
        rows = s.scalars(select(Scenario).order_by(desc(Scenario.created_at))).all()
        data = []
        for sc in rows:
            data.append({
                "id": sc.id,
                "title": sc.title,
                "template": sc.template.value,
                "status": sc.status.value,
                "duration_seconds": sc.duration_seconds,
                "scenes": len(sc.scenes or []),
                "model": sc.model or "",
                "humor_level": sc.humor_level or "",
                "news_title": sc.news.title if sc.news else "",
                "news_id": sc.news_id,
                "created_at": sc.created_at.isoformat() if sc.created_at else "",
            })

    if format == "json":
        body = json_mod.dumps(data, ensure_ascii=False, indent=2)
        return StreamingResponse(
            iter([body.encode("utf-8")]),
            media_type="application/json",
            headers={"Content-Disposition": 'attachment; filename="senaryolar.json"'},
        )

    # CSV
    buf = io.StringIO()
    if data:
        writer = csv_mod.DictWriter(buf, fieldnames=list(data[0].keys()))
        writer.writeheader()
        writer.writerows(data)
    return StreamingResponse(
        iter([buf.getvalue().encode("utf-8-sig")]),  # BOM Excel için
        media_type="text/csv; charset=utf-8",
        headers={"Content-Disposition": 'attachment; filename="senaryolar.csv"'},
    )


@app.get("/api/scenarios/{scenario_id}/export")
def export_scenario(scenario_id: int) -> StreamingResponse:
    """Tek senaryo paketi: video + thumbnail + caption.json + scenes.json — zip."""
    import io
    import json as json_mod
    import zipfile

    with session_scope() as s:
        sc = s.get(Scenario, scenario_id)
        if not sc:
            raise HTTPException(404, "Senaryo yok")

        buffer = io.BytesIO()
        with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as zf:
            # Video
            video = _video_path_for(scenario_id)
            if video.exists():
                zf.write(video, "video.mp4")

            # Thumbnail
            thumb = _thumbnail_path_for(scenario_id)
            if thumb and thumb.exists():
                zf.write(thumb, "thumbnail.jpg")

            # Metadata + scenes
            metadata = {
                "id": sc.id,
                "title": sc.title,
                "template": sc.template.value,
                "duration_seconds": sc.duration_seconds,
                "status": sc.status.value,
                "created_at": sc.created_at.isoformat() if sc.created_at else None,
                "model": sc.model,
                "humor_level": sc.humor_level,
                "news_title": sc.news.title if sc.news else None,
            }
            zf.writestr("metadata.json", json_mod.dumps(metadata, ensure_ascii=False, indent=2))
            zf.writestr("scenes.json", json_mod.dumps(sc.scenes or [], ensure_ascii=False, indent=2))

            # Caption + hashtags varsa LLM ile üret
            try:
                from apps.scenario.caption_suggester import suggest_caption
                caption_data = suggest_caption(sc)
                zf.writestr("caption.json", json_mod.dumps(caption_data, ensure_ascii=False, indent=2))
                # Plain text de
                caption_txt = (
                    f"{caption_data.get('caption', '')}\n\n"
                    f"{' '.join(caption_data.get('hashtags', []))}\n\n"
                    f"En iyi paylaşım: {caption_data.get('best_time', 'akşam')}"
                )
                zf.writestr("caption.txt", caption_txt)
            except Exception as exc:
                log.warning(f"Export caption üretilemedi: {exc}")
                zf.writestr("caption.json", "{}")

        buffer.seek(0)
        safe_title = "".join(c if c.isalnum() or c in "_-" else "_" for c in sc.title)[:50]

    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="application/zip",
        headers={
            "Content-Disposition": f'attachment; filename="scenario_{scenario_id}_{safe_title}.zip"',
        },
    )


@app.get("/api/scenarios/bulk-download")
def bulk_download_scenarios(ids: str = Query(...)) -> StreamingResponse:
    """Birden çok senaryonun video dosyalarını zip olarak indir.

    ids: virgülle ayrılmış senaryo id'leri (?ids=12,13,14)
    """
    import io
    import zipfile

    try:
        id_list = [int(x.strip()) for x in ids.split(",") if x.strip()]
    except ValueError:
        raise HTTPException(400, "Geçersiz id listesi")

    if not id_list:
        raise HTTPException(400, "id listesi boş")
    if len(id_list) > 30:
        raise HTTPException(400, "En fazla 30 video bir kerede")

    buffer = io.BytesIO()
    added = 0
    skipped = []
    with zipfile.ZipFile(buffer, "w", zipfile.ZIP_DEFLATED) as zf:
        with session_scope() as s:
            for sid in id_list:
                sc = s.get(Scenario, sid)
                if not sc:
                    skipped.append(f"#{sid} bulunamadı")
                    continue
                video = _video_path_for(sid)
                if not video.exists():
                    skipped.append(f"#{sid} render edilmemiş")
                    continue
                # Safe filename (titles içinde özel karakter olabilir)
                safe_title = "".join(c if c.isalnum() or c in "_- " else "_" for c in sc.title)[:60]
                arcname = f"{sid}_{safe_title}.mp4"
                zf.write(video, arcname)
                added += 1

    if added == 0:
        raise HTTPException(404, f"Hiç video yok. Atlanan: {'; '.join(skipped[:5])}")

    buffer.seek(0)
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="application/zip",
        headers={
            "Content-Disposition": f'attachment; filename="senaryolar_{added}.zip"',
            "X-Added": str(added),
            "X-Skipped": str(len(skipped)),
        },
    )


class BulkScenarioAction(BaseModel):
    ids: list[int]
    action: Literal["approve", "reject", "draft", "delete"]


@app.post("/api/scenarios/bulk")
def bulk_scenarios(body: BulkScenarioAction) -> dict:
    """Toplu senaryo işlemi: onayla, reddet, taslağa al, sil."""
    if not body.ids:
        return {"affected": 0, "skipped": 0}

    status_map = {
        "approve": ScenarioStatus.APPROVED,
        "reject": ScenarioStatus.REJECTED,
        "draft": ScenarioStatus.DRAFT,
    }
    affected = 0
    skipped = 0
    with session_scope() as s:
        for sid in body.ids:
            sc = s.get(Scenario, sid)
            if not sc:
                skipped += 1
                continue
            if body.action == "delete":
                s.delete(sc)
                affected += 1
            else:
                sc.status = status_map[body.action]
                affected += 1
    return {"affected": affected, "skipped": skipped}


class BulkNewsAction(BaseModel):
    ids: list[int]
    action: Literal["ignore", "score", "delete"]


@app.post("/api/news/bulk")
def bulk_news(body: BulkNewsAction, background: BackgroundTasks) -> dict:
    """Toplu haber işlemi: ignore (atla), score (skorla), delete."""
    if not body.ids:
        return {"affected": 0, "skipped": 0, "queued": 0}

    affected = 0
    skipped = 0
    queued = 0
    with session_scope() as s:
        for nid in body.ids:
            n = s.get(News, nid)
            if not n:
                skipped += 1
                continue
            if body.action == "delete":
                s.delete(n)
                affected += 1
            elif body.action == "ignore":
                n.status = NewsStatus.IGNORED
                affected += 1
            elif body.action == "score":
                queued += 1
                # arka planda skor
                def _score_one(news_id: int) -> None:
                    with session_scope() as ss:
                        nn = ss.get(News, news_id)
                        if nn:
                            try:
                                score_news_and_save(nn, ss)
                            except Exception as exc:
                                log.warning(f"Bulk score #{news_id} hata: {exc}")
                background.add_task(_score_one, nid)

    return {"affected": affected, "skipped": skipped, "queued": queued}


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


def _character_to_out(c: Character) -> CharacterOut:
    return CharacterOut(
        id=c.id,
        name=c.name,
        club=c.club.name if c.club else None,
        role=c.role,
        personality=c.personality,
        catchphrases=c.catchphrases,
        visual_features=c.visual_features,
        has_image=bool(c.image_url) and (DATA_DIR / c.image_url).exists() if c.image_url else False,
        image_url=f"/api/characters/{c.id}/image" if c.image_url else None,
        mouth_box=c.mouth_box,
        face_parts=getattr(c, "face_parts", None),
        is_active=getattr(c, "is_active", True),
        era=getattr(c, "era", None),
        notes=getattr(c, "notes", None),
    )


@app.get("/api/characters")
def list_characters(club: str | None = None) -> list[CharacterOut]:
    with session_scope() as s:
        query = select(Character)
        if club:
            query = query.join(Club).where(Club.name == club)
        rows = s.scalars(query.order_by(Character.name)).all()
        return [_character_to_out(c) for c in rows]


@app.post("/api/characters")
def create_character(req: CharacterCreateRequest, background: BackgroundTasks) -> CharacterOut:
    """Yeni karakter ekle. auto_generate_image=True ise arka planda DALL-E ile görsel üret."""
    with session_scope() as s:
        # Aynı isim varsa hata
        existing = s.scalar(select(Character).where(Character.name == req.name))
        if existing:
            raise HTTPException(409, f"{req.name} zaten kayıtlı (id={existing.id})")

        # Club lookup
        club_obj = None
        if req.club_name:
            club_obj = s.scalar(select(Club).where(Club.name == req.club_name))
            if not club_obj:
                raise HTTPException(400, f"Kulüp bulunamadı: {req.club_name}")

        c = Character(
            name=req.name,
            club_id=club_obj.id if club_obj else None,
            role=req.role,
            personality=req.personality,
            catchphrases=req.catchphrases,
            visual_features=req.visual_features,
            era=req.era or "guncel",
            is_active=True,
        )
        s.add(c)
        s.flush()
        char_id = c.id
        out = _character_to_out(c)

    if req.auto_generate_image:
        # Arka planda DALL-E + mouth detect
        def _gen() -> None:
            try:
                from apps.visual import generate_character_image, detect_mouth_box
                from pathlib import Path
                with session_scope() as ss:
                    ch = ss.get(Character, char_id)
                    if not ch:
                        return
                    path = generate_character_image(ch)
                    ch.image_url = f"character_images/{char_id}.png"
                    try:
                        ch.mouth_box = detect_mouth_box(Path(f"data/character_images/{char_id}.png"))
                    except Exception as exc:
                        log.warning(f"Mouth detect hata #{char_id}: {exc}")
                    log.info(f"[green]✓ Karakter #{char_id} ({req.name}) görseli hazır[/]")
            except Exception as exc:
                log.warning(f"Karakter #{char_id} görsel üretimi hata: {exc}")
                log_run(kind="character_gen", status="error", target_type="character",
                       target_id=char_id, message=str(exc))

        background.add_task(_gen)

    return out


@app.get("/api/characters/{character_id}")
def get_character(character_id: int) -> CharacterOut:
    with session_scope() as s:
        c = s.get(Character, character_id)
        if not c:
            raise HTTPException(404, "Karakter bulunamadı")
        return _character_to_out(c)


@app.patch("/api/characters/{character_id}")
def patch_character(character_id: int, req: CharacterUpdateRequest) -> CharacterOut:
    with session_scope() as s:
        c = s.get(Character, character_id)
        if not c:
            raise HTTPException(404, "Karakter bulunamadı")
        if req.mouth_box is not None:
            c.mouth_box = req.mouth_box.model_dump()
            from sqlalchemy.orm.attributes import flag_modified
            flag_modified(c, "mouth_box")
        if req.visual_features is not None:
            c.visual_features = req.visual_features
        if req.personality is not None:
            c.personality = req.personality
        if req.catchphrases is not None:
            c.catchphrases = req.catchphrases
        if req.is_active is not None:
            c.is_active = req.is_active
        if req.era is not None:
            c.era = req.era
        if req.notes is not None:
            c.notes = req.notes
        s.flush()
        return _character_to_out(c)


GENERATE_BATCH_STATE: dict = {
    "running": False,
    "total": 0,
    "completed": 0,
    "current_name": None,
    "errors": [],
}


@app.post("/api/character-batch/generate-missing")
def generate_missing_images(background: BackgroundTasks) -> dict:
    """Resmi olmayan tüm karakterler için DALL-E ile karikatür üret (~$0.04/karakter)."""
    if GENERATE_BATCH_STATE["running"]:
        return {"status": "already_running", **GENERATE_BATCH_STATE}

    with session_scope() as s:
        missing = s.scalars(
            select(Character.id).where(Character.image_url.is_(None))
        ).all()
        ids = list(missing)

    if not ids:
        return {"status": "empty", "message": "Tüm karakterlerin resmi var"}

    GENERATE_BATCH_STATE.update({
        "running": True,
        "total": len(ids),
        "completed": 0,
        "current_name": None,
        "errors": [],
    })

    def _run() -> None:
        for cid in ids:
            with session_scope() as ss:
                c = ss.get(Character, cid)
                if not c:
                    continue
                GENERATE_BATCH_STATE["current_name"] = c.name
                try:
                    out_path = generate_character_image(c)
                    c.image_url = f"character_images/{out_path.name}"
                    # Otomatik ağız tespit — DALL-E sonrası direkt çağrı
                    detected = detect_mouth_box(out_path)
                    if detected:
                        c.mouth_box = detected
                        from sqlalchemy.orm.attributes import flag_modified
                        flag_modified(c, "mouth_box")
                    elif not c.mouth_box:
                        c.mouth_box = {"x": 0.40, "y": 0.62, "w": 0.20, "h": 0.07}
                    ss.flush()
                    GENERATE_BATCH_STATE["completed"] += 1
                except Exception as exc:
                    GENERATE_BATCH_STATE["errors"].append({"id": cid, "name": c.name, "error": str(exc)[:200]})
                    log.exception(f"DALL-E batch hata: {c.name}")
        GENERATE_BATCH_STATE["running"] = False
        GENERATE_BATCH_STATE["current_name"] = None
        log.info(f"[bold green]Batch tamam[/] {GENERATE_BATCH_STATE['completed']}/{len(ids)}")

    background.add_task(_run)
    return {"status": "started", "total": len(ids)}


@app.get("/api/character-batch/generate-status")
def generate_status() -> dict:
    return GENERATE_BATCH_STATE


@app.post("/api/characters/{character_id}/generate")
def generate_character_image_endpoint(character_id: int) -> CharacterOut:
    """OpenAI DALL-E ile karakter karikatürü üret + otomatik ağız tespit (~$0.045)."""
    with session_scope() as s:
        c = s.get(Character, character_id)
        if not c:
            raise HTTPException(404, "Karakter bulunamadı")
        try:
            out_path = generate_character_image(c)
        except Exception as exc:
            log.exception("DALL-E hata")
            raise HTTPException(500, f"Üretilemedi: {exc}")

        c.image_url = f"character_images/{out_path.name}"
        # Otomatik ağız tespit (GPT-4o Vision)
        detected = detect_mouth_box(out_path)
        if detected:
            c.mouth_box = detected
            from sqlalchemy.orm.attributes import flag_modified
            flag_modified(c, "mouth_box")
        elif not c.mouth_box:
            c.mouth_box = {"x": 0.40, "y": 0.62, "w": 0.20, "h": 0.07}
        s.flush()
        return _character_to_out(c)


@app.post("/api/character-batch/detect-mouth-all")
def detect_mouth_all(background: BackgroundTasks) -> dict:
    """Tüm resimli karakterler için GPT-4o Vision ile ağız bbox tespit + güncelle."""
    with session_scope() as s:
        chars = s.scalars(
            select(Character).where(Character.image_url.is_not(None))
        ).all()
        ids = [c.id for c in chars]

    def _run() -> None:
        for cid in ids:
            with session_scope() as ss:
                c = ss.get(Character, cid)
                if not c or not c.image_url:
                    continue
                img_path = DATA_DIR / c.image_url
                if not img_path.exists():
                    continue
                detected = detect_mouth_box(img_path)
                if detected:
                    c.mouth_box = detected
                    from sqlalchemy.orm.attributes import flag_modified
                    flag_modified(c, "mouth_box")
                    ss.flush()
                    log.info(f"  → {c.name} güncellendi")

    background.add_task(_run)
    return {"status": "started", "count": len(ids)}


@app.get("/api/voices")
def list_voices() -> dict:
    """Tüm karakter voice profile'larını listele."""
    from apps.tts.voice_profiles import VOICE_PROFILES, EDGE_VOICES_BY_LANG
    from apps.tts.openai_tts import OPENAI_VOICE_HINTS

    profiles = []
    for name, profile in VOICE_PROFILES.items():
        profiles.append({
            "character": name,
            "provider": profile.provider,
            "voice": profile.voice,
            "rate": profile.rate,
            "pitch": profile.pitch,
            "volume": profile.volume,
            "instructions": profile.instructions,
        })

    # Karakter ID'lerini ek olarak ekle
    with session_scope() as s:
        chars = s.scalars(select(Character)).all()
        name_to_id = {c.name: c.id for c in chars}
    for p in profiles:
        p["character_id"] = name_to_id.get(p["character"])

    return {
        "profiles": sorted(profiles, key=lambda p: p["character"]),
        "edge_languages": list(EDGE_VOICES_BY_LANG.keys()),
        "openai_voices": list(OPENAI_VOICE_HINTS.keys()),
        "total": len(profiles),
        "by_provider": {
            "edge": sum(1 for p in profiles if p["provider"] == "edge"),
            "openai": sum(1 for p in profiles if p["provider"] == "openai"),
        },
    }


@app.get("/api/characters/{character_id}/voice-preview")
def character_voice_preview(character_id: int) -> FileResponse:
    """Karakterin sesini önizle — sabit test cümlesi TTS'i.

    Bu sayede karakter eklenirken hangi seste konuştuğunu duy.
    """
    with session_scope() as s:
        c = s.get(Character, character_id)
        if not c:
            raise HTTPException(404, "Karakter yok")
        sample = (
            f"Merhaba, ben {c.name}. "
            f"{(c.catchphrases or [None])[0] or 'Türkiye futbolu çok ilginç.'}"
        )

    try:
        from apps.tts import synthesize
        tts = synthesize(sample, c.name)
        return FileResponse(tts.output_path, media_type="audio/mpeg")
    except Exception as exc:
        raise HTTPException(500, f"Voice preview hata: {exc}")


@app.get("/api/characters/{character_id}/scene-history")
def character_scene_history(character_id: int, limit: int = Query(20, le=100)) -> dict:
    """Karakterin geçtiği senaryolar — kronolojik sıra (en yeni önce)."""
    with session_scope() as s:
        c = s.get(Character, character_id)
        if not c:
            raise HTTPException(404, "Karakter yok")

        scenarios = s.scalars(
            select(Scenario).order_by(desc(Scenario.created_at))
        ).all()

        history = []
        for sc in scenarios:
            scenes_with_char = [
                {
                    "scene_id": scn.get("scene_id"),
                    "dialog": scn.get("dialog"),
                    "location": scn.get("location"),
                    "emotion": scn.get("emotion"),
                }
                for scn in (sc.scenes or [])
                if scn.get("character") == c.name
            ]
            if scenes_with_char:
                history.append({
                    "scenario_id": sc.id,
                    "title": sc.title,
                    "template": sc.template.value,
                    "status": sc.status.value,
                    "created_at": sc.created_at.isoformat() if sc.created_at else None,
                    "scenes": scenes_with_char,
                })
            if len(history) >= limit:
                break

        return {
            "character": c.name,
            "total_appearances": len(history),
            "scenarios": history,
        }


@app.post("/api/characters/{character_id}/generate-expressions")
def character_generate_expressions(character_id: int, background: BackgroundTasks) -> dict:
    """Karakter için 3 yüz ifadesi üret (angry, shocked, happy). Background."""
    def _gen() -> None:
        from apps.visual.expression_bank import generate_all_expressions_for_character
        with session_scope() as s:
            c = s.get(Character, character_id)
            if not c or not c.image_url:
                return
            try:
                exprs = generate_all_expressions_for_character(c)
                c.expressions = exprs
                log.info(f"[green]✓ #{c.id} {c.name}: 3 ifade üretildi[/]")
            except Exception as exc:
                log.warning(f"Expression üretim hata: {exc}")

    background.add_task(_gen)
    return {"status": "started", "character_id": character_id}


@app.post("/api/character-batch/generate-expressions-all")
def batch_generate_expressions_endpoint(
    background: BackgroundTasks, limit: int = Query(30, le=50)
) -> dict:
    """Tüm görseli olan + expressions yok olan karakterler için ifade üret."""
    def _run() -> None:
        from apps.visual.expression_bank import batch_generate_expressions
        try:
            batch_generate_expressions(limit=limit)
        except Exception as exc:
            log.warning(f"Bulk expression hata: {exc}")

    background.add_task(_run)
    return {"status": "started", "limit": limit}


@app.post("/api/character-batch/split-images-all")
def batch_split_images_endpoint() -> dict:
    """Tüm karakterlerin head+body split'ini üret."""
    from apps.visual.character_split import batch_split_all_characters
    count = batch_split_all_characters()
    return {"status": "ok", "split_count": count}


@app.post("/api/characters/{character_id}/detect-face-parts")
def character_detect_face_parts(character_id: int) -> CharacterOut:
    """Karakter için yüz parçalarını GPT-4o vision ile tespit + kaydet.

    Bu Live2D-tarzı animasyonun temeli: gözler, kaşlar, ağız, kafa pozisyonu.
    """
    from apps.visual import detect_face_parts

    with session_scope() as s:
        c = s.get(Character, character_id)
        if not c:
            raise HTTPException(404, "Karakter yok")
        if not c.image_url:
            raise HTTPException(400, "Karakter görseli yok — önce üret")
        img_path = DATA_DIR / c.image_url
        if not img_path.exists():
            raise HTTPException(404, f"Görsel dosyası yok: {img_path}")

        result = detect_face_parts(img_path)
        if not result:
            raise HTTPException(500, "Yüz parçası tespit başarısız")

        c.face_parts = result
        from sqlalchemy.orm.attributes import flag_modified
        flag_modified(c, "face_parts")
        # Mouth_box'ı da güncelle (face_parts'tan al)
        if "mouth" in result:
            c.mouth_box = result["mouth"]
            flag_modified(c, "mouth_box")
        s.flush()
        return _character_to_out(c)


@app.post("/api/character-batch/detect-face-parts-all")
def detect_face_parts_all(background: BackgroundTasks) -> dict:
    """Tüm görseli olan karakterler için yüz parçası tespit (background)."""
    from apps.visual import detect_face_parts

    def _run() -> None:
        with session_scope() as s:
            chars = s.scalars(
                select(Character).where(Character.image_url.isnot(None))
            ).all()
            log.info(f"[bold]Yüz parçası tespit edilecek karakter: {len(chars)}[/]")
            for c in chars:
                img_path = DATA_DIR / c.image_url
                if not img_path.exists():
                    log.warning(f"#{c.id} {c.name}: görsel yok")
                    continue
                try:
                    result = detect_face_parts(img_path)
                    if result:
                        c.face_parts = result
                        if "mouth" in result:
                            c.mouth_box = result["mouth"]
                        s.flush()
                        log.info(f"  ✓ #{c.id} {c.name}")
                except Exception as exc:
                    log.warning(f"  ✗ #{c.id} {c.name}: {exc}")

    background.add_task(_run)
    return {"status": "started"}


@app.post("/api/characters/{character_id}/detect-mouth")
def detect_mouth_single(character_id: int) -> CharacterOut:
    """Tek karakter için ağız tespiti yeniden çalıştır."""
    with session_scope() as s:
        c = s.get(Character, character_id)
        if not c:
            raise HTTPException(404, "Karakter bulunamadı")
        if not c.image_url:
            raise HTTPException(400, "Önce resim yükle veya üret")
        img_path = DATA_DIR / c.image_url
        if not img_path.exists():
            raise HTTPException(404, "Resim dosyası yok")
        detected = detect_mouth_box(img_path)
        if not detected:
            raise HTTPException(500, "Ağız tespit edilemedi (GPT-4o Vision)")
        c.mouth_box = detected
        from sqlalchemy.orm.attributes import flag_modified
        flag_modified(c, "mouth_box")
        s.flush()
        return _character_to_out(c)


@app.post("/api/characters/{character_id}/image")
async def upload_character_image(character_id: int, file: UploadFile = File(...)) -> CharacterOut:
    """Karakter resmi yükle. PNG/JPG kabul eder."""
    if file.content_type not in {"image/png", "image/jpeg", "image/webp"}:
        raise HTTPException(400, f"Yalnızca PNG/JPG/WEBP. Aldık: {file.content_type}")

    with session_scope() as s:
        c = s.get(Character, character_id)
        if not c:
            raise HTTPException(404, "Karakter bulunamadı")

        # Uzantı tespiti
        ext_map = {"image/png": "png", "image/jpeg": "jpg", "image/webp": "webp"}
        ext = ext_map[file.content_type]
        char_dir = DATA_DIR / "character_images"
        char_dir.mkdir(parents=True, exist_ok=True)
        out_path = char_dir / f"{c.id}.{ext}"

        # Eski resmi temizle (farklı uzantı kalmasın)
        for old in char_dir.glob(f"{c.id}.*"):
            if old != out_path:
                old.unlink()

        content = await file.read()
        if len(content) > 10 * 1024 * 1024:
            raise HTTPException(400, "Maksimum 10 MB")
        out_path.write_bytes(content)

        c.image_url = f"character_images/{out_path.name}"
        # Default mouth box (eğer set edilmediyse) — orta-alt bölge
        if not c.mouth_box:
            c.mouth_box = {"x": 0.42, "y": 0.55, "w": 0.16, "h": 0.10}
        s.flush()

        log.info(f"[green]Resim yüklendi[/] {c.name}: {out_path}")
        return _character_to_out(c)


@app.delete("/api/characters/{character_id}/image")
def delete_character_image(character_id: int) -> CharacterOut:
    with session_scope() as s:
        c = s.get(Character, character_id)
        if not c:
            raise HTTPException(404, "Karakter bulunamadı")
        if c.image_url:
            p = DATA_DIR / c.image_url
            if p.exists():
                p.unlink()
            c.image_url = None
            s.flush()
        return _character_to_out(c)


@app.get("/api/characters/{character_id}/image")
def get_character_image(character_id: int):
    with session_scope() as s:
        c = s.get(Character, character_id)
        if not c or not c.image_url:
            raise HTTPException(404, "Resim yok")
        p = DATA_DIR / c.image_url
        if not p.exists():
            raise HTTPException(404, "Dosya bulunamadı")
        media = "image/png" if p.suffix == ".png" else "image/jpeg" if p.suffix == ".jpg" else "image/webp"
        return FileResponse(p, media_type=media)


AUTO_PIPELINE_STATE: dict = {
    "running": False,
    "stage": None,  # "ingest" | "score" | "generate" | "done"
    "ingested": 0,
    "scored": 0,
    "generated": 0,
    "errors": [],
}


@app.post("/api/auto-pipeline")
def trigger_auto_pipeline(
    background: BackgroundTasks,
    score_limit: int = Query(15, ge=1, le=50),
    min_score: float = Query(7.0, ge=0, le=10),
    max_scenarios: int = Query(5, ge=1, le=20),
) -> dict:
    """Tam otomatik içerik pipeline'ı:
      1. Aktif kaynaklardan haber çek (ingest)
      2. En yeni N skorsuz haberi viral skor hesapla
      3. min_score üstü olanlar için senaryo üret (max_scenarios kadar)

    Dashboard'da tek tık ile günlük içerik üretim.
    """
    if AUTO_PIPELINE_STATE["running"]:
        return {"status": "already_running", **AUTO_PIPELINE_STATE}

    AUTO_PIPELINE_STATE.update({
        "running": True,
        "stage": "ingest",
        "ingested": 0,
        "scored": 0,
        "generated": 0,
        "errors": [],
    })

    def _run() -> None:
        try:
            # 1. Ingest
            AUTO_PIPELINE_STATE["stage"] = "ingest"
            summary = run_ingestion()
            AUTO_PIPELINE_STATE["ingested"] = summary.total_new

            # 2. Score skorsuz haberlerden N tanesini
            AUTO_PIPELINE_STATE["stage"] = "score"
            with session_scope() as s:
                pending = s.scalars(
                    select(News)
                    .where(News.viral_score.is_(None))
                    .order_by(desc(News.fetched_at))
                    .limit(score_limit)
                ).all()
                for n in pending:
                    try:
                        score_news_and_save(n, s)
                        AUTO_PIPELINE_STATE["scored"] += 1
                    except Exception as exc:
                        AUTO_PIPELINE_STATE["errors"].append(f"score {n.id}: {str(exc)[:100]}")

            # 3. Generate scenarios for high-score news (en yeni)
            AUTO_PIPELINE_STATE["stage"] = "generate"
            with session_scope() as s:
                viral = s.scalars(
                    select(News)
                    .where(News.viral_score >= min_score)
                    .where(News.is_transfer.is_(True))
                    # Daha önce senaryo üretilmemişse
                    .where(News.status != NewsStatus.GENERATED)
                    .order_by(desc(News.viral_score), desc(News.fetched_at))
                    .limit(max_scenarios)
                ).all()
                for n in viral:
                    try:
                        generate_scenario(n, s)
                        n.status = NewsStatus.GENERATED
                        s.flush()
                        AUTO_PIPELINE_STATE["generated"] += 1
                    except Exception as exc:
                        AUTO_PIPELINE_STATE["errors"].append(f"gen {n.id}: {str(exc)[:100]}")

            AUTO_PIPELINE_STATE["stage"] = "done"
        finally:
            AUTO_PIPELINE_STATE["running"] = False

    background.add_task(_run)
    return {"status": "started", "score_limit": score_limit, "min_score": min_score, "max_scenarios": max_scenarios}


@app.get("/api/auto-pipeline/status")
def auto_pipeline_status() -> dict:
    return AUTO_PIPELINE_STATE


@app.get("/api/activity")
def recent_activity(limit: int = Query(20, le=50)) -> list[dict]:
    """Son aktivite feed: haber çekildi, senaryo üretildi, vs.
    Veritabanından zaman bazlı liste.
    """
    activities: list[dict] = []
    with session_scope() as s:
        # Son haberler
        recent_news = s.scalars(
            select(News).order_by(desc(News.fetched_at)).limit(limit)
        ).all()
        for n in recent_news:
            activities.append({
                "type": "news",
                "timestamp": n.fetched_at.isoformat() if n.fetched_at else "",
                "title": n.title[:120],
                "extra": n.source.name if n.source else "?",
                "link": f"/news",
                "icon": "rss",
            })

        # Son senaryolar
        recent_scenarios = s.scalars(
            select(Scenario).order_by(desc(Scenario.created_at)).limit(limit)
        ).all()
        for sc in recent_scenarios:
            activities.append({
                "type": "scenario",
                "timestamp": sc.created_at.isoformat() if sc.created_at else "",
                "title": sc.title[:120],
                "extra": f"{sc.template.value} / {sc.status.value}",
                "link": f"/scenarios/{sc.id}",
                "icon": "clapperboard",
            })

    # Timestamp'e göre sırala (desc)
    activities.sort(key=lambda a: a["timestamp"], reverse=True)
    return activities[:limit]


@app.get("/api/settings")
def get_settings() -> dict:
    """Mevcut sistem ayarları + provider durumu (read-only çoğu)."""
    return {
        "environment": settings.environment,
        "humor_level": settings.humor_level,
        "openai_model": settings.openai_model,
        "openai_model_fallback": settings.openai_model_fallback,
        "has_openai": settings.has_openai,
        "has_anthropic": bool(settings.anthropic_api_key),
        "has_elevenlabs": bool(settings.elevenlabs_api_key),
        "has_flux": bool(settings.flux_api_key),
        "has_twitter": settings.has_twitter,
        "elevenlabs_model": settings.elevenlabs_model,
        "log_level": settings.log_level,
    }


class SettingsPatchRequest(BaseModel):
    humor_level: int | None = Field(default=None, ge=1, le=10)


@app.patch("/api/settings")
def patch_settings(req: SettingsPatchRequest) -> dict:
    """In-memory settings güncelle. humor_level scenario prompt'a yansır.

    NOT: bu değişiklik server restart'ta geri sıfırlanır (.env'i değiştirmez).
    """
    if req.humor_level is not None:
        # Pydantic Settings runtime'da değiştir
        object.__setattr__(settings, "humor_level", req.humor_level)
        log.info(f"humor_level → {req.humor_level}")
    return get_settings()


@app.get("/api/run-logs")
def list_run_logs(
    kind: str | None = None,
    status: str | None = None,
    limit: int = Query(50, le=200),
) -> dict:
    """Sistem run log'ları (hata + başarı + retry).

    Frontend'de "son aktiviteler" / "hatalar" paneli için.
    """
    from shared.db.models import RunLog
    with session_scope() as s:
        query = select(RunLog).order_by(desc(RunLog.created_at))
        if kind:
            query = query.where(RunLog.kind == kind)
        if status:
            query = query.where(RunLog.status == status)
        rows = s.scalars(query.limit(limit)).all()
        return {
            "total": len(rows),
            "items": [
                {
                    "id": r.id,
                    "kind": r.kind,
                    "status": r.status,
                    "target_type": r.target_type,
                    "target_id": r.target_id,
                    "message": r.message,
                    "duration_ms": r.duration_ms,
                    "created_at": r.created_at.isoformat() if r.created_at else None,
                }
                for r in rows
            ],
        }


@app.get("/api/run-logs/summary")
def run_logs_summary(hours: int = Query(24, ge=1, le=168)) -> dict:
    """Son N saatte hata/başarı dağılımı."""
    from shared.db.models import RunLog
    cutoff = datetime.utcnow() - timedelta(hours=hours)
    with session_scope() as s:
        rows = s.scalars(
            select(RunLog).where(RunLog.created_at >= cutoff)
        ).all()
        counts: dict[str, dict[str, int]] = {}
        total_errors = 0
        total_ok = 0
        for r in rows:
            slot = counts.setdefault(r.kind, {"ok": 0, "error": 0, "other": 0})
            if r.status == "ok":
                slot["ok"] += 1
                total_ok += 1
            elif r.status == "error":
                slot["error"] += 1
                total_errors += 1
            else:
                slot["other"] += 1
        return {
            "hours": hours,
            "total_ok": total_ok,
            "total_errors": total_errors,
            "by_kind": [
                {"kind": k, **v} for k, v in sorted(counts.items())
            ],
        }


@app.post("/api/scheduler/start")
def scheduler_start() -> dict:
    """Otomatik scheduler'ı başlat (haber çek + skor + enrich periyodik)."""
    from apps import scheduler
    scheduler.start()
    return {
        "running": scheduler.STATE.running,
        "ingest_interval_minutes": scheduler.STATE.ingest_interval_minutes,
        "score_interval_minutes": scheduler.STATE.score_interval_minutes,
        "enrich_interval_minutes": scheduler.STATE.enrich_interval_minutes,
    }


@app.post("/api/scheduler/stop")
def scheduler_stop() -> dict:
    from apps import scheduler
    scheduler.stop()
    return {"running": False}


@app.get("/api/scheduler/status")
def scheduler_status() -> dict:
    from apps import scheduler
    s = scheduler.STATE
    return {
        "running": s.running,
        "ingest_interval_minutes": s.ingest_interval_minutes,
        "score_interval_minutes": s.score_interval_minutes,
        "enrich_interval_minutes": s.enrich_interval_minutes,
        "last_ingest_at": s.last_ingest_at,
        "last_score_at": s.last_score_at,
        "last_enrich_at": s.last_enrich_at,
        "error_count": s.error_count,
    }


@app.get("/api/health")
def health() -> dict:
    """Sistem sağlık paneli — frontend system status sayfası için.

    Kontrolleri tek seferlik yapar; cache yok. Çoğu check < 50ms.
    """
    import shutil
    import os

    checks: list[dict] = []

    # 1. Database
    try:
        with session_scope() as s:
            news_count = s.scalar(select(func.count()).select_from(News))
            scenario_count = s.scalar(select(func.count()).select_from(Scenario))
        checks.append({
            "name": "Veritabanı",
            "status": "ok",
            "detail": f"{news_count} haber, {scenario_count} senaryo",
        })
    except Exception as exc:
        checks.append({"name": "Veritabanı", "status": "error", "detail": str(exc)[:100]})

    # 2. ffmpeg
    if shutil.which("ffmpeg"):
        checks.append({"name": "ffmpeg", "status": "ok", "detail": "PATH'te bulundu"})
    else:
        checks.append({
            "name": "ffmpeg",
            "status": "error",
            "detail": "brew install ffmpeg — render için gerekli",
        })

    # 3. OpenAI
    if settings.has_openai:
        checks.append({"name": "OpenAI", "status": "ok", "detail": settings.openai_model})
    else:
        checks.append({
            "name": "OpenAI",
            "status": "warning",
            "detail": ".env dosyasına OPENAI_API_KEY ekle",
        })

    # 4. edge-tts
    try:
        import edge_tts  # noqa: F401
        checks.append({"name": "edge-tts", "status": "ok", "detail": "Microsoft TR sesleri"})
    except ImportError:
        checks.append({"name": "edge-tts", "status": "error", "detail": "pip install edge-tts"})

    # 5. Remotion bundle
    remotion = Path(__file__).resolve().parents[2] / "apps" / "video" / "remotion"
    if (remotion / "node_modules").exists():
        checks.append({"name": "Remotion", "status": "ok", "detail": "node_modules hazır"})
    else:
        checks.append({
            "name": "Remotion",
            "status": "warning",
            "detail": "cd apps/video/remotion && npm install",
        })

    # 6. Output dir yazılabilir mi
    output_dir = DATA_DIR / "output"
    try:
        output_dir.mkdir(parents=True, exist_ok=True)
        videos = list(output_dir.glob("*.mp4"))
        checks.append({
            "name": "Çıktı klasörü",
            "status": "ok",
            "detail": f"{len(videos)} video • {output_dir.relative_to(Path.cwd()) if output_dir.is_relative_to(Path.cwd()) else output_dir}",
        })
    except Exception as exc:
        checks.append({"name": "Çıktı klasörü", "status": "error", "detail": str(exc)[:100]})

    # 7. Disk alanı
    try:
        usage = shutil.disk_usage(output_dir)
        free_gb = usage.free / (1024**3)
        pct = (usage.free / usage.total) * 100
        status = "ok" if free_gb > 2 else "warning" if free_gb > 0.5 else "error"
        checks.append({
            "name": "Disk alanı",
            "status": status,
            "detail": f"{free_gb:.1f} GB boş ({pct:.0f}%)",
        })
    except Exception as exc:
        checks.append({"name": "Disk alanı", "status": "warning", "detail": str(exc)[:80]})

    # Toplam durum
    err_count = sum(1 for c in checks if c["status"] == "error")
    warn_count = sum(1 for c in checks if c["status"] == "warning")
    overall = "error" if err_count > 0 else "warning" if warn_count > 0 else "ok"

    return {
        "overall": overall,
        "errors": err_count,
        "warnings": warn_count,
        "checks": checks,
        "uptime_s": int((datetime.utcnow() - APP_START_TIME).total_seconds()),
    }


@app.get("/")
def root() -> dict:
    return {
        "name": "transferhaberleri",
        "version": "0.1.0",
        "docs": "/docs",
        "frontend": "http://localhost:3000",
    }
