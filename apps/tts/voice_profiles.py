"""Karakter → ses profili eşleştirmesi.

edge-tts'in tek bir Türkçe erkek sesi (Ahmet) ve kadın sesi (Emel) var.
Karakterleri rate (hız) ve pitch (perde) modülasyonuyla ayırt ediyoruz.

rate: '-50%' ila '+50%' (negatif yavaş)
pitch: '-50Hz' ila '+50Hz' (negatif kalın)
volume: '-50%' ila '+50%' (genelde 0%)
"""
from __future__ import annotations

from dataclasses import dataclass

DEFAULT_VOICE_MALE = "tr-TR-AhmetNeural"
DEFAULT_VOICE_FEMALE = "tr-TR-EmelNeural"


@dataclass(frozen=True)
class VoiceProfile:
    voice: str = DEFAULT_VOICE_MALE
    rate: str = "+0%"
    pitch: str = "+0Hz"
    volume: str = "+0%"


# Karakter ismi → profile. Eksik karakter default profile alır.
VOICE_PROFILES: dict[str, VoiceProfile] = {
    # Fenerbahçe
    "Aziz Yıldırım":      VoiceProfile(rate="-10%", pitch="-10Hz"),    # sert, dramatik
    "Ali Koç":            VoiceProfile(rate="-3%",  pitch="+0Hz"),     # kurumsal
    "Alex de Souza":      VoiceProfile(rate="-5%",  pitch="+3Hz"),     # sakin
    "Volkan Demirel":     VoiceProfile(rate="+15%", pitch="+5Hz"),     # hararetli

    # Galatasaray
    "Fatih Terim":        VoiceProfile(rate="-8%",  pitch="-5Hz"),     # dramatik
    "Gheorghe Hagi":      VoiceProfile(rate="+3%",  pitch="+2Hz"),     # orta
    "Hakan Şükür":        VoiceProfile(rate="-5%",  pitch="+0Hz"),     # mahcup
    "Mustafa Cengiz":     VoiceProfile(rate="-8%",  pitch="-8Hz"),     # sert

    # Beşiktaş
    "Şenol Güneş":        VoiceProfile(rate="-15%", pitch="-12Hz"),    # yavaş, derin
    "Sergen Yalçın":      VoiceProfile(rate="+5%",  pitch="+5Hz"),     # karizmatik
    "Pascal Nouma":       VoiceProfile(rate="+10%", pitch="+12Hz"),    # eğlenceli, yüksek
    "Süleyman Seba":      VoiceProfile(rate="-10%", pitch="-3Hz"),     # beyefendi

    # Trabzonspor
    "Şota Arveladze":     VoiceProfile(rate="-3%",  pitch="+2Hz"),
    "Burak Yılmaz":       VoiceProfile(rate="-5%",  pitch="-3Hz"),
    "Ahmet Suat Özyazıcı": VoiceProfile(rate="-12%", pitch="-10Hz"),   # yaşlı
}


def get_voice_profile(character_name: str) -> VoiceProfile:
    return VOICE_PROFILES.get(character_name, VoiceProfile())
