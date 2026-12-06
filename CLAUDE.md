# transferhaberleri — Proje Notları

Türkiye futbol transfer haberlerini AI ile dikey (9:16) meme/short videolara
çeviren tam-otomatik pipeline: Python backend + Next.js dashboard + Remotion render.
Detaylı mimari için `README.md` ve `docs/ARCHITECTURE.md`.

## Komutlar

```bash
# Kurulum (.venv zaten mevcut)
source .venv/bin/activate
pip install -r requirements.txt

# Backend — FastAPI, :8000 (Swagger: /docs)
.venv/bin/python -m uvicorn apps.api.main:app --reload --port 8000
# Frontend — Next.js 15, :3000
cd apps/web && npm run dev
# CLI
python -m apps.cli --help

# Test / lint / typecheck
.venv/bin/python -m pytest tests/ -q
ruff check .
cd apps/web && npx tsc --noEmit
```

## Mimari (nerede ne var)

- `apps/api/main.py` — FastAPI, 70+ endpoint, SQLite ORM
- `apps/ingestion/` — RSS + HTML scraper + tagging + dedup (embedding)
- `apps/scenario/` — senaryo üretimi (6 şablon, quality score + auto-regen, karakter memory); LLM soyutlaması `apps/scenario/llm/`
- `apps/tts/` — hibrit TTS (OpenAI + edge-tts)
- `apps/visual/` — DALL-E karakter + Wikipedia ref + mouth-box tespit
- `apps/video/` — `renderer.py` (orchestration) + `remotion/` (Node/React render projesi)
- `apps/web/` — Next.js 15 + Tailwind dashboard
- `apps/scheduler.py` — periyodik ingest/score/enrich background thread
- `shared/` — `config.py` (pydantic-settings), `db/` (SQLAlchemy 2.0 ORM), `utils/`
- `scripts/` — migration + seed (`python -m scripts.<ad>`)
- `data/` — `transferhaberleri.db`, karakter görselleri, render çıktıları (`output/`)

## Konvansiyonlar

- Python 3.11+ (venv 3.13). Stil: **ruff**, line-length 100, `select = E,F,I,B,UP,N` (E501 ignore).
- Şema değişikliği → `scripts/` altına yeni `migrate_*.py` ekle, `python -m scripts.migrate_*` ile çalıştır.
- Bağımlılık kaynağı `requirements.txt` (pyproject minimal tutuluyor).
- Testler `tests/`, pytest `asyncio_mode=auto`. Marker'lar: `slow`, `integration`, `e2e`.
- CI: GitHub Actions (pytest + tsc). Docker: `docker compose up --build`.

## Projeye özel kurallar (önemli — koddan kolay anlaşılmaz)

- **LLM = OpenAI.** Ana üretim `gpt-4o`; ucuz işler (`score`/`enrich`/`caption`) `gpt-4o-mini`.
  `anthropic` SDK kurulu ama "ilerde" — aktif değil, yeni Claude çağrısı ekleme.
- **Maliyet bilinci:** ucuz işte `gpt-4o-mini`, yabancı karakter TTS'inde ücretsiz `edge-tts`
  kullan. Yeni OpenAI çağrısı eklerken modeli ve ~maliyeti düşün (tipik senaryo+render ≈ $0.10).
- **Karakter etiği:** vefat etmiş figürleri karakter yapma (aktif/efsane/eski sınıflandırması var).
  Aynı replikler 14 gün içinde tekrarlanmaz (karakter memory).
- **Telif & orijinallik:** marş/müzik için orijinal cover; başka yaratıcıların eserini birebir
  kopyalama, esinlen (global CLAUDE.md orijinallik kuralı geçerli).
- **Secrets:** `.env` (gitignore'da, örnek `.env.example`). Asla commit'e/loga/çıktıya yazma.
- **Dil:** ürün, içerik ve karakter replikleri Türkçe (yabancı karakter kendi dilinde + TR altyazı).

Yol haritası `docs/ROADMAP.md`, karakterler `docs/CHARACTERS.md`, görsel kimlik `docs/VISUAL_STYLE.md`.
