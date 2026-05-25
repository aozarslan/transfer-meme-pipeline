"""LLM provider abstract interface."""
from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass
class LLMResponse:
    content: str
    model: str
    raw: dict | None = None


class LLMProvider(ABC):
    name: str

    @abstractmethod
    def complete_json(
        self,
        system_prompt: str,
        user_prompt: str,
        *,
        model: str | None = None,
        temperature: float = 0.8,
    ) -> LLMResponse:
        """JSON döndürmesi beklenen bir istek gönder."""
        ...
