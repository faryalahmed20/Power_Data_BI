"""
Agent 2: Data Extraction & Normalization Agent
Extracts data from files based on structure analysis and normalizes it to a unified schema.
Handles merged cells, multi-level headers, and complex layouts.
"""

import pandas as pd
import openpyxl
from typing import Dict, Any, List, Optional, Tuple
import logging
from langchain_core.prompts import PromptTemplate
from langchain_openai import ChatOpenAI
import os
import json


from apps.dataset.utils.llm_factory import get_llm

logger = logging.getLogger(__name__)


class DataNormalizationAgent:
    """Agent 2: Extracts and normalizes data based on structural analysis"""
    
    def __init__(self, api_key: Optional[str] = None):
        """
        Initialize the normalization agent.
        """
        self.llm = get_llm(temperature=0.1)
        if not self.llm:
            logger.warning("No LLM available for normalization agent")
    
    def extract_and_normalize(
        self, 
        file_path: str, 
        file_type: str,
        structure_info: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Extract data from file and normalize it.
        
        Args:
            file_path: Path to the data file
            file_type: File extension
            structure_info: Output from FileStructureAnalyzer
        
        Returns:
            Dictionary with normalized data and schema
        """
        logger.info(f"Extracting and normalizing data from {file_path}")
        
        if file_type.lower() in ['xlsx', 'xls']:
            return self._process_excel(file_path, structure_info)
        elif file_type.lower() == 'csv':
            return self._process_csv(file_path, structure_info)
        else:
            raise ValueError(f"Unsupported file type: {file_type}")
    
    def _to_native(self, val):
        """Convert numpy types to native Python types"""
        if hasattr(val, 'item'):
            return val.item()
        if hasattr(val, 'isoformat'):
            return val.isoformat()
        return val

    def _process_csv(self, file_path: str, structure_info: Dict[str, Any]) -> Dict[str, Any]:
        """Process CSV file (simpler case)"""
        try:
            # Read CSV with detected header row
            header_row = structure_info['header_rows'][0]
            df = pd.read_csv(file_path, header=header_row)
            
            # Normalize column names
            normalized_columns = self._normalize_column_names(df.columns.tolist())
            
            # Create records
            records = []
            for idx, row in df.iterrows():
                record = {
                    "row_index": idx,
                    "data": {norm_col: self._to_native(row[orig_col])
                            for orig_col, norm_col in zip(df.columns, normalized_columns)
                            if pd.notna(row[orig_col])}
                }
                records.append(record)
            
            # Create column definitions
            columns = [
                {
                    "name": self._to_native(orig),
                    "normalized_name": norm,
                    "index": i,
                    "original_label": self._to_native(orig)
                }
                for i, (orig, norm) in enumerate(zip(df.columns, normalized_columns))
            ]
            
            # Auto-remove empty columns
            columns, records = self._remove_empty_columns(columns, records)
            
            return {
                "columns": columns,
                "records": records,
                "header_structure": {
                    "headers": [df.columns.tolist()],
                    "depth": 1
                },
                "extraction_warnings": []
            }
            
        except Exception as e:
            logger.error(f"Error processing CSV: {str(e)}")
            raise
    
    def _process_excel(self, file_path: str, structure_info: Dict[str, Any]) -> Dict[str, Any]:
        """Process Excel file (more complex with merged cells)"""
        try:
            # Load with openpyxl for merged cell handling
            wb = openpyxl.load_workbook(file_path, data_only=True)
            sheet = wb.active
            
            # Extract merged cell ranges
            merged_ranges = {str(range_): range_ for range_ in sheet.merged_cells.ranges}
            
            # Extract column boundaries first
            col_start = structure_info['data_start_col']
            col_end = structure_info['data_end_col']

            # Extract headers
            header_rows = structure_info['header_rows']
            header_data = self._extract_headers(
                sheet, 
                header_rows, 
                merged_ranges,
                min_col=col_start + 1,  # 1-based index
                max_col=col_end + 1     # 1-based index
            )
            
            # Extract data rows
            data_start = structure_info['data_start_row']
            data_end = structure_info['data_end_row']
            
            records = []
            warnings = []
            
            for row_idx in range(data_start, data_end + 1):
                row_data = {}
                row_has_data = False
                
                for col_idx in range(col_start, col_end + 1):
                    cell = sheet.cell(row=row_idx + 1, column=col_idx + 1)  # openpyxl is 1-indexed
                    
                    # Handle merged cells
                    if self._is_cell_merged(cell, merged_ranges):
                        merged_range = self._get_merged_range(cell, merged_ranges)
                        value = sheet.cell(
                            row=merged_range.min_row, 
                            column=merged_range.min_col
                        ).value
                        if value is not None:
                            warnings.append({
                                "row": row_idx,
                                "col": col_idx,
                                "type": "merged_cell",
                                "message": "Value extracted from merged cell"
                            })
                    else:
                        value = cell.value
                    
                    if value is not None:
                        row_has_data = True
                        col_name = header_data['normalized_names'][col_idx]
                        row_data[col_name] = value
                
                if row_has_data:
                    records.append({
                        "row_index": row_idx,
                        "data": row_data
                    })
            
            # Create column definitions
            columns = [
                {
                    "name": orig,
                    "normalized_name": norm,
                    "index": i,
                    "original_label": orig
                }
                for i, (orig, norm) in enumerate(
                    zip(header_data['original_names'], header_data['normalized_names'])
                )
            ]
            
            # Auto-remove empty columns
            columns, records = self._remove_empty_columns(columns, records)

            return {
                "columns": columns,
                "records": records,
                "header_structure": {
                    "headers": header_data['raw_headers'],
                    "depth": len(header_rows)
                },
                "extraction_warnings": warnings
            }
            
        except Exception as e:
            logger.error(f"Error processing Excel: {str(e)}")
            raise
    
    def _extract_headers(
        self, 
        sheet, 
        header_rows: List[int], 
        merged_ranges: Dict,
        min_col: int = 1,
        max_col: int = None
    ) -> Dict[str, Any]:
        """Extract and process headers, handling multi-level and merged cells"""
        raw_headers = []
        
        for row_idx in header_rows:
            row_headers = []
            # Use 1-based indexing for openpyxl
            for col in sheet.iter_cols(min_row=row_idx + 1, max_row=row_idx + 1, min_col=min_col, max_col=max_col):
                cell = col[0]
                
                if self._is_cell_merged(cell, merged_ranges):
                    merged_range = self._get_merged_range(cell, merged_ranges)
                    value = sheet.cell(
                        row=merged_range.min_row, 
                        column=merged_range.min_col
                    ).value
                else:
                    value = cell.value
                
                row_headers.append(str(value) if value is not None else "")
            
            raw_headers.append(row_headers)
        
        # Combine multi-level headers into single names
        if len(raw_headers) > 1:
            combined_names = []
            for col_idx in range(len(raw_headers[0])):
                parts = [raw_headers[row][col_idx] for row in range(len(raw_headers)) if raw_headers[row][col_idx]]
                combined = " - ".join(parts) if parts else f"Column_{col_idx}"
                combined_names.append(combined)
            original_names = combined_names
        else:
            original_names = raw_headers[0]
        
        # Normalize column names
        normalized_names = self._normalize_column_names(original_names)
        
        return {
            "raw_headers": raw_headers,
            "original_names": original_names,
            "normalized_names": normalized_names
        }
    
    def _normalize_column_names(self, names: List[str]) -> List[str]:
        """Convert column names to normalized identifiers"""
        normalized = []
        seen = {}
        
        for name in names:
            # Convert to lowercase, replace spaces/special chars with underscore
            base = str(name).lower().strip()
            base = ''.join(c if c.isalnum() else '_' for c in base)
            base = '_'.join(filter(None, base.split('_')))  # Remove consecutive underscores
            
            if not base or base[0].isdigit():
                base = f"col_{base}"
            
            # Handle duplicates
            if base in seen:
                seen[base] += 1
                normalized.append(f"{base}_{seen[base]}")
            else:
                seen[base] = 0
                normalized.append(base)
        
        return normalized
    
    def _is_cell_merged(self, cell, merged_ranges: Dict) -> bool:
        """Check if a cell is part of a merged range"""
        for range_ in merged_ranges.values():
            if cell.coordinate in range_:
                return True
        return False
    
    def _get_merged_range(self, cell, merged_ranges: Dict):
        """Get the merged range for a cell"""
        for range_ in merged_ranges.values():
            if cell.coordinate in range_:
                return range_
        return None
    def _remove_empty_columns(self, columns: List[Dict], records: List[Dict]) -> Tuple[List[Dict], List[Dict]]:
        """Remove columns that are completely empty across all records"""
        if not records:
            return columns, records
            
        # Identify columns to keep
        cols_to_keep = set()
        normalized_names = [col['normalized_name'] for col in columns]
        
        for record in records:
            data = record['data']
            for name in normalized_names:
                val = data.get(name)
                # Check for non-empty value
                if val is not None and val != "" and str(val).lower() != "nan":
                    cols_to_keep.add(name)
        
        # Filter columns definition
        new_columns = [col for col in columns if col['normalized_name'] in cols_to_keep]
        
        # Updating indices for new columns
        for idx, col in enumerate(new_columns):
            col['index'] = idx
            
        # Filter record data
        new_records = []
        for record in records:
            new_data = {k: v for k, v in record['data'].items() if k in cols_to_keep}
            new_records.append({
                **record,
                "data": new_data
            })
            
        logger.info(f"Removed {len(columns) - len(new_columns)} empty columns")
        return new_columns, new_records
