"""Python ↔ Remotion köprüsü.

Bir Scenario'yu DB'den okur, Remotion template'ine uygun props JSON'ı oluşturur
ve `npx remotion render` subprocess'ini çalıştırır.
"""
from __future__ import annotations

import json
import math
import shutil
import struct
import subprocess
import unicodedata
from dataclasses import dataclass
from pathlib import Path

from sqlalchemy.orm import Session

from sqlalchemy import select

from apps.scenario.matcher import match_clubs
from apps.tts import estimate_word_boundaries, synthesize
from shared.config import DATA_DIR
from shared.db.models import Character, Scenario, ScenarioTemplate
from shared.utils.logging import get_logger
from shared.utils.run_log import log_run, run_log_block

log = get_logger(__name__)

REMOTION_DIR = Path(__file__).resolve().parent / "remotion"
OUTPUT_DIR = Path(__file__).resolve().parent.parent.parent / "data" / "output"

# Şablon → Remotion composition id eşlemesi
COMPOSITION_IDS = {
    ScenarioTemplate.TARAFTAR_REAKSIYON: "taraftar-reaksiyon",
    ScenarioTemplate.BREAKING_NEWS: "breaking-news",
    ScenarioTemplate.KULUP_TOPLANTISI: "kulup-toplantisi",
    ScenarioTemplate.IC_SES: "ic-ses",
    ScenarioTemplate.PART_SERISI: "part-serisi",
    ScenarioTemplate.HIKAYE: "hikaye",
}


@dataclass
class RenderResult:
    output_path: Path
    duration_seconds: float
    size_mb: float
    thumbnail_path: Path | None = None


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


def _trim_audio_silence(audio_path: Path) -> None:
    """ffmpeg silenceremove ile başlangıç + ortadaki uzun pause'ları kes.

    TTS Türkçe çıktılarında genelde her cümle bitiminde 300-500ms boşluk olur.
    Bunları 100ms'e indirip videonun temposunu hızlandırır.
    """
    if not audio_path.exists():
        return
    tmp = audio_path.with_suffix(".trim.mp3")
    try:
        result = subprocess.run(
            [
                "ffmpeg", "-y", "-v", "error", "-i", str(audio_path),
                "-af",
                # 1. start_periods=1 → baştaki sessizliği kes
                # 2. stop_periods=-1 → her sessizlik bölgesini kes
                # 3. stop_duration=0.18 → 180ms+ pause'ları 100ms'e düşür
                # 4. stop_threshold=-35dB → -35dB altı sessizlik say
                "silenceremove=start_periods=1:start_duration=0.05:start_threshold=-40dB:"
                "stop_periods=-1:stop_duration=0.18:stop_threshold=-35dB",
                "-ar", "44100", "-b:a", "128k",
                str(tmp),
            ],
            capture_output=True, text=True, timeout=15,
        )
        if result.returncode == 0 and tmp.exists() and tmp.stat().st_size > 1024:
            # Sadece dosya küçüldüyse değiştir (içerik bozulmadığından emin ol)
            old_size = audio_path.stat().st_size
            new_size = tmp.stat().st_size
            if new_size < old_size and new_size > old_size * 0.4:
                tmp.replace(audio_path)
            else:
                tmp.unlink()
    except (subprocess.TimeoutExpired, FileNotFoundError):
        if tmp.exists():
            tmp.unlink()


def _normalize_audio_loudness(audio_path: Path) -> None:
    """ffmpeg loudnorm filter ile TTS mp3'lerini -14 LUFS'a normalize et.

    Karakterler arası ses seviyesi farkını gider. İdempotent: tekrar çağırılırsa
    aynı sonucu verir (loudnorm sabit hedefe doğru).
    """
    if not audio_path.exists():
        return
    tmp = audio_path.with_suffix(".norm.mp3")
    try:
        result = subprocess.run(
            [
                "ffmpeg", "-y", "-v", "error", "-i", str(audio_path),
                "-af", "loudnorm=I=-14:TP=-1.5:LRA=11",
                "-ar", "44100", "-b:a", "128k",
                str(tmp),
            ],
            capture_output=True, text=True, timeout=15,
        )
        if result.returncode == 0 and tmp.exists() and tmp.stat().st_size > 1024:
            tmp.replace(audio_path)
    except (subprocess.TimeoutExpired, FileNotFoundError):
        # normalize fail olursa orijinali bırak
        if tmp.exists():
            tmp.unlink()


