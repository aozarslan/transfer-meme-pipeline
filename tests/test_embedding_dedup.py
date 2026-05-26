"""Embedding dedup unit testleri (OpenAI call'lar olmadan)."""
from apps.ingestion.embedding_dedup import cosine_similarity


def test_identical_vectors():
    a = [1.0, 2.0, 3.0]
    assert abs(cosine_similarity(a, a) - 1.0) < 1e-6


def test_orthogonal_vectors():
    a = [1.0, 0.0]
    b = [0.0, 1.0]
    assert abs(cosine_similarity(a, b)) < 1e-6


def test_different_length():
    a = [1.0, 2.0]
    b = [1.0, 2.0, 3.0]
    assert cosine_similarity(a, b) == 0.0


def test_zero_vector():
    a = [0.0, 0.0, 0.0]
    b = [1.0, 2.0, 3.0]
    assert cosine_similarity(a, b) == 0.0


def test_similar_directions():
    """Aynı yönde farklı magnitude vektörler → 1'e yakın similarity."""
    a = [1.0, 2.0, 3.0]
    b = [2.0, 4.0, 6.0]
    assert cosine_similarity(a, b) > 0.999
