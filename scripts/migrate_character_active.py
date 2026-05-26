"""Character.is_active + Character.era kolonlarını ekler ve mevcut karakterleri etiketler.

Mevcut karakterleri sınıflandır:
  - Vefat etmiş (Mustafa Cengiz, Süleyman Seba): is_active=False, era='eski'
  - Efsane ama aktif değil (Hagi, Hakan Şükür, Şenol Güneş 2026'da): is_active=False, era='efsane'
  - Güncel aktif (Ali Koç, Dursun Özbek, Bernardo Silva): is_active=True, era='guncel'

Idempotent.
"""
from __future__ import annotations

from sqlalchemy import inspect, select, text

from shared.db.base import engine, session_scope
from shared.db.models import Character
from shared.utils.logging import get_logger

log = get_logger(__name__)


# 2026 itibariyle sınıflandırma — kullanıcı sonra ayarlayabilir
CLASSIFY = {
    # Vefat etmiş / tamamen geçmiş
    "Mustafa Cengiz":      {"is_active": False, "era": "eski"},
    "Süleyman Seba":       {"is_active": False, "era": "eski"},
    "Ahmet Suat Özyazıcı": {"is_active": False, "era": "eski"},

    # Efsaneler — aktif kadroda değil ama hala mizah malzemesi
    "Alex de Souza":       {"is_active": False, "era": "efsane"},
    "Hakan Şükür":         {"is_active": False, "era": "efsane"},
    "Volkan Demirel":      {"is_active": False, "era": "efsane"},
    "Pascal Nouma":        {"is_active": False, "era": "efsane"},
    "Şota Arveladze":      {"is_active": False, "era": "efsane"},
    "Burak Yılmaz":        {"is_active": False, "era": "efsane"},
    "Gheorghe Hagi":       {"is_active": False, "era": "efsane"},
    "Aziz Yıldırım":       {"is_active": False, "era": "efsane"},  # 2026'da başkan değil
    "Fatih Terim":         {"is_active": False, "era": "efsane"},  # emekli, hala mizah ikonu
    "Şenol Güneş":         {"is_active": False, "era": "efsane"},
    "Sergen Yalçın":       {"is_active": True,  "era": "guncel"},  # halen teknik direktör

    # Güncel başkanlar / yöneticiler
    "Ali Koç":             {"is_active": True,  "era": "guncel"},
    "Dursun Özbek":        {"is_active": True,  "era": "guncel"},

    # Yabancı karakterler — story tipinde
    "Bernardo Silva":      {"is_active": True,  "era": "guncel"},
    "Şeyh Al-Mansour":     {"is_active": True,  "era": "guncel"},
    "Jorge Mendes":        {"is_active": True,  "era": "guncel"},
}


def column_exists(table: str, column: str) -> bool:
    inspector = inspect(engine)
    return column in {c["name"] for c in inspector.get_columns(table)}


def add_columns() -> None:
    with engine.begin() as conn:
        if not column_exists("characters", "is_active"):
            conn.execute(text("ALTER TABLE characters ADD COLUMN is_active BOOLEAN DEFAULT 1"))
            log.info("[green]+ characters.is_active eklendi[/]")
        else:
            log.info("[dim]✓ characters.is_active zaten var[/]")
        if not column_exists("characters", "era"):
            conn.execute(text("ALTER TABLE characters ADD COLUMN era VARCHAR(20)"))
            log.info("[green]+ characters.era eklendi[/]")
        else:
            log.info("[dim]✓ characters.era zaten var[/]")


def classify_existing() -> int:
    updated = 0
    with session_scope() as s:
        for c in s.scalars(select(Character)).all():
            cfg = CLASSIFY.get(c.name)
            if cfg:
                c.is_active = cfg["is_active"]
                c.era = cfg["era"]
                updated += 1
                log.info(
                    f"  {c.name:25s} → active={cfg['is_active']} era={cfg['era']}"
                )
            else:
                # Bilinmeyen — varsayılan aktif/güncel
                if c.is_active is None or c.era is None:
                    c.is_active = True
                    c.era = "guncel"
                    log.info(f"  {c.name:25s} → varsayılan: aktif/guncel")
    return updated


def main() -> None:
    add_columns()
    n = classify_existing()
    log.info(f"[bold green]✓ Bitti.[/] {n} karakter sınıflandırıldı")


if __name__ == "__main__":
    main()
