"""Veritabanı modelleri.

Şema mantığı:
  Source (haber kaynağı: RSS / Twitter user)
    └── News (çekilen ham haber)
          └── Scenario (üretilen senaryo, 1 haber → N senaryo da olabilir)
                └── Video (sonraki fazda: üretilen video)

  Club (Fenerbahçe, Galatasaray, ...)
    └── Character (kulübü seslendiren ikonik isimler)
"""
from __future__ import annotations

import enum
from datetime import datetime

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    Enum,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from shared.db.base import Base


class SourceType(str, enum.Enum):
    RSS = "rss"
    TWITTER = "twitter"
    HTML = "html"


class NewsStatus(str, enum.Enum):
    PENDING = "pending"          # Yeni çekildi
    SCORED = "scored"            # Filtrelendi/puanlandı (transfer haberi mi, viral mi)
    GENERATED = "generated"      # Senaryo üretildi
    IGNORED = "ignored"          # Transfer haberi değil veya düşük skor


class ScenarioStatus(str, enum.Enum):
    DRAFT = "draft"
    APPROVED = "approved"
    REJECTED = "rejected"
    PRODUCED = "produced"


class ScenarioTemplate(str, enum.Enum):
    BREAKING_NEWS = "breaking_news"
    KULUP_TOPLANTISI = "kulup_toplantisi"
    IC_SES = "ic_ses"
    TARAFTAR_REAKSIYON = "taraftar_reaksiyon"
    PART_SERISI = "part_serisi"
    HIKAYE = "hikaye"  # Çok mekânlı, aksiyonlu mini-film (6-10 sahne)


# --- Kaynaklar ---
class Source(Base):
    __tablename__ = "sources"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    type: Mapped[SourceType] = mapped_column(Enum(SourceType))
    url: Mapped[str] = mapped_column(String(500))
    handle: Mapped[str | None] = mapped_column(String(60), nullable=True)  # Twitter için
    enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    last_fetched_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)

    news_items: Mapped[list[News]] = relationship(back_populates="source", cascade="all, delete-orphan")

    def __repr__(self) -> str:
        return f"<Source {self.name} ({self.type.value})>"


