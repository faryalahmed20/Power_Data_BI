"""
Data Adapter for converting Django models to NL4DV-compatible format.
"""

import pandas as pd
import logging
from typing import Dict, Any, List, Optional
from apps.dataset.models import Dataset, DataSchema, DataRecord, ColumnMetadata

MAX_CONTEXT_COLUMNS = 30  # cap columns injected into LLM prompt

logger = logging.getLogger(__name__)


class DataAdapter:
    """Converts Django dataset models to NL4DV-compatible formats"""
    
    @staticmethod
    def dataset_to_dataframe(dataset: Dataset) -> Optional[pd.DataFrame]:
        """
        Convert a Dataset (with its DataRecords) to a pandas DataFrame.
        
        Args:
            dataset: Dataset model instance
            
        Returns:
            pandas DataFrame or None if no data
        """
        try:
            # Check if dataset has schema
            if not hasattr(dataset, 'schema') or not dataset.schema:
                logger.error(f"Dataset {dataset.id} has no schema")
                return None
            
            # Get all records - DataRecord has FK to Dataset, not Schema
            records = DataRecord.objects.filter(dataset=dataset).order_by('row_index')
            
            if not records.exists():
                logger.warning(f"Dataset {dataset.id} has no records")
                return None
            
            # Convert records to list of dicts
            data_list = [record.data for record in records]
            
            # Create DataFrame
            df = pd.DataFrame(data_list)
            
            logger.info(f"Converted dataset {dataset.id} to DataFrame: {df.shape}")
            return df
            
        except Exception as e:
            logger.error(f"Error converting dataset to DataFrame: {str(e)}")
            return None
    
    @staticmethod
    def dataset_to_json(dataset: Dataset) -> Optional[List[Dict[str, Any]]]:
        """
        Convert a Dataset to a list of JSON objects (NL4DV data_value format).
        
        Args:
            dataset: Dataset model instance
            
        Returns:
            List of dictionaries or None if no data
        """
        try:
            # Check if dataset has schema
            if not hasattr(dataset, 'schema') or not dataset.schema:
                logger.error(f"Dataset {dataset.id} has no schema")
                return None
            
            # Get all records - DataRecord has FK to Dataset, not Schema
            records = DataRecord.objects.filter(dataset=dataset).order_by('row_index')
            
            if not records.exists():
                logger.warning(f"Dataset {dataset.id} has no records")
                return None
            
            data_list = [record.data for record in records]
            
            logger.info(f"Converted dataset {dataset.id} to JSON: {len(data_list)} records")
            return data_list
            
        except Exception as e:
            logger.error(f"Error converting dataset to JSON: {str(e)}", exc_info=True)
            return None
    
    @staticmethod
    def _map_datatype_to_nl4dv(django_datatype: str) -> str:
        """
        Map Django data types to NL4DV data type codes.
        
        NL4DV expects:
        - Q: Quantitative (numeric)
        - N: Nominal (categorical)
        - T: Temporal (datetime)
        - O: Ordinal (ordered categorical)
        
        Args:
            django_datatype: Django data type (numeric, categorical, datetime, etc.)
            
        Returns:
            NL4DV data type code (Q, N, T, or O)
        """
        type_mapping = {
            'numeric': 'Q',
            'integer': 'Q',
            'float': 'Q',
            'decimal': 'Q',
            'number': 'Q',
            'quantitative': 'Q',
            
            'categorical': 'N',
            'text': 'N',
            'string': 'N',
            'nominal': 'N',
            'boolean': 'N',
            
            'datetime': 'T',
            'date': 'T',
            'time': 'T',
            'temporal': 'T',
            'timestamp': 'T',
            
            'ordinal': 'O',
        }
        
        # Normalize to lowercase for matching
        normalized = django_datatype.lower().strip()
        
        # Return mapped type or default to Nominal
        return type_mapping.get(normalized, 'N')
    
    @staticmethod
    def get_column_metadata(dataset: Dataset) -> Dict[str, Any]:
        """
        Extract column metadata for NL4DV alias configuration.
        
        Args:
            dataset: Dataset model instance
            
        Returns:
            Dictionary mapping column names to their metadata
        """
        try:
            if not hasattr(dataset, 'schema') or not dataset.schema:
                logger.error(f"Dataset {dataset.id} has no schema")
                return {}
            
            schema = dataset.schema
            columns = ColumnMetadata.objects.filter(schema=schema).order_by('column_index')
            
            metadata = {}
            for col in columns:
                # Convert Django data type to NL4DV format
                nl4dv_datatype = DataAdapter._map_datatype_to_nl4dv(col.data_type)
                
                metadata[col.column_name] = {
                    "data_type": nl4dv_datatype,  # NL4DV format: Q, N, T, O
                    "original_data_type": col.data_type,  # Keep original for reference
                    "semantic_role": col.semantic_role,
                    "description": col.description,
                    "unit": col.unit,
                    "statistics": col.statistics,
                }
            
            logger.info(f"Extracted metadata for {len(metadata)} columns from dataset {dataset.id}")
            return metadata
            
        except Exception as e:
            logger.error(f"Error extracting column metadata: {str(e)}")
            return {}
    
    @staticmethod
    def build_llm_context_block(dataset: Dataset, df: Optional[pd.DataFrame] = None) -> str:
        """
        Build a compact markdown context block describing the dataset schema and
        sample values. This is injected into the LLM prompt so the model knows
        column semantics without having to guess from raw data alone.

        Args:
            dataset: Dataset model instance
            df: Optional pre-built DataFrame (avoids a second DB hit); if None, builds it.

        Returns:
            Markdown string (≤~1500 tokens for 30 columns).
        """
        try:
            if not hasattr(dataset, "schema") or not dataset.schema:
                logger.warning(f"Dataset {dataset.id} has no schema; skipping context block")
                return ""

            schema = dataset.schema
            columns = list(
                ColumnMetadata.objects.filter(schema=schema).order_by("column_index")
            )

            if not columns:
                return ""

            # Build / reuse dataframe for example values
            if df is None:
                df = DataAdapter.dataset_to_dataframe(dataset)

            # Truncate to avoid token explosion on wide datasets
            if len(columns) > MAX_CONTEXT_COLUMNS:
                logger.info(
                    f"Dataset {dataset.id} has {len(columns)} columns; "
                    f"truncating to {MAX_CONTEXT_COLUMNS} in context block"
                )
                columns = columns[:MAX_CONTEXT_COLUMNS]

            # Header
            lines = [
                "## Dataset Schema",
                f"Total rows: {schema.record_count}",
                "",
                "| Column | Type | Role | Description | Unit | Range / Cardinality | Example Values |",
                "|--------|------|------|-------------|------|---------------------|----------------|",
            ]

            vis_hints = []

            for col in columns:
                nl4dv_code = DataAdapter._map_datatype_to_nl4dv(col.data_type)
                type_str = f"{nl4dv_code} ({col.data_type})"
                role = col.semantic_role or "—"
                description = (col.description or "—")[:120]
                unit = col.unit or "—"

                # Range / cardinality
                stats = col.statistics or {}
                if nl4dv_code == "Q":
                    col_min = stats.get("min", "?")
                    col_max = stats.get("max", "?")
                    col_mean = stats.get("mean", "?")
                    range_str = f"min {col_min}, max {col_max}, mean {col_mean}"
                elif nl4dv_code == "T":
                    col_min = stats.get("min", "?")
                    col_max = stats.get("max", "?")
                    range_str = f"{col_min} → {col_max}"
                else:
                    unique_count = stats.get("unique_count", "?")
                    if df is not None and col.column_name in df.columns:
                        try:
                            top_vals = df[col.column_name].dropna().value_counts().head(5).index.tolist()
                            top_str = ", ".join(str(v) for v in top_vals[:5])
                            range_str = f"{unique_count} unique: {top_str}"
                        except Exception:
                            range_str = f"{unique_count} unique"
                    else:
                        range_str = f"{unique_count} unique"

                # Example values from dataframe
                if df is not None and col.column_name in df.columns:
                    try:
                        examples = (
                            df[col.column_name].dropna().head(3).astype(str).tolist()
                        )
                        example_str = ", ".join(examples)
                    except Exception:
                        example_str = "—"
                else:
                    example_str = "—"

                lines.append(
                    f"| {col.column_name} | {type_str} | {role} | {description} | {unit} | {range_str} | {example_str} |"
                )

                # Collect visualization hints from ai_metadata
                if col.ai_metadata and isinstance(col.ai_metadata, dict):
                    suggested = col.ai_metadata.get("suggested_visualizations")
                    if suggested:
                        if isinstance(suggested, list):
                            vis_hints.append(f"- {col.column_name}: {', '.join(suggested)}")
                        else:
                            vis_hints.append(f"- {col.column_name}: {suggested}")

            if vis_hints:
                lines += ["", "## Column Visualization Hints"] + vis_hints

            return "\n".join(lines)

        except Exception as e:
            logger.error(f"Error building LLM context block: {str(e)}", exc_info=True)
            return ""

    @staticmethod
    def create_alias_mapping(dataset: Dataset) -> Dict[str, List[str]]:
        """
        Create alias mapping for NL4DV to help with column name recognition.
        
        Args:
            dataset: Dataset model instance
            
        Returns:
            Dictionary mapping normalized column names to list of aliases
        """
        try:
            schema = dataset.schema
            if not schema:
                return {}
            
            columns = ColumnMetadata.objects.filter(schema=schema).order_by('column_index')
            
            alias_map = {}
            for col in columns:
                aliases = [col.column_name]
                
                # Add original label as alias if different
                if col.original_label and col.original_label != col.column_name:
                    aliases.append(col.original_label)
                
                # Add description words as potential aliases (if short enough)
                if col.description and len(col.description.split()) <= 3:
                    aliases.append(col.description)
                
                alias_map[col.column_name] = list(set(aliases))  # Remove duplicates
            
            logger.info(f"Created alias mapping for {len(alias_map)} columns")
            return alias_map
            
        except Exception as e:
            logger.error(f"Error creating alias mapping: {str(e)}")
            return {}