def _probe_duration_ms(audio_path: Path) -> int:
    """ffprobe ile mp3 süresini ms olarak döndür."""
    result = subprocess.run(
        [
            "ffprobe", "-v", "error",
            "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1",
            str(audio_path),
        ],
        capture_output=True, text=True,
    )
    try:
        return int(float(result.stdout.strip()) * 1000)
    except (ValueError, TypeError):
        return 0


def _extract_audio_amplitudes(mp3_path: Path, fps: int = 30) -> list[float]:
    """Audio'dan frame başına RMS amplitude (0-1) çıkar.

    Bu, lip-sync için gerçek mouth animation kaynağı: konuşma yüksek → ağız açık,
    pause/sessizlik → ağız kapalı. ffmpeg ile düşük sample rate PCM (11025 Hz mono)
    okur, frame penceresinde RMS hesaplar, normalize eder.
    """
    SR = 11025
    proc = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(mp3_path),
         "-f", "s16le", "-ar", str(SR), "-ac", "1", "-"],
        capture_output=True,
    )
    if proc.returncode != 0 or not proc.stdout:
        return []

    raw = proc.stdout
    samples_per_frame = SR // fps  # ~367 samples / frame @ 30fps
    amplitudes: list[float] = []
    for i in range(0, len(raw), samples_per_frame * 2):  # *2: 16-bit = 2 bytes
        chunk = raw[i: i + samples_per_frame * 2]
        if len(chunk) < 2:
            break
        try:
            samples = struct.unpack(f"<{len(chunk) // 2}h", chunk)
        except struct.error:
            break
        if not samples:
            break
        rms = math.sqrt(sum(s * s for s in samples) / len(samples))
        # Konuşma için 4x gain — 0-1 aralığına bind
        amplitudes.append(min(1.0, (rms / 32768) * 4.0))
    return amplitudes


def _sync_character_images(remotion_dir: Path) -> None:
    """data/character_images → remotion/public/character_images kopyala.
    Remotion staticFile() sadece public/ altına bakar."""
    src_dir = DATA_DIR / "character_images"
    if not src_dir.exists():
        return
    dst_dir = remotion_dir / "public" / "character_images"
    dst_dir.mkdir(parents=True, exist_ok=True)
    for img in src_dir.iterdir():
        if not img.is_file():
            continue
        target = dst_dir / img.name
        if not target.exists() or target.stat().st_mtime < img.stat().st_mtime:
            shutil.copy(img, target)


def _load_character_visuals(session: Session) -> dict[str, dict]:
    """Karakter adı → {image_url, mouth_box} sözlüğü.

    Image URL Remotion public/ altına göreceli (staticFile için).
    """
    characters = session.scalars(select(Character)).all()
    result: dict[str, dict] = {}
    for c in characters:
        if c.image_url:
            # data/character_images/X.png → character_images/X.png (remotion public/)
            relative = c.image_url
            if relative.startswith("character_images/"):
                rel_path = relative
            else:
                rel_path = f"character_images/{Path(relative).name}"
            # Head/body split varsa onları da geç
            head_rel = rel_path.replace(".png", "_head.png")
            body_rel = rel_path.replace(".png", "_body.png")
            head_abs = DATA_DIR / head_rel
            body_abs = DATA_DIR / body_rel
            result[c.name] = {
                "image_url": rel_path,
                "head_url": head_rel if head_abs.exists() else None,
                "body_url": body_rel if body_abs.exists() else None,
                "mouth_box": c.mouth_box,
                "face_parts": getattr(c, "face_parts", None),
            }
    return result


