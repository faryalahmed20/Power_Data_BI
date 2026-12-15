import os
import logging
from typing import Optional, Dict, Any
from langchain_openai import ChatOpenAI

logger = logging.getLogger(__name__)


def get_llm(temperature: float = 0.1):
    """
    Factory to return a LangChain chat model, prioritizing LiteLLM for maximum flexibility.

    Supported Environment Variables:
    - LLM_MODEL: Model name (e.g., 'gpt-4', 'claude-3', 'openrouter/google/gemini-2.0-flash-exp:free', 'ollama/llama3')
    - LLM_API_KEY: Fallback API key if provider specific key is not set.
    """

    model_name = os.getenv("LLM_MODEL", "openrouter/openai/gpt-oss-120b:free")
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
        import litellm

        litellm.verbose = True

        return ChatLiteLLM(model=model_name, temperature=temperature, streaming=True)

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

def get_nl4dv_lm_config(temperature: float = 0.3) -> Dict[str, Any]:
    """Get LLM configuration in NL4DV-compatible format."""
    model_name = os.getenv(
        "LLM_MODEL", "openrouter/arcee-ai/trinity-large-preview:free"
    )
    print("Using LLM Model:", model_name)
    logger.info(f"Configuring NL4DV LLM with Model: {model_name}")

    # Allow temperature override via env
    try:
        temp_env = os.getenv("LLM_TEMPERATURE")
        if temp_env:
            temperature = float(temp_env)
    except ValueError:
        pass

    config = {
        "model": model_name,
        "temperature": temperature,
        "max_tokens": int(os.getenv("LLM_MAX_TOKENS", "4096")),
        "api_base": os.getenv("LLM_API_BASE", "https://openrouter.ai/api/v1"),
    }

    # Determine API key based on provider
    api_key = None

    if "openrouter" in model_name:
        api_key = os.getenv("OPENROUTER_API_KEY") or os.getenv("LLM_API_KEY")
        if api_key:
            config["api_key"] = api_key
            config["environ_var_name"] = "OPENROUTER_API_KEY"
    elif "gemini" in model_name or "vertex" in model_name:
        api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
        if api_key:
            config["api_key"] = api_key
            config["environ_var_name"] = "GEMINI_API_KEY"
    elif "claude" in model_name or "anthropic" in model_name:
        api_key = os.getenv("ANTHROPIC_API_KEY")
        if api_key:
            config["api_key"] = api_key
            config["environ_var_name"] = "ANTHROPIC_API_KEY"
    elif "gpt" in model_name or "openai" in model_name:
        api_key = os.getenv("OPENAI_API_KEY")
        if api_key:
            config["api_key"] = api_key
            config["environ_var_name"] = "OPENAI_API_KEY"
    else:
        api_key = os.getenv("LLM_API_KEY")
        if api_key:
            config["api_key"] = api_key
            config["environ_var_name"] = "LLM_API_KEY"

    if not api_key:
        logger.warning(f"No API key found for model {model_name}. NL4DV may fail.")

    logger.info(f"NL4DV LM Config: model={model_name}, temperature={temperature}")

    return config
# def get_nl4dv_lm_config(temperature: float = 0.3) -> Dict[str, Any]:
#     """
#     Get LLM configuration in NL4DV-compatible format.

#     NL4DV uses LiteLLM directly, so we need to provide config in their expected format.

#     Returns:
#         dict: Configuration dictionary for NL4DV's lm_config parameter

#     Example return:
#         {
#             "model": "openrouter/google/gemini-2.0-flash-exp:free",
#             "api_key": "sk-or-...",
#             "temperature": 0.3,
#             "max_tokens": 4096
#         }
#     """
#     model_name = os.getenv(
#         "LLM_MODEL", "openrouter/arcee-ai/trinity-large-preview:free"
#     )
#     print("Using LLM Model:", model_name)
#     logger.info(f"Configuring NL4DV LLM with Model: {model_name}")

#     # Allow temperature override via env
#     try:
#         temp_env = os.getenv("LLM_TEMPERATURE")
#         if temp_env:
#             temperature = float(temp_env)
#     except ValueError:
#         pass

#     # config = {
#     #     "model": model_name,
#     #     "temperature": temperature,
#     #     "max_tokens": int(os.getenv("LLM_MAX_TOKENS", "4096")),
#     # }
#         config = {
#         "model": model_name,
#         "temperature": temperature,
#         "max_tokens": int(os.getenv("LLM_MAX_TOKENS", "4096")),
#         "api_base": None,
#     }

#     # Determine API key based on provider
#     api_key = None

#     if "openrouter" in model_name:
#         api_key = os.getenv("OPENROUTER_API_KEY") or os.getenv("LLM_API_KEY")
#         if api_key:
#             config["api_key"] = api_key
#             config["environ_var_name"] = "OPENROUTER_API_KEY"
#     elif "gemini" in model_name or "vertex" in model_name:
#         api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
#         if api_key:
#             config["api_key"] = api_key
#             config["environ_var_name"] = "GEMINI_API_KEY"
#     elif "claude" in model_name or "anthropic" in model_name:
#         api_key = os.getenv("ANTHROPIC_API_KEY")
#         if api_key:
#             config["api_key"] = api_key
#             config["environ_var_name"] = "ANTHROPIC_API_KEY"
#     elif "gpt" in model_name or "openai" in model_name:
#         api_key = os.getenv("OPENAI_API_KEY")
#         if api_key:
#             config["api_key"] = api_key
#             config["environ_var_name"] = "OPENAI_API_KEY"
#     else:
#         # Fallback to generic LLM_API_KEY
#         api_key = os.getenv("LLM_API_KEY")
#         if api_key:
#             config["api_key"] = api_key
#             config["environ_var_name"] = "LLM_API_KEY"

#     # Add API base if specified
#     api_base = os.getenv("LLM_API_BASE")
#     if api_base:
#         config["api_base"] = api_base

#     if not api_key:
#         logger.warning(f"No API key found for model {model_name}. NL4DV may fail.")

#     logger.info(f"NL4DV LM Config: model={model_name}, temperature={temperature}")

#     return config
