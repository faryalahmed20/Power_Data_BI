"""
Agent 3: Column Metadata & Semantic Agent
Generates rich semantic metadata for each column using programmatic inference and a single batched LLM call.
"""

import pandas as pd
import numpy as np
from typing import Dict, Any, List, Optional
import logging
import json
from concurrent.futures import ThreadPoolExecutor, as_completed
from langchain_core.prompts import PromptTemplate
from langchain_openai import ChatOpenAI
from langchain_core.output_parsers import PydanticOutputParser
from pydantic import BaseModel, Field
import os
from datetime import datetime

from apps.dataset.utils.llm_factory import get_llm

logger = logging.getLogger(__name__)


# ─── Pydantic models for structured LLM output ───────────────────────────────


class SingleColumnSemantics(BaseModel):
    """Semantic metadata for one column"""

    column_name: str = Field(
        description="The normalized column name (must match the input exactly)"
    )
    data_type: str = Field(
        description="Inferred data type: numeric, categorical, datetime, boolean, text"
    )
    semantic_role: str = Field(
        description="Semantic role: dimension, metric, identifier, time, category"
    )
    description: str = Field(
        description="Clear, business-friendly description of what this column represents and what insights it can provide"
    )
    unit: Optional[str] = Field(
        default=None,
        description="Detected unit (e.g., USD, kg, %) if applicable, otherwise null",
    )
    cardinality: str = Field(
        description="Cardinality level: low (<10 unique), medium (10-100), high (>100)"
    )
    suggested_visualizations: List[str] = Field(
        description="List of 2-3 suitable chart types for this column (e.g., bar, line, pie, scatter, histogram, heatmap)"
    )


class AllColumnsSemantics(BaseModel):
    """Batch response containing semantic metadata for all columns"""

    columns: List[SingleColumnSemantics] = Field(
        description="List of semantic metadata for every column in the dataset"
    )


# ─── Agent ────────────────────────────────────────────────────────────────────


