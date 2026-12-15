"""
Trend Analyzer Agent

Analyzes dataset trends and patterns to answer user questions about data.
Returns structured analysis with: general_observation, conclusion, key_metrics, key_findings
"""

import logging
from typing import Dict, Any, Optional, List, Tuple
from datetime import datetime, timedelta
from decimal import Decimal
import json

from django.db.models import Sum, Count, Avg, Min, Max, F, Q
from django.utils import timezone
from pydantic import BaseModel, Field

from apps.dataset.models import Dataset, DataSchema, ColumnMetadata, DataRecord
from apps.business.models.business import Business, BusinessMember
from apps.dataset.utils.llm_factory import get_llm
from langchain_core.messages import SystemMessage, HumanMessage
from langchain_core.output_parsers import PydanticOutputParser

logger = logging.getLogger(__name__)


# ─── Pydantic Models for Structured LLM Output ────────────────────────────────

class TrendAnalysisResponse(BaseModel):
    """Structured response from LLM for trend analysis"""
    general_observation: str = Field(
        description="High-level summary of what the data pattern shows"
    )
    conclusion: str = Field(
        description="Direct answer to the user's question"
    )
    key_metrics: Dict[str, Any] = Field(
        description="Important numbers extracted from the analysis (totals, percentages, growth rates)"
    )
    key_findings: List[str] = Field(
        description="List of bulleted insights and observations from the data"
    )
    recommendations: List[str] = Field(
        description="Actionable recommendations grounded in the data"
    )


# ─── Trend Analyzer Agent ──────────────────────────────────────────────────────

