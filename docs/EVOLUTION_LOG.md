# Autonom Evrim Log (2026-05-26 gece)

Kullanıcı uyurken 8 saatlik özerk geliştirme. Tüm değişiklikler ardı ardına commit'lendi, geri dönülebilir.

## 🎬 Tamamlanan büyük geliştirmeler

### 1. Otomatik ağız tespit (GPT-4o Vision)
- `apps/visual/mouth_detect.py` — gpt-4o ile resimde ağız bbox tespit
- DALL-E sonrası otomatik tetikleniyor — manuel ayar gerekmez
- Batch endpoint: `POST /api/character-batch/detect-mouth-all`
- 15 karakter için otomatik tespit yapıldı
- Maliyet: ~$0.005/karakter

### 2. Mockingai stili overlay sistemi
- `components/MockingOverlay.tsx`
  - **MemeStamp**: spring scale-in + vibration bold text ("VAY BE!", "ÖLDÜRDÜ", "ŞAKA MI?")
  - **EmojiBurst**: 10 emoji direksiyon bazlı patlama (🔥💀😱)
  - **CornerSticker**: sahne süresince köşede bob-floating emoji
  - **AutoMockReaction**: emotion/gesture'a göre otomatik (7 emotion + 7 gesture mapping)
- 4 şablonun hepsine entegre

### 3. Quick-cut sinematik efektler
- `components/QuickCut.tsx`
  - **PunchZoomEffect** — 4-frame ani zoom
  - **WhiteFlash** — beyaz flash overlay
  - **ChromaShift** — RGB kanal kayması (glitch)
  - **ShakeImpact** — dramatic shake decay
  - **AutoQuickCut** — dramatik anlarda otomatik

### 4. Karakter yürüme animasyonu (entry)
- `CharacterPhoto.tsx` walking entry
- Spring translate (-480px → 0) + footstep bob (sin*8px, ilk 16 frame)
- Yürüme yönüne göre tilt (-2° / +2°)

### 5. Viseme-based lip-sync (Türkçe)
- `lib/visemes.ts` — 10 viseme (REST/M/A/I/O/U/F/SZ/LN/KG)
- Türkçe harf → viseme map
- Bilabial (M/B/P) → dudak kapalı
- Vowel (A/I/O/U) → amplitude öncelikli
- Consonant → viseme şeklini koru
- Mouth genişlik + yükseklik AYRI kontrol
- Diş + dil görünürlüğü viseme'e göre

### 6. Audio loudness normalize
- TTS sonrası ffmpeg loudnorm filter (-14 LUFS)
- Karakter arası ses seviyesi tutarlı
- Idempotent — cached TTS skip

### 7. Storyboard görünüm modu
- `/scenarios/[id]` Liste/Storyboard toggle
- Grid mode: 16:9 kart, karakter image bg, scene numarası badge, emotion/gesture, dialog 3-line clamp
- `/scenarios` listing: scene avatar mini-row (karakter resmi + sahne numarası)

### 8. Render performans
- Concurrency 2 → 4 (parallel render)
- CRF 22 (daha iyi sıkıştırma)
- Sonuç: 25MB → 15MB, daha hızlı render

### 9. Türk mizahı prompt overhaul
- 5 kat Türk mizah kuralı (gündelik köprü, abartı merdiveni, punchline twist, catchphrase twist, sokak ağzı)
- 4 hook formülü (SORU/ŞOK/DRAMATIC/ABARTILI)
- Tam sahne akış örneği (Icardi senaryosu)
- 5 maddelik öz denetim listesi
- Sonuç: "Mahallede top oynayan çocuklar bile bahsediyor", "90+4'te gol yeriz" gibi gerçek Türk mizahı

### 10. Caption emphasis
- AnimatedCaption.tsx — emphasized prop
- Son sahne (punchline) için 64px → 80px büyük, daha kalın stroke, daha güçlü glow
- Active word'lerde 1.15 scale boost (önceden 1.08)

### 11. DALL-E karakter görselleri (toplam 15/15)
- Wikipedia gerçek foto → gpt-image-1.edit → caricature
- Tüm karakterler tanınabilir:
  Aziz Yıldırım (kel+kalın gözlük), Şenol Güneş (beyaz gür bıyık),
  Fatih Terim, Ali Koç, Hagi, Hakan Şükür, Alex, Volkan, Mustafa Cengiz,
  Sergen Yalçın, Pascal Nouma, Süleyman Seba, Şota, Burak Yılmaz, Ahmet Suat

### 12. Stadyum kalabalık silueti
- AtmosphereLayer'a 32 silüet baş+gövde
- Sin wave tezahürat dalgası
- Kollar yukarı tezahürat anında accent renkli glow

### 13. Sound effects (sentez)
- 4 SFX: whoosh (entry), boom (dramatic), ding (hook), crowd_cheer (loop)
- AutoSceneSfx emotion/gesture'a göre otomatik
- Background crowd_cheer tüm video boyunca -22dB

### 14. Skill files (docs)
- `docs/skills/football-meme-creator.md` — karakter ses tonu, 5-sahne formülü, kültür refs
- `docs/skills/turkish-humor.md` — 5 mizah imajı, pattern tablosu, YASAKLAR

### 15. Research + Roadmap
- `docs/RESEARCH.md` — TikTok 2026 hook/caption analizi (13.5M klip), Disney viseme pattern, 8+ kaynak
- `docs/ROADMAP_LONG.md` — 80+ feature kategori bazlı, öncelik+çaba+değer matrisi, 4-hafta plan, maliyet projeksiyonu

## 📊 İstatistikler

- 11 büyük commit
- ~3000 yeni satır kod
- 15 karakter görseli üretildi (DALL-E)
- 15 karakter ağız bbox tespit edildi (GPT-4o Vision)
- 4 SFX dosyası sentez
- 6 yeni Remotion komponenti
- 2 yeni skill dokümantasyonu
- 1 araştırma dokümanı (8+ kaynak)
- 1 uzun roadmap (80+ feature)
- 5 final render testi
- Final video: 15MB / 30sn / 1080×1920

## 🎯 Pipeline durumu

```
Haber çekme → Viral skor → Senaryo (Türk mizah promptu)
                ↓
       Karakter eşleştirme (kulüp aliases + Türkçe normalize)
                ↓
            TTS (edge-tts Türkçe + loudnorm)
                ↓
        Audio amplitude + word boundaries
                ↓
       Karakter image (DALL-E + Wikipedia)
                ↓
        Mouth box (GPT-4o Vision otomatik)
                ↓
                Remotion Render
                ├── Sinematik atmosfer (spotlight + particles + crowd)
                ├── Ken Burns + breathing + glow halo
                ├── Walking entry + footstep bob
                ├── Viseme-based lip-sync
                ├── Word-by-word TikTok caption (emphasis on punchline)
                ├── Mockingai overlay (stamps + emoji burst + stickers)
                ├── Quick-cut (flash + chroma)
                ├── Auto SFX (whoosh/boom/ding/crowd)
                ├── Hook banner sinematik
                └── Scene transitions (flash + punch zoom)
                ↓
            Video MP4 (1080×1920, H.264 CRF=22)
```

## ⏭ Sıradakiler (sabaha kalan)

Yüksek öncelik:
- ElevenLabs entegrasyonu (premium ses)
- Twitter API gerçek scraping
- TTS silence trimming
- A/B varyant framework
- Diğer 3 kulüp müziği

Roadmap'in tamamı: `docs/ROADMAP_LONG.md`
