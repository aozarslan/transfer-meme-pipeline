"""Tagger unit testleri — haber içeriği → kategori etiketleme."""
from apps.ingestion.tagger import tag_news, TAG_LABELS


def test_tag_transfer():
    tags = tag_news("Mourinho Fenerbahçe ile imza attı, 3 yıllık sözleşme")
    assert "transfer" in tags


def test_tag_sakatlik():
    tags = tag_news("Icardi sakatlık nedeniyle 6 hafta yok")
    assert "sakatlik" in tags


def test_tag_derbi():
    tags = tag_news("Aziz Yıldırım dev maç öncesi bombayı patlattı")
    assert "derbi" in tags


def test_tag_ayrilik():
    tags = tag_news("Sergen Yalçın istifa etti, Beşiktaş yeni teknik direktör arıyor")
    assert "ayrilik" in tags
    assert "tek_dir" in tags


def test_tag_avrupa():
    tags = tag_news("Fenerbahçe Şampiyonlar Ligi maçında galip")
    assert "avrupa" in tags


def test_tag_milli():
    tags = tag_news("A Milli Takım Türkiye 3-1 kazandı")
    assert "milli" in tags


def test_tag_empty():
    """Boş veya ilgisiz içerik → boş liste."""
    assert tag_news("") == []
    assert tag_news("Hava bugün güzel") == []


def test_tag_normalization():
    """Türkçe karakterler normalize edilmeli (İ → i)."""
    tags1 = tag_news("İSTİFA")  # büyük harfli
    tags2 = tag_news("istifa")  # küçük harfli
    assert tags1 == tags2


def test_all_labels_have_keys():
    """TAG_LABELS dict'inin tüm key'leri tagger kurallarıyla uyumlu olmalı."""
    from apps.ingestion.tagger import RULES
    tag_keys = {tag for tag, _ in RULES}
    label_keys = set(TAG_LABELS.keys())
    assert tag_keys == label_keys, f"Eksik label: {tag_keys - label_keys}, fazla: {label_keys - tag_keys}"
