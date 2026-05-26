"""Karakter → ses profili eşleştirmesi (HİBRİT).

İki provider destekliyoruz:
  - "edge"   → edge-tts (ücretsiz, Microsoft TR + multilingual sesleri)
  - "openai" → gpt-4o-mini-tts (paralı ama doğal, 11 ses + instructions desteği)

Ana karakterler (başkanlar, efsane teknik direktörler) OpenAI'ye geçti — daha
ayırt edilebilir sesler. Yan karakterler edge-tts'te kalıyor.

Yabancı karakterler kendi dillerinde edge-tts'te konuşur (Bernardo PT, Şeyh AR).
"""
from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

Provider = Literal["edge", "openai"]


DEFAULT_VOICE_MALE = "tr-TR-AhmetNeural"
DEFAULT_VOICE_FEMALE = "tr-TR-EmelNeural"

# Yabancı diller için edge-tts sesleri
EDGE_VOICES_BY_LANG = {
    "tr": "tr-TR-AhmetNeural",
    "en": "en-US-GuyNeural",            # Erkek, derin
    "en-uk": "en-GB-RyanNeural",        # Manchester aksanı yakın
    "pt": "pt-PT-DuarteNeural",         # Portekiz Portekizcesi (Bernardo Silva)
    "pt-br": "pt-BR-AntonioNeural",     # Brezilya Portekizcesi (Alex de Souza)
    "ar": "ar-SA-HamedNeural",          # Suudi Arapça (Şeyh)
    "es": "es-ES-AlvaroNeural",         # İspanyolca
    "it": "it-IT-DiegoNeural",          # İtalyanca (Icardi)
    "de": "de-DE-ConradNeural",
    "fr": "fr-FR-HenriNeural",
}

BASE_RATE_BOOST = 25  # %


@dataclass(frozen=True)
class VoiceProfile:
    """Bir karakterin ses imzası.

    provider="edge"   → voice = edge-tts ID (tr-TR-AhmetNeural vs.)
    provider="openai" → voice = OpenAI ses adı (onyx, ash, verse vs.)
    instructions      → OpenAI için karakter direktifi
    """
    provider: Provider = "edge"
    voice: str = DEFAULT_VOICE_MALE
    rate: str = "+0%"      # edge-tts için
    pitch: str = "+0Hz"    # edge-tts için
    volume: str = "+0%"    # edge-tts için
    instructions: str | None = None  # OpenAI için karakter direktifi


def _rate(delta: int) -> str:
    total = BASE_RATE_BOOST + delta
    sign = "+" if total >= 0 else ""
    return f"{sign}{total}%"


# === ANA KARAKTERLER → OpenAI (daha ayırt edilebilir) ===
# Her ana karaktere kendi sesini ve "instructions" karakter direktifini ata.

