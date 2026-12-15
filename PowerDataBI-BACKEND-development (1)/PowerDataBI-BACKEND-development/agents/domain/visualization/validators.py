"""
Column validation utilities for NL4DV visualization results.

After the LLM returns a structured response we walk every column reference
(attributeMap keys, visList attributes, vlSpec encoding fields, taskMap
attributes) and verify each one against the dataset's known columns.

Strategy:
  1. Exact match           → OK
  2. Case-insensitive match → auto-correct silently (log it)
  3. Fuzzy match ≥ 0.75     → auto-correct silently (log it)
  4. No match              → mark as unrecoverable, trigger retry

auto-corrections are applied in-place on the result dict.

ErrorCategory is a str-enum so members compare equal to their string value,
making it safe to compare against the plain "category" strings that
nl4dv/__init__.py writes into its response dicts without any import there.
"""

import logging
from dataclasses import dataclass, field
from difflib import get_close_matches
from enum import Enum
from typing import Any, Dict, Generator, List

logger = logging.getLogger(__name__)

FUZZY_CUTOFF = 0.75


class ErrorCategory(str, Enum):
    """Structured error categories for LLM visualization generation failures.

    Stored as a prefix on Graph.error_message so the frontend can distinguish
    error types without a schema migration.  The str mixin means:
        ErrorCategory.PARSE_ERROR == "PARSE_ERROR"  # True
    which keeps comparisons against the plain string values that
    nl4dv/__init__.py embeds in its response dicts working without any import.

    Prefix format written to error_message:  "[PARSE_ERROR] <detail>"
    """

    PARSE_ERROR = "PARSE_ERROR"
    """LLM response was not valid JSON — json.loads failed or no {…} found."""

    SCHEMA_ERROR = "SCHEMA_ERROR"
    """JSON parsed but failed pydantic shape validation."""

    HALLUCINATED_FIELD = "HALLUCINATED_FIELD"
    """LLM referenced column names that do not exist in the dataset and
    could not be corrected by case-insensitive / fuzzy matching."""

    EMPTY_VISLIST = "EMPTY_VISLIST"
    """LLM returned valid JSON but visList is empty — no chart produced."""

    INVALID_VLSPEC = "INVALID_VLSPEC"
    """Vega-Lite spec is missing required fields (mark or encoding)."""

    LLM_CALL_ERROR = "LLM_CALL_ERROR"
    """LiteLLM raised an exception during the API call itself."""

    def prefixed(self, detail: str) -> str:
        """Return '[CATEGORY] detail' for storage in error_message."""
        return f"[{self.value}] {detail}"


@dataclass
class ValidationReport:
    ok: bool
    corrected_columns: Dict[str, str] = field(default_factory=dict)
    unrecoverable: List[str] = field(default_factory=list)


def _walk_referenced_fields(result: Dict[str, Any]) -> Generator[str, None, None]:
    """
    Yield every column name that the LLM result references, de-duplicated.
    Touches: attributeMap keys & names, visList attributes, vlSpec encoding
    fields (including nested tooltip lists), taskMap attributes.
    """
    seen = set()

    def emit(name):
        if isinstance(name, str) and name not in seen:
            seen.add(name)
            yield name

    # attributeMap
    for key, entry in (result.get("attributeMap") or {}).items():
        yield from emit(key)
        if isinstance(entry, dict):
            yield from emit(entry.get("name"))

    # visList
    for vis in result.get("visList") or []:
        for attr in vis.get("attributes") or []:
            yield from emit(attr)
        enc = (vis.get("vlSpec") or {}).get("encoding") or {}
        for ch, cfg in enc.items():
            if isinstance(cfg, dict):
                yield from emit(cfg.get("field"))
                for t in cfg.get("tooltip") or []:
                    if isinstance(t, dict):
                        yield from emit(t.get("field"))

    # taskMap
    for items in (result.get("taskMap") or {}).values():
        if isinstance(items, list):
            for item in items:
                if isinstance(item, dict):
                    for attr in item.get("attributes") or []:
                        yield from emit(attr)


def validate_and_correct_columns(
    result: Dict[str, Any], known_columns: List[str]
) -> ValidationReport:
    """
    Validate every column reference in *result* against *known_columns*.
    Returns a ValidationReport and, when corrections are possible, mutates
    *result* in-place with the corrected column names.
    """
    if not isinstance(result, dict):
        return ValidationReport(ok=False)

    known_set = set(known_columns)
    lower_map: Dict[str, str] = {c.lower(): c for c in known_columns}
    rename_map: Dict[str, str] = {}

    for name in _walk_referenced_fields(result):
        if name in known_set or name in rename_map:
            continue
        # Case-insensitive match
        if name.lower() in lower_map:
            rename_map[name] = lower_map[name.lower()]
            continue
        # Fuzzy match
        matches = get_close_matches(name, known_columns, n=1, cutoff=FUZZY_CUTOFF)
        if matches:
            rename_map[name] = matches[0]
        else:
            rename_map[name] = None  # unrecoverable sentinel

    corrected = {k: v for k, v in rename_map.items() if v is not None}
    unrecoverable = [k for k, v in rename_map.items() if v is None]

    if corrected:
        logger.info(f"[VALIDATOR] Auto-correcting columns: {corrected}")
        _apply_renames(result, corrected)

    if unrecoverable:
        logger.warning(f"[VALIDATOR] Unrecoverable column references: {unrecoverable}")

    return ValidationReport(
        ok=len(unrecoverable) == 0,
        corrected_columns=corrected,
        unrecoverable=unrecoverable,
    )


def _apply_renames(result: Dict[str, Any], rename_map: Dict[str, str]) -> None:
    """Mutate *result* in-place, replacing every hallucinated column per rename_map."""
    if not rename_map:
        return

    # --- attributeMap ---
    am = result.get("attributeMap") or {}
    for old, new in list(rename_map.items()):
        if old in am:
            am[new] = am.pop(old)
            if isinstance(am[new], dict) and "name" in am[new]:
                am[new]["name"] = new

    # --- visList ---
    for vis in result.get("visList") or []:
        if "attributes" in vis:
            vis["attributes"] = [rename_map.get(a, a) for a in vis["attributes"]]
        enc = (vis.get("vlSpec") or {}).get("encoding") or {}
        for ch, cfg in enc.items():
            if isinstance(cfg, dict):
                if cfg.get("field") in rename_map:
                    cfg["field"] = rename_map[cfg["field"]]
                for t in cfg.get("tooltip") or []:
                    if isinstance(t, dict) and t.get("field") in rename_map:
                        t["field"] = rename_map[t["field"]]

    # --- taskMap ---
    for items in (result.get("taskMap") or {}).values():
        if isinstance(items, list):
            for item in items:
                if isinstance(item, dict) and "attributes" in item:
                    item["attributes"] = [
                        rename_map.get(a, a) for a in item["attributes"]
                    ]
