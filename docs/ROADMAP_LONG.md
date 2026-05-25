# Uzun Soluklu Roadmap — transferhaberleri

> Bu doküman 50+ feature'ı kategorize eder. Her item: **öncelik** (🔥 high / 🟡 mid / 🟢 low), **çaba** (S/M/L/XL — saat olarak), **bağımlılık**, **değer**.

---

## 🎬 GÖRSEL ANIMASYON

### Yapıldı
- ✅ Hook banner sinematik (camera shake, lens flare, spring)
- ✅ Ken Burns + breathing + glow halo
- ✅ Sahne geçişleri (punch zoom + white flash)
- ✅ Stadyum spotlight + particle + lens flare
- ✅ Stadyum kalabalık silüet (32 silüet, tezahürat dalgası)
- ✅ TikTok word-by-word caption
- ✅ Karakter slide-in + footstep bob (walking entry)
- ✅ Reaction overlay (MemeStamp, EmojiBurst, CornerSticker)
- ✅ Quick-cut (WhiteFlash, ChromaShift, ShakeImpact)

### Yapılacak

| Feature | 🔥/🟡/🟢 | Çaba | Değer | Bağımlılık |
|---|---|---|---|---|
| Viseme-based lip-sync (Türkçe phoneme→viseme) | 🔥 | XL | huge | grapheme-to-phoneme lib |
| Whisper force-alignment ile gerçek phoneme timing | 🔥 | L | huge | whisper-cli kur |
| Cheek/eyebrow co-articulation (ağız ile senkron) | 🟡 | M | mid | viseme system |
| Çoklu karakter aynı sahnede (3+ karakter) | 🟡 | L | mid | template |
| Karakter walking arasında "buluşma" (handshake/hug overlay) | 🟢 | M | mid | - |
| Sahne arası transition variants (slide, wipe, iris) | 🟡 | S | mid | - |
| Dramatic moment'larda zoom-shake combo | 🟢 | S | low | mevcut |
| Karakter "thought bubble" overlay (iç ses için) | 🟡 | M | mid | - |
| 3D-style depth (parallax katmanları artır) | 🟢 | M | low | - |
| Lens distortion / fisheye için "şok" anı | 🟢 | S | low | CSS filter |
| Confetti / glitter burst hook'ta | 🟡 | S | low | EmojiBurst extend |
| Lower-third stats overlay (görsel data) | 🟢 | M | low | data fetch |
| Karakter idle micro-animations (göz hareketi, kulak titretme) | 🟢 | M | low | sprite system |
| Background MOTION blur on transitions | 🟢 | S | low | CSS |

---

## 🎙 SES / AUDIO

