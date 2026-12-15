"""
Agent: Dataset Suggestion Agent
Generates suggested visualization and trend analyzer queries from dataset metadata.
"""

import json
import logging
from typing import Any, Dict, List, Tuple

from pydantic import BaseModel, Field
from langchain_core.output_parsers import PydanticOutputParser

from apps.dataset.models import Dataset, ColumnMetadata
from apps.dataset.utils.llm_factory import get_llm
from apps.dataset.utils.suggestions import generate_suggestions

logger = logging.getLogger(__name__)


class DatasetSuggestionResponse(BaseModel):
    """Structured response from LLM for dataset suggestions."""

    visualization_queries: List[str] = Field(
        description="List of 5 concise visualization queries"
    )
    trend_analyzer_queries: List[str] = Field(
        description="List of 5 concise trend analyzer queries"
    )


class DatasetSuggestionAgent:
    """Builds dataset-specific suggestion queries using metadata and LLM."""

    def __init__(self):
        self.llm = get_llm(temperature=0.3, streaming=False)
        if self.llm:
            self.parser = PydanticOutputParser(
                pydantic_object=DatasetSuggestionResponse
            )
        else:
            self.parser = None
            logger.warning("No LLM available for dataset suggestion generation")

    def generate(self, dataset_id: int) -> Dict[str, Any]:
        """
        Generate visualization and trend analyzer queries for a dataset.

        Returns:
            Dict with keys: status, visualization_queries, trend_analyzer_queries, source
        """
        try:
            dataset = Dataset.objects.select_related("schema").get(id=dataset_id)
        except Dataset.DoesNotExist:
            return {
                "status": "error",
                "error_message": "Dataset not found",
            }

        if not getattr(dataset, "schema", None):
            return self._fallback_suggestions(
                dataset_id, reason="Dataset schema is missing"
            )

        columns = list(
            ColumnMetadata.objects.filter(schema=dataset.schema).order_by(
                "column_index"
            )
        )

        if not columns:
            return self._fallback_suggestions(
                dataset_id, reason="No column metadata found"
            )

        fallback_visual, fallback_trend = self._heuristic_suggestions(columns)

        if not self.llm or not self.parser:
            return {
                "status": "success",
                "visualization_queries": fallback_visual,
                "trend_analyzer_queries": fallback_trend,
                "source": "heuristic",
            }

        try:
            column_summaries = [self._build_column_summary(col) for col in columns]
            prompt = self._build_prompt(dataset, column_summaries)
            response = self.llm.invoke(prompt)
            parsed: DatasetSuggestionResponse = self.parser.parse(response.content)

            visual = self._normalize_queries(parsed.visualization_queries)
            trend = self._normalize_queries(parsed.trend_analyzer_queries)

            if len(visual) < 5 or len(trend) < 5:
                visual = self._ensure_count(visual, fallback_visual)
                trend = self._ensure_count(trend, fallback_trend)

            return {
                "status": "success",
                "visualization_queries": visual[:5],
                "trend_analyzer_queries": trend[:5],
                "source": "llm",
            }

        except Exception as exc:
            logger.warning(
                "LLM suggestion generation failed for dataset %s: %s",
                dataset_id,
                str(exc),
            )
            return {
                "status": "success",
                "visualization_queries": fallback_visual,
                "trend_analyzer_queries": fallback_trend,
                "source": "heuristic",
            }

    def _build_column_summary(self, column: ColumnMetadata) -> Dict[str, Any]:
        stats = column.statistics or {}
        if isinstance(stats, dict):
            stats = self._sanitize_statistics(stats)
        else:
            stats = {}

        return {
            "name": column.column_name,
            "data_type": column.data_type,
            "semantic_role": column.semantic_role,
            "description": column.description,
            "unit": column.unit,
            "cardinality": column.cardinality,
            "statistics": stats,
        }

    def _sanitize_statistics(self, stats: Dict[str, Any]) -> Dict[str, Any]:
        sanitized = dict(stats)
        top_values = sanitized.get("top_values")
        if isinstance(top_values, dict):
            sanitized["top_values"] = dict(list(top_values.items())[:5])
        return sanitized

    def _build_prompt(
        self, dataset: Dataset, column_summaries: List[Dict[str, Any]]
    ) -> str:
        prompt = (
            "You are a data analyst. Based only on the dataset metadata provided, "
            "propose 5 visualization queries and 5 trend analyzer queries.\n\n"
            "Guidelines:\n"
            "- Use natural language that a business user might type.\n"
            "- Visualization queries should map to charts (bar, line, scatter, histogram, etc.).\n"
            "- Trend analyzer queries should focus on changes over time, growth, seasonality, "
            "comparisons, or anomalies.\n"
            "- Keep each query concise, specific, and grounded in the available columns.\n"
            "- Do not include numbering or extra commentary.\n\n"
            "- ONLY INCLUDE COLUMNS THAT ARE PRESENT IN THE METADATA. Do not hallucinate columns.\n"
            f"Dataset Title: {dataset.dataset_title or dataset.file_name}\n"
            f"Dataset Description: {dataset.description or 'N/A'}\n"
            f"Record Count: {getattr(dataset.schema, 'record_count', 0)}\n"
            "Column Metadata:\n"
            f"{json.dumps(column_summaries, indent=2, default=str)}\n\n"
            f"{self.parser.get_format_instructions()}"
        )
        return prompt

    def _normalize_queries(self, queries: List[str]) -> List[str]:
        normalized: List[str] = []
        seen = set()
        for query in queries or []:
            cleaned = " ".join(str(query).split()).strip()
            if not cleaned:
                continue
            if cleaned not in seen:
                normalized.append(cleaned)
                seen.add(cleaned)
        return normalized

    def _ensure_count(self, primary: List[str], fallback: List[str]) -> List[str]:
        combined = []
        seen = set()
        for item in (primary or []) + (fallback or []):
            if item and item not in seen:
                combined.append(item)
                seen.add(item)
            if len(combined) >= 5:
                break
        return combined

    def _heuristic_suggestions(
        self, columns: List[ColumnMetadata]
    ) -> Tuple[List[str], List[str]]:
        enriched_columns = [
            {
                "column_name": col.column_name,
                "data_type": col.data_type,
                "semantic_role": col.semantic_role,
                "description": col.description,
                "statistics": col.statistics,
            }
            for col in columns
        ]
        generic, dashboards = generate_suggestions(
            enriched_columns, max_generic=5, max_dashboard=5
        )
        return dashboards, generic

    def _fallback_suggestions(self, dataset_id: int, reason: str) -> Dict[str, Any]:
        logger.warning("Suggestion fallback for dataset %s: %s", dataset_id, reason)
        return {
            "status": "success",
            "visualization_queries": [],
            "trend_analyzer_queries": [],
            "source": "empty",
        }
