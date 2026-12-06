# transferhaberleri

> **English:** A fully automated content factory that turns Turkish football transfer news into viral AI meme shorts: RSS/scraper ingestion (22 sources) → semantic dedup and tagging → GPT-4o scenario writing → Remotion + edge-tts + ffmpeg rendering. FastAPI backend (70+ endpoints, SQLite), Next.js dashboard, Remotion video renderer.
>
> **Satire & assets:** everything the pipeline produces is satire/fiction. Character artwork and reference photos of real public figures are intentionally **not** included in this repository — supply your own assets under `data/character_images/` and `apps/video/remotion/public/character_images/`.

Türkiye futbol transfer haberlerini AI ile **viral TikTok meme videolarına**
dönüştüren tam-otomatik içerik fabrikası.

🎬 Demo: **localhost:3000** (frontend) · 🔌 API: **localhost:8000/docs**

---

## Mimari özet

```
┌─ Haberler ─────┐     ┌─ AI Senaryo ──┐     ┌─ Render ──────┐
│ RSS / scraper  │ ──▶ │  GPT-4o       │ ──▶ │ Remotion +    │ ──▶ MP4
│ 22 kaynak      │     │  Türk mizahı  │     │ edge-tts +    │
│                │     │  HIKAYE arkı  │     │ ffmpeg        │
└────────────────┘     └───────────────┘     └───────────────┘
        │                      │                     │
        ▼                      ▼                     ▼
   Etiketleme           Karakter Memory       Lokasyon SVG +
   (transfer/derbi)     Quality skor          Aksiyon overlay
   Semantic dedup       Auto-regen            Prop emoji
   Embedding            Caption üret          BGM ducking
```

### Bileşenler

| Modül | Ne yapar | Path |
|---|---|---|
| **API** | FastAPI 70+ endpoint, SQLite ORM | `apps/api/main.py` |
| **Web** | Next.js 15 + Tailwind 3 dashboard | `apps/web/` |
| **Ingestion** | RSS + HTML scraper + tagger + dedup | `apps/ingestion/` |
| **Scenario** | OpenAI gpt-4o + 6 şablon + kalite skoru | `apps/scenario/` |
| **TTS** | Hibrit: edge-tts (free) + OpenAI gpt-4o-mini-tts | `apps/tts/` |
| **Visual** | DALL-E + Wikipedia ref + mouth-box | `apps/visual/` |
| **Video** | Remotion → ffmpeg render | `apps/video/` |
| **Scheduler** | Otomatik ingest/score/enrich periyodik | `apps/scheduler.py` |

---

## Özellikler (2026 itibariyle)

### Senaryo şablonları
1. **Breaking News** — dramatik sunum
2. **Kulüp Toplantısı** — 2-3 karakter masada tartışma
3. **İç Ses** — tek karakter nostaljik düşünce
4. **Taraftar Reaksiyon** — kahve/dolmuş ortamı
5. **Part Serisi** — cliffhanger bölüm 1
6. **🎬 HIKAYE** — çok mekanlı mini-film (yeni)

### HIKAYE şablonu — kısa film modu
- 8-10 sahne, 45-75 saniye
- 10 mekan: ofis, stadyum, telefon, havaalanı, uçak, ev, restoran, banka, sokak, röportaj
- 11 aksiyon: yürüyor, telefonda, para sayıyor, valiz çekiyor, uçağa biniyor...
- 8 prop: para destesi, sözleşme, valiz, pasaport, uçak bileti...
- Yabancı karakter kendi dilinde konuşur (PT/EN/AR/ES/IT) + TR altyazı
- 3 perde yapısı: kurulum → yükseliş → twist + hareketli kapanış

### AI özellikleri
- **2026 güncel prompt** — Mourinho FB, Buruk GS, Solskjaer BJK, Montella A Milli
- **Aktif/efsane/eski karakter sınıflandırması** (vefat edenleri kullanmaz)
- **Quality score + auto-regen** — düşük kaliteli senaryolar yeniden yazılır
- **Karakter memory** — son 14 günde aynı replikler tekrarlanmaz
- **News enricher** — özet + key persons + event type + urgency
- **Karakter önerisi** — haberlerde geçen eksik isimleri tespit eder
- **Caption suggester** — TikTok için optimize caption + 8 hashtag
- **Sahne regenerate** — tek sahnenin replik+visual_note'unu hint'le yenile

### Hibrit TTS
- **Ana karakterler** OpenAI gpt-4o-mini-tts (11 ses + instructions)
  - Aziz Yıldırım: onyx (sert), Mourinho: ash (ironik), Şenol Güneş: onyx (baba)