def _generate_scene_audio(scenes: list[dict], remotion_dir: Path) -> list[dict]:
    """Her sahne için TTS üret, audio_url + gerçek süreyi ekle.

    Audio dosyaları Remotion'ın public/audio/ klasörüne kopyalanır ki
    staticFile() ile erişilebilsin.
    """
    public_audio = remotion_dir / "public" / "audio"
    public_audio.mkdir(parents=True, exist_ok=True)

    enriched: list[dict] = []
    for scene in scenes:
        dialog = (scene.get("dialog") or "").strip()
        if not dialog:
            enriched.append(scene)
            continue

        # HIKAYE şablonu: scene.language='en'/'pt'/'ar' ise o dil sesi seçilir
        tts = synthesize(
            dialog,
            scene.get("character"),
            language=scene.get("language"),
        )
        # Audio processing (sadece yeni üretilenler için, cached'i tekrar işleme)
        if not tts.cached:
            # 1. Silence trim → tempo
            _trim_audio_silence(tts.output_path)
            # 2. Loudness normalize → karakter arası tutarlılık
            _normalize_audio_loudness(tts.output_path)
        # public/audio/'a kopyala (Remotion bu klasörü serve ediyor)
        local_name = tts.output_path.name
        public_path = public_audio / local_name
        if not public_path.exists():
            shutil.copy(tts.output_path, public_path)

        actual_ms = _probe_duration_ms(public_path)
        # Görsel süreyi konuşma süresine + 600ms buffer'a uydur
        visual_ms = max(actual_ms + 600, 2500)

        # Kelime sınırlarını gerçek TTS süresinden tahmin et (yedek lip-sync)
        word_boundaries = estimate_word_boundaries(dialog, actual_ms) if actual_ms else []
        # Gerçek audio amplitude (lip-sync ana kaynağı)
        amplitudes = _extract_audio_amplitudes(public_path)

        enriched_scene = dict(scene)
        enriched_scene["audio_url"] = f"audio/{local_name}"
        enriched_scene["audio_duration_ms"] = actual_ms
        enriched_scene["duration_ms"] = visual_ms
        enriched_scene["word_boundaries"] = [wb.__dict__ for wb in word_boundaries]
        enriched_scene["audio_amplitudes"] = amplitudes
        enriched.append(enriched_scene)

    return enriched


