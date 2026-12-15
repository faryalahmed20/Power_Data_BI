"""
Dashboard services for AI-powered features
"""

import logging
from agents_config.config import get_llm

logger = logging.getLogger(__name__)


def generate_dashboard_context_summary(
    title: str, description: str, context_questions: list
) -> str:
    """
    Generate a context summary for a dashboard using AI.

    Args:
        title: Dashboard title
        description: Dashboard description
        context_questions: List of dicts with 'question' and 'answer' keys

    Returns:
        Generated context summary string
    """
    try:
        # Build the context from questions and answers
        qa_context = "\n".join(
            [
                f"Q: {qa['question']}\nA: {qa['answer']}"
                for qa in context_questions
                if qa.get("question") and qa.get("answer")
            ]
        )

        # Create the prompt for AI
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

        # Get LLM instance using the config
        llm = get_llm(temperature=0.7)

        if not llm:
            logger.error("[GENERATE-CONTEXT] Failed to initialize LLM")
            raise Exception("LLM initialization failed")

        # Invoke the LLM
        response = llm.invoke(prompt)

        # Extract content from response
        context_summary = (
            response.content.strip()
            if hasattr(response, "content")
            else str(response).strip()
        )

        logger.info(
            f"[GENERATE-CONTEXT] Successfully generated context summary: {len(context_summary)} characters"
        )

        return context_summary

    except Exception as e:
        logger.error(f"[GENERATE-CONTEXT] Failed to generate context summary: {str(e)}")
        # Return a fallback summary if AI fails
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