- **Yabancı karakterler** edge-tts kendi dilinde
  - Bernardo Silva: pt-PT, Şeyh: ar-SA, Jorge Mendes: en-GB
- Karakter başına özel pitch/rate + character override

### Video özellikleri
- Karakter karikatürleri (Wikipedia ref + DALL-E gpt-image-1)
- GPT-4o Vision ile mouth_box otomatik tespit
- Viseme-based lip-sync (Türkçe phoneme map)
- Ken Burns + breathing + walking entry animasyon
- 10 lokasyon SVG arka planı (HIKAYE)
- Action transform layer (yürüme, yumruk, telefon)
- Mockingai-style emoji reactions
- BGM ducking (-22 dB)
- ffmpeg silence trim + loudnorm -14 LUFS
- 1080×1920 9:16 TikTok format

### Dashboard
- Real-time stats + auto-pipeline progress
- 4 analitik chart: news inflow / kulüp pie / karakter usage / template dağılımı
- Trendler sayfası (24sa/48sa/hafta/30g window)
- Karakter ilişki ağı (kim kimle senaryoda)
- Dedup analiz paneli (token-set + embedding)
- Sistem logları (RunLog + performance metrik)
- Command palette (Cmd+K)
- Klavye kısayolları (vim-style g + harf)
- Mobile responsive (hamburger drawer)
- Toast bildirimler
- Recently viewed sidebar
- Dark theme

### Operations
- **Pytest** 31 unit test
- **GitHub Actions CI** (test + tsc)
- **Docker compose** (api + web)
- **Health check** /api/health (7 sistem kontrol)
- **Auto-scheduler** background thread (ingest/score/enrich)
- **Error tracking** RunLog tablo
- **Bulk operations** çoklu seç → onayla/render/sil/indir
- **Senaryo export** zip (video + thumbnail + caption.json + scenes.json)
- **CSV/JSON liste export** tüm senaryolar

---

## Kurulum

### Gereksinimler
- Python 3.13+
- Node.js 20+
- ffmpeg
- OpenAI API key (opsiyonel ama önerilen)

### Setup

```bash
# 1. Repo klonla
git clone https://github.com/YOUR/transferhaberleri.git
cd transferhaberleri

# 2. Python virtualenv
python3.13 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt  # veya pyproject.toml ile

# 3. OpenAI key
echo "OPENAI_API_KEY=sk-..." > .env

# 4. DB init + migrate
python -m apps.cli init-db
python -m scripts.migrate_visual_fields
python -m scripts.migrate_news_tags
python -m scripts.migrate_character_active
python -m scripts.migrate_run_logs
python -m scripts.migrate_news_embedding
python -m scripts.migrate_notes

# 5. Kaynakları seed et (RSS + scraper sources)
python -m apps.cli seed
python -m scripts.seed_current_characters

# 6. Remotion bağımlılıkları
cd apps/video/remotion && npm install && cd -

# 7. Frontend
cd apps/web && npm install && cd -
```

### Çalıştır

```bash
# Backend (port 8000)
.venv/bin/python -m uvicorn apps.api.main:app --reload --port 8000

# Frontend (port 3000)
cd apps/web && npm run dev

# CLI tools
python -m apps.cli --help
```

---

## Kullanım

### Otomatik mod
1. Dashboard → "Otomatik Üret 🚀" → 1-click ingest+score+generate
2. veya `/api/scheduler/start` ile saatlik otomatik

### Manuel mod
1. **Haberler** sayfasından bir haber seç
2. "Senaryo" (tek) veya "3x" (multi-shot) tıkla
3. Senaryo onayla → "Render et"
4. Video hazır → indir veya export (zip)

### HIKAYE senaryosu üret
1. Bir transfer haberi seç (önerilen: tag=transfer, viral_score 8+)
2. Senaryo sayfasında "Remix" → 🎬 Hikaye
3. AI 8-10 sahne, çok mekanlı, çok dilli çıkarır
4. Onayla → Render

### Yeni karakter ekle
1. Galeri (`/assets`) → "+ Yeni karakter"
2. Form: isim/kulüp/rol + "Otomatik karikatür üret" işaretle
3. ~30sn'de DALL-E ile karikatür + mouth_box tespit

veya:
1. Galeri → "AI öneri" → haberlerden eksik isimleri gör
2. "Ekle + Üret" tek tık

---

## Klavye kısayolları

