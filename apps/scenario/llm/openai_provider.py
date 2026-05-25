"""OpenAI LLM provider."""
from __future__ import annotations

from openai import OpenAI

from apps.scenario.llm.base import LLMProvider, LLMResponse
from shared.config import settings


class OpenAIProvider(LLMProvider):
    name = "openai"

    def __init__(self):
        if not settings.has_openai:
            raise RuntimeError(
                ".env içinde OPENAI_API_KEY ayarlı değil. "
                ".env.example dosyasından kopyalayıp düzenle."
            )
        self.client = OpenAI(api_key=settings.openai_api_key)

    def complete_json(
        self,
        system_prompt: str,
        user_prompt: str,
        *,
        model: str | None = None,
        temperature: float = 0.8,
    ) -> LLMResponse:
        chosen_model = model or settings.openai_model
        response = self.client.chat.completions.create(
            model=chosen_model,
            messages=[
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=temperature,
            response_format={"type": "json_object"},
        )
        return LLMResponse(
            content=response.choices[0].message.content or "",
            model=chosen_model,
            raw=response.model_dump() if hasattr(response, "model_dump") else None,
        )
