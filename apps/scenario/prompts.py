"""Senaryo üretimi için LLM promptları.

5 şablon:
  - BREAKING_NEWS: dramatik haber sunumu (1 sunucu karakter)
  - KULUP_TOPLANTISI: 2-3 karakter arasında kulüpte geçen kurgu konuşma
  - IC_SES: 1 karakterin iç monologu
  - TARAFTAR_REAKSIYON: taraftar/karakter perspektifinden tepki
  - PART_SERISI: cliffhanger ile biten bölüm 1 formatı
"""
from __future__ import annotations

from shared.db.models import Character, Club, ScenarioTemplate

# Senaryo JSON çıktı şeması — LLM'e bunu garantilemesini söylüyoruz
SCENARIO_JSON_SCHEMA = """
{
  "title": "string (kısa, dikkat çekici Türkçe başlık)",
  "hook": "string (ilk 2 saniyenin açılış cümlesi)",
  "duration_seconds": "integer (15-30 arası)",
  "scenes": [
    {
      "scene_id": "integer (1'den başlayarak)",
      "character": "string (verilen kadrodan bir isim)",
      "dialog": "string (karakterin ağzından kısa, vurucu replik)",
      "visual_note": "string (sahnede ne gösterilmeli, video üreticisi için yönerge)",
      "duration_ms": "integer (typically 2000-6000)",
      "emotion": "string (dramatik|alaycı|hüzünlü|hararetli|sakin|şaşkın|sinirli)"
    }
  ],
  "caption": "string (sosyal medya postu için 1-2 cümle Türkçe açıklama)",
  "hashtags": ["string (5-8 adet, # işaretli)"]
}
"""

BASE_SYSTEM = """\
Sen Türkiye futbol kültürüne hakim, mizahi içerik üreten bir senaryo yazarısın.
Görevin: Bir transfer haberini al, kısa (15-30sn) bir video senaryosuna dönüştür.

TON VE STİL (KRİTİK):
- Mizah seviyesi: 10 üzerinden {humor_level} — ince, akıllı, gözlemci mizah. ASLA \
slapstick, küfür, kaba esprisi yapma. Türk taraftarın kendi kültürel kodlarına \
takılan, içeriden bakan, sıcak bir mizah.
- Karakterlerin tonu TAM olarak tutarlı olsun. Kişilik özetleri sana verilecek; \
onlardan sapma. Aziz Yıldırım drama yapar, Ali Koç kurumsal konuşur, Şenol Güneş \
yavaş ve baba edasıyla konuşur — bunları karıştırma.
- Karakterleri kötülemiyoruz, parodi yapıyoruz. Hakaret, iftira, gerçek dışı \
ciddi suçlama YOK. Mizah saygılı.

TÜRKÇE KULLANIMI:
- Doğal, akıcı Türkçe. Sokak ağzı OK ama küfür yok.
- Karakterin sözcük dağarcığı (catchphrases) doğal şekilde repliklere serpilsin.
- Replikler kısa olsun: 1-2 cümle. Konuşma dili, yazı dili değil.

GÖRSEL ESTETİK (orijinal karikatür tarzı):
- visual_note alanında her sahne için somut tarif yaz.
- Karakterler abartılı yüz hatlarıyla çizilen karikatürler — büyük baş, ifadeli \
mimikler, canlı doygun renkler. Sade arka fon, karakter merkezde.
- Arka fon SABİT: ilgili kulübün renklerinde dikey çubuklu (stripes-vertical) — bu \
sana ayrıca verilecek.
- visual_note'ta karakterin verilen "visual_features" özelliklerini referans al \
(gözlük, saç, sakal, jest gibi ayırt edici detaylar). Bu video üreticisi için \
yönerge — kısa, somut, görsel.
- Karakter sahneye nereden girer? (sol/sağ/altta belirir, zoom-in olur). \
Yüz ifadesi nasıl? El kol hareketi var mı? Buna benzer somut detaylar.
- ÖNEMLİ: Belirli bir sosyal medya yaratıcısının/sanatçısının tarzını \
birebir kopya etme. Genel karikatür estetiğinden faydalan ama özgün ol.

FORMAT (JSON ÇIKTI):
- Yanıtın MUTLAKA geçerli JSON olacak. Başka metin, açıklama, markdown YOK.
- Şema:
{schema}

UZUNLUK:
- 15-30 saniye toplam. Sahne sayısı 3-6 arası.
- Her sahne 2-6 saniye. Toplam duration_ms ≈ duration_seconds × 1000.
- İlk sahne (hook) izleyiciyi 2 saniyede yakalamalı. Sürpriz, soru, dramatik \
cümle ile başla.
"""


