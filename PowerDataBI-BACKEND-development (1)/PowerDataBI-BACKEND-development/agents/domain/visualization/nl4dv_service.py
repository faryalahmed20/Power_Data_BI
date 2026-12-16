"""
NL4DV Service - Core business logic for natural language to visualization generation.
"""

import logging
import sys
import os
from typing import Dict, Any, List, Optional, Tuple

# Add NL4DV to path
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "..", "nl4dv"))

from nl4dv import NL4DV
from agents.domain.visualization.data_adapter import DataAdapter
from agents.domain.visualization.validators import validate_and_correct_columns, ErrorCategory
from agents.agents_config.config import get_nl4dv_lm_config

NL4DV_MAX_RETRIES = int(os.environ.get("NL4DV_MAX_RETRIES", "1"))

# Static Vega-Lite config block derived from the "vibrant" theme in lm_designgenie.py.
# Applied deterministically after the single structural LLM call — no second design pass needed.
VIBRANT_THEME_CONFIG = {
    "background": "#fef9f3",
    "font": "Poppins, Montserrat, system-ui, sans-serif",
    "title": {
        "fontSize": 24,
        "fontWeight": 700,
        "color": "#2d3436",
        "anchor": "middle",
        "align": "center",
    },
    "axis": {
        "labelFontSize": 12,
        "labelFontWeight": 500,
        "labelColor": "#636e72",
        "titleFontSize": 14,
        "titleFontWeight": 600,
        "titleColor": "#2d3436",
        "gridColor": "#dfe6e9",
        "gridOpacity": 0.8,
        "gridWidth": 1.5,
        "gridDash": [4, 4],
        "domain": False,
        "ticks": True,
        "tickColor": "#b2bec3",
        "tickSize": 5,
        "tickWidth": 2,
        "labelPadding": 10,
    },
    "legend": {
        "orient": "right",
        "direction": "vertical",
        "fillColor": "#ffffff",
        "strokeColor": "#dfe6e9",
        "padding": 15,
        "cornerRadius": 12,
        "symbolSize": 120,
        "titleFontSize": 13,
        "titleFontWeight": 600,
        "titleColor": "#2d3436",
        "labelFontSize": 12,
        "labelColor": "#636e72",
    },
    "bar": {
        "cornerRadiusTopLeft": 8,
        "cornerRadiusTopRight": 8,
        "stroke": "#ffffff",
        "strokeWidth": 2,
        "binSpacing": 3,
    },
    "line": {
        "strokeWidth": 4,
        "point": True,
        "interpolate": "monotone",
    },
    "point": {
        "size": 120,
        "opacity": 1,
        "strokeWidth": 3,
        "stroke": "#ffffff",
        "filled": True,
    },
    "area": {
        "fillOpacity": 0.8,
        "strokeWidth": 3,
        "interpolate": "monotone",
    },
    "arc": {
        "stroke": "#ffffff",
        "strokeWidth": 2,
    },
    "view": {
        "stroke": "#dfe6e9",
    },
    "range": {
        "category": ["#ff6b6b", "#4ecdc4", "#ffe66d", "#a8e6cf", "#ff8b94", "#c7ceea"],
    },
}

logger = logging.getLogger(__name__)


