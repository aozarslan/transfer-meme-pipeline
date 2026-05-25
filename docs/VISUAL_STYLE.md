# Görsel Stil Rehberi

Bu dokümanda projenin görsel kimliği ve müzik teması tanımlanıyor. Faz 1'de
video assembly (Remotion + ses karıştırma) bu rehberi referans alır.

## Estetik Yön: Orijinal Futbol Karikatür Tarzı

İlham aldığımız genel estetik prensipler (birden fazla yaratıcıdan sentez):

1. **Abartılı yüz hatları** — futbolcu ve yönetici karikatürleri (kel başlar,
   geniş çeneler, büyük gözler, ayırt edici aksesuarlar)
2. **Canlı, doygun renkler** — kulüp renkleri parlak ve net şekilde kullanılır
3. **Sade arka fonlar** — desen + renk; izleyici karaktere odaklanır
4. **Hareketli animasyon** — dans, jest, mimik abartılı
5. **Futbol kültürel ipuçları** — top, tribün, marş, taraftar atmosferi

### Orijinallik Kuralı (ÖNEMLİ)

Mevcut bir sosyal medya yaratıcısının (örn. Hamid Sahari) çizim tarzı veya
senaryo formatı **birebir kopya edilmez**. Sadece genel estetik prensipler
referans alınır. Telif/etik problemi yaratır + viral olduğumuzda "X'in
klonu" damgası riskimiz var.

Karakter tasarımlarımız gerçek kişilere benzer (Aziz Yıldırım'ın gözlüğü,
Fatih Terim'in saçı tanınır) ama **karikatür/parodi** seviyesinde, birebir
fotorealistik portre değil.

## Kulüp Renk + Desen Sistemi

| Kulüp | Renk 1 | Renk 2 | Hex 1 | Hex 2 | Desen |
|---|---|---|---|---|---|
| Fenerbahçe | Sarı | Lacivert | `#FFE000` | `#003E7E` | Dikey çubuklu |
| Galatasaray | Sarı | Kırmızı | `#FFA500` | `#A90432` | Dikey çubuklu |
| Beşiktaş | Siyah | Beyaz | `#000000` | `#FFFFFF` | Dikey çubuklu |
| Trabzonspor | Bordo | Mavi | `#7B1838` | `#0F4D92` | Dikey çubuklu |

### Desen Tipleri
- `stripes-vertical` — dikey çubuklar, ~8-12 şerit, renkler eşit oranda
- `stripes-diagonal` — 30-45° eğimli çubuklar (alternatif)
- `gradient` — yumuşak geçişli arka fon (önemli/dramatik anlar için)
- `solid` — tek renk, üstüne yumuşak dokulu shader

DB'de `Club.background_pattern` alanında saklanır. Remotion komponenti bunu
okuyup render eder (Faz 1).

## Müzik Teması Sistemi

Her kulüp için **enstrümantal, melodik** arka fon müziği. Marşların ham
versiyonları değil — telif riskini düşürmek için yeniden düzenlenmiş, hafif,
sanat eserleri.

| Kulüp | Tema Adı | Kaynak Referans |
|---|---|---|
| Fenerbahçe | `fenerbahce_100yil_melodic` | 100. Yıl Marşı melodisi, piyano/yaylı enstrümantal kapak |
| Galatasaray | `galatasaray_cimbombom` | "Rerera-rerera Galatasaray" tezahürat melodisi, enstrümantal |
| Beşiktaş | `besiktas_carsi_marsi` | Çarşı tribün marşı, melodik düzenleme |
| Trabzonspor | `trabzonspor_bordo_mavi` | Bordo-Mavi marşı, hafif düzenleme |

### Müzik Mix Kuralları
- **Konuşma anında müzik -22 dB** (ducking)
- **Sahneler arası müzik -12 dB**
- **Hook (ilk 2 saniye) müzik 0 dB** (canlı, dikkat çekici)
- **Outro/CTA -8 dB**

Format: 30 saniye MP3 loop'ları. `data/music/<theme_name>.mp3` altında durur.

### Telif Stratejisi
1. **Faz 1 (MVP):** Bu marşların kendi enstrümantal versiyonlarımızı bir bestecidan/freelancer'dan ısmarla
2. **Faz 2:** Royalty-free kütüphane (Epidemic Sound, Artlist) + jenerik tribün ambiyans
3. **Asla** telif altındaki ham marş kayıtlarını kullanma (TikTok/IG otomatik tespit eder)

## Karakter Görsel Mimarisi

Her karakter için DB'de `Character.visual_features` alanı:

> Aziz Yıldırım: "Kel, gri kalın gözlüklü, kalın siyah kaşlı, sert çene.
> Karikatürde başı vücuduna göre büyük çizilir, gözlükleri büyük ve karakter
> oluşturucu. Mimik: kaşlar çatık, dudak köşeleri aşağı."

Bu alan iki yere besler:

1. **Senaryo LLM'ine** (`apps/scenario/prompts.py`) — visual_note üretirken
   karakterin ayırt edici özelliklerini referans alır
2. **Görsel AI'ya** (`apps/visual/`, Faz 1) — Flux Pro veya SDXL prompt'unun
   ana karakter tanımlama kısmı

### Karakter Üretim Konsistenliği
Aynı karakterin her video'da aynı görünmesi için:

- **Faz 1:** Her karakter için 4-6 referans görsel önceden üretilip cache'lenir.
  Sahne talebi gelince Flux'a "img-to-img" modunda gönderilir.
- **Faz 2:** Karakter başına LoRA train et (10-20 görsel). Sonra her sahne tek
  LoRA çağrısıyla.
- **Faz 4 (AI video):** Runway/Pika "reference image" özelliği.

## Video Layout (9:16, mobil odaklı)

```
┌──────────────────┐ 1080×1920
│                  │
│   [HOOK CAPTION] │ ← İlk 2sn'de büyük metin
│                  │
│  ┌────────────┐  │
│  │            │  │
│  │ KARAKTER   │  │ ← Caricature, ~%70 ekran
│  │ (büyük)    │  │
│  │            │  │
│  └────────────┘  │
│                  │
│  REPLİK ALTYAZI  │ ← Kulüp renginde caption
│                  │
│  [@kullaniciadi] │ ← watermark
└──────────────────┘

Arka fon: Kulüp dikey çubuk deseni
```

## Şablona Göre Görsel Yaklaşım

| Şablon | Sahne yaklaşımı |
|---|---|
| `breaking_news` | Karakter merkezde, "BREAKING NEWS" kırmızı banner, animasyon ile zoom in |
| `kulup_toplantisi` | İki karakter karşılıklı (split veya alternate), masa/oda silüet |
| `ic_ses` | Tek karakter yüz close-up, soft fade, hüzünlü pian arka fon |
| `taraftar_reaksiyon` | Karakter Whatsapp/oda ortamında, ek tribün B-roll mümkün |
| `part_serisi` | Son sahnede "BÖLÜM 2 yarın 20:00" overlay, cliffhanger zoom |

## Yapım Aşaması Kontrol Listesi (Faz 1'de eklenecek)

- [ ] Her kulüp için 30sn enstrümantal müzik (4 dosya)
- [ ] Her karakter için 4-6 referans görsel (16 × 4 = 64 görsel)
- [ ] Remotion projesi (`apps/video/remotion/`) — 5 şablon için React komponentleri
- [ ] Caption styling (kulüp rengi, font, animasyon)
- [ ] Watermark (sosyal hesap adı)
- [ ] Ses ducking (FFmpeg veya Remotion'ın ses miks API'si)