class SemanticEnrichmentAgent:
    """Agent 3: Enriches columns with semantic metadata and descriptions via parallel chunked LLM calls"""

    _CHUNK_SIZE = 5  # max columns per LLM call
    _MAX_WORKERS = 5  # max concurrent LLM threads

    def __init__(self, api_key: Optional[str] = None):
        self.llm = get_llm(temperature=0.2)
        if self.llm:
            self.parser = PydanticOutputParser(pydantic_object=AllColumnsSemantics)
        else:
            logger.warning("No LLM available for semantic enrichment")

    # ── Public entry point ────────────────────────────────────────────────────

    def enrich_columns(
        self,
        columns: List[Dict[str, Any]],
        records: List[Dict[str, Any]],
    ) -> List[Dict[str, Any]]:
        """
        Enrich column definitions with semantic metadata.

        Steps:
            1. Run fast programmatic inference for every column.
            2. Make ONE batched LLM call with all column summaries.
            3. Merge LLM results into programmatic results.
            4. Fallback: if LLM fails, return programmatic-only metadata.

        Args:
            columns: Column definitions from the normalization agent.
            records:  Extracted data records (used for stats / sampling).

        Returns:
            List of enriched column metadata dicts ready for ColumnMetadata model.
        """
        logger.info(f"Enriching {len(columns)} columns with semantic metadata")

        # ── Step 1: Programmatic inference for every column ───────────────
        programmatic_results: Dict[str, Dict[str, Any]] = {}
        for col_def in columns:
            col_name = col_def["normalized_name"]
            original_label = col_def["original_label"]

            # Collect values for this column
            values = [
                rec["data"].get(col_name) for rec in records if col_name in rec["data"]
            ]

            programmatic_results[col_name] = {
                "original_label": original_label,
                "column_index": col_def["index"],
                **self._infer_metadata_programmatically(
                    col_name, original_label, values
                ),
            }

        # ── Step 2: Single batched LLM call ───────────────────────────────
        llm_results: Dict[str, Dict[str, Any]] = {}
        if self.llm and len(columns) > 0:
            llm_results = self._llm_batch_semantic_analysis(
                columns, records, programmatic_results
            )

        # ── Step 3: Merge ─────────────────────────────────────────────────
        enriched_columns = []
        for col_def in columns:
            col_name = col_def["normalized_name"]
            prog = programmatic_results[col_name]
            llm = llm_results.get(col_name, {})

            # LLM fields override programmatic where present
            merged = {**prog}
            if llm:
                merged["description"] = llm.get("description", prog["description"])
                merged["semantic_role"] = llm.get(
                    "semantic_role", prog["semantic_role"]
                )
                merged["data_type"] = llm.get("data_type", prog["data_type"])
                merged["cardinality"] = llm.get("cardinality", prog["cardinality"])
                if llm.get("unit"):
                    merged["unit"] = llm["unit"]
                merged["ai_metadata"] = {
                    **prog.get("ai_metadata", {}),
                    "suggested_visualizations": llm.get("suggested_visualizations", []),
                    "llm_enriched": True,
                }

            enriched_columns.append(
                {
                    "column_name": col_name,
                    "original_label": prog["original_label"],
                    "column_index": prog["column_index"],
                    "data_type": merged["data_type"],
                    "semantic_role": merged["semantic_role"],
                    "description": merged["description"],
                    "unit": merged.get("unit"),
                    "statistics": merged.get("statistics"),
                    "is_nullable": merged.get("is_nullable", True),
                    "cardinality": merged.get("cardinality"),
                    "ai_metadata": merged.get("ai_metadata", {}),
                }
            )

        logger.info(f"Enriched {len(enriched_columns)} columns with semantic metadata")
        return enriched_columns

    # ── Batched LLM analysis ──────────────────────────────────────────────────

    def _llm_batch_semantic_analysis(
        self,
        columns: List[Dict[str, Any]],
        records: List[Dict[str, Any]],
        programmatic_results: Dict[str, Dict[str, Any]],
    ) -> Dict[str, Dict[str, Any]]:
        """
        Split columns into chunks and process each chunk in parallel using a thread pool.
        Returns a dict mapping column_name -> LLM-derived metadata.
        """
        chunks = [
            columns[i : i + self._CHUNK_SIZE]
            for i in range(0, len(columns), self._CHUNK_SIZE)
        ]
        num_chunks = len(chunks)
        logger.info(
            f"Processing {len(columns)} columns in {num_chunks} chunk(s) with up to {self._MAX_WORKERS} parallel workers"
        )

        result: Dict[str, Dict[str, Any]] = {}
        with ThreadPoolExecutor(
            max_workers=min(self._MAX_WORKERS, num_chunks)
        ) as executor:
            futures = {
                executor.submit(
                    self._process_column_chunk, chunk, records, programmatic_results
                ): idx
                for idx, chunk in enumerate(chunks)
            }
            for future in as_completed(futures):
                chunk_idx = futures[future]
                try:
                    chunk_result = future.result()
                    result.update(chunk_result)
                    logger.info(
                        f"Chunk {chunk_idx + 1}/{num_chunks} completed ({len(chunk_result)} columns)"
                    )
                except Exception as e:
                    logger.warning(
                        f"Chunk {chunk_idx + 1}/{num_chunks} failed: {e}. Those columns will use programmatic metadata."
                    )

        logger.info(f"LLM returned metadata for {len(result)} / {len(columns)} columns")
        return result

    def _process_column_chunk(
        self,
        chunk_columns: List[Dict[str, Any]],
        records: List[Dict[str, Any]],
        programmatic_results: Dict[str, Dict[str, Any]],
    ) -> Dict[str, Dict[str, Any]]:
        """
        Build a prompt for a subset of columns and invoke the LLM once.
        Returns a dict mapping column_name -> LLM-derived metadata for this chunk.
        """
        column_summaries = []
        for col_def in chunk_columns:
            col_name = col_def["normalized_name"]
            prog = programmatic_results[col_name]

            sample_values = [
                rec["data"].get(col_name)
                for rec in records[:50]
                if col_name in rec["data"]
            ][:8]

            column_summaries.append(
                {
                    "column_name": col_name,
                    "original_label": col_def["original_label"],
                    "inferred_type": prog.get("data_type", "unknown"),
                    "sample_values": [str(v) for v in sample_values],
                    "unique_count": prog.get("statistics", {}).get("unique_count", "?"),
                    "null_count": prog.get("statistics", {}).get("null_count", 0),
                }
            )

        prompt_template = PromptTemplate(
            template="""You are a data semantics expert. You are given a summary of ALL columns in a dataset.
For EACH column, provide rich semantic metadata so business users can understand their data.

COLUMN SUMMARIES:
{column_summaries}

TOTAL RECORDS IN DATASET: {record_count}

For each column provide:
- A clear, business-friendly description (what does this column represent? what insights can it give?)
- The semantic role (dimension, metric, identifier, time, or category)
- The best-matching data type (numeric, categorical, datetime, boolean, text)
- Cardinality level (low / medium / high)
- Detected unit if applicable (USD, kg, %, etc.), otherwise null
- 2-3 suggested visualization types most suitable for this column

{format_instructions}

IMPORTANT: Return metadata for EVERY column listed above. The "column_name" in each item MUST exactly match the column_name from the input.""",
            input_variables=["column_summaries", "record_count"],
            partial_variables={
                "format_instructions": self.parser.get_format_instructions()
            },
        )

        prompt = prompt_template.format(
            column_summaries=json.dumps(column_summaries, indent=2, default=str),
            record_count=len(records),
        )

        logger.info(
            f"Sending LLM call for {len(chunk_columns)} columns: {[c['normalized_name'] for c in chunk_columns]}"
        )
        response = self.llm.invoke(prompt)
        parsed: AllColumnsSemantics = self.parser.parse(response.content)

        return {
            col_sem.column_name: {
                "data_type": col_sem.data_type,
                "semantic_role": col_sem.semantic_role,
                "description": col_sem.description,
                "unit": col_sem.unit,
                "cardinality": col_sem.cardinality,
                "suggested_visualizations": col_sem.suggested_visualizations,
            }
            for col_sem in parsed.columns
        }

    # ── Programmatic inference (unchanged logic) ──────────────────────────────

    def _infer_metadata_programmatically(
        self,
        col_name: str,
        original_label: str,
        values: List[Any],
    ) -> Dict[str, Any]:
        """Use statistical and heuristic methods to infer column metadata"""

        if not values:
            return {
                "data_type": "text",
                "semantic_role": "unknown",
                "statistics": {},
                "is_nullable": True,
                "cardinality": "unknown",
                "description": f"Column: {original_label}",
                "unit": None,
                "ai_metadata": {},
            }

        series = pd.Series(values)
        non_null_series = series.dropna()

        data_type = self._infer_data_type(non_null_series)
        statistics = self._calculate_statistics(non_null_series, data_type)
        semantic_role = self._infer_semantic_role(
            col_name, original_label, data_type, statistics
        )

        unique_count = len(non_null_series.unique())
        if unique_count < 10:
            cardinality = "low"
        elif unique_count < 100:
            cardinality = "medium"
        else:
            cardinality = "high"

        unit = self._detect_unit(original_label, non_null_series)

        return {
            "data_type": data_type,
            "semantic_role": semantic_role,
            "statistics": statistics,
            "is_nullable": len(series) > len(non_null_series),
            "cardinality": cardinality,
            "description": f"Column: {original_label}",
            "unit": unit,
            "ai_metadata": {
                "unique_values": min(unique_count, 20),
                "sample_values": non_null_series.head(5).astype(str).tolist(),
            },
        }

    def _infer_data_type(self, series: pd.Series) -> str:
        """Infer the data type of a column"""
        if len(series) == 0:
            return "text"

        try:
            pd.to_numeric(series, errors="raise")
            return "numeric"
        except (ValueError, TypeError):
            pass

        try:
            import warnings

            with warnings.catch_warnings():
                warnings.filterwarnings(
                    "ignore", category=UserWarning, message="Could not infer format"
                )
                pd.to_datetime(series, errors="raise")
            return "datetime"
        except (ValueError, TypeError):
            pass

        unique_values = set(str(v).lower() for v in series.unique())
        boolean_values = {"true", "false", "yes", "no", "1", "0", "t", "f", "y", "n"}
        if unique_values.issubset(boolean_values):
            return "boolean"

        if len(series.unique()) < len(series) * 0.5:
            return "categorical"

        return "text"

    def _calculate_statistics(
        self, series: pd.Series, data_type: str
    ) -> Dict[str, Any]:
        """Calculate relevant statistics based on data type"""
        stats = {
            "count": int(len(series)),
            "null_count": int(series.isna().sum()),
            "unique_count": int(len(series.unique())),
        }

        if data_type == "numeric":
            try:
                numeric_series = pd.to_numeric(series, errors="coerce").dropna()
            except Exception:
                numeric_series = series

            if len(numeric_series) > 0:
                stats.update(
                    {
                        "min": float(numeric_series.min()),
                        "max": float(numeric_series.max()),
                        "mean": float(numeric_series.mean()),
                        "median": float(numeric_series.median()),
                        "std": (
                            float(numeric_series.std())
                            if len(numeric_series) > 1
                            else 0
                        ),
                    }
                )

        elif data_type == "categorical":
            value_counts = series.value_counts().head(10).to_dict()
            stats["top_values"] = {str(k): int(v) for k, v in value_counts.items()}

        elif data_type == "datetime":
            try:
                dt_series = pd.to_datetime(series)
                stats.update(
                    {
                        "min_date": (
                            dt_series.min().isoformat()
                            if pd.notna(dt_series.min())
                            else None
                        ),
                        "max_date": (
                            dt_series.max().isoformat()
                            if pd.notna(dt_series.max())
                            else None
                        ),
                    }
                )
            except Exception:
                pass

        return stats

    def _infer_semantic_role(
        self,
        col_name: str,
        original_label: str,
        data_type: str,
        statistics: Dict[str, Any],
    ) -> str:
        """Infer the semantic role of a column"""
        time_keywords = ["date", "time", "year", "month", "day", "timestamp"]
        if any(
            kw in col_name.lower() or kw in original_label.lower()
            for kw in time_keywords
        ):
            return "time"

        id_keywords = ["id", "identifier", "key", "code"]
        if any(
            kw in col_name.lower() or kw in original_label.lower() for kw in id_keywords
        ):
            return "identifier"

        if data_type == "numeric":
            return "metric"

        if data_type in ["categorical", "text"]:
            return "dimension"

        return "category"

    def _detect_unit(self, label: str, series: pd.Series) -> Optional[str]:
        """Attempt to detect units from column label or values"""
        import re

        unit_patterns = {
            r"\(([^)]+)\)": lambda m: m.group(1),
            r"_([a-zA-Z]{2,4})$": lambda m: m.group(1),
        }

        for pattern, extractor in unit_patterns.items():
            match = re.search(pattern, label)
            if match:
                return extractor(match)

        if series.dtype == "object":
            sample = str(series.iloc[0]) if len(series) > 0 else ""
            if "$" in sample:
                return "USD"
            elif "€" in sample:
                return "EUR"
            elif "£" in sample:
                return "GBP"
            elif "%" in sample:
                return "%"

        return None