VOICE_PROFILES: dict[str, VoiceProfile] = {
    # ========== Fenerbahçe ==========
    "Aziz Yıldırım": VoiceProfile(
        provider="openai",
        voice="onyx",
        instructions=(
            "Türk eski futbol başkanı. Yaşlı, otoriter, demir yumruk. "
            "Çabuk sinirlenen, masayı yumruklayan, sert-kararlı ton. "
            "Konuşma hızı orta, vurgular sert."
        ),
    ),
    "Ali Koç": VoiceProfile(
        provider="openai",
        voice="echo",
        instructions=(
            "Türk holding başkanı, sakin, ölçülü, kurumsal. "
            "Soğukkanlı, kelime seçen, hafif mesafeli. Hız: orta-yavaş."
        ),
    ),
    "Alex de Souza": VoiceProfile(
        provider="edge",
        voice="pt-BR-AntonioNeural",  # Brezilya Portekizcesi
        rate=_rate(-3),
        pitch="+3Hz",
    ),
    "Volkan Demirel": VoiceProfile(
        provider="openai",
        voice="verse",
        instructions=(
            "Türk eski kaleci, motivasyon abisi. Yüksek enerjili, bağıran, "
            "tutkulu. Hız hızlı, ses yüksek. Sahanın içinden konuşur gibi."
        ),
    ),

    # ========== Galatasaray ==========
    "Fatih Terim": VoiceProfile(
        provider="openai",
        voice="ash",
        instructions=(
            "Türk efsane teknik direktör, İmparator. "
            "Yaşlı, derin, dramatik. 'Allah'ın izniyle' gibi kalıplar kullanır. "
            "Yavaş, ağır, vurgulu. Otoriter ama duygusal."
        ),
    ),
    "Gheorghe Hagi": VoiceProfile(
        provider="edge",
        voice="ro-RO-EmilNeural",  # Romence — Hagi Romen
        rate=_rate(5),
        pitch="+2Hz",
    ),
    "Hakan Şükür": VoiceProfile(
        provider="openai",
        voice="alloy",
        instructions="Türk eski golcü. Sakin, normal hızda, nostaljik ton.",
    ),
    "Mustafa Cengiz": VoiceProfile(
        provider="openai",
        voice="onyx",
        instructions=(
            "Türk eski Galatasaray başkanı, kavgacı. Sinirli, parmak sallayan, "
            "ses yüksek, hızlı konuşan."
        ),
    ),
    "Dursun Özbek": VoiceProfile(
        provider="openai",
        voice="sage",
        instructions=(
            "Türk Galatasaray güncel başkanı, iş insanı. Sakin, ölçülü, "
            "kurumsal ama hafif köşeli espriler. Yaşlı-ortayaş arası ton."
        ),
    ),

    # ========== Beşiktaş ==========
    "Şenol Güneş": VoiceProfile(
        provider="openai",
        voice="onyx",
        instructions=(
            "Türk efsane teknik direktör, baba figürü. "
            "ÇOK yaşlı sesli, yavaş, ağır, baba-dede gibi. "
            "Filozof tonu, ders veren. Hız yavaş."
        ),
    ),
    "Sergen Yalçın": VoiceProfile(
        provider="openai",
        voice="verse",
        instructions=(
            "Türk eski 10 numara, asi yıldız. Kayıtsız, hafif alaycı, "
            "rock-and-roll havası. Orta yaşlı erkek."
        ),
    ),
    "Pascal Nouma": VoiceProfile(
        provider="edge",
        voice="fr-FR-HenriNeural",  # Fransızca — Nouma Fransız
        rate=_rate(15),
        pitch="+12Hz",
    ),
    "Süleyman Seba": VoiceProfile(
        provider="openai",
        voice="sage",
        instructions=(
            "Türk efsane Beşiktaş başkanı, beyefendi. "
            "Çok yaşlı, ağır, vakur, bilge ses. Eski Türkçe kalıplar kullanır."
        ),
    ),

    # ========== Trabzonspor ==========
    "Şota Arveladze": VoiceProfile(
        provider="edge",
        voice="ka-GE-EkaNeural",  # Gürcüce — Şota Gürcü (kadın sesi olabilir ama Gürcüce için tek seçenek)
        rate=_rate(0),
        pitch="-5Hz",  # erkek için kalın
    ),
    "Burak Yılmaz": VoiceProfile(
        provider="openai",
        voice="echo",
        instructions=(
            "Türk dramatik golcü, Trabzon evladı. "
            "Tutkulu, vurgulu, gözleri parlayan ton. Karadeniz havası."
        ),
    ),
    "Ahmet Suat Özyazıcı": VoiceProfile(
        provider="openai",
        voice="onyx",
        instructions=(
            "Türk efsane teknik direktör, Trabzon'un sembolü. "
            "Çok yaşlı, ağır, Karadeniz tonu, baba-dede karışımı."
        ),
    ),

    # ========== Yabancı karakterler (HIKAYE) ==========
    "Bernardo Silva": VoiceProfile(
        provider="edge",
        voice="pt-PT-DuarteNeural",  # Portekiz Portekizcesi
        rate=_rate(-5),
        pitch="+5Hz",
    ),
    "Şeyh Al-Mansour": VoiceProfile(
        provider="edge",
        voice="ar-SA-HamedNeural",  # Suudi Arapça
        rate=_rate(-10),
        pitch="-8Hz",
    ),
    "Jorge Mendes": VoiceProfile(
        provider="edge",
        voice="en-GB-RyanNeural",  # İngiliz/Avrupa İngilizcesi
        rate=_rate(15),  # hızlı konuşur — menejer
        pitch="+0Hz",
    ),

    # ========== 2026 GÜNCEL HOCALAR/BAŞKANLAR ==========
    "José Mourinho": VoiceProfile(
        provider="openai",
        voice="ash",
        instructions=(
            "Portekizli efsane teknik direktör. İronik, sakin, mahcup gülümseme, "
            "vurgular sert. 'Special One' havası. Orta yaş erkek, derin ses, "
            "Portekizli Türkçe aksanı (R'leri yumuşak, sonu açık)."
        ),
    ),
    "Sadettin Saran": VoiceProfile(
        provider="openai",
        voice="echo",
        instructions=(
            "Türk iş insanı, başkan adayı. Sakin, kurumsal, ölçülü konuşma. "
            "60'lı yaşlar, beyaz saçlı bilanço dilini bilen biri. "
            "Hızı orta, vurgu hesaplı."
        ),
    ),
    "Okan Buruk": VoiceProfile(
        provider="openai",
        voice="alloy",
        instructions=(
            "Türk teknik direktör, sade konuşur, az kelime kullanır. "
            "Sakin, monoton ama disiplinli. 50'li yaşlar, eski oyuncu sesi."
        ),
    ),
    "Ole Gunnar Solskjaer": VoiceProfile(
        provider="edge",
        voice="nb-NO-FinnNeural",  # Norveççe sesini bul — yoksa İngiliz
        rate=_rate(-5),
        pitch="+0Hz",
    ),
    "Hasan Arat": VoiceProfile(
        provider="openai",
        voice="onyx",
        instructions=(
            "Türk Beşiktaş başkanı, kavgacı, basında çıkışçı. "
            "Tutkulu, vurgulu, 60'lı yaşlar. 'Camianın kararıdır' der gibi sert."
        ),
    ),
    "Şenol Güneş (Trabzon dönüşü)": VoiceProfile(
        provider="openai",
        voice="onyx",
        instructions=(
            "Türk efsane teknik direktör. ÇOK yaşlı sesli, yavaş, ağır. "
            "Karadeniz tonu, baba-dede karışımı. Felsefi konuşur."
        ),
    ),
    "Vincenzo Montella": VoiceProfile(
        provider="edge",
        voice="it-IT-DiegoNeural",  # İtalyanca
        rate=_rate(5),
        pitch="+0Hz",
    ),
}


