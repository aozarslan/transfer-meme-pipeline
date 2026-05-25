"""Haber otomatik etiketleme.

Anahtar kelime + basit kalıp eşleme ile haberlere kategori etiketleri.
Dashboard filtre + senaryo seçimi için kullanılır.

Etiketler:
    transfer       — bonservis, anlaşma, imza, sözleşme, yıllığa, m€
    ayrilik        — gönderildi, kovuldu, yollar ayrıldı, ayrılığı
    sakatlik       — sakat, kas, ameliyat, tedavi, fizik tedavi
    derbi          — derbi, dev maç, fb-gs, gs-bjk, bjk-fb
    tek_dir        — teknik direktör, hoca, ilan etti, istifa
    sozler         — açıklama, demeç, konuştu, sözleri, dedi ki
    avrupa         — şampiyonlar ligi, champions league, avrupa ligi, conference, uefa
    milli          — milli takım, türkiye, montella, a milli, milliler
    yabanci        — yabancı kontenjan, yıldız transfer, premier lig, la liga
    skandal        — skandal, kavga, ihraç, ceza, küfür, fitne
    yonetim        — başkan, yönetim, kongre, mali genel kurul
"""
from __future__ import annotations

import re

# (tag, regex patterns) — Türkçe karakter normalize edilmemiş eşler için lower yapılır
RULES: list[tuple[str, list[str]]] = [
    ("sakatlik", [
        r"\bsakat", r"\bkas\b", r"\bameliyat", r"\btedavi", r"\bfizik\s*tedavi",
        r"\boperasyon", r"\bgöz\s*ucu", r"\bçapraz\s*bağ",
    ]),
    ("derbi", [
        r"\bderb[iy]\b", r"\bdev\s*maç", r"fb\s*[-vs]+\s*gs", r"gs\s*[-vs]+\s*fb",
        r"bjk\s*[-vs]+\s*fb", r"fb\s*[-vs]+\s*bjk", r"\bdev\s*randevu",
    ]),
    ("ayrilik", [
        r"\bgönderildi", r"\bkovuldu", r"\byollar\s*ayrıldı", r"\bayrılığı",
        r"\bayrıldı", r"\bgönderdi", r"\bistifa\s*etti", r"\bgörevden\s*alın",
    ]),
    ("tek_dir", [
        r"\bteknik\s*direktör", r"\bhoca\b", r"\bantrenör", r"\bilan\s*etti",
        r"\bilan\s*edildi", r"\byeni\s*hoca", r"\byeni\s*tk", r"\byeni\s*tek",
    ]),
    ("avrupa", [
        r"\bşampiyonlar\s*lig", r"champions\s*league", r"\bavrupa\s*lig",
        r"\bconference", r"\buefa", r"\bel\s*kupası",
    ]),
    ("milli", [
        r"\bmilli\s*tak[ıi]m", r"\ba\s*milli", r"\bmontella", r"\btürkiye\s*[ae]\s*",
        r"\bay\s*yıldız", r"\bmilliler", r"\bu[12][1]\s*milli",
    ]),
    ("transfer", [
        r"\bbonservis", r"\bimza", r"\banlaşma", r"\btransfer", r"\byıllığa",
        r"\bsözleşme", r"\bteklif", r"\bm€", r"\bmilyon\s*euro", r"\bgöz\s*ucu",
        r"\bkadrosuna\s*katıldı", r"\bkadrosunda", r"\bkiralık",
    ]),
    ("sozler", [
        r"\baçıklama", r"\bdemeç", r"\bkonuştu", r"\bsözleri", r"\bdedi\s*ki",
        r"\bröportaj", r"\bbasın\s*toplantı", r"\bo\s*sözleri",
    ]),
    ("yabanci", [
        r"\byabancı\s*kontenjan", r"\bpremier\s*lig", r"\bla\s*liga", r"\bbundeslig",
        r"\bserie\s*a", r"\bligue\s*1", r"\bingiliz\s*kulüb", r"\bdünya\s*yıldız",
    ]),
    ("skandal", [
        r"\bskandal", r"\bkavga", r"\bihraç", r"\bceza\s*kurul", r"\bküfür",
        r"\bfitne", r"\bbiber\s*gaz", r"\bolay\s*çıkt",
    ]),
    ("yonetim", [
        r"\bbaşkan\b", r"\byönetim\s*kurul", r"\bkongre", r"\bmali\s*genel",
        r"\byönetici", r"\bdivan", r"\bgenel\s*kurul",
    ]),
]


TAG_LABELS = {
    "transfer": "Transfer",
    "ayrilik": "Ayrılık",
    "sakatlik": "Sakatlık",
    "derbi": "Derbi",
    "tek_dir": "Teknik direktör",
    "sozler": "Açıklama",
    "avrupa": "Avrupa kupası",
    "milli": "Milli takım",
    "yabanci": "Yabancı transfer",
    "skandal": "Skandal",
    "yonetim": "Yönetim",
}


def tag_news(title: str, content: str | None = None) -> list[str]:
    """Başlık + içerik üzerinden tag listesi üret. Boş liste = etiketsiz."""
    text = (title or "") + " " + (content or "")
    text = text.lower()
    # Türkçe karakter normalize — regex'ler hem `i` hem `ı` görsün
    repl = str.maketrans({
        "ı": "i", "İ": "i", "ş": "s", "Ş": "s", "ğ": "g", "Ğ": "g",
        "ü": "u", "Ü": "u", "ö": "o", "Ö": "o", "ç": "c", "Ç": "c",
    })
    text_ascii = text.translate(repl)

    tags: list[str] = []
    for tag, patterns in RULES:
        for pat in patterns:
            # Pattern'i de aynı şekilde normalize et
            pat_ascii = pat.translate(repl)
            if re.search(pat_ascii, text_ascii, re.IGNORECASE):
                tags.append(tag)
                break

    return tags


def tag_label(tag: str) -> str:
    return TAG_LABELS.get(tag, tag.title())
