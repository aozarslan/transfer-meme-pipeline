# Skill: Talking Head Animation (Çizgi Film için)

Statik karakter görselinden konuşan kafa videosu üretmek için 2026 yöntemleri.

## Yöntem karşılaştırması

| Yöntem | Kalite | Hız (Mac M-serisi) | Maliyet | Karakter consistency | Kullanım |
|---|---|---|---|---|---|
| **Live2D / Rigged katman** | Orta (Adventure Time) | Çok hızlı | Ücretsiz | Mükemmel | Şu an kullanıyoruz |
| **SadTalker** | İyi (gerçekçi yüz) | Yavaş (CPU/MPS) | Ücretsiz | İyi | Lokal kurulum |
| **Hallo (Microsoft 2024)** | Çok iyi | Yavaş ama hızlı | Ücretsiz | Mükemmel | GPU önerilen |
| **EchoMimic v2 (Alibaba)** | Çok iyi (vücut+yüz) | Yavaş | Ücretsiz | İyi | Yarım vücut destekler |
| **Wav2Lip** | Orta (sadece dudak) | Hızlı | Ücretsiz | İyi | Sadece lip-sync |
| **D-ID API** | Profesyonel | Hızlı (cloud) | $5/dakika | Mükemmel | Paralı |
| **HeyGen API** | Profesyonel + | Hızlı | $30+/ay | Mükemmel | Paralı |
| **OpenAI Sora API** | Mükemmel | Hızlı | Önemli pahalı | Orta | Beklemede |

## Önerimiz: Hibrit yaklaşım

1. **Hızlı render için (default)**: Live2D rigging — şu an aktif. Eye blink + brow + lip-sync.
2. **Premium içerik için**: SadTalker veya Hallo lokal — opsiyonel, render queue'da seçilebilir.
3. **Maliyet hassas content için**: D-ID API — viral olma potansiyeli yüksek senaryolarda.

## SadTalker lokal kurulum (Mac M-serisi)

```bash
git clone https://github.com/OpenTalker/SadTalker
cd SadTalker
# Conda env
conda create -n sadtalker python=3.10
conda activate sadtalker
pip install torch torchvision torchaudio
pip install -r requirements.txt
# Modelleri indir
bash scripts/download_models.sh

# Test
python inference.py \
  --driven_audio data/audio/aziz_test.mp3 \
  --source_image data/character_images/1.png \
  --result_dir ./results/ \
  --enhancer gfpgan
```

**Mac M3 performans**: ~30-60sn / 5sn video (MPS ile).
**Çıktı**: `result.mp4` (yüz konuşuyor, gözler kırpıyor, baş hafif sallanıyor).

## Hallo (Microsoft, 2024)

```bash
git clone https://github.com/fudan-generative-vision/hallo
cd hallo
pip install -r requirements.txt
# Modelleri indir (HuggingFace)
huggingface-cli download fudan-generative-vision/hallo --local-dir pretrained_models/hallo

python scripts/inference.py \
  --config configs/inference/default.yaml \
  --source_image data/character_images/1.png \
  --driving_audio data/audio/aziz_test.mp3 \
  --output results/aziz_hallo.mp4
```

**Avantaj**: SadTalker'dan daha doğal mimikler. Diffusion-based.
**Dezavantaj**: GPU önerilen (Mac'te yavaş).

## EchoMimic v2 (Alibaba, 2024) — VÜCUT + YÜZ animasyonu

Sadece yüz değil — el kol hareketleri de yapar (yarım vücut shot).
Bizim senaryolarımız için ideal: karakterin elinin ağız hareketine eşlik etmesi.

```bash
git clone https://github.com/antgroup/echomimic_v2
cd echomimic_v2
pip install -r requirements.txt
python scripts/animation.py --image=data/character.png --audio=data/voice.mp3
```

## Karşılaştırmalı entegrasyon planı

### Phase 1 (ŞU AN aktif): Live2D Rigging
- ✅ Face parts detect (GPT-4o vision)
- ✅ Eye blink (her 4 sn)
- ✅ Brow raise (emotion bazlı)
- ✅ Mouth viseme (Türkçe phoneme)
- ✅ Head sway (subtle)
- ✅ Body breathing
- ⏳ Sahne kamera motion (pan, slide)

### Phase 2 (bir sonraki): SadTalker entegrasyonu
- `apps/video/talking_head/` modülü
- Settings'de "render kalitesi: standart / SadTalker"
- Standart: 30sn render, ücretsiz
- SadTalker: 2-5dk render, ücretsiz (Mac MPS)

### Phase 3 (premium içerik): D-ID veya Hallo API
- Sadece viral_score 9+ haberler için
- Render queue'da "premium" işareti

## SadTalker render entegrasyon kodu

```python
# apps/video/talking_head/sadtalker_runner.py
import subprocess
from pathlib import Path

SADTALKER_PATH = Path("/path/to/SadTalker")

def render_talking_head(
    image_path: Path,
    audio_path: Path,
    output_path: Path,
    enhancer: str = "gfpgan",
) -> Path:
    """SadTalker ile karakterden konuşan kafa video üret."""
    cmd = [
        "python", str(SADTALKER_PATH / "inference.py"),
        "--driven_audio", str(audio_path),
        "--source_image", str(image_path),
        "--result_dir", str(output_path.parent),
        "--enhancer", enhancer,
        "--still",  # daha az kafa hareketi
        "--preprocess", "full",
    ]
    result = subprocess.run(cmd, capture_output=True, text=True, timeout=600)
    if result.returncode != 0:
        raise RuntimeError(f"SadTalker hata: {result.stderr[-1000:]}")
    # SadTalker tıkışt mp4 üretir, yeniden adlandır
    produced = next(output_path.parent.glob("*.mp4"))
    produced.rename(output_path)
    return output_path
```

## Remotion + SadTalker entegrasyonu (sahne başı)

```typescript
// Her sahne için: ya CharacterPhoto (Live2D) ya da Video (SadTalker)
{scene.talking_head_video ? (
  <Video src={staticFile(scene.talking_head_video)} />
) : (
  <CharacterPhoto imageUrl={scene.character_image_url} ... />
)}
```

## Maliyet & kalite trade-off

Karakter | Yöntem | Süre | Maliyet
---|---|---|---
Aziz Yıldırım dramatik | Live2D | 30s render | $0
Aziz Yıldırım dramatik | SadTalker | 4dk render | $0 (lokal)
Aziz Yıldırım dramatik | D-ID API | 30s render | $0.40
Mourinho viral | Hallo | 8dk | $0 (lokal)
Mourinho viral | HeyGen | 1dk | $1.50

**Sonuç**: Mac M3'te SadTalker veya Hallo kullanıp, lokal ücretsiz olarak Phase 2'ye geçelim.