class TrendAnalyzerAgent:
    """
    Analyzes dataset trends by:
    1. Validating user permissions and dataset readiness
    2. Identifying column roles (metrics, dimensions, time)
    3. Querying aggregated statistics smartly
    4. Building LLM context with schema, stats, and samples
    5. Calling LLM for analytical insights
    6. Parsing and returning structured response
    """

    def __init__(self):
        """Initialize the agent with LLM"""
        self.llm = get_llm(temperature=0.7, streaming=False)
        if self.llm:
            self.parser = PydanticOutputParser(pydantic_object=TrendAnalysisResponse)
        else:
            logger.warning("No LLM available for trend analysis")

    def analyze(
        self,
        dataset_id: int,
        business_id: int,
        user_id: int,
        user_question: str,
        optional_params: Optional[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Main entry point for trend analysis.

        Args:
            dataset_id: ID of the dataset to analyze
            business_id: ID of the business (for access control)
            user_id: ID of the user requesting analysis
            user_question: Natural language question about the data
            optional_params: Dict containing:
                - date_range: (start_date, end_date) tuple
                - sample_size: Number of sample rows (default 20)
                - num_top_values: Number of top values to include (default 5)

        Returns:
            Dict with structure:
            {
                "status": "success" | "error",
                "data": {
                    "general_observation": str,
                    "conclusion": str,
                    "key_metrics": dict,
                    "key_findings": list,
                    "metadata": dict
                },
                "error_message": str (optional)
            }
        """
        optional_params = optional_params or {}
        
        try:
            # ─── PHASE 1: Validation & Security ───────────────────────────────
            logger.info(f"[USER: {user_id}] [TREND-ANALYZE] Starting trend analysis for dataset {dataset_id}")
            
            validation_result = self._validate_and_load_dataset(
                dataset_id=dataset_id,
                business_id=business_id,
                user_id=user_id
            )
            
            if validation_result["status"] == "error":
                return validation_result
            
            dataset = validation_result["dataset"]
            logger.info(f"[USER: {user_id}] [TREND-ANALYZE] Dataset validated: {dataset.file_name}")

            # ─── PHASE 2: Identify Column Roles ───────────────────────────────
            logger.info(f"[USER: {user_id}] [TREND-ANALYZE] Identifying column roles")
            
            column_roles = self._identify_column_roles(dataset_id)
            
            if column_roles["status"] == "error":
                return column_roles
            
            metrics = column_roles["metrics"]
            dimensions = column_roles["dimensions"]
            time_col = column_roles["time_col"]
            
            logger.info(f"[USER: {user_id}] [TREND-ANALYZE] Found {len(metrics)} metrics, {len(dimensions)} dimensions, time: {time_col}")

            # ─── PHASE 3: Query Aggregations ──────────────────────────────────
            logger.info(f"[USER: {user_id}] [TREND-ANALYZE] Querying aggregations")
            
            aggregations = self._query_aggregations(
                dataset_id=dataset_id,
                metrics=metrics,
                dimensions=dimensions,
                time_col=time_col,
                optional_params=optional_params
            )
            
            logger.info(f"[USER: {user_id}] [TREND-ANALYZE] Aggregations completed")

            # ─── PHASE 4: Calculate Growth Rates ───────────────────────────────
            logger.info(f"[USER: {user_id}] [TREND-ANALYZE] Calculating growth rates")
            
            growth_rates = self._calculate_growth_rates(
                aggregations.get("monthly_trend", {})
            )
            aggregations["growth_rates"] = growth_rates
            
            logger.info(f"[USER: {user_id}] [TREND-ANALYZE] Growth rates calculated")

            # ─── PHASE 5: Build LLM Context ───────────────────────────────────
            logger.info(f"[USER: {user_id}] [TREND-ANALYZE] Building LLM context")
            
            context = self._build_llm_context(
                dataset=dataset,
                metrics=metrics,
                dimensions=dimensions,
                time_col=time_col,
                aggregations=aggregations,
                user_question=user_question,
                context_mode="full"
            )

            # ─── PHASE 6: Call LLM ────────────────────────────────────────────
            logger.info(f"[USER: {user_id}] [TREND-ANALYZE] Calling LLM for analysis")
            
            if not self.llm:
                return {
                    "status": "error",
                    "error_message": "LLM is not available for analysis"
                }
            
            llm_response = self._call_llm(context)
            
            if llm_response["status"] == "error":
                error_message = llm_response.get("error_message", "")
                if "524" in error_message:
                    logger.warning(
                        f"[USER: {user_id}] [TREND-ANALYZE] LLM timeout detected. Retrying with compact context."
                    )
                    compact_context = self._build_llm_context(
                        dataset=dataset,
                        metrics=metrics,
                        dimensions=dimensions,
                        time_col=time_col,
                        aggregations=aggregations,
                        user_question=user_question,
                        context_mode="compact"
                    )
                    llm_response = self._call_llm(compact_context)
                    if llm_response["status"] == "error":
                        return llm_response
                else:
                    return llm_response
            
            logger.info(f"[USER: {user_id}] [TREND-ANALYZE] LLM response received")

            # ─── PHASE 7: Parse LLM Response ──────────────────────────────────
            logger.info(f"[USER: {user_id}] [TREND-ANALYZE] Parsing LLM response")
            
            parsed_response = self._parse_llm_response(llm_response["content"])
            
            if parsed_response["status"] == "error":
                return parsed_response
            
            logger.info(f"[USER: {user_id}] [TREND-ANALYZE] Response parsed successfully")

            # ─── PHASE 8: Return Structured Response ───────────────────────────
            logger.info(f"[USER: {user_id}] [TREND-ANALYZE] Assembling final response")
            
            final_response = {
                "status": "success",
                "data": {
                    "general_observation": parsed_response["general_observation"],
                    "conclusion": parsed_response["conclusion"],
                    "key_metrics": parsed_response["key_metrics"],
                    "key_findings": parsed_response["key_findings"],
                    "recommendations": parsed_response["recommendations"],
                    "metadata": {
                        "dataset_id": dataset.id,
                        "dataset_name": dataset.dataset_title or dataset.file_name,
                        "analysis_date": datetime.now().isoformat(),
                        "period_analyzed": f"{optional_params.get('date_range', ['All time', 'Latest'])[0]} to {optional_params.get('date_range', ['All time', 'Latest'])[1]}",
                        "records_analyzed": aggregations.get("overall_statistics", {}).get("record_count", 0),
                        "context_provided_to_llm": {
                            "columns_count": len(metrics) + len(dimensions) + (1 if time_col else 0),
                            "sample_rows_count": optional_params.get("sample_size", 20),
                            "aggregation_levels": ["overall", "by_dimension", "by_month_and_dimension"],
                            "total_tokens_used": 0  # LangChain handles this
                        }
                    }
                }
            }
            
            logger.info(f"[USER: {user_id}] [TREND-ANALYZE] Analysis completed successfully")
            return final_response

        except Exception as e:
            logger.exception(f"[USER: {user_id}] [TREND-ANALYZE] Exception occurred: {str(e)}")
            return {
                "status": "error",
                "error_message": f"Trend analysis failed: {str(e)}"
            }

    # ─── PHASE 1: Validation & Security ───────────────────────────────────────

    def _validate_and_load_dataset(
        self,
        dataset_id: int,
        business_id: int,
        user_id: int
    ) -> Dict[str, Any]:
        """
        Validate user access and dataset readiness.
        
        Checks:
        1. User is authenticated
        2. User belongs to the business
        3. Dataset exists and belongs to business
        4. Dataset ingestion is complete
        5. Dataset has schema and column metadata
        """
        try:
            # Check: Dataset exists
            try:
                dataset = Dataset.objects.get(pk=dataset_id, business_id=business_id)
            except Dataset.DoesNotExist:
                logger.error(f"[USER: {user_id}] Dataset {dataset_id} not found in business {business_id}")
                return {
                    "status": "error",
                    "error_message": "Dataset not found or does not belong to this business"
                }

            # Check: User belongs to business
            is_member = BusinessMember.objects.filter(
                business_id=business_id,
                member_id=user_id,
                is_active=True
            ).exists()
            
            if not is_member:
                logger.error(f"[USER: {user_id}] User is not a member of business {business_id}")
                return {
                    "status": "error",
                    "error_message": "You do not have access to this business"
                }

            # Check: Ingestion is complete
            if dataset.ingestion_status != "completed":
                logger.error(f"[USER: {user_id}] Dataset {dataset_id} ingestion not complete: {dataset.ingestion_status}")
                return {
                    "status": "error",
                    "error_message": f"Dataset ingestion is {dataset.ingestion_status}. Please wait for ingestion to complete."
                }

            # Check: Schema exists
            if not hasattr(dataset, "schema"):
                logger.error(f"[USER: {user_id}] Dataset {dataset_id} has no schema")
                return {
                    "status": "error",
                    "error_message": "Dataset schema is not available"
                }

            return {
                "status": "success",
                "dataset": dataset
            }

        except Exception as e:
            logger.exception(f"[USER: {user_id}] Validation failed: {str(e)}")
            return {
                "status": "error",
                "error_message": f"Validation failed: {str(e)}"
            }

    # ─── PHASE 2: Identify Column Roles ──────────────────────────────────────

    def _identify_column_roles(self, dataset_id: int) -> Dict[str, Any]:
        """
        Query ColumnMetadata to identify metrics, dimensions, and time columns.
        
        Returns:
        {
            "status": "success" | "error",
            "metrics": [column_name, ...],
            "dimensions": [column_name, ...],
            "time_col": column_name | None
        }
        """
        try:
            column_metadata = ColumnMetadata.objects.filter(
                schema__dataset_id=dataset_id
            ).values("column_name", "semantic_role")

            metrics = []
            dimensions = []
            time_col = None

            for col in column_metadata:
                col_name = col["column_name"]
                role = (col.get("semantic_role") or "").strip().lower()

                if role == "metric":
                    metrics.append(col_name)
                elif role in ["dimension", "category"]:
                    dimensions.append(col_name)
                elif role == "time":
                    time_col = col_name

            if not metrics:
                logger.error(f"No metric columns found in dataset {dataset_id}")
                return {
                    "status": "error",
                    "error_message": "Dataset has no numeric columns to analyze"
                }

            return {
                "status": "success",
                "metrics": metrics,
                "dimensions": dimensions,
                "time_col": time_col
            }

        except Exception as e:
            logger.exception(f"Failed to identify column roles: {str(e)}")
            return {
                "status": "error",
                "error_message": f"Failed to identify column roles: {str(e)}"
            }

    # ─── PHASE 3: Query Aggregations ──────────────────────────────────────────

    def _query_aggregations(
        self,
        dataset_id: int,
        metrics: List[str],
        dimensions: List[str],
        time_col: Optional[str],
        optional_params: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Query database for aggregations intelligently.
        
        Queries:
        1. Overall statistics (SUM, AVG, MIN, MAX, COUNT)
        2. By each dimension (GROUP BY)
        3. Monthly trend by each dimension
        4. Top-N values per dimension
        5. Sample rows
        """
        aggregations = {}
        
        date_range = optional_params.get("date_range")
        sample_size = optional_params.get("sample_size", 20)
        num_top_values = optional_params.get("num_top_values", 5)
        
        # Build query filter
        data_query = DataRecord.objects.filter(dataset_id=dataset_id)
        
        if date_range and time_col:
            start_date, end_date = date_range
            data_query = data_query.filter(
                data__contains=time_col  # Basic check that column exists
            )
            # Note: More sophisticated date filtering would require JSONField queries specific to your DB

        try:
            # ─── Query 1: Overall Statistics ─────────────────────────────────
            overall_stats = {}
            record_count = data_query.count()
            
            overall_stats["record_count"] = record_count
            
            # For each metric, calculate SUM, AVG, MIN, MAX
            # Note: JSONField aggregation varies by database; here we use Python aggregation
            records = list(data_query.values("data"))
            
            if records:
                for metric in metrics:
                    values = [
                        float(rec["data"].get(metric, 0)) 
                        for rec in records 
                        if rec["data"].get(metric) is not None and isinstance(rec["data"].get(metric), (int, float))
                    ]
                    
                    if values:
                        overall_stats[f"total_{metric}"] = sum(values)
                        overall_stats[f"avg_{metric}"] = sum(values) / len(values)
                        overall_stats[f"min_{metric}"] = min(values)
                        overall_stats[f"max_{metric}"] = max(values)
            
            aggregations["overall_statistics"] = overall_stats
            logger.info(f"Overall statistics computed: {len(overall_stats)} fields")

            # ─── Query 2: By Each Dimension ──────────────────────────────────
            for dimension in dimensions:
                dimension_agg = {}
                
                # Group by dimension value
                dim_groups = {}
                for rec in records:
                    dim_value = rec["data"].get(dimension, "Unknown")
                    
                    if dim_value not in dim_groups:
                        dim_groups[dim_value] = []
                    dim_groups[dim_value].append(rec["data"])
                
                # Aggregate per dimension value
                for dim_value, records_for_value in dim_groups.items():
                    metric_sum = {}
                    for metric in metrics:
                        values = [
                            float(r.get(metric, 0))
                            for r in records_for_value
                            if r.get(metric) is not None
                        ]
                        metric_sum[metric] = sum(values)
                    
                    dimension_agg[str(dim_value)] = {
                        "count": len(records_for_value),
                        "metrics": metric_sum,
                        "percentage": (len(records_for_value) / record_count * 100) if record_count > 0 else 0
                    }
                
                aggregations[f"by_{dimension}"] = dimension_agg
                logger.info(f"Dimension aggregation for {dimension}: {len(dimension_agg)} unique values")

            # ─── Query 3: Monthly Trend by Dimension ────────────────────────
            if time_col:
                monthly_agg = {}
                
                for rec in records:
                    date_value = rec["data"].get(time_col)
                    if not date_value:
                        continue
                    
                    # Extract month (YY-MM format)
                    if isinstance(date_value, str):
                        month_key = date_value[:7]  # "2025-12"
                    else:
                        continue
                    
                    if month_key not in monthly_agg:
                        monthly_agg[month_key] = {}
                    
                    # For each dimension and metric, aggregate
                    for dimension in dimensions:
                        dim_value = str(rec["data"].get(dimension, "Unknown"))
                        
                        if dim_value not in monthly_agg[month_key]:
                            monthly_agg[month_key][dim_value] = {}
                        
                        for metric in metrics:
                            metric_value = rec["data"].get(metric, 0)
                            if isinstance(metric_value, (int, float)):
                                if metric not in monthly_agg[month_key][dim_value]:
                                    monthly_agg[month_key][dim_value][metric] = 0
                                monthly_agg[month_key][dim_value][metric] += metric_value
                
                aggregations["monthly_trend"] = monthly_agg
                logger.info(f"Monthly trend computed: {len(monthly_agg)} months")

            # ─── Query 4: Top-N Per Dimension ───────────────────────────────
            for dimension in dimensions:
                if f"by_{dimension}" in aggregations:
                    all_values = aggregations[f"by_{dimension}"]
                    # Sort by first metric's sum
                    if metrics and all_values:
                        sorted_values = sorted(
                            all_values.items(),
                            key=lambda x: sum(x[1].get("metrics", {}).values()) if x[1].get("metrics") else 0,
                            reverse=True
                        )
                        top_n = sorted_values[:num_top_values]
                        aggregations[f"top_{dimension}"] = [
                            {
                                "value": k,
                                "metrics": v.get("metrics", {}),
                                "count": v.get("count", 0)
                            }
                            for k, v in top_n
                        ]

            # ─── Query 5: Sample Rows ───────────────────────────────────────
            sample_records = list(data_query[:sample_size].values("data"))
            aggregations["sample_rows"] = [rec["data"] for rec in sample_records]
            logger.info(f"Sample rows: {len(aggregations['sample_rows'])} rows")

            return aggregations

        except Exception as e:
            logger.exception(f"Error querying aggregations: {str(e)}")
            return {
                "overall_statistics": {},
                "sample_rows": []
            }

    # ─── PHASE 4: Calculate Growth Rates ─────────────────────────────────────

    def _calculate_growth_rates(self, monthly_trend: Dict[str, Any]) -> Dict[str, Any]:
        """
        Calculate month-over-month growth rates from monthly trend data.
        
        Returns: {
            "dimension_value": {
                "month1_to_month2": "20.0%",
                "overall_trend": "growing" | "declining" | "mixed" | "volatile"
            }
        }
        """
        growth_rates = {}
        
        if not monthly_trend:
            return growth_rates
        
        # Sort months chronologically
        sorted_months = sorted(monthly_trend.keys())
        
        if len(sorted_months) < 2:
            return growth_rates
        
        # Get all unique dimension values
        all_dimensions = set()
        for month_data in monthly_trend.values():
            all_dimensions.update(month_data.keys())
        
        # Calculate growth for each dimension value
        for dim_value in all_dimensions:
            growth_info = {}
            trend_values = []
            
            # Get values for this dimension across months
            for i, month in enumerate(sorted_months):
                if dim_value in monthly_trend[month]:
                    # Get first metric's value (assuming single metric for growth calc)
                    metrics_dict = monthly_trend[month][dim_value]
                    metric_value = list(metrics_dict.values())[0] if metrics_dict else 0
                    trend_values.append((month, metric_value))
            
            # Calculate growth between consecutive months
            for i in range(len(trend_values) - 1):
                month1, val1 = trend_values[i]
                month2, val2 = trend_values[i + 1]
                
                if val1 == 0:
                    growth_pct = "N/A" if val2 == 0 else "∞"
                else:
                    growth_pct = ((val2 - val1) / val1) * 100
                    growth_pct = f"{growth_pct:.1f}%"
                
                period_key = f"{month1}_to_{month2}"
                growth_info[period_key] = growth_pct
            
            # Determine overall trend
            if trend_values:
                overall_trend = "stable"
                if len(trend_values) > 1:
                    first_val = trend_values[0][1]
                    last_val = trend_values[-1][1]
                    
                    if first_val == 0:
                        overall_trend = "new"
                    elif last_val > first_val:
                        overall_trend = "growing"
                    elif last_val < first_val:
                        overall_trend = "declining"
                    else:
                        overall_trend = "stable"
                
                growth_info["overall_trend"] = overall_trend
            
            growth_rates[dim_value] = growth_info
        
        return growth_rates

    # ─── PHASE 5: Build LLM Context ──────────────────────────────────────────

    def _build_llm_context(
        self,
        dataset: Dataset,
        metrics: List[str],
        dimensions: List[str],
        time_col: Optional[str],
        aggregations: Dict[str, Any],
        user_question: str,
        context_mode: str = "full"
    ) -> Dict[str, str]:
        """
        Build comprehensive context for LLM analysis.
        
        Returns:
        {
            "system_prompt": str,
            "user_message": str
        }
        """
        
        system_prompt = """You are a professional data analyst specializing in business trends and insights.
    Your task is to analyze the provided dataset context and answer the user's question based ONLY on the data provided.

    You MUST structure your response with exactly these five sections:

    1. **General Observation**: A detailed overview of the overall pattern (4-6 sentences)
    2. **Conclusion**: Direct answer to the user's question with a short explanation (3-5 sentences)
    3. **Key Metrics**: List 8-12 important numbers with labels, including totals, averages, ratios, and percentage changes
    4. **Key Findings**: 6-10 bulleted insights; include at least 2 quantified comparisons
    5. **Recommendations**: 3-6 actionable bullet points grounded in the data

    Additional requirements:
    - When comparing periods or categories, show the calculation in plain text (e.g., 15/8 = 1.875, 46.7% decline).
    - Prefer concrete numbers and ratios over vague statements.
    - If a metric is missing, explain it is not available from the provided data.

    Base all analysis ONLY on the provided aggregated data. Do not speculate beyond what the data shows."""

        # Build user message with context
        dataset_info = f"""Dataset: "{dataset.dataset_title or dataset.file_name}"
Total Records: {aggregations.get('overall_statistics', {}).get('record_count', 0)}
Columns: {len(metrics) + len(dimensions) + (1 if time_col else 0)} total
  - Metrics (numeric): {', '.join(metrics)}
  - Dimensions (categorical): {', '.join(dimensions)}
  - Time Column: {time_col or 'None'}

=== OVERALL STATISTICS ===
"""
        
        for key, value in aggregations.get("overall_statistics", {}).items():
            if isinstance(value, (int, float)):
                dataset_info += f"{key}: {value:,.2f}\n"
            else:
                dataset_info += f"{key}: {value}\n"

        # Add dimension aggregations
        max_dimensions = 5 if context_mode == "compact" else 10
        for dimension in dimensions[:max_dimensions]:
            agg_key = f"by_{dimension}"
            if agg_key in aggregations:
                dataset_info += f"\n=== BY {dimension.upper()} ===\n"
                max_dim_values = 5 if context_mode == "compact" else 10
                for dim_value, dim_data in list(aggregations[agg_key].items())[:max_dim_values]:
                    dataset_info += f"{dim_value}: Count={dim_data.get('count', 0)}, "
                    metrics_str = ", ".join([f"{m}={v:,.0f}" for m, v in dim_data.get('metrics', {}).items()])
                    dataset_info += f"{metrics_str}\n"

        # Add monthly trend if available
        if "monthly_trend" in aggregations and context_mode != "compact":
            dataset_info += f"\n=== MONTHLY TRENDS ===\n"
            for month in sorted(aggregations["monthly_trend"].keys())[-6:]:  # Last 6 months
                dataset_info += f"Month {month}:\n"
                for dim_val in list(aggregations["monthly_trend"][month].keys())[:5]:  # Top 5 dimensions
                    dataset_info += f"  {dim_val}: {aggregations['monthly_trend'][month][dim_val]}\n"

        # Add growth rates
        if "growth_rates" in aggregations:
            dataset_info += f"\n=== GROWTH RATES ===\n"
            max_growth_items = 5 if context_mode == "compact" else 10
            for dim_val in list(aggregations["growth_rates"].keys())[:max_growth_items]:
                dataset_info += f"{dim_val}: {aggregations['growth_rates'][dim_val]}\n"

        # Add sample rows
        if aggregations.get("sample_rows") and context_mode != "compact":
            dataset_info += f"\n=== SAMPLE RECORDS ===\n"
            for i, row in enumerate(aggregations["sample_rows"][:3]):
                dataset_info += f"Record {i+1}: {json.dumps(self._truncate_row(row), default=str)}\n"

        # Add user question
        user_message = dataset_info + f"\n=== USER QUESTION ===\n{user_question}"

        return {
            "system_prompt": system_prompt,
            "user_message": user_message
        }

    def _truncate_row(self, row: Dict[str, Any], max_len: int = 120) -> Dict[str, Any]:
        """Limit long string values in sample rows to keep prompts small."""
        truncated = {}
        for key, value in row.items():
            if isinstance(value, str) and len(value) > max_len:
                truncated[key] = value[:max_len] + "..."
            else:
                truncated[key] = value
        return truncated

    # ─── PHASE 6: Call LLM ────────────────────────────────────────────────────

    def _call_llm(self, context: Dict[str, str]) -> Dict[str, Any]:
        """
        Call LLM with the structured context.
        
        Returns:
        {
            "status": "success" | "error",
            "content": str (LLM response text)
        }
        """
        try:
            messages = [
                SystemMessage(content=context["system_prompt"]),
                HumanMessage(content=context["user_message"]),
            ]
            response = self.llm.invoke(messages)
            
            return {
                "status": "success",
                "content": response.content
            }
        
        except Exception as e:
            logger.exception(f"LLM call failed: {str(e)}")
            return {
                "status": "error",
                "error_message": f"LLM call failed: {str(e)}"
            }

    # ─── PHASE 7: Parse LLM Response ──────────────────────────────────────────

    def _parse_llm_response(self, raw_response: str) -> Dict[str, Any]:
        """
        Parse LLM response text into structured fields.
        
        Looks for sections marked by headers:
        - General Observation:
        - Conclusion:
        - Key Metrics:
        - Key Findings:
        
        Returns:
        {
            "status": "success" | "error",
            "general_observation": str,
            "conclusion": str,
            "key_metrics": dict,
            "key_findings": list
        }
        """
        try:
            result = {
                "general_observation": "",
                "conclusion": "",
                "key_metrics": {},
                "key_findings": [],
                "recommendations": []
            }
            
            sections = {
                "General Observation": "general_observation",
                "Conclusion": "conclusion",
                "Key Metrics": "key_metrics",
                "Key Findings": "key_findings",
                "Recommendations": "recommendations"
            }
            
            current_section = None
            current_content = []
            
            for line in raw_response.split("\n"):
                # Check if this line starts a new section
                found_section = False
                for section_marker, field_name in sections.items():
                    if section_marker in line and (":" in line or "**" in line):
                        # Save previous section
                        if current_section:
                            content_text = "\n".join(current_content).strip()
                            
                            if current_section == "key_metrics":
                                # Try to parse as dict-like structure
                                result[current_section] = self._parse_metrics(content_text)
                            elif current_section in ["key_findings", "recommendations"]:
                                # Parse as bullet points
                                result[current_section] = self._parse_findings(content_text)
                            else:
                                result[current_section] = content_text
                        
                        # Start new section
                        current_section = field_name
                        current_content = []
                        found_section = True
                        break
                
                if not found_section and current_section:
                    current_content.append(line)
            
            # Save last section
            if current_section:
                content_text = "\n".join(current_content).strip()
                if current_section == "key_metrics":
                    result[current_section] = self._parse_metrics(content_text)
                elif current_section in ["key_findings", "recommendations"]:
                    result[current_section] = self._parse_findings(content_text)
                else:
                    result[current_section] = content_text
            
            # Validate all fields are present
            if not all(result.values()):
                logger.warning(f"Some fields missing in parsed response: {result.keys()}")
            
            return {
                "status": "success",
                **result
            }
        
        except Exception as e:
            logger.exception(f"Failed to parse LLM response: {str(e)}")
            return {
                "status": "error",
                "error_message": f"Failed to parse LLM response: {str(e)}"
            }

    def _parse_metrics(self, metrics_text: str) -> Dict[str, Any]:
        """Parse key metrics section into a dictionary"""
        metrics_dict = {}
        for line in metrics_text.split("\n"):
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            if ":" in line:
                key, value = line.split(":", 1)
                metrics_dict[key.strip()] = value.strip()
            elif "-" in line:
                parts = line.lstrip("-•*").split(":", 1)
                if len(parts) == 2:
                    metrics_dict[parts[0].strip()] = parts[1].strip()
        return metrics_dict

    def _parse_findings(self, findings_text: str) -> List[str]:
        """Parse key findings section into a list of findings"""
        findings = []
        for line in findings_text.split("\n"):
            line = line.strip()
            if line and line[0] in "-•*":
                findings.append(line.lstrip("-•* "))
            elif line and not line.startswith("#") and len(line) > 10:
                findings.append(line)
        return findings
