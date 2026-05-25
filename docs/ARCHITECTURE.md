# Mimari

```
┌──────────────────────────────────────────────────────────────────┐
│                                                                  │
│  apps/ingestion ──→ apps/scenario ──→ apps/tts ──→ apps/video    │
│        │                  │              │            │          │
│        │                  │              │            ↓          │
│        │                  │              │      apps/visual      │
│        │                  │              │            │          │
│        └──────────────────┴──────────────┴────────────┘          │
│                              │                                   │
│                              ↓                                   │
│                          shared/db                               │
│                       (Source, News,                             │
│                        Scenario, Club,                           │
│                        Character)                                │
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

## Veri Akışı

1. **Ingestion** (`apps/ingestion/`)
   - `runner.run_ingestion()` aktif Source'ları dolaşır
   - Her Source için `scrapers/factory.make_scraper()` uygun scraper döner
   - RSS / Twitter / HTML her birinin kendi modülü
   - Sonuç: `News` tablosunda `status=PENDING` kayıtlar

2. **Scenario Generation** (`apps/scenario/`)
   - `matcher.match_cast(text, session)` → kulüpler + karakterler
   - `prompts.build_*()` → system + user prompt
   - `llm.get_provider("openai").complete_json()` → GPT-4o çağrısı
   - `generator.generate_scenario(news, session)` üst seviye orkestra
   - Sonuç: `Scenario` tablosunda `status=DRAFT` kayıt

3. **(Faz 1)** TTS + Görsel + Video
   - `apps/tts/` ElevenLabs ile her replik için ses dosyası
   - `apps/visual/` Flux ile sahne görselleri
   - `apps/video/` Remotion ile final 9:16 mp4

4. **(Faz 1)** Web onay paneli (`apps/api/`)
   - FastAPI backend
   - Next.js frontend
   - Senaryoyu gör, düzenle, onayla → asset üretimini tetikle

## Kararlar

### Neden Python?
AI/ML pipeline'ları için endüstri standardı. Tüm major LLM/TTS/görsel
sağlayıcıların Python SDK'sı birinci sınıf. Node.js sadece Remotion (video
assembly) için kullanılacak.

### Neden SQLAlchemy ORM?
- Tip güvenli (Mapped[] anotasyonları)
- SQLite (dev) ↔ Postgres (prod) sorunsuz geçiş
- Alembic ile migration yönetimi

### Neden Remotion (video) yerine MoviePy değil?
- Şablonlar React component'i → version control'lenebilir
- Düzgün metin/animasyon API'leri
- Programmatic preview server
- MoviePy düşük seviye, her şeyi sıfırdan inşa gerekir

### Neden OpenAI önce, Claude sonra?
- Kullanıcının ChatGPT cüzdan bakiyesi var (anında başlanabilir)
- LLM provider abstraction (`apps/scenario/llm/base.py`) sayesinde
  Claude eklemek tek dosya: `anthropic_provider.py`

## Genişletme Noktaları

| İhtiyaç | Nereyi düzenle |
|---|---|
| Yeni haber kaynağı (RSS) | `data/sources.yaml` |
| Yeni site (HTML scraping) | `apps/ingestion/scrapers/sites/<name>.py` + registry |
| Yeni karakter | `data/characters.yaml` + `docs/CHARACTERS.md` |
| Yeni senaryo şablonu | `apps/scenario/prompts.py` (TEMPLATE_INSTRUCTIONS) |
| Yeni LLM provider | `apps/scenario/llm/<name>_provider.py` |
| Yeni TTS sağlayıcı | `apps/tts/<name>_provider.py` (faz 1) |

## Ortam Değişkenleri

`.env.example` görmek için. Önemli olanlar:

- `OPENAI_API_KEY` — şu an zorunlu (faz 0 demo için)
- `HUMOR_LEVEL` — 1-10, kullanıcı tercihi: 4
- `DATABASE_URL` — dev: SQLite, prod: Postgres
- `ELEVENLABS_API_KEY`, `FLUX_API_KEY` — faz 1
- `TWITTER_BEARER_TOKEN` veya `APIFY_TOKEN` — Twitter ingestion için

## Maliyet Modeli

Video başına (statik + animasyon yaklaşımı):

| Kalem | Miktar | Birim Fiyat | Toplam |
|---|---|---|---|
| OpenAI gpt-4o (senaryo) | ~2K input + 1K output | $5/$15 / 1M | ~$0.025 |
| ElevenLabs TTS | 30s Türkçe | ~$0.30/dk | ~$0.15 |
| Flux Pro | 4 görsel 1024² | $0.055/img | ~$0.22 |
| Compute (render) | 10s CPU | ~$0.005 | ~$0.05 |
| **Toplam** | | | **~$0.45** |

100 video/ay = $45 + altyapı ($20) = ~$65/ay
500 video/ay = $225 + altyapı ($50) = ~$275/ay

AI video (Runway/Pika) eklersek +$2-4/video — Faz 4'te, viral metric'lere göre.
