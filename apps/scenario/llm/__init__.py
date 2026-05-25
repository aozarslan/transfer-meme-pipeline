"""LLM provider abstraction. OpenAI şu an aktif, Claude sonra eklenecek."""
from apps.scenario.llm.base import LLMProvider, LLMResponse
from apps.scenario.llm.openai_provider import OpenAIProvider


def get_provider(name: str = "openai") -> LLMProvider:
    if name == "openai":
        return OpenAIProvider()
    if name == "anthropic":
        from apps.scenario.llm.anthropic_provider import AnthropicProvider
        return AnthropicProvider()
    raise ValueError(f"Bilinmeyen LLM provider: {name}")


__all__ = ["LLMProvider", "LLMResponse", "get_provider"]
