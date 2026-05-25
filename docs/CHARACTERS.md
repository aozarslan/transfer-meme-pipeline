# Karakter Sistemi

Her transfer haberi, ilgili kulübün ikonik figürleri tarafından "seslendirilir".
Bu döküman karakter ekosisteminin haritası — yeni karakter eklerken bu dosyayı
ve `data/characters.yaml`'ı senkronda tut.

## Kulüpler ve Karakterler

### 🟡🔵 Fenerbahçe (1907)
| Karakter | Rol | Ses Tonu | Şablon Uyumu |
|---|---|---|---|
| **Aziz Yıldırım** | Eski başkan, demir yumruk | Dramatik, kavgacı | Breaking News, Kulüp Toplantısı |
| **Ali Koç** | Başkan, soğukkanlı vizyoner | Kurumsal, ölçülü | Kulüp Toplantısı, İç Ses |
| **Alex de Souza** | Efsane 10 numara | Sakin, duygusal | İç Ses, Taraftar Reaksiyon |
| **Volkan Demirel** | Deli kaleci, motivasyon abisi | Hararetli, bağıran | Taraftar Reaksiyon, Breaking News |

### 🟡🔴 Galatasaray (1905)
| Karakter | Rol | Ses Tonu | Şablon Uyumu |
|---|---|---|---|
| **Fatih Terim** | İmparator, efsane TD | Dramatik, dini referanslı | Breaking News, Part Serisi |
| **Gheorghe Hagi** | Karpatlar'ın Maradonası | Romen aksanlı, sokak | Taraftar Reaksiyon, Kulüp Toplantısı |
| **Hakan Şükür** | Kral, gol makinesi | Mahcup, sakin | İç Ses |
| **Mustafa Cengiz** | Eski başkan, kavgacı | Sert, isim isim hesap soran | Breaking News, Kulüp Toplantısı |

### ⚫⚪ Beşiktaş (1903)
| Karakter | Rol | Ses Tonu | Şablon Uyumu |
|---|---|---|---|
| **Şenol Güneş** | Baba figürü, eski TD | Sakin, derin sesli | İç Ses, Kulüp Toplantısı |
| **Sergen Yalçın** | Asi yıldız, eski 10 | Karizmatik, alaycı | Taraftar Reaksiyon |
| **Pascal Nouma** | Fransız golcü | Kırık Türkçe, eğlenceli | Taraftar Reaksiyon, Part Serisi |
| **Süleyman Seba** | Efsane başkan | Beyefendi, nazik | Kulüp Toplantısı, İç Ses |

### 🔵🟤 Trabzonspor (1967)
| Karakter | Rol | Ses Tonu | Şablon Uyumu |
|---|---|---|---|
| **Şota Arveladze** | Gürcü efsane forvet | Gürcü aksanlı, duygusal | İç Ses, Taraftar Reaksiyon |
| **Burak Yılmaz** | Dramatik golcü, Trabzon evladı | Tutkulu, gözleri dolu | Breaking News, Part Serisi |
| **Ahmet Suat Özyazıcı** | Efsane TD | Karadeniz aksanlı | Kulüp Toplantısı |

### 🎙️ Bağımsız (Yorumcular)
| Karakter | Rol | Ses Tonu | Kullanım |
|---|---|---|---|
| **Rıdvan Dilmen** | Yorumcu, eleştirmen | Net, tartışmacı | Hangi takımdan olursa olsun |
| **Erman Toroğlu** | Hakem yorumcusu | Yüksek sesli, sinirli | Hakem/kart geçen haberlerde |

## Karakter Ekleme Kılavuzu

1. `data/characters.yaml` dosyasını aç
2. İlgili kulüp altına yeni karakter ekle:
   ```yaml
   - name: Yeni Karakter
     role: "rolü kısa cümle"
     personality: >
       3-4 cümle vivid kişilik tarifi — LLM bunu prompt olarak alıyor,
       o yüzden somut, ayırt edici detaylar ver.
     catchphrases:
       - "Sık kullandığı laf 1"
       - "Sık kullandığı laf 2"
   ```
3. `python -m apps.cli seed` çalıştır (idempotent, sadece yenileri ekler)
4. Bu dosyayı da güncelle (tablo + ses tonu özeti)

## Karakter Seçim Mantığı

Şu an basit: haber metninde geçen kulübün karakterlerinden ilk `max_per_club=2`
karakter seçilir. İleride:

- Şablon-karakter uyumu skorlanacak (Aziz Yıldırım Breaking News'de daha iyi,
  Alex de Souza İç Ses'de)
- Tekrar etmeme: aynı karakter üst üste 3 video'da kullanılmasın
- Karakter rotasyonu: tüm karakter havuzundan eşit dağılım