| Tuş | Aksiyon |
|---|---|
| `⌘+K` | Komut paleti |
| `?` | Tüm kısayollar |
| `g h` | Dashboard |
| `g n` | Haberler |
| `g s` | Senaryolar |
| `g t` | Trendler |
| `g a` | Galeri |
| `g l` | Loglar |
| `g ,` | Ayarlar |
| `/` | Aramaya odaklan |
| `j` / `k` | Liste nav (aşağı/yukarı) |
| `Enter` | Aç / üret |
| `x` | Multi-select toggle |
| `e` | Düzenle (senaryo detay) |
| `a` | Onayla |
| `r` | Reddet |
| `R` | Render başlat |
| `Esc` | İptal / kapat |

---

## API hızlı referans

| Endpoint | Method | Ne yapar |
|---|---|---|
| `/api/health` | GET | Sistem durumu |
| `/api/stats` | GET | Genel stats |
| `/api/news` | GET | Haber listesi (search, tag, status filter) |
| `/api/news/ingest` | POST | Tüm kaynaklardan çek |
| `/api/news/{id}/score` | POST | Tek haberi LLM ile puanla |
| `/api/news/{id}/enrich` | POST | Özet + entities çıkar |
| `/api/scenarios/generate` | POST | Senaryo üret (quality score + regen) |
| `/api/scenarios/multi-shot` | POST | 3 farklı şablon paralel |
| `/api/scenarios/{id}/render` | POST | Video render |
| `/api/scenarios/{id}/export` | GET | Tek senaryo zip (video+caption+thumbs) |
| `/api/scenarios/bulk` | POST | Toplu onayla/reddet/sil |
| `/api/auto-pipeline` | POST | 1-click ingest→score→generate |
| `/api/analytics/summary` | GET | Dashboard özet |
| `/api/analytics/performance` | GET | Render süreleri + hatalar |
| `/api/characters/suggest` | POST | Eksik karakter önerisi |
| `/api/characters` | POST | Yeni karakter (auto-DALL-E) |
| `/api/scheduler/start` | POST | Auto-scheduler aç |

Tam liste: http://localhost:8000/docs

---

## Geliştirme

### Test çalıştır
```bash
.venv/bin/python -m pytest tests/ -q
```

### Type check (frontend)
```bash
cd apps/web && npx tsc --noEmit
```

### Docker
```bash
docker compose up --build
```

---

## Dosya yapısı

```
transferhaberleri/
├── apps/
│   ├── api/main.py          # FastAPI app (70+ endpoint)
│   ├── ingestion/           # Haber çekme + tag + dedup
│   ├── scenario/            # LLM senaryo + quality + memory
│   ├── tts/                 # Hibrit TTS (edge + OpenAI)
│   ├── visual/              # DALL-E + Wikipedia ref + mouth detect
│   ├── video/
│   │   ├── renderer.py      # Remotion → ffmpeg orchestration
│   │   └── remotion/        # Remotion proje
│   │       ├── src/templates/    # 6 şablon (BreakingNews, Hikaye, ...)
│   │       └── src/components/   # CharacterPhoto, LocationBackground...
│   ├── web/                 # Next.js 15 dashboard
│   ├── cli/__main__.py      # CLI komutlar
│   └── scheduler.py         # Auto-scheduler
├── shared/
│   ├── config.py            # pydantic-settings
│   ├── db/                  # SQLAlchemy ORM
│   └── utils/               # logging, run_log
├── scripts/                 # Migration + seed
├── tests/                   # Pytest
├── docs/                    # Roadmap + research + skills
└── data/
    ├── transferhaberleri.db
    ├── character_images/    # DALL-E PNG'leri
    ├── character_references/  # Wikipedia ref'leri
    └── output/              # Render edilmiş MP4'ler
```

---

## Maliyet (OpenAI kullanımı)

| Operasyon | Model | ~Maliyet |
|---|---|---|
| Senaryo üretimi | gpt-4o | $0.02-0.05 / senaryo |
| Quality score | gpt-4o-mini | $0.001 |
| News scoring | gpt-4o-mini | $0.0005 |
| News enrich | gpt-4o-mini | $0.001 |
| Caption suggester | gpt-4o-mini | $0.001 |
| Character suggest | gpt-4o-mini | $0.005 / batch |
| DALL-E karakter | gpt-image-1 | $0.04 / görsel |
| Mouth detect | gpt-4o vision | $0.01 / görsel |
| Embedding | text-embedding-3-small | $0.00002 / haber |
| TTS (ana karakter) | gpt-4o-mini-tts | $0.015 / dakika |
| TTS (yabancı) | edge-tts | **ücretsiz** |

Tipik bir senaryo + render: **~$0.10**.

---

## Lisans

Private — © 2026 Ali Özarslan

---

🤖 Bu proje [Claude Code](https://claude.com/claude-code) ile geliştirildi.
