"""Dedup unit testleri."""
from apps.ingestion.dedup import title_similarity, _normalize, _tokens


def test_identical_titles():
    assert title_similarity("Aynı haber", "Aynı haber") == 1.0


def test_similar_titles():
    s = title_similarity(
        "Napoli'de Antonio Conte dönemi sona erdi!",
        "Napoli'de Conte dönemi sona erdi!",
    )
    assert s > 0.75, f"Similar titles should score high, got {s}"


def test_different_titles():
    s = title_similarity(
        "Fenerbahçe transferi açıkladı",
        "Galatasaray maçı kazandı",
    )
    assert s < 0.5, f"Different titles should score low, got {s}"


def test_empty_titles():
    assert title_similarity("", "") == 0.0
    assert title_similarity("Bir şey", "") == 0.0


def test_normalize_turkish_chars():
    """Türkçe karakterler ASCII'ye dönsün."""
    assert "ı" not in _normalize("Yıldırım")
    assert "İ" not in _normalize("İmza")
    assert "ş" not in _normalize("İstifa şampiyon")


def test_tokens_remove_stopwords():
    """ve/ile/de/da gibi kısa kelimeler atılmalı."""
    toks = _tokens("Fenerbahçe ve Galatasaray ile maç yaptı")
    assert "ve" not in toks
    assert "ile" not in toks
    assert "fenerbahce" in toks or "fener" in toks  # nor edilmiş