# --- Haberler ---
class News(Base):
    __tablename__ = "news"
    __table_args__ = (UniqueConstraint("source_id", "external_id", name="uq_news_source_external"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    source_id: Mapped[int] = mapped_column(ForeignKey("sources.id"))
    external_id: Mapped[str] = mapped_column(String(500), index=True)  # URL veya tweet id
    title: Mapped[str] = mapped_column(String(500))
    content: Mapped[str | None] = mapped_column(Text, nullable=True)
    url: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    published_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    fetched_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, index=True)

    # AI filtreleme sonuçları
    is_transfer: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    viral_score: Mapped[float | None] = mapped_column(Float, nullable=True)  # 0-10
    detected_clubs: Mapped[list | None] = mapped_column(JSON, nullable=True)  # ["Fenerbahçe", "Galatasaray"]
    detected_players: Mapped[list | None] = mapped_column(JSON, nullable=True)
    summary: Mapped[str | None] = mapped_column(Text, nullable=True)
    tags: Mapped[list | None] = mapped_column(JSON, nullable=True)
    # ["transfer", "sakatlik", "derbi", "tek_dir", "ic_transfer", "yabanci"] — auto-tag ile dolar
    embedding: Mapped[list | None] = mapped_column(JSON, nullable=True)
    # text-embedding-3-small (1536 float) — semantic dedup için

    status: Mapped[NewsStatus] = mapped_column(Enum(NewsStatus), default=NewsStatus.PENDING, index=True)

    source: Mapped[Source] = relationship(back_populates="news_items")
    scenarios: Mapped[list[Scenario]] = relationship(back_populates="news", cascade="all, delete-orphan")

    def __repr__(self) -> str:
        return f"<News {self.id}: {self.title[:60]!r}>"


# --- Kulüpler ---
class Club(Base):
    __tablename__ = "clubs"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    aliases: Mapped[list | None] = mapped_column(JSON, nullable=True)  # ["FB", "Fener", "Sarı Lacivert"]
    color_primary: Mapped[str | None] = mapped_column(String(20), nullable=True)
    color_secondary: Mapped[str | None] = mapped_column(String(20), nullable=True)

    # --- Görsel + ses teması (Faz 1 video assembly için) ---
    background_pattern: Mapped[str | None] = mapped_column(String(40), nullable=True)
    # "stripes-vertical" | "stripes-diagonal" | "gradient" | "solid"
    music_theme: Mapped[str | None] = mapped_column(String(120), nullable=True)
    # Tema adı: "fenerbahce_100yil_melodic", "galatasaray_cimbombom"
    visual_style_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    # AI görsel üreticisine giden ek stil ipuçları (Hamid Sahari karikatür)

    characters: Mapped[list[Character]] = relationship(back_populates="club", cascade="all, delete-orphan")

    def __repr__(self) -> str:
        return f"<Club {self.name}>"


# --- Karakterler (kulübü seslendirenler) ---
class Character(Base):
    __tablename__ = "characters"

    id: Mapped[int] = mapped_column(primary_key=True)
    club_id: Mapped[int | None] = mapped_column(ForeignKey("clubs.id"), nullable=True)
    name: Mapped[str] = mapped_column(String(120), index=True)
    role: Mapped[str | None] = mapped_column(String(120), nullable=True)  # "eski başkan", "efsane teknik direktör"
    personality: Mapped[str | None] = mapped_column(Text, nullable=True)  # tek paragrafta kişilik özeti
    catchphrases: Mapped[list | None] = mapped_column(JSON, nullable=True)
    voice_id: Mapped[str | None] = mapped_column(String(120), nullable=True)  # ElevenLabs voice id (sonra)
    visual_features: Mapped[str | None] = mapped_column(Text, nullable=True)
    # Caricature için ayırt edici fiziksel özellikler — AI image gen prompt'una gider
    image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    # Yüklenmiş gerçek karakter resmi (göreceli path: "character_images/<id>.png")
    mouth_box: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # Ağız bölgesi: {x, y, w, h} 0-1 normalize. CharacterPhoto bu kutuya
    # animasyonlu ağız overlay'i basıyor.
    face_parts: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # Live2D rigging için tüm yüz parçaları:
    # {mouth, left_eye, right_eye, left_brow, right_brow, head_bbox, face_center, nose}
    # Her biri {x, y, w, h} bbox (0-1). face_center: {x, y} point.
    expressions: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    # Expression bank: {neutral: "url", angry: "url", shocked: "url", happy: "url"}
    # DALL-E ile aynı karakterin farklı yüz ifadeleri.
    enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    # is_active=True → güncel sezonda aktif (hoca/başkan/oyuncu). False → emekli/vefat/eski.
    # Senaryo prompt'u sadece aktif karakterleri ön planda kullanır.
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    # era: "guncel" (2025-26) | "efsane" (geçmiş ama hala konuşulan) | "eski"
    era: Mapped[str | None] = mapped_column(String(20), nullable=True)
    # Kullanıcı notları (markdown)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    club: Mapped[Club | None] = relationship(back_populates="characters")

    def __repr__(self) -> str:
        return f"<Character {self.name} ({self.club.name if self.club else 'serbest'})>"


# --- Senaryolar ---
class Scenario(Base):
    __tablename__ = "scenarios"

    id: Mapped[int] = mapped_column(primary_key=True)
    news_id: Mapped[int] = mapped_column(ForeignKey("news.id"))
    template: Mapped[ScenarioTemplate] = mapped_column(Enum(ScenarioTemplate))
    title: Mapped[str] = mapped_column(String(300))
    duration_seconds: Mapped[int] = mapped_column(Integer, default=30)
    scenes: Mapped[list] = mapped_column(JSON)  # [{character, dialog, visual_note, duration_ms}, ...]
    raw_prompt: Mapped[str | None] = mapped_column(Text, nullable=True)
    raw_response: Mapped[str | None] = mapped_column(Text, nullable=True)
    model: Mapped[str | None] = mapped_column(String(80), nullable=True)
    humor_level: Mapped[int | None] = mapped_column(Integer, nullable=True)
    status: Mapped[ScenarioStatus] = mapped_column(Enum(ScenarioStatus), default=ScenarioStatus.DRAFT, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
    # Kullanıcı notları (markdown)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    news: Mapped[News] = relationship(back_populates="scenarios")

    def __repr__(self) -> str:
        return f"<Scenario {self.id}: {self.title[:60]!r} ({self.template.value})>"


# --- Sistem run/error log'u (hata izleme + retry) ---
class RunLog(Base):
    __tablename__ = "run_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    kind: Mapped[str] = mapped_column(String(50), index=True)
    # "ingest" | "score" | "scenario" | "render" | "tts" | "enrich" | "embed"
    status: Mapped[str] = mapped_column(String(20), index=True)
    # "ok" | "error" | "retry" | "skip"
    target_type: Mapped[str | None] = mapped_column(String(20), nullable=True)
    # "news" | "scenario" | "character"
    target_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    message: Mapped[str | None] = mapped_column(Text, nullable=True)
    duration_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    metadata_json: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, index=True)

    def __repr__(self) -> str:
        return f"<RunLog #{self.id} {self.kind} {self.status} {self.target_type}#{self.target_id}>"
