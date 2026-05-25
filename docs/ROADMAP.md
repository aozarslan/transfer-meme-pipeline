# Roadmap

## ✅ Faz 0 — Temel iskelet (TAMAMLANDI)
- [x] Proje yapısı (apps/, shared/, data/, docs/, tests/)
- [x] DB modelleri: Source, News, Club, Character, Scenario
- [x] 4 kulüp + 16 karakter + 22 haber kaynağı seed
- [x] RSS ingestion (7 site çalışıyor: NTV, Fanatik, Sporx, Hürriyet, Sabah, TRT, A Spor)
- [x] Twitter ingestion interface (stub, faz 1'de aktif)
- [x] HTML ingestion (Fotomaç çalışıyor; NeoSpor/Vole özel scraper bekliyor)
- [x] Karakter eşleştirici (kulüp aliases + Türkçe normalize)
- [x] Senaryo üretici (5 şablon, OpenAI, JSON output)
- [x] LLM provider abstraction (Claude sonra eklenecek)
- [x] CLI: init-db, seed, ingest, list-news, generate, demo, --dry-run

## ⏳ Faz 1 — Üretim hattı (2-3 hafta)
- [ ] **ElevenLabs TTS entegrasyonu** (`apps/tts/`)
  - Her karakter için voice_id eşleştirme (DB.Character.voice_id)
  - Sahne sahne ses dosyası üret
  - Cache: aynı replik tekrar üretilmesin
- [ ] **Görsel üretici** (`apps/visual/`)
  - Flux Pro entegrasyonu
  - Karakter referans görselleri (stable seed + LoRA?)
  - Sahne arka planları (stadyum, ofis, kahve, ev)
- [ ] **Remotion video assembly** (`apps/video/`)
  - Node.js subprocess
  - Şablon başına bir React component
  - 9:16 oran, captions, watermark, transitions
- [ ] **Web onay paneli** (`apps/api/` + Next.js)
  - Senaryoyu gör/edit/approve/reject
  - Final videoyu preview
  - Yayına hazır mp4 indir
- [ ] **Twitter ingestion gerçek** (Twitter API v2 veya Apify)

## ⏳ Faz 2 — Ölçeklenme (1 ay)
- [ ] **Filtreleme & skorlama** (`apps/scenario/scorer.py`)
  - LLM ile: "Bu haber gerçek bir transfer mi? Viral skoru?"
  - News.is_transfer, News.viral_score doldur
  - Sadece skor ≥ X olanlar için senaryo üret
- [ ] **Asenkron pipeline** (Celery + Redis)
  - Scraping → scoring → generation → tts → visual → video birbirini tetiklesin
- [ ] **Site-spesifik HTML scraper**
  - NeoSpor, Fotomaç (zaten çalışıyor ama daha temiz), Vole, Vole+
- [ ] **Batch processing** — günlük 50+ video pipeline
- [ ] **PostgreSQL'e geçiş** (prod DB)
- [ ] **Cloudflare R2 storage** (asset hosting)

## ⏳ Faz 3 — Yayın & Analitik (1-2 ay)
- [ ] **TikTok API entegrasyonu** (otomatik yayın)
- [ ] **Instagram Reels** (Graph API)
- [ ] **YouTube Shorts** (Data API)
- [ ] **Analytics dashboard** — hangi şablon, karakter, kulüp daha çok izleniyor?
- [ ] **A/B test** — aynı haber 2 farklı şablonla yayınla, performansı ölç

## ⏳ Faz 4 — Premium içerik (3+ ay)
- [ ] **AI video** (Runway Gen-3, Pika, Sora)
  - Viral skoru yüksek haberlerde
  - +$2-4/video maliyet
- [ ] **Karakter consistency** (LoRA training)
  - Aziz Yıldırım'ın AI versionu her video'da aynı görünsün
- [ ] **Kişiselleştirilmiş seri içerikler**
  - "Aziz Yıldırım'ın günlüğü" gibi recurring formatlar
- [ ] **Claude entegrasyonu** (OpenAI alternatif/karşılaştırma)
- [ ] **Multi-language** (Arapça, İngilizce)
