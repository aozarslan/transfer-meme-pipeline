"""Matcher unit testleri."""
from apps.scenario.matcher import _normalize, match_characters_by_name, match_clubs
from shared.db.base import session_scope


def test_normalize():
    """matcher._normalize: lowercase + Turkish i → dotless."""
    # İ → i (matcher normalizesi i̇ ve İ'yi 'i'ye çevirir)
    n = _normalize("İSTİFA")
    assert n.lower() == n  # tamamen lowercase
    assert "i" in n  # bir tür 'i' var
    n2 = _normalize("Fenerbahçe")
    assert "f" in n2 and "b" in n2


def test_match_clubs_finds_known():
    """Bilinen kulüp adları haberi eşleştirsin."""
    with session_scope() as s:
        clubs = match_clubs("Fenerbahçe Mourinho ile büyük başarı arıyor", s)
        names = [c.name for c in clubs]
        assert "Fenerbahçe" in names


def test_match_clubs_alias():
    """FB takma adıyla da bulsun."""
    with session_scope() as s:
        clubs = match_clubs("FB transferi açıkladı", s)
        names = [c.name for c in clubs]
        assert "Fenerbahçe" in names


def test_match_character_by_full_name():
    """Tam isimle karakter bul."""
    with session_scope() as s:
        chars = match_characters_by_name("Bernardo Silva Türkiye'ye gelecek mi?", s)
        names = [c.name for c in chars]
        assert "Bernardo Silva" in names


def test_match_character_by_surname():
    """Soyad ile karakter bul (Silva → Bernardo Silva)."""
    with session_scope() as s:
        chars = match_characters_by_name("Silva için kıran kırana mücadele", s)
        names = [c.name for c in chars]
        # "Silva" 4 harf, soyad eşleşme aktif olur
        assert any("Silva" in n for n in names)