### Yapıldı
- ✅ edge-tts Türkçe (Ahmet + Emel)
- ✅ Karakter başına rate/pitch farkı
- ✅ Audio amplitude extraction (lip-sync için)
- ✅ Word boundary estimation
- ✅ BGM ducking (-22dB)
- ✅ SFX (whoosh, boom, ding, crowd_cheer)
- ✅ AutoSceneSfx (emotion/gesture'a göre)

### Yapılacak

| Feature | 🔥/🟡/🟢 | Çaba | Değer | Bağımlılık |
|---|---|---|---|---|
| ElevenLabs entegrasyonu (premium karakter sesi) | 🟡 | M | high | ElevenLabs key |
| Karakter başına özel voice clone (ElevenLabs voice ID) | 🟢 | M | high | ElevenLabs |
| TTS silence trimming (dead-time atma) | 🔥 | S | high | ffmpeg |
| Audio loudness normalize (LUFS -14) | 🟡 | S | mid | ffmpeg |
| Müzik kitaplığı (FB, BJK, TS marş enstrümantal cover) | 🟡 | S | high | freelancer/Suno |
| Sahne içi music swell (dramatic moment) | 🟢 | S | mid | dinamik volume |
| Karakter "agresif" tonda TTS variant (volume boost) | 🟢 | S | low | edge-tts |
| Outro music sting | 🟢 | S | low | SFX |
| Coqui XTTS self-host (TTS bağımsızlığı) | 🟢 | XL | high | GPU |
| Bark.cpp self-host (TTS) | 🟢 | XL | high | model download |

---

## 🤖 AI / LLM / PROMPTING

### Yapıldı
- ✅ OpenAI gpt-4o ile senaryo üretimi
- ✅ LLM provider abstraction (OpenAI + Anthropic placeholder)
- ✅ Türk mizahı 5-katlı kural prompt
- ✅ News viral scoring (gpt-4o-mini)
- ✅ Hook formula (4 formats)
- ✅ Scenario template seçimi
- ✅ DALL-E 3 / gpt-image-1 karakter karikatürü
- ✅ GPT-4o Vision ile ağız tespit

### Yapılacak

| Feature | 🔥/🟡/🟢 | Çaba | Değer | Bağımlılık |
|---|---|---|---|---|
| Anthropic Claude entegrasyonu (alternatif LLM) | 🟡 | S | mid | API key |
| A/B test framework (aynı haber 2 senaryo, izlenme metric'i) | 🟡 | M | high | analytics |
| RAG: önceki viral senaryolardan öğrenme | 🟢 | L | mid | embeddings store |
| Karakter "memory" — geçmiş replikleri tekrar etmemek | 🟢 | M | mid | character history table |
| Senaryo "remix" — beğenilen şablonu farklı haberle yeniden | 🟢 | M | mid | - |
| Multi-shot scenario (1 haber → 3 farklı şablon) | 🟡 | M | high | - |
| Caption optimizer (hashtag + emoji generator) | 🟡 | S | mid | LLM call |
| Otomatik karakter ekleme (LLM'den yeni rol önerisi) | 🟢 | M | low | - |
| Senaryo "humor score" — LLM kendini öz değerlendirme | 🟢 | S | mid | - |
| Çeviri katmanı (Türkçe → İngilizce/Arapça karaktere göre) | 🟢 | M | mid | i18n |

---

## 📊 BACKEND / API / DATA

### Yapıldı
- ✅ FastAPI (20+ endpoint)
- ✅ SQLAlchemy + SQLite (PostgreSQL prod ready)
- ✅ News ingestion (RSS + Twitter stub + HTML)
- ✅ Render queue (batch)
- ✅ Character batch generation
- ✅ Mouth detection batch
- ✅ Range/HEAD video stream
- ✅ Background tasks (async)

### Yapılacak

| Feature | 🔥/🟡/🟢 | Çaba | Değer | Bağımlılık |
|---|---|---|---|---|
| Twitter API gerçek entegrasyon (Apify veya direct) | 🔥 | M | high | API key |
| HTML scraper'lar (NeoSpor, Fotomaç, Vole) | 🟡 | M | mid | Beautiful Soup |
| News dedup geliştir (semantic similarity) | 🟢 | M | low | embeddings |
| Analytics tablosu — view, share, like tracking | 🟡 | M | high | - |
| Asset CDN (Cloudflare R2) entegrasyonu | 🟡 | M | mid | R2 credentials |
| WebSocket → render progress real-time | 🟢 | S | mid | starlette ws |
| GraphQL alternatif API | 🟢 | L | low | - |
| Rate limiting | 🟢 | S | low | slowapi |
| OpenAPI export — API client gen | 🟢 | XS | low | FastAPI native |
| Job queue (Celery + Redis) — async render | 🟡 | L | high | redis |
| Idempotent migration sistemi (Alembic) | 🟡 | M | mid | - |
| Backup + restore scripts | 🟢 | S | mid | - |
| Error tracking (Sentry) | 🟢 | S | mid | sentry-sdk |
| Multi-tenant (farklı kullanıcılar) | 🟢 | XL | low | auth |

---

## 🎨 FRONTEND / DASHBOARD

### Yapıldı
- ✅ Next.js 15 + Tailwind 3 + React 19
- ✅ Dashboard (stats + pipeline status)
- ✅ Haberler (search + filter + score)
- ✅ Senaryolar (list + detail + edit)
- ✅ Karakter detay (image upload + mouth_box)
- ✅ Manuel senaryo oluşturma
- ✅ Render queue UI
- ✅ Video player (cache bypass)
- ✅ Click-drag mouth box picker

### Yapılacak

| Feature | 🔥/🟡/🟢 | Çaba | Değer | Bağımlılık |
|---|---|---|---|---|
| Storyboard görünümü (sahne kartları sürükle-bırak) | 🟡 | M | high | - |
| Real-time render progress bar | 🟡 | S | mid | WS |
| Toast/notification sistemi | 🟢 | S | mid | sonner/react-hot-toast |
| Dark/light tema toggle | 🟢 | S | low | - |
| Karakter quick-edit (kişilik/catchphrase inline) | 🟡 | M | mid | - |
| Senaryo "preview" — render olmadan storyboard frame'leri | 🟡 | M | high | thumbnail gen |
| Bulk operasyon (multi-select senaryo → approve all) | 🟢 | S | mid | - |
| Search Cmd+K | 🟢 | S | low | - |
| Karakter image cropper (manuel kırpma) | 🟢 | M | low | react-cropper |
| Mobile responsive | 🟡 | M | mid | - |
| Embed video paylaş linki | 🟢 | S | low | - |
| Senaryo karşılaştırma (2 versiyon yan yana) | 🟢 | M | mid | - |
| Drag-to-reorder scenes | 🟡 | S | mid | dnd-kit |
| Renkli scenario status timeline | 🟢 | S | low | - |
| Settings sayfası (API keys, defaults) | 🟢 | M | mid | - |
| Auto-save scenario edit | 🟢 | S | mid | debounce |
| Keyboard shortcuts (J/K next prev) | 🟢 | S | low | - |
| Onboarding tour | 🟢 | M | low | - |

---

## 🚀 YAYIN / DİSTRİBÜSYON

### Yapıldı
- ✅ Video output → data/output/ (manuel paylaşım)

### Yapılacak (Faz 3+)

| Feature | 🔥/🟡/🟢 | Çaba | Değer | Bağımlılık |
|---|---|---|---|---|
| TikTok otomatik yayın (TikTok for Developers) | 🟡 | L | huge | TikTok API |
| Instagram Reels otomatik (Graph API) | 🟡 | L | huge | IG API |
| YouTube Shorts otomatik (Data API) | 🟡 | M | high | YT API |
| Cross-post scheduling | 🟢 | M | mid | - |
| Watermark per-platform (TikTok handle, IG handle) | 🟢 | S | mid | - |
| A/B test platform farkları | 🟢 | M | mid | - |
| Performance dashboard (TikTok analytics) | 🟢 | L | mid | analytics |
| Schedule queue (gece yayını) | 🟢 | M | mid | cron |

---

## 📈 ANALİTİK / OPTİMİZASYON

| Feature | 🔥/🟡/🟢 | Çaba | Değer | Bağımlılık |
|---|---|---|---|---|
| Hangi senaryoların viral olduğunu izleyen tablo | 🟡 | M | high | platform API |
| Karakter etkinliği metric'i (Fatih Terim'li video ortalama X like) | 🟢 | M | mid | analytics |
| Şablon ROI (taraftar_reaksiyon ortalama retention X%) | 🟢 | M | mid | - |
| Best performing prompt patternleri auto-learn | 🟢 | XL | low | embeddings + RL |
| Senaryo "viral potansiyeli" pre-score (LLM ile şu an var, refine) | 🟡 | S | mid | - |

---

## 🧪 TEST / KALİTE

| Feature | 🔥/🟡/🟢 | Çaba | Değer | Bağımlılık |
|---|---|---|---|---|
| Backend pytest suite | 🟡 | L | mid | pytest |
| Frontend playwright E2E | 🟢 | L | low | playwright |
| Render quality regression test (frame hash) | 🟢 | M | low | - |
| Linting + formatting (ruff + prettier) CI | 🟢 | S | low | github actions |
| Pre-commit hooks | 🟢 | S | low | pre-commit |
| Type coverage report | 🟢 | S | low | mypy/pyright |

---

## 🔐 GÜVENLİK / OPS

| Feature | 🔥/🟡/🟢 | Çaba | Değer | Bağımlılık |
|---|---|---|---|---|
| Login / auth (multi-user için) | 🟢 | L | mid | - |
| API key rotation | 🟢 | S | mid | - |
| Secrets management (Vault/Doppler) | 🟢 | M | low | - |
| CORS hardening prod için | 🟢 | XS | mid | - |
| Docker compose deployment | 🟡 | M | mid | - |
| Production deploy (Railway/Fly.io/VPS) | 🟡 | M | high | - |
| HTTPS + domain | 🟢 | S | mid | - |
| Log aggregation | 🟢 | M | low | - |

---

## 📦 İÇERİK YÖNETİMİ

| Feature | 🔥/🟡/🟢 | Çaba | Değer | Bağımlılık |
|---|---|---|---|---|
| Senaryo etiketleme (transfer/sakatlık/derbi) | 🟢 | S | low | - |
| Senaryo collections (playlist tarzı) | 🟢 | M | low | - |
| Karakter favorilere ekle | 🟢 | XS | low | - |
| Export senaryolar JSON/CSV | 🟢 | S | low | - |
| Bulk import senaryo (CSV→DB) | 🟢 | S | low | - |
| Asset gallery (üretilen tüm karikatürler) | 🟢 | M | low | - |
| Trash/restore senaryo (soft delete) | 🟢 | S | mid | - |

---

## 🎯 BU HAFTAKİ FAZ PLANI

### Hafta 1 (acil)
- Viseme-based lip-sync (Türkçe phoneme→viseme map)
- TTS silence trim
- Storyboard görünümü
- Twitter API entegrasyon

### Hafta 2
- ElevenLabs voice clone
- Audio loudness normalize
- A/B varyant framework
- Müzik kitaplığı (3 kulüp daha)

### Hafta 3
- TikTok auto-publish
- Analytics dashboard
- HTML scraper'lar (NeoSpor/Fotomaç/Vole)
- Production deploy

### Hafta 4
- Whisper force-alignment
- Multi-character compositing
- Mobile responsive dashboard
- E2E test framework

---

## 💰 MALİYET YÖNETİMİ

| Kalem | Mevcut | Hedef |
|---|---|---|
| Senaryo (gpt-4o) | $0.025/video | $0.020 (prompt opt) |
| Viral skor (gpt-4o-mini) | $0.002 | $0.002 |
| Karakter image (gpt-image-1) | $0.04/karakter (bir defa) | $0.04 |
| Mouth detect (gpt-4o vision) | $0.005 | $0.005 |
| TTS (edge-tts) | $0 | $0 (ya da ElevenLabs $0.30/dk) |
| Video render | $0 (lokal) | $0 |
| Storage (mevcut) | $0 | R2 $0.015/GB-month |
| **Total/video** | ~$0.05 | ~$0.05-0.30 (TTS choice) |

Aylık 100 video: $5-30  
Aylık 500 video: $25-150
