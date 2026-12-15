import os
import logging
from typing import Optional
from langchain_openai import ChatOpenAI

logger = logging.getLogger(__name__)


def get_llm(temperature: float = 0.1, streaming: bool = True):
    """
    Factory to return a LangChain chat model, prioritizing LiteLLM for maximum flexibility.

    Supported Environment Variables:
    - LLM_MODEL: Model name (e.g., 'gpt-4', 'claude-3', 'openrouter/google/gemini-2.0-flash-exp:free', 'ollama/llama3')
    - LLM_API_KEY: Fallback API key if provider specific key is not set.
    
    Args:
        temperature: Temperature for the LLM (default: 0.1)
        streaming: Whether to enable streaming (default: True)
    """

    # Default to a valid free model on OpenRouter
    # Valid formats: deepseek/deepseek-r1-0528:free, qwen/qwen3-next-80b-a3b-instruct:free, stepfun/step-3.5-flash:free
    model_name = os.getenv("LLM_MODEL", "openrouter/tngtech/deepseek-r1t2-chimera:free")
    # Allow temperature override via env
    try:
        temp_env = os.getenv("LLM_TEMPERATURE")
        if temp_env:
            temperature = float(temp_env)
    except ValueError:
        pass

    # Check for legacy OPENROUTER_API_KEY usage if specific keys aren't set
    # This ensures backward compatibility with the user's previous setup
    if "openrouter" in model_name and not os.getenv("OPENROUTER_API_KEY"):
        if os.getenv("LLM_API_KEY"):
            os.environ["OPENROUTER_API_KEY"] = os.getenv("LLM_API_KEY")

    # Ensure GOOGLE_API_KEY is available if using Gemini and GEMINI_API_KEY is set
    if "gemini" in model_name:
        if not os.getenv("GOOGLE_API_KEY") and os.getenv("GEMINI_API_KEY"):
            os.environ["GOOGLE_API_KEY"] = os.getenv("GEMINI_API_KEY")

    logger.info(f"Initializing LLM via LiteLLM with Model: {model_name}")

    try:
        try:
            from langchain_litellm import ChatLiteLLM
        except ImportError:
            from langchain_community.chat_models import ChatLiteLLM

        # LiteLLM helper to suppress verbose logging if needed
        # import litellm
        # litellm.verbose = False

        return ChatLiteLLM(model=model_name, temperature=temperature, streaming=streaming)

    except ImportError:
        logger.error(
            "`litellm` or `langchain_community` not installed. Falling back to simple OpenRouter/OpenAI."
        )

        # Minimal Fallback for when LiteLLM is missing
        api_key = os.getenv("LLM_API_KEY") or os.getenv("OPENROUTER_API_KEY")
        api_base = os.getenv("LLM_API_BASE") or "https://openrouter.ai/api/v1"

        clean_model = model_name
        if "openrouter/" in clean_model:
            clean_model = clean_model.replace("openrouter/", "")

        return ChatOpenAI(
            model=clean_model,
            api_key=api_key,
            base_url=api_base,
            temperature=temperature,
        )

    except Exception as e:
        logger.error(f"Failed to initialize LiteLLM: {str(e)}")
        return None
