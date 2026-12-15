"""
Suggestion helpers for dataset and dashboard queries.
"""

from typing import List, Dict, Any, Tuple


_NUMERIC_TYPES = {
    "numeric",
    "integer",
    "float",
    "decimal",
    "number",
    "quantitative",
}

_CATEGORICAL_TYPES = {
    "categorical",
    "text",
    "string",
    "nominal",
    "boolean",
    "ordinal",
}

_TIME_TYPES = {
    "datetime",
    "date",
    "time",
    "timestamp",
    "temporal",
}


def _classify_columns(columns: List[Dict[str, Any]]) -> Tuple[List[str], List[str], List[str]]:
    metrics = []
    dimensions = []
    time_cols = []

    for col in columns:
        name = col.get("column_name") or ""
        data_type = (col.get("data_type") or "").lower().strip()
        role = (col.get("semantic_role") or "").lower().strip()

        if role in {"time", "datetime"} or data_type in _TIME_TYPES:
            time_cols.append(name)
            continue

        if role in {"metric", "measure"} or data_type in _NUMERIC_TYPES:
            metrics.append(name)
            continue

        if role in {"dimension", "category", "identifier"} or data_type in _CATEGORICAL_TYPES:
            dimensions.append(name)
            continue

        # Default fallback: treat as dimension
        dimensions.append(name)

    return metrics, dimensions, time_cols


def _append_unique(items: List[str], value: str) -> None:
    if value and value not in items:
        items.append(value)


def generate_suggestions(
    columns: List[Dict[str, Any]],
    max_generic: int = 5,
    max_dashboard: int = 5,
) -> Tuple[List[str], List[str]]:
    metrics, dimensions, time_cols = _classify_columns(columns)

    generic: List[str] = []
    dashboards: List[str] = []

    metric = metrics[0] if metrics else None
    metric2 = metrics[1] if len(metrics) > 1 else None
    dim = dimensions[0] if dimensions else None
    dim2 = dimensions[1] if len(dimensions) > 1 else None
    time_col = time_cols[0] if time_cols else None

    # Generic query suggestions
    if metric and time_col:
        _append_unique(generic, f"Show {metric} trend over {time_col}.")
    if metric and dim:
        _append_unique(generic, f"Compare {metric} across {dim}.")
        _append_unique(generic, f"Top 5 {dim} by {metric}.")
    if metric and metric2:
        _append_unique(generic, f"Show relationship between {metric} and {metric2}.")
    if dim and time_col:
        _append_unique(generic, f"How does {dim} change over {time_col}?")
    if metric:
        _append_unique(generic, f"Distribution of {metric}.")
    if dim and not metric:
        _append_unique(generic, f"Count of records by {dim}.")

    # Dashboard idea suggestions
    if metric and time_col and dim:
        _append_unique(
            dashboards,
            f"You can create a dashboard showing {metric} over {time_col}, breakdown by {dim}, and top 5 {dim} by {metric}.",
        )
    if metric and dim:
        _append_unique(
            dashboards,
            f"You can create a dashboard with KPI for {metric}, bar chart of {metric} by {dim}, and top {dim} table.",
        )
    if metric and time_col:
        _append_unique(
            dashboards,
            f"You can create a dashboard focused on {metric} trend over {time_col} with seasonality insights.",
        )
    if metric and metric2 and dim:
        _append_unique(
            dashboards,
            f"You can create a dashboard comparing {metric} vs {metric2} by {dim}.",
        )
    if dim and time_col and not metric:
        _append_unique(
            dashboards,
            f"You can create a dashboard tracking {dim} counts over {time_col}.",
        )
    if dim and dim2 and metric:
        _append_unique(
            dashboards,
            f"You can create a dashboard analyzing {metric} by {dim} and {dim2}.",
        )

    return generic[:max_generic], dashboards[:max_dashboard]
