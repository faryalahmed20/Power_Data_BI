import logging
from typing import Dict, List, Optional, Any
from apps.dataset.utils.llm_factory import get_llm
from langchain_core.messages import SystemMessage, HumanMessage

logger = logging.getLogger(__name__)

class ExecutiveSummaryAgent:
    """
    Synthesizes multiple analysis modules (AI Insights, Causal, Trends) 
    into a unified, premium executive summary.
    """

    def __init__(self):
        self.llm = get_llm(temperature=0.2)

    def synthesize(
        self, 
        dashboard_title: str,
        dataset_name: str,
        ai_insights: Dict[str, Any],
        causal_analysis: Dict[str, Any],
        trend_questions: List[Dict[str, Any]]
    ) -> Dict[str, Any]:
        """
        Synthesizes disparate insights into a cohesive executive story.
        """
        try:
            # 1. Prepare Context for LLM
            context = self._prepare_context(ai_insights, causal_analysis, trend_questions)
            
            # 2. Define System Prompt
            system_prompt = f"""You are a Strategic Business Consultant and Data Storyteller. 
Your goal is to synthesize three different data analysis modules for the dashboard: "{dashboard_title}".

Input Modules:
1. AI Insights: General trends, anomalies, and performance metrics.
2. Causal Analysis: "What-If" drivers and relationship strengths.
3. Trend Analyzer: Specific user questions and historical answers.

Your output must be a professional, cohesive "Executive Story" that connects these dots. 
Do not just list them; explain HOW the causal drivers might be causing the trends seen in the insights.

Format your response in a clear, structured way with these exact keys:
- overall_outlook: A 2-sentence high-level "Status" of the business.
- key_findings: A list of 3-4 specific observations synthesized from the data.
- strategic_recommendations: 3 actionable strategic bullet points.
- positives: 2-3 positive indicators.
- concerns: 2-3 risks or areas needing attention.
- business_health_score: An integer from 0-100 reflecting the overall stability seen in the data.
"""

            user_message = f"""
Dataset: {dataset_name}

Context from Modules:
{context}
"""

            messages = [
                SystemMessage(content=system_prompt),
                HumanMessage(content=user_message),
            ]
            
            # 3. Invoke LLM
            response = self.llm.invoke(messages)
            content = response.content
            
            # 4. Parse Response (Basic cleanup and structural mapping)
            return self._parse_synthesis(content)

        except Exception as e:
            logger.error(f"Executive synthesis failed: {str(e)}")
            return self._get_fallback_synthesis(causal_analysis)

    def _prepare_context(self, ai, causal, trends) -> str:
        """Condensed context for LLM efficiency."""
        ctx = []
        
        if ai:
            insights = ai.get("insights", [])[:5]
            ctx.append("--- AI Insights ---")
            for i in insights:
                ctx.append(f"- {i.get('title')}: {i.get('description')}")
        
        if causal:
            drivers = causal.get("drivers", [])[:3]
            ctx.append("\n--- Causal Drivers ---")
            for d in drivers:
                ctx.append(f"- {d.get('label')}: Strength {d.get('strength')}%, Coeff {d.get('coefficient')}")
        
        if trends:
            ctx.append("\n--- Key Historical Questions ---")
            for t in trends[:3]:
                ctx.append(f"Q: {t.get('question')}\nA: {t.get('answer', {}).get('summary', 'Data found')}")
                
        return "\n".join(ctx)

    def _parse_synthesis(self, content: str) -> Dict[str, Any]:
        """Maps LLM text to a structured dictionary."""
        result = {
            "overall_outlook": "",
            "key_findings": [],
            "recommendations": [],
            "positives": [],
            "concerns": [],
            "business_health_score": 75
        }
        
        sections = content.split('\n')
        current_key = None
        
        for line in sections:
            line = line.strip()
            if not line: continue
            
            lower_line = line.lower()
            if "overall_outlook" in lower_line or "overall outlook" in lower_line:
                current_key = "overall_outlook"
            elif "key_findings" in lower_line or "key findings" in lower_line:
                current_key = "key_findings"
            elif "strategic_recommendations" in lower_line or "recommendations" in lower_line:
                current_key = "recommendations"
            elif "positives" in lower_line:
                current_key = "positives"
            elif "concerns" in lower_line:
                current_key = "concerns"
            elif "health_score" in lower_line or "health score" in lower_line:
                score_match = re.search(r'\d+', line)
                if score_match:
                    result["business_health_score"] = int(score_match.group())
            elif current_key:
                if isinstance(result.get(current_key), list) and (line.startswith("-") or line[0].isdigit()):
                    result[current_key].append(line.lstrip("- 123456789. "))
                elif isinstance(result.get(current_key), str):
                    result[current_key] += line + " "

        return {k: (v.strip() if isinstance(v, str) else v) for k, v in result.items()}

    def _get_fallback_synthesis(self, causal) -> Dict[str, Any]:
        return {
            "overall_outlook": "Data analysis complete. Strategic focus recommended on primary causal drivers.",
            "key_findings": [causal.get("executive_summary", "Identification of key drivers.")],
            "recommendations": ["Monitor top drivers", "Align strategies with trends"],
            "positives": ["Causal relationships identified"],
            "concerns": ["Volatility in outcome metrics"],
            "business_health_score": 70
        }

import re
