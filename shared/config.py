"""Uygulama konfigürasyonu. .env'den yüklenir, env değişkenleri override eder."""
from pathlib import Path
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT_DIR / "data"
DATA_DIR.mkdir(exist_ok=True)


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # --- LLM ---
    openai_api_key: str = ""
    openai_model: str = "gpt-4o"
    openai_model_fallback: str = "gpt-4o-mini"
    anthropic_api_key: str = ""

    # --- TTS ---
    elevenlabs_api_key: str = ""
    elevenlabs_model: str = "eleven_multilingual_v2"

    # --- Görsel ---
    flux_api_key: str = ""

    # --- Twitter ---
    twitter_bearer_token: str = ""
    apify_token: str = ""

    # --- DB ---
    database_url: str = f"sqlite:///{DATA_DIR / 'transferhaberleri.db'}"

    # --- Storage ---
    r2_account_id: str = ""
    r2_access_key_id: str = ""
    r2_secret_access_key: str = ""
    r2_bucket: str = "transferhaberleri-assets"

    # --- App ---
    environment: str = "development"
    log_level: str = "INFO"
    humor_level: int = Field(default=4, ge=1, le=10)

    @property
    def has_openai(self) -> bool:
        return bool(self.openai_api_key and self.openai_api_key.startswith("sk-"))

    @property
    def has_twitter(self) -> bool:
        return bool(self.twitter_bearer_token or self.apify_token)


settings = Settings()
