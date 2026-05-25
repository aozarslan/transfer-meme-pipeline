# Kulüp Arka Fon Müzikleri

Bu klasöre 4 kulüp için MP3 dosyalarını şu **kesin isimlerle** koy:

| Kulüp | Dosya adı | Tarz önerisi |
|---|---|---|
| Fenerbahçe | `fenerbahce.mp3` | Dramatik orchestral / yumuşak marş enstrümantal |
| Galatasaray | `galatasaray.mp3` | Enerjik dramatic / dramatic build-up |
| Beşiktaş | `besiktas.mp3` | Rock-ish anthemic / kartal teması |
| Trabzonspor | `trabzonspor.mp3` | Karadeniz folk-modern / fırtına teması |

## Nereden indir? (telif güvenli)

- **YouTube Audio Library** (https://studio.youtube.com → Audio Library)
  - "Free music" → "No attribution" filtresi
  - Search: "dramatic sports", "epic build", "anthem"
- **Pixabay Music** (https://pixabay.com/music/)
  - "Sport", "Cinematic", "Epic" kategorileri
  - Lisans: CC0 (telifsiz)
- **Free Music Archive** (https://freemusicarchive.org)

## Format gereksinimleri

- MP3 formatı
- 30 saniye+ (Remotion loop yapacak)
- Stereo veya mono OK
- Konuşma olmasın (sadece müzik)

## Eksikse ne olur?

İlgili kulübün müziği yoksa video o klübün karakterleri için sessiz render edilir
(TTS sesleri etkilenmez). Yani şimdi 1-2 tane bile ekleyebilirsin, sistem çalışır.

## Ducking (otomatik)

Renderer müziği `-22 dB` (yaklaşık %8 ses) ile çalar. TTS replikleri default
seviyede kalır. Müziğin manuel olarak ses seviyesini düşürmene gerek YOK.