class NL4DVService:
    """Service for generating visualizations using NL4DV"""

    def __init__(self, processing_mode: str = "language-model"):
        """
        Initialize NL4DV service.

        Args:
            processing_mode: 'semantic-parsing' or 'language-model'
        """
        self.processing_mode = processing_mode
        self.nl4dv_instance = None

    def initialize_nl4dv(
        self,
        data_value: List[Dict[str, Any]],
        alias_value: Optional[Dict[str, List[str]]] = None,
        attribute_datatype: Optional[Dict[str, str]] = None,
    ) -> bool:
        """
        Initialize NL4DV instance with data.

        Args:
            data_value: List of data records (JSON format)
            alias_value: Optional column alias mapping
            attribute_datatype: Optional explicit datatype mapping

        Returns:
            bool: True if initialization successful
        """
        try:
            logger.info(
                f"[NL4DV-SERVICE] Initializing NL4DV with {len(data_value)} records"
            )

            # Get LLM configuration
            lm_config = (
                get_nl4dv_lm_config()
                if self.processing_mode == "language-model"
                else {}
            )

            logger.debug(
                f"[NL4DV-SERVICE] LLM Config: model={lm_config.get('model', 'N/A')}"
            )
            
                        # Make record keys match attribute_datatype keys
            import re

            if attribute_datatype and data_value:
                key_map = {}
                for k in data_value[0].keys():
                    nk = re.sub(r"[^a-z0-9]+", "_", str(k).lower()).strip("_")
                    if k not in attribute_datatype and nk in attribute_datatype:
                        key_map[k] = nk
                logger.info(f"[NL4DV-SERVICE] Key rename map: {key_map}")
                if key_map:
                    data_value = [
                        {key_map.get(k, k): v for k, v in rec.items()}
                        for rec in data_value
                    ]

            _rk = list(data_value[0].keys()) if data_value else []
            _dk = list((attribute_datatype or {}).keys())
            logger.info(f"[NL4DV-DEBUG] record keys: {_rk}")
            logger.info(f"[NL4DV-DEBUG] datatype keys: {_dk}")
            logger.info(f"[NL4DV-DEBUG] missing in records: {[k for k in _dk if k not in _rk]}")

                        # Drop summary/total rows that have no campaign_name
            if data_value and "campaign_name" in (attribute_datatype or {}):
                data_value = [
                    r for r in data_value if r.get("campaign_name") not in (None, "")
                ]
                            # Normalize records before NL4DV initialization
            if data_value:
                all_columns = list(dict.fromkeys(
                    key
                    for row in data_value
                    for key in row.keys()
                ))

                data_value = [
                    {
                        key: row.get(key, None)
                        for key in all_columns
                    }
                    for row in data_value
                ]

                if attribute_datatype:
                    attribute_datatype = {
                        key: value
                        for key, value in attribute_datatype.items()
                        if key in all_columns
                    }

                if isinstance(alias_value, dict):
                    alias_value = {
                        key: value
                        for key, value in alias_value.items()
                        if key in all_columns
                    }

                logger.info(
                    f"Normalized {len(data_value)} records "
                    f"with {len(all_columns)} columns"
                )
            # Initialize NL4DV
            self.nl4dv_instance = NL4DV(
                data_value=data_value,
                alias_value=alias_value,
                attribute_datatype=attribute_datatype,
                processing_mode=self.processing_mode,
                lm_config=lm_config if self.processing_mode == "language-model" else {},
                verbose=True,
                debug=False,
            )

                        # NL4DV language-model mode reads a CSV sample from data_url
            import tempfile
            import pandas as pd

            _tmp = tempfile.NamedTemporaryFile(
                delete=False, suffix=".csv", mode="w", encoding="utf-8", newline=""
            )
            pd.DataFrame(data_value).to_csv(_tmp.name, index=False)
            _tmp.close()
            self.nl4dv_instance.data_url = _tmp.name.replace("\\", "/")

            
            logger.info("[NL4DV-SERVICE] NL4DV initialized successfully")
            return True

        except Exception as e:
            logger.error(
                f"[NL4DV-SERVICE] Failed to initialize NL4DV: {str(e)}", exc_info=True
            )
            return False

    def generate_visualization(
        self,
        query: str,
        dialog: bool = False,
        dialog_id: Optional[str] = None,
        query_id: Optional[str] = None,
        known_columns: Optional[List[str]] = None,
    ) -> Tuple[bool, Optional[Dict[str, Any]], Optional[str]]:
        """
        Generate visualization from natural language query.

        Args:
            query: Natural language query
            dialog: Whether this is a follow-up query
            dialog_id: Dialog session ID
            query_id: Query ID within dialog
            known_columns: List of valid column names for field validation

        Returns:
            Tuple of (success, result_dict, error_message)
        """
        if not self.nl4dv_instance:
            return False, None, "NL4DV not initialized"

        try:
            logger.info(f"[NL4DV-SERVICE] Processing query: '{query[:100]}...'")

            # Analyze query — first attempt
            result = self.nl4dv_instance.analyze_query(
                query=query,
                dialog=dialog,
                dialog_id=dialog_id,
                query_id=query_id,
                debug=True,
                verbose=True,
            )

            if not result:
                return False, None, "NL4DV returned empty result"

            # --- Field validation + retry loop ---
            if known_columns:
                retries_left = NL4DV_MAX_RETRIES

                # Handle parse/schema errors from the LLM call
                error_category = result.get("category") if isinstance(result, dict) else None
                if error_category in (ErrorCategory.PARSE_ERROR, ErrorCategory.SCHEMA_ERROR):
                    if retries_left > 0:
                        retries_left -= 1
                        feedback = (
                            f"Your previous response could not be parsed ({result.get('details', '')}). "
                            "Return ONLY a single JSON object that exactly matches the output schema. "
                            "No prose, no markdown fences."
                        )
                        logger.warning(f"[NL4DV-SERVICE] {error_category} — retrying with feedback")
                        result = self.nl4dv_instance.analyze_query_lm(query=f"{query}\n\n{feedback}")

                # Field-level validation (hallucinated / case-mismatched columns)
                if isinstance(result, dict) and not result.get("error"):
                    report = validate_and_correct_columns(result, known_columns)
                    if report.corrected_columns:
                        logger.info(f"[NL4DV-SERVICE] Auto-corrected columns: {report.corrected_columns}")
                    if not report.ok and retries_left > 0:
                        retries_left -= 1
                        feedback = (
                            f"Your previous answer referenced columns that do NOT exist in the dataset: "
                            f"{report.unrecoverable}. "
                            f"Valid columns are: {known_columns}. "
                            "Use ONLY valid columns with EXACT casing as shown in the schema table."
                        )
                        logger.warning(f"[NL4DV-SERVICE] {ErrorCategory.HALLUCINATED_FIELD} {report.unrecoverable} — retrying with feedback")
                        result = self.nl4dv_instance.analyze_query_lm(query=f"{query}\n\n{feedback}")
                        # Re-validate after retry
                        if isinstance(result, dict) and not result.get("error"):
                            report2 = validate_and_correct_columns(result, known_columns)
                            if not report2.ok:
                                logger.error(f"[NL4DV-SERVICE] Still unrecoverable after retry: {report2.unrecoverable}")
                                return False, result, ErrorCategory.HALLUCINATED_FIELD.prefixed(
                                    f"Columns not found after retry: {report2.unrecoverable}"
                                )

            # Check if we have visualizations
            vis_list = result.get("visList", []) if isinstance(result, dict) else []

            logger.debug(f"[NL4DV-SERVICE] NL4DV result keys: {list(result.keys()) if isinstance(result, dict) else 'N/A'}")
            logger.debug(f"[NL4DV-SERVICE] Number of visualizations: {len(vis_list)}")

            if not vis_list:
                detail = (result.get("error") or "No visualizations could be generated from the query") if isinstance(result, dict) else "No visualizations generated"
                error_msg = ErrorCategory.EMPTY_VISLIST.prefixed(detail)
                logger.warning(f"[NL4DV-SERVICE] {error_msg}")
                return False, result, error_msg

            logger.info(f"[NL4DV-SERVICE] Generated {len(vis_list)} visualization(s)")
            return True, result, None

        except Exception as e:
            error_msg = ErrorCategory.LLM_CALL_ERROR.prefixed(str(e))
            logger.error(f"[NL4DV-SERVICE] {error_msg}", exc_info=True)
            return False, None, error_msg

    def extract_best_visualization(
        self, nl4dv_result: Dict[str, Any]
    ) -> Optional[Dict[str, Any]]:
        """
        Extract the best (first) visualization from NL4DV result.

        Args:
            nl4dv_result: Full NL4DV analysis result

        Returns:
            Vega-Lite spec or None
        """
        try:
            vis_list = nl4dv_result.get("visList", [])
            if not vis_list or len(vis_list) == 0:
                return None

            # Get the first (best) visualization
            best_vis = vis_list[0]
            vega_spec = best_vis.get("vlSpec")

            if not vega_spec:
                logger.warning("[NL4DV-SERVICE] Best visualization has no vlSpec")
                return None

            logger.info(
                f"[NL4DV-SERVICE] Extracted best visualization: {vega_spec.get('mark', 'unknown')} chart"
            )
            return vega_spec

        except Exception as e:
            logger.error(f"[NL4DV-SERVICE] Error extracting visualization: {str(e)}")
            return None

    def get_all_visualizations(
        self, nl4dv_result: Dict[str, Any]
    ) -> List[Dict[str, Any]]:
        """
        Extract all visualizations from NL4DV result.

        Args:
            nl4dv_result: Full NL4DV analysis result

        Returns:
            List of Vega-Lite specs
        """
        try:
            vis_list = nl4dv_result.get("visList", [])
            vega_specs = []

            for vis in vis_list:
                vega_spec = vis.get("vlSpec")
                if vega_spec:
                    vega_specs.append(vega_spec)

            logger.info(f"[NL4DV-SERVICE] Extracted {len(vega_specs)} visualizations")
            return vega_specs

        except Exception as e:
            logger.error(f"[NL4DV-SERVICE] Error extracting visualizations: {str(e)}")
            return []


