"""Karakter → ses profili eşleştirmesi.

edge-tts'in tek bir Türkçe erkek sesi (Ahmet) ve kadın sesi (Emel) var.
Karakterleri rate (hız) ve pitch (perde) modülasyonuyla ayırt ediyoruz.

GENEL HIZ: 2026-05-25 itibarıyla +25% baseline (kullanıcı geri bildirimi:
videolar çok yavaş ve sıkıcıydı). Karakter modülasyonları bu baseline'ın
üzerine eklenir.

rate: '-50%' ila '+50%'  (negatif yavaş)
pitch: '-50Hz' ila '+50Hz'  (negatif kalın)
"""
from __future__ import annotations

from dataclasses import dataclass

DEFAULT_VOICE_MALE = "tr-TR-AhmetNeural"
DEFAULT_VOICE_FEMALE = "tr-TR-EmelNeural"

# Baseline hız boost — tüm karakterlere uygulanır. Daha canlı, enerjik konuşma.
BASE_RATE_BOOST = 25  # %


@dataclass(frozen=True)
class VoiceProfile:
    voice: str = DEFAULT_VOICE_MALE
    rate: str = "+0%"
    pitch: str = "+0Hz"
    volume: str = "+0%"


def _rate(delta: int) -> str:
    """Karakter rate'i + baseline boost. Pozitif/negatif işaretiyle döner."""
    total = BASE_RATE_BOOST + delta
    sign = "+" if total >= 0 else ""
    return f"{sign}{total}%"


# Karakter ismi → profile. Eksik karakter default profile alır.
# Buradaki delta değerleri BASE_RATE_BOOST üzerine ekleniyor.
VOICE_PROFILES: dict[str, VoiceProfile] = {
    # Fenerbahçe
    "Aziz Yıldırım":      VoiceProfile(rate=_rate(-5),   pitch="-10Hz"),  # net=+20%
    "Ali Koç":            VoiceProfile(rate=_rate(0),    pitch="+0Hz"),   # net=+25%
    "Alex de Souza":      VoiceProfile(rate=_rate(-3),   pitch="+3Hz"),   # net=+22%
    "Volkan Demirel":     VoiceProfile(rate=_rate(15),   pitch="+5Hz"),   # net=+40% (hararetli)

    # Galatasaray
    "Fatih Terim":        VoiceProfile(rate=_rate(-3),   pitch="-5Hz"),   # net=+22% (dramatik ama dinamik)
    "Gheorghe Hagi":      VoiceProfile(rate=_rate(5),    pitch="+2Hz"),   # net=+30%
    "Hakan Şükür":        VoiceProfile(rate=_rate(0),    pitch="+0Hz"),   # net=+25%
    "Mustafa Cengiz":     VoiceProfile(rate=_rate(-3),   pitch="-8Hz"),   # net=+22%

    # Beşiktaş
    "Şenol Güneş":        VoiceProfile(rate=_rate(-10),  pitch="-12Hz"),  # net=+15% (yavaş baba ama yine de canlı)
    "Sergen Yalçın":      VoiceProfile(rate=_rate(5),    pitch="+5Hz"),   # net=+30%
    "Pascal Nouma":       VoiceProfile(rate=_rate(15),   pitch="+12Hz"),  # net=+40% (eğlenceli)
    "Süleyman Seba":      VoiceProfile(rate=_rate(-5),   pitch="-3Hz"),   # net=+20%

    # Trabzonspor
    "Şota Arveladze":     VoiceProfile(rate=_rate(0),    pitch="+2Hz"),   # net=+25%
    "Burak Yılmaz":       VoiceProfile(rate=_rate(0),    pitch="-3Hz"),   # net=+25%
    "Ahmet Suat Özyazıcı": VoiceProfile(rate=_rate(-8),   pitch="-10Hz"),  # net=+17%
}


def get_voice_profile(character_name: str) -> VoiceProfile:
    """Bilinmeyen karakter → default (baseline boost ile)."""
    return VOICE_PROFILES.get(character_name, VoiceProfile(rate=_rate(0)))