def build_props(scenario: Scenario, session: Session, remotion_dir: Path) -> dict:
    """Scenario'yu Remotion'ın beklediği props JSON formatına çevir."""
    news = scenario.news
    text = f"{news.title} {news.content or ''}"
    clubs = match_clubs(text, session)
    primary_club = clubs[0] if clubs else None

    # Karakter resim+ağız haritasını hazırla, image'leri public'e sync et
    _sync_character_images(remotion_dir)
    character_visuals = _load_character_visuals(session)

    scenes = _generate_scene_audio(scenario.scenes or [], remotion_dir)

    # Her sahneye karakter resmi + mouth_box + face_parts ekle (varsa)
    # Kulübün renginden bacak pantolon rengi türet
    from shared.db.models import Character as _CharModel
    char_club_map: dict[str, str] = {}
    for c in session.scalars(select(_CharModel)).all():
        if c.club and c.club.color_primary:
            char_club_map[c.name] = c.club.color_primary

    for scene in scenes:
        char_name = scene.get("character")
        if char_name and char_name in character_visuals:
            cv = character_visuals[char_name]
            scene["character_image_url"] = cv["image_url"]
            if cv.get("head_url"):
                scene["character_head_url"] = cv["head_url"]
            if cv.get("body_url"):
                scene["character_body_url"] = cv["body_url"]
            if cv.get("mouth_box"):
                scene["character_mouth_box"] = cv["mouth_box"]
            if cv.get("face_parts"):
                scene["character_face_parts"] = cv["face_parts"]
        # Walk cycle için pantolon rengi
        if char_name in char_club_map:
            scene["character_pants_color"] = char_club_map[char_name]
    total_ms = sum(s.get("duration_ms", 0) for s in scenes)

    # Kulüp müziği var mı? (kullanıcının public/music/<slug>.mp3 koyması bekleniyor)
    club_slug = _slug(primary_club.name) if primary_club else None
    bgm_url = None
    if club_slug:
        bgm_file = remotion_dir / "public" / "music" / f"{club_slug}.mp3"
        if bgm_file.exists():
            bgm_url = f"music/{club_slug}.mp3"
            log.info(f"[green]BGM bulundu:[/] {bgm_url}")
        else:
            log.info(
                f"[dim]BGM yok (atlanıyor): {bgm_file.relative_to(remotion_dir.parent.parent.parent)}[/]"
            )

    # Hook bilgisini raw_response'tan al
    hook = _try_field(scenario.raw_response, "hook")
    # Şablon → varsayılan hook label
    hook_labels = {
        ScenarioTemplate.BREAKING_NEWS: "SON DAKİKA",
        ScenarioTemplate.KULUP_TOPLANTISI: "KULÜP TOPLANTISI",
        ScenarioTemplate.IC_SES: "DÜŞÜNCELER",
        ScenarioTemplate.TARAFTAR_REAKSIYON: "TARAFTAR DİYOR",
        ScenarioTemplate.PART_SERISI: "BÖLÜM 1",
        ScenarioTemplate.HIKAYE: "HİKAYE",
    }

    return {
        "title": scenario.title,
        "hook": hook or scenario.title,
        "hook_label": hook_labels.get(scenario.template, "SON DAKİKA"),
        "duration_seconds": round(total_ms / 1000),
        "scenes": scenes,
        "caption": _try_field(scenario.raw_response, "caption"),
        "hashtags": _try_field(scenario.raw_response, "hashtags") or [],
        "club_slug": club_slug,
        "color_primary": primary_club.color_primary if primary_club else None,
        "color_secondary": primary_club.color_secondary if primary_club else None,
        "bgm_url": bgm_url,
        "bgm_volume": 0.08,  # ~-22 dB ducking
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

    scenario_id = scenario.id  # session detach durumunda kullanmak için kaydet

    with run_log_block("render", target_type="scenario", target_id=scenario_id) as ctx:
        composition_id = COMPOSITION_IDS[scenario.template]
        props = build_props(scenario, session, REMOTION_DIR)
        ctx.add_meta(composition=composition_id, scenes=len(props.get("scenes", [])))

        OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
        output_filename = output_name or f"scenario_{scenario_id}_{composition_id}.mp4"
        output_path = OUTPUT_DIR / output_filename

        log.info(
            f"[bold]Render başlıyor[/] composition={composition_id} "
            f"→ {output_path.relative_to(OUTPUT_DIR.parent.parent)}"
        )

        # Render hız ayarları: M-series Mac için max concurrency + jpeg quality az indir
        import multiprocessing
        max_concurrency = min(16, multiprocessing.cpu_count())
        cmd = [
            "npx",
            "--no-install",
            "remotion",
            "render",
            composition_id,
            str(output_path),
            f"--props={json.dumps(props)}",
            f"--concurrency={max_concurrency}",
            "--jpeg-quality=85",       # 100→85: ~%15 hız kazancı, görsel fark yok
        ]
        proc = subprocess.run(
            cmd, cwd=REMOTION_DIR, capture_output=True, text=True
        )
        if proc.returncode != 0:
            log.error(f"[red]Remotion render başarısız:[/]\n{proc.stderr[-2000:]}")
            ctx.add_meta(stderr_tail=proc.stderr[-500:])
            raise RuntimeError(f"Render failed with exit {proc.returncode}")

        size_mb = output_path.stat().st_size / (1024 * 1024)
        duration = sum(s.get("duration_ms", 0) for s in props["scenes"]) / 1000.0
        ctx.add_meta(size_mb=round(size_mb, 1), duration_s=round(duration, 1))

    # Thumbnail oluştur (ortadan bir frame)
    thumb_path = _generate_thumbnail(output_path, duration)

    log.info(
        f"[bold green]✓ Render tamam[/] "
        f"{output_path.name} ({size_mb:.1f} MB, {duration:.1f}s)"
    )
    return RenderResult(
        output_path=output_path,
        duration_seconds=duration,
        size_mb=size_mb,
        thumbnail_path=thumb_path,
    )


def _generate_thumbnail(video_path: Path, duration_s: float) -> Path | None:
    """Video'dan thumbnail çıkar — orta frame, 320x568 (9:16 oran).

    Thumbnail: data/output/thumbnails/<video_name>.jpg
    """
    thumbs_dir = video_path.parent / "thumbnails"
    thumbs_dir.mkdir(parents=True, exist_ok=True)
    thumb = thumbs_dir / f"{video_path.stem}.jpg"

    # Orta noktadan biraz sonrası — atmosphere stabilize olmuş
    seek_s = max(2.0, min(duration_s * 0.4, duration_s - 1))

    try:
        result = subprocess.run(
            [
                "ffmpeg", "-y", "-v", "error",
                "-ss", str(seek_s),
                "-i", str(video_path),
                "-frames:v", "1",
                "-vf", "scale=320:568",
                "-q:v", "2",
                str(thumb),
            ],
            capture_output=True, text=True, timeout=10,
        )
        if result.returncode == 0 and thumb.exists():
            return thumb
    except (subprocess.TimeoutExpired, FileNotFoundError):
        pass
    return None