def generate_visualization_from_dataset(
    dataset, query: str, processing_mode: str = "language-model", on_status_change=None
) -> Tuple[bool, Optional[Dict[str, Any]], Optional[str]]:
    """
    High-level function to generate visualization from a dataset and query.

    Args:
        dataset: Dataset model instance
        query: Natural language query
        processing_mode: 'semantic-parsing' or 'language-model'

    Returns:
        Tuple of (success, vega_spec, error_message)
    """
    try:
        logger.info("=" * 60)
        logger.info("DOMAIN LAYER - VISUALIZATION GENERATION STARTED")
        logger.info("=" * 60)
        logger.info(f"Dataset ID: {dataset.id}")
        logger.info(f"Dataset Name: {dataset.file_name}")
        logger.info(f"Query: '{query}'")
        logger.info(f"Processing Mode: {processing_mode}")

        # Notify: entering data analysis phase
        if on_status_change:
            on_status_change("analyzing")

        # Convert dataset to NL4DV format
        logger.info("Step 1: Converting dataset to JSON format...")
        data_value = DataAdapter.dataset_to_json(dataset)
        # Also build a DataFrame once — reused by build_llm_context_block below
        df = DataAdapter.dataset_to_dataframe(dataset)

        # Debug: write data to file
        try:
            import json

            with open("debug_data_value.json", "w") as f:
                json.dump(data_value, f, indent=4)
            logger.debug("Data value written to debug_data_value.json")
        except Exception as e:
            logger.warning(f"Could not write debug file: {e}")

        if not data_value:
            error = "Failed to convert dataset to JSON format"
            logger.error(error)
            return False, None, error
        logger.info(f"Converted {len(data_value)} records to JSON")

        # Get alias mapping
        logger.info("Step 2: Creating alias mapping...")
        alias_value = DataAdapter.create_alias_mapping(dataset)
        logger.debug(f"Alias mapping: {alias_value}")
        logger.info(f"Created aliases for {len(alias_value)} columns")

        # Get column metadata for datatype hints
        logger.info("Step 3: Extracting column metadata...")
        column_metadata = DataAdapter.get_column_metadata(dataset)
        logger.debug(f"Column metadata: {column_metadata}")

        # Extract just the data types for NL4DV (already in Q/N/T/O format)
        attribute_datatype = {
            col_name: meta["data_type"] for col_name, meta in column_metadata.items()
        }
        known_columns = list(attribute_datatype.keys())
        logger.info(f"Extracted metadata for {len(attribute_datatype)} columns")
        logger.info(f"Data types: {attribute_datatype}")

        # Build enriched LLM context block from semantic metadata
        logger.info("Step 3b: Building LLM context block from column metadata...")
        context_block = DataAdapter.build_llm_context_block(dataset, df)
        if context_block:
            logger.info(f"Context block built ({len(context_block)} chars)")
        else:
            logger.warning("Context block is empty — falling back to raw data sample in LLM prompt")

        # Initialize service
        logger.info("Step 4: Initializing NL4DV service...")
        service = NL4DVService(processing_mode=processing_mode)

        # Initialize NL4DV
        logger.info("Step 5: Initializing NL4DV with data...")
        if not service.initialize_nl4dv(data_value, alias_value, attribute_datatype):
            error = "Failed to initialize NL4DV"
            logger.error(error)
            return False, None, error
        logger.info("NL4DV initialized successfully")

        # Stash the context block on the NL4DV instance so analyze_query_lm uses it
        if context_block:
            service.nl4dv_instance.dataset_context_block = context_block

        # Notify: entering LLM generation phase
        if on_status_change:
            on_status_change("generating")

        # Generate visualization
        logger.info("Step 6: Generating visualization from query...")
        success, result, error = service.generate_visualization(query, known_columns=known_columns)

        if not success:
            logger.error(f"Visualization generation failed: {error}")
            return False, None, error

        logger.info("Visualization generated successfully")

        # TRANSFORM: Replace embedded data with URL reference to optimize performance
        # This prevents sending the full dataset in every visualization spec
        data_url = f"/api/business/{dataset.business.id}/dataset/{dataset.id}/json/"
        logger.info(f"Injecting data URL: {data_url}")

        def inject_data_url(spec, url):
            """Helper to replace data values with url in vega spec"""
            if isinstance(spec, dict):
                if "data" not in spec:
                    spec["data"] = {}
                if "values" in spec["data"]:
                    del spec["data"]["values"]
                spec["data"]["url"] = url
            return spec

        # Apply data URL to every vlSpec inside visList
        if "visList" in result and isinstance(result["visList"], list):
            for vis in result["visList"]:
                if "vlSpec" in vis:
                    vis["vlSpec"] = inject_data_url(vis["vlSpec"], data_url)

        # Extract the best spec from visList and apply the vibrant theme as a
        # static Vega-Lite config block — zero LLM calls, zero latency, zero tokens.
        vis_list = result.get("visList") or []
        best_vlspec = vis_list[0].get("vlSpec") if vis_list else None

        if best_vlspec and isinstance(best_vlspec, dict):
            best_vlspec.setdefault("config", {}).update(VIBRANT_THEME_CONFIG)
            best_vlspec["width"] = "container"
            best_vlspec["height"] = 420
            best_vlspec.setdefault("autosize", {"type": "fit", "contains": "padding"})
            logger.info("[NL4DV-SERVICE] Applied vibrant theme config to spec")

        # Return full result including agent response
        final_result = {
            "vega_spec": best_vlspec or {},
            "agent_response": result,
        }

        logger.info("=" * 60)
        logger.info("DOMAIN LAYER - VISUALIZATION GENERATION COMPLETE")
        logger.info("=" * 60)
        return True, final_result, None

    except Exception as e:
        error_msg = f"Unexpected error in visualization generation: {str(e)}"
        logger.error(error_msg, exc_info=True)
        import traceback

        traceback.print_exc()
        return False, None, error_msg
