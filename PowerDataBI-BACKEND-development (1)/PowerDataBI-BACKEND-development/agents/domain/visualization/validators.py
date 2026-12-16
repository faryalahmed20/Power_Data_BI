"""
Validate NL4DV field references while respecting Vega-Lite
aggregations, calculated fields and transform scope.
"""

import logging
import re
from dataclasses import dataclass, field
from difflib import get_close_matches
from enum import Enum
from typing import Any, Dict, List


logger = logging.getLogger(__name__)

FUZZY_CUTOFF = 0.75


class ErrorCategory(str, Enum):
    PARSE_ERROR = "PARSE_ERROR"
    SCHEMA_ERROR = "SCHEMA_ERROR"
    HALLUCINATED_FIELD = "HALLUCINATED_FIELD"
    EMPTY_VISLIST = "EMPTY_VISLIST"
    INVALID_VLSPEC = "INVALID_VLSPEC"
    LLM_CALL_ERROR = "LLM_CALL_ERROR"

    def prefixed(self, detail: str) -> str:
        return f"[{self.value}] {detail}"


@dataclass
class ValidationReport:
    ok: bool
    corrected_columns: Dict[str, str] = field(
        default_factory=dict
    )
    unrecoverable: List[str] = field(
        default_factory=list
    )


def _items(value):
    return value if isinstance(value, list) else []


def _objects(value):
    for obj in value if isinstance(value, list) else [value]:
        if isinstance(obj, dict):
            yield obj


def validate_and_correct_columns(
    result: Dict[str, Any],
    known_columns: List[str],
) -> ValidationReport:

    if not isinstance(result, dict):
        return ValidationReport(False)

    source = {
        c for c in known_columns
        if isinstance(c, str)
    }

    report = ValidationReport(True)
    outputs = set()

    def reject(name):
        report.ok = False

        if name not in report.unrecoverable:
            report.unrecoverable.append(name)

    def resolve(name, scope):

        if not isinstance(name, str) or name in scope:
            return name

        # Case-insensitive matching
        matches = [
            c for c in scope
            if c.casefold() == name.casefold()
        ]

        # Avoid guessing undeclared calculated measures
        if not matches and name.casefold() not in {
            "count",
            "year_month",
            "total_sales",
        }:
            matches = get_close_matches(
                name,
                sorted(scope),
                n=2,
                cutoff=FUZZY_CUTOFF,
            )

        if len(matches) != 1:
            reject(name)
            return name

        report.corrected_columns[name] = matches[0]

        return matches[0]

    def check_list(obj, key, scope):

        if isinstance(obj.get(key), list):
            obj[key] = [
                resolve(x, scope)
                for x in obj[key]
            ]

    def check_field(obj, scope):

        if "field" in obj:
            obj["field"] = resolve(
                obj["field"],
                scope,
            )

    def check_encoding(
        obj,
        scope,
        arc,
        channel,
        local,
    ):

        for item in _objects(obj):

            name = item.get("field")

            # Count aggregation support
            placeholder = (
                isinstance(name, str)
                and name in {"count", "*"}
                and name not in scope
            )

            if (
                item.get("aggregate") == "count"
                or (
                    arc
                    and channel == "theta"
                    and placeholder
                    and not item.get("aggregate")
                )
            ):
                item.pop("field", None)
                item["aggregate"] = "count"

                local.add("count")

                if placeholder:
                    local.add(name)

            else:
                check_field(item, scope)

            # Nested encoding support
            for key in (
                "tooltip",
                "condition",
                "sort",
            ):
                check_encoding(
                    item.get(key),
                    scope,
                    arc,
                    key,
                    local,
                )

    def walk(spec, inherited, local):

        scope = set(inherited)

        # Validate Vega-Lite transformations
        for t in _objects(spec.get("transform")):

            check_field(t, scope)
            check_list(t, "groupby", scope)
            check_list(t, "fold", scope)

            # Sort fields
            for sort in _objects(t.get("sort")):
                check_field(sort, scope)

            # Filter fields
            for pred in _objects(t.get("filter")):
                check_field(pred, scope)

            # Validate calculated field references
            expr = t.get("calculate")

            if isinstance(expr, str):

                for dot, bracket in re.findall(
                    r"""\bdatum(?:\.([a-zA-Z_]\w*)|\[['"]([^'"]+)['"]\])""",
                    expr,
                ):
                    if (dot or bracket) not in scope:
                        reject(dot or bracket)

            new = set()

            # Aggregation and window transformations
            for key in (
                "aggregate",
                "joinaggregate",
                "window",
            ):

                for op in _objects(t.get(key)):

                    if op.get("op") == "count":
                        op.pop("field", None)

                    else:
                        check_field(op, scope)

                    if isinstance(op.get("as"), str):
                        new.add(op["as"])

            # Aggregate transformation produces a new scope
            if "aggregate" in t:

                scope = {
                    x
                    for x in _items(t.get("groupby"))
                    if isinstance(x, str)
                }

            # Register calculated and derived fields
            if any(
                k in t
                for k in (
                    "calculate",
                    "timeUnit",
                    "bin",
                    "fold",
                    "stack",
                    "flatten",
                )
            ):

                alias = t.get("as")

                new.update(
                    x
                    for x in (
                        [alias]
                        if isinstance(alias, str)
                        else _items(alias)
                    )
                    if isinstance(x, str)
                )

            scope.update(new)
            local.update(new)

        # Detect pie and donut charts
        mark = spec.get("mark")

        arc = (
            mark.get("type")
            if isinstance(mark, dict)
            else mark
        ) == "arc"

        # Validate chart encoding
        for enc in _objects(spec.get("encoding")):

            for channel, value in enc.items():

                check_encoding(
                    value,
                    scope,
                    arc,
                    channel,
                    local,
                )

        # Support layered and combined charts
        for key in (
            "layer",
            "concat",
            "hconcat",
            "vconcat",
            "spec",
        ):

            for child in _objects(spec.get(key)):

                walk(
                    child,
                    scope,
                    local,
                )

    # Validate visualization list
    for vis in _objects(result.get("visList")):

        local = set()

        for spec in _objects(vis.get("vlSpec")):

            walk(
                spec,
                source,
                local,
            )

        check_list(
            vis,
            "attributes",
            source | local,
        )

        outputs.update(local)

    # Include valid calculated fields in metadata
    metadata = source | outputs

    # Validate attributeMap
    for am in _objects(result.get("attributeMap")):

        for old, entry in list(am.items()):

            new = resolve(
                old,
                metadata,
            )

            if isinstance(entry, dict) and "name" in entry:

                entry["name"] = resolve(
                    entry["name"],
                    metadata,
                )

            if old != new:

                if new in am:
                    reject(old)

                else:
                    am[new] = am.pop(old)

    # Validate taskMap
    for tasks in _objects(result.get("taskMap")):

        for group in tasks.values():

            for task in _objects(group):

                check_list(
                    task,
                    "attributes",
                    metadata,
                )

    # Logging
    if report.corrected_columns:

        logger.info(
            "[VALIDATOR] Corrected columns: %s",
            report.corrected_columns,
        )

    if not report.ok:

        logger.warning(
            "[VALIDATOR] Unknown fields: %s",
            report.unrecoverable,
        )

    return report