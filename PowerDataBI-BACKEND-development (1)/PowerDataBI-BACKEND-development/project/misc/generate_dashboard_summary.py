"""Dashboard services for AI-powered features."""

import logging

from apps.dataset.utils.llm_factory import get_llm

logger = logging.getLogger(__name__)


def generate_dashboard_context_summary(
    title: str, description: str, context_questions: list
) -> str:
    """Generate a context summary for a dashboard using AI."""
    try:
        qa_context = "\n".join(
            [
                f"Q: {qa['question']}\nA: {qa['answer']}"
                for qa in context_questions
                if qa.get("question") and qa.get("answer")
            ]
        )

        prompt = f"""You are an expert data analyst assistant. Based on the dashboard information provided below, create a comprehensive context summary that will help in generating visualizations and AI insights.

                Dashboard Title: {title}

                Dashboard Description: {description}

                Context Questions & Answers:
                {qa_context}

                Generate a concise but comprehensive context summary (2-3 paragraphs) that captures:
                1. The primary purpose and goals of this dashboard
                2. The target audience and their needs
                3. Key metrics and priorities
                4. The type of analysis and insights expected

                Format the response as clear, professional text without any markdown or special formatting."""

        llm = get_llm(temperature=0.7, streaming=False)

        if not llm:
            logger.error("[GENERATE-CONTEXT] Failed to initialize LLM")
            raise Exception("LLM initialization failed")

        response = llm.invoke(prompt)

        context_summary = (
            response.content.strip()
            if hasattr(response, "content")
            else str(response).strip()
        )

        logger.info(
            "[GENERATE-CONTEXT] Successfully generated context summary: %s characters",
            len(context_summary),
        )

        return context_summary

    except Exception as exc:
        logger.error(
            "[GENERATE-CONTEXT] Failed to generate context summary: %s", str(exc)
        )
        fallback = f"{title}: {description}"
        if context_questions:
            purpose = next(
                (
                    qa["answer"]
                    for qa in context_questions
                    if "purpose" in qa.get("question", "").lower()
                ),
                None,
            )
            if purpose:
                fallback += f" Purpose: {purpose}"
        return fallback