def get_voice_profile(character_name: str, language: str | None = None) -> VoiceProfile:
    """Karakter ismine göre profil getir.

    Args:
        language: Sahnenin dili (HIKAYE'de scene.language). Eğer karakter
            profilinde yoksa ve language belirtilmişse, default edge sesini
            o dile çevirir (Bernardo Silva 'en' konuşursa İngiliz sesi).
    """
    profile = VOICE_PROFILES.get(character_name)

    if profile is None:
        # Bilinmeyen karakter — language varsa onunla başla
        if language and language in EDGE_VOICES_BY_LANG:
            return VoiceProfile(provider="edge", voice=EDGE_VOICES_BY_LANG[language], rate=_rate(0))
        return VoiceProfile(provider="edge", voice=DEFAULT_VOICE_MALE, rate=_rate(0))

    # Karakter profili var ama sahne farklı dilde — override (Bernardo İngilizce konuşuyorsa)
    if language and language != "tr" and profile.provider == "edge":
        # Eğer karakter zaten bu dilde konuşuyorsa, aynı bırak
        if language in EDGE_VOICES_BY_LANG:
            current_voice = profile.voice
            target_voice = EDGE_VOICES_BY_LANG[language]
            if not current_voice.startswith(language[:2]):
                return VoiceProfile(
                    provider="edge",
                    voice=target_voice,
                    rate=profile.rate,
                    pitch=profile.pitch,
                    volume=profile.volume,
                )

    return profile