TEMPLATE_INSTRUCTIONS: dict[ScenarioTemplate, str] = {
    ScenarioTemplate.BREAKING_NEWS: """\
ŞABLON: BREAKING NEWS
Bir karakter, sanki canlı yayında "son dakika" haberi sunuyormuş gibi haberi \
abartılı dramatize eder. Başlangıç: "Son dakika!", "Şok gelişme!", "Çılgın iddia!" \
gibi açılışlar. Karakter haberi okumakla kalmaz, kendi kişiliğinden yorum katar.
Tipik kullanım: 1 ana karakter, 1-3 sahne.
""",
    ScenarioTemplate.KULUP_TOPLANTISI: """\
ŞABLON: KULÜP TOPLANTISI
2-3 karakter arasında kulüp ofisinde geçen kurgusal bir konuşma. Karakterler \
transferi tartışır — biri destekler, biri itiraz eder, biri sessizce yorum yapar. \
Mizah karakterler arası tezatlardan doğar (ör. Aziz Yıldırım'ın dramı vs. Ali \
Koç'un sakinliği). Sahneler kısa karşılıklı repliklerden oluşur.
""",
    ScenarioTemplate.IC_SES: """\
ŞABLON: İÇ SES
Tek bir karakterin gözünden monolog. Karakter sessizce kendi kendine düşünür, \
transferin onun için ne anlama geldiğini içsel bir bakışla anlatır. Hüzünlü, \
dramatik veya nostaljik tonda. Alex de Souza, Şenol Güneş gibi sakin karakterler \
için ideal.
""",
    ScenarioTemplate.TARAFTAR_REAKSIYON: """\
ŞABLON: TARAFTAR REAKSİYON
Karakter taraftar perspektifinden tepki verir — Whatsapp grubunda, kahvede, \
maç sonrası. Sahne ortamı bunu yansıtır (kahve, ev, stat çıkışı). Karakterin \
hakiki taraftar refleksi: önce şüphe, sonra heyecan veya hayal kırıklığı.
""",
    ScenarioTemplate.PART_SERISI: """\
ŞABLON: PART SERİSİ (BÖLÜM 1/N)
Cliffhanger formatı. Sahne sahne ilerler ve son sahnede izleyiciyi "devamı \
gelecek" hissiyle bırakır. Son replik MUTLAKA "...ama bir telefon geldi" gibi \
asılı bir cümle olsun. caption alanında "Bölüm 2 yarın 20:00'de" tarzı bir not \
olsun.
""",
}


def build_system_prompt(template: ScenarioTemplate, humor_level: int) -> str:
    base = BASE_SYSTEM.format(humor_level=humor_level, schema=SCENARIO_JSON_SCHEMA)
    template_text = TEMPLATE_INSTRUCTIONS[template]
    return f"{base}\n\n{template_text}"


def _format_character(char: Character) -> str:
    catchphrases = ", ".join(f'"{c}"' for c in (char.catchphrases or []))
    club = char.club.name if char.club else "bağımsız"
    lines = [
        f"- {char.name} ({club} — {char.role or 'rol belirtilmemiş'})",
        f"  Kişilik: {char.personality or '(boş)'}",
        f"  Sık kullandığı sözler: {catchphrases or '(yok)'}",
    ]
    if char.visual_features:
        lines.append(f"  Görsel: {char.visual_features.strip()}")
    return "\n".join(lines)


def _format_club_theme(club: Club) -> str:
    primary = club.color_primary or "?"
    secondary = club.color_secondary or "?"
    pattern = club.background_pattern or "stripes-vertical"
    music = club.music_theme or "(tanımlanmamış)"
    style = (club.visual_style_notes or "").strip()
    return (
        f"- {club.name}\n"
        f"  Renkler: {primary} (ana) / {secondary} (ikincil)\n"
        f"  Arka fon deseni: {pattern}\n"
        f"  Müzik teması: {music}\n"
        f"  Görsel notlar: {style or '(yok)'}"
    )


def build_user_prompt(
    news_title: str,
    news_content: str | None,
    cast: list[Character],
    clubs: list[Club],
) -> str:
    cast_block = "\n\n".join(_format_character(c) for c in cast) if cast else "(kadro boş)"
    theme_block = "\n\n".join(_format_club_theme(c) for c in clubs) if clubs else "(tema yok)"
    clubs_str = ", ".join(c.name for c in clubs) if clubs else "belirsiz"

    content_block = (news_content or "").strip()
    if content_block:
        content_block = f"\n\nDETAY:\n{content_block[:1500]}"

    return f"""\
HABER (transfer/futbol):
BAŞLIK: {news_title}{content_block}

İLGİLİ KULÜP(LER): {clubs_str}

KULÜP GÖRSEL TEMASI (sahnelerde arka fon olarak kullanılacak):
{theme_block}

KULLANABİLECEĞİN KADRO:
{cast_block}

GÖREV:
Bu haberden yukarıdaki şablona uygun bir senaryo yaz. Kadrodaki karakterlerden \
seçim yap (hepsini kullanmak zorunda değilsin). visual_note alanında her sahne \
için karakterin yukarıdaki "Görsel" özelliklerini ve kulübün arka fon temasını \
referans alarak somut tarif yaz. JSON formatında dön.
"""
