"""Voice profile testleri."""
from apps.tts.voice_profiles import (
    VOICE_PROFILES, EDGE_VOICES_BY_LANG, get_voice_profile, VoiceProfile,
)


def test_known_character():
    p = get_voice_profile("Aziz Yıldırım")
    assert p.provider in ("edge", "openai")


def test_unknown_character_returns_default():
    p = get_voice_profile("Adı Olmayan Karakter")
    assert isinstance(p, VoiceProfile)
    assert p.provider == "edge"


def test_language_override_for_unknown():
    """Bilinmeyen karakter + language → o dilin sesi."""
    p = get_voice_profile("Yeni Karakter", language="pt")
    assert "pt" in p.voice.lower(), f"Expected pt voice, got {p.voice}"


def test_foreign_character_lang_override():
    """Bernardo PT default ama 'en' sahnesinde → İngilizce sese geç."""
    p = get_voice_profile("Bernardo Silva", language="en")
    assert "en" in p.voice.lower(), f"Expected en voice for 'en' language, got {p.voice}"


def test_all_main_characters_defined():
    """Ana karakterler için profile tanımlı olmalı."""
    main = ["Aziz Yıldırım", "Ali Koç", "Fatih Terim", "Şenol Güneş"]
    for name in main:
        assert name in VOICE_PROFILES, f"{name} için profile yok"


def test_edge_voices_complete():
    """Yabancı dil seslerinin tamamı tanımlı."""
    assert "tr" in EDGE_VOICES_BY_LANG
    assert "en" in EDGE_VOICES_BY_LANG
    assert "pt" in EDGE_VOICES_BY_LANG
    assert "ar" in EDGE_VOICES_BY_LANG
