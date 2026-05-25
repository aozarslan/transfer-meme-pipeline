# transferhaberleri

Türkiye'deki futbol transfer haberlerini yapay zekayla **15-30 saniyelik komik shorts/reels** içeriklere dönüştüren otomatik içerik pipeline'ı.

## Özet

Sercan Hamzaoğlu bir transfer tweetledi → 30 dakika sonra Aziz Yıldırım'ın sesinden bir Fenerbahçe meme'si TikTok'a hazır. Bu projenin yaptığı bu.

## Mimari

```
NEWS INGESTION → SCENARIO (OpenAI) → İNSAN ONAYI → TTS + GÖRSEL → VİDEO → YAYIN
   RSS+Twitter       gpt-4o            Web panel    ElevenLabs+Flux   Remotion
```

| Katman | Teknoloji |
|---|---|
| Backend | Python 3.11+ / FastAPI |
| LLM | OpenAI (gpt-4o) — sonra Claude eklenecek |
| TTS | ElevenLabs Multilingual v2 |
| Görsel | Flux Pro / SDXL |
| Video | Remotion (React-based) |
| DB | PostgreSQL (prod) / SQLite (dev) |
| Queue | Celery + Redis |
| Frontend | Next.js (onay paneli) |
| Deploy | Railway |

## Haber Kaynakları

**Siteler:** NeoSpor, Fotomaç, Vole / Vole+, Fanatik, Sporx, NTV Spor

**Twitter muhabirleri:** Sercan Hamzaoğlu, Erdem Akbaş, Kaya Temel, Murat Aşık, İbrahim Seten, Ahmet Konanç, Yakup Çınar, Haluk Yürekli, Ali Naci Küçük, Süleyman Rodop, Emre Kaplan

## Karakter Sistemi

Her kulüp haberini o kulübün ikonik figürleri seslendirir:
- **Fenerbahçe:** Aziz Yıldırım, Ali Koç, Volkan Demirel, Alex de Souza
- **Galatasaray:** Fatih Terim, Gheorghe Hagi, Hakan Şükür, Mustafa Cengiz
- **Beşiktaş:** Şenol Güneş, Sergen Yalçın, Pascal Nouma, Süleyman Seba
- **Trabzonspor:** Şota Arveladze, Burak Yılmaz, Ahmet Suat Özyazıcı

Detay: [docs/CHARACTERS.md](docs/CHARACTERS.md)

## Görsel Kimlik

**Hamid Sahari tarzı karikatür** estetiği — abartılı yüz hatları, canlı renkler,
sade desenli arka fonlar. Her kulüp kendi renk paleti ve müzik temasıyla gelir:

| Kulüp | Renkler | Arka Fon | Müzik Teması |
|---|---|---|---|
| Fenerbahçe | Sarı / Lacivert | Dikey çubuklu | 100. Yıl Marşı (melodic) |
| Galatasaray | Sarı / Kırmızı | Dikey çubuklu | Cim Bom Bom |
| Beşiktaş | Siyah / Beyaz | Dikey çubuklu | Çarşı Marşı |
| Trabzonspor | Bordo / Mavi | Dikey çubuklu | Bordo-Mavi Marşı |

Müzik konuşma anında -22 dB'ye düşer (ducking). Detay: [docs/VISUAL_STYLE.md](docs/VISUAL_STYLE.md)

## Faz Planı

- **Faz 0** — Proje iskeleti, ingestion, scenario generation (CLI)
- **Faz 1** — TTS + görsel + video assembly
- **Faz 2** — Web onay paneli, batch processing
- **Faz 3** — Otomatik yayın API'ları (TikTok/IG/YT)
- **Faz 4** — AI video (Runway/Pika) entegrasyonu

## Geliştirme

```bash
# venv kur
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# env ayarla
cp .env.example .env
# .env'i düzenle, OPENAI_API_KEY ekle

# DB başlat
python -m shared.db.init

# Haberleri çek
python -m apps.cli ingest

# 1 haber için senaryo üret (demo)
python -m apps.cli demo
```

## Maliyet Modeli

Video başına: **~$0.60** (statik + animasyon yaklaşımı)
- OpenAI senaryo: $0.05
- ElevenLabs TTS: $0.20
- Flux Pro görsel: $0.30
- Compute: $0.05

500 video/ay ≈ $350/ay (altyapı dahil).

## Lisans

Private — © 2026 Ali Özarslan
