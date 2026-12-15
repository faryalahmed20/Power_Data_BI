"""
Agent 1: File Structure Analyzer
Analyzes uploaded files to detect structure, headers, boundaries, and orientation.
Uses a combination of rule-based logic and LLM-based reasoning.
"""

import pandas as pd
import openpyxl
from typing import Dict, Any, Optional, List
import logging
from langchain_core.prompts import PromptTemplate
from langchain_openai import ChatOpenAI
from langchain_core.output_parsers import PydanticOutputParser
from pydantic import BaseModel, Field
import os


from apps.dataset.utils.llm_factory import get_llm

logger = logging.getLogger(__name__)


class StructuralSummary(BaseModel):
    """Pydantic model for structured output from LLM"""
    
    data_start_row: int = Field(description="Starting row index where actual data begins (0-indexed)")
    data_end_row: int = Field(description="Ending row index where actual data ends (0-indexed)")
    data_start_col: int = Field(description="Starting column index (0-indexed)")
    data_end_col: int = Field(description="Ending column index (0-indexed)")
    header_rows: List[int] = Field(description="List of row indices that contain header information")
    header_depth: int = Field(description="Number of header rows (1 for simple, >1 for hierarchical)")
    orientation: str = Field(description="Data orientation: 'row-major' or 'column-major' or 'matrix'")
    has_merged_cells: bool = Field(description="Whether the file contains merged cells")
    confidence_score: float = Field(description="Confidence in the analysis (0.0 to 1.0)")
    notes: str = Field(description="Any additional observations or warnings")


class FileStructureAnalyzer:
    """Agent 1: Analyzes file structure to understand layout and boundaries"""
    
    def __init__(self, api_key: Optional[str] = None):
        """
        Initialize the analyzer.
        """
        self.llm = get_llm(temperature=0.1)
        
        if not self.llm:
            logger.warning("No LLM available for structure analysis. Fallback to rule-based only.")
        
        self.parser = PydanticOutputParser(pydantic_object=StructuralSummary)
    
    def analyze(self, file_path: str, file_type: str) -> Dict[str, Any]:
        """
        Main entry point: analyzes file structure.
        
        Args:
            file_path: Path to the uploaded file
            file_type: File extension (csv, xlsx, etc.)
        
        Returns:
            Dictionary containing structural analysis results
        """
        logger.info(f"Analyzing structure of {file_path} ({file_type})")
        
        if file_type.lower() in ['xlsx', 'xls']:
            return self._analyze_excel(file_path)
        elif file_type.lower() == 'csv':
            return self._analyze_csv(file_path)
        else:
            raise ValueError(f"Unsupported file type: {file_type}")
    
    def _analyze_csv(self, file_path: str) -> Dict[str, Any]:
        """Analyze CSV file structure (typically simpler than Excel)"""
        try:
            # Read CSV with minimal assumptions
            df = pd.read_csv(file_path, header=None, nrows=100)
            
            # Rule-based detection for CSV
            header_row = self._detect_header_row_csv(df)
            
            return {
                "data_start_row": header_row + 1,
                "data_end_row": len(df) - 1,
                "data_start_col": 0,
                "data_end_col": len(df.columns) - 1,
                "header_rows": [header_row],
                "header_depth": 1,
                "orientation": "row-major",
                "has_merged_cells": False,
                "confidence_score": 0.95,
                "notes": "Simple CSV file with single header row"
            }
        except Exception as e:
            logger.error(f"Error analyzing CSV: {str(e)}")
            raise
    
    def _detect_header_row_csv(self, df: pd.DataFrame) -> int:
        """Detect which row contains the header in a CSV"""
        # Simple heuristic: first row with mostly non-numeric values
        for idx, row in df.iterrows():
            non_numeric_count = sum(not pd.to_numeric(val, errors='coerce') is pd.NA 
                                    for val in row if pd.notna(val))
            if non_numeric_count > len(row) * 0.5:
                return idx
        return 0  # Default to first row
    
    def _analyze_excel(self, file_path: str) -> Dict[str, Any]:
        """Analyze Excel file structure (can be complex with merged cells, multiple sheets)"""
        try:
            # Load workbook using openpyxl to detect merged cells
            wb = openpyxl.load_workbook(file_path, data_only=True)
            sheet = wb.active
            
            # Also read with pandas for data analysis
            df = pd.read_excel(file_path, header=None, nrows=100)
            
            # Detect merged cells
            merged_cells = list(sheet.merged_cells.ranges)
            has_merged = len(merged_cells) > 0
            
            # Rule-based detection
            basic_analysis = self._rule_based_analysis(df, has_merged)
            
            # If LLM is available and the structure seems complex, use it
            if self.llm and (has_merged or basic_analysis['header_depth'] > 1):
                logger.info("Complex structure detected. Using LLM for enhanced analysis.")
                llm_analysis = self._llm_enhanced_analysis(df, basic_analysis)
                return llm_analysis
            else:
                return basic_analysis
                
        except Exception as e:
            logger.error(f"Error analyzing Excel: {str(e)}")
            raise
    
    def _rule_based_analysis(self, df: pd.DataFrame, has_merged: bool) -> Dict[str, Any]:
        """Rule-based structure detection for Excel files"""
        # Find first data row (skip empty rows)
        data_start = 0
        for idx, row in df.iterrows():
            if row.notna().sum() > len(row) * 0.3:  # At least 30% filled
                data_start = idx
                break
        
        # Find last data row
        data_end = len(df) - 1
        for idx in range(len(df) - 1, -1, -1):
            if df.iloc[idx].notna().sum() > 0:
                data_end = idx
                break
        
        # Detect header depth
        header_depth = 1
        if has_merged:
            # Merged cells often indicate multi-level headers
            header_depth = min(data_start + 1, 3)  # Cap at 3 levels
        
        header_rows = list(range(data_start, data_start + header_depth))
        
        return {
            "data_start_row": data_start + header_depth,
            "data_end_row": data_end,
            "data_start_col": 0,
            "data_end_col": len(df.columns) - 1,
            "header_rows": header_rows,
            "header_depth": header_depth,
            "orientation": "row-major",
            "has_merged_cells": has_merged,
            "confidence_score": 0.7 if has_merged else 0.9,
            "notes": "Merged cells detected" if has_merged else "Standard table structure"
        }
    
    def _llm_enhanced_analysis(self, df: pd.DataFrame, basic_analysis: Dict[str, Any]) -> Dict[str, Any]:
        """Use LLM to refine structure analysis for complex layouts"""
        # Create a sample of the data to send to LLM
        sample = df.head(20).to_string()
        
        prompt_template = PromptTemplate(
            template="""You are a data structure expert. Analyze the following Excel data sample and determine its structure.

            Data Sample:
            {data_sample}

            Basic Analysis (from rules):
            {basic_analysis}

            Please provide a detailed structural analysis:
            {format_instructions}

            Focus on:
            1. Where does the actual data start and end?
            2. How many header rows are there?
            3. Are headers hierarchical (multi-level)?
            4. What is the data orientation?
            5. Confidence in your analysis

            Provide your response in the exact JSON format specified.""",
            input_variables=["data_sample", "basic_analysis"],
            partial_variables={"format_instructions": self.parser.get_format_instructions()}
        )
        
        prompt = prompt_template.format(
            data_sample=sample,
            basic_analysis=str(basic_analysis)
        )
        
        try:
            response = self.llm.invoke(prompt)
            parsed = self.parser.parse(response.content)
            
            return {
                "data_start_row": parsed.data_start_row,
                "data_end_row": parsed.data_end_row,
                "data_start_col": parsed.data_start_col,
                "data_end_col": parsed.data_end_col,
                "header_rows": parsed.header_rows,
                "header_depth": parsed.header_depth,
                "orientation": parsed.orientation,
                "has_merged_cells": parsed.has_merged_cells,
                "confidence_score": parsed.confidence_score,
                "notes": parsed.notes
            }
        except Exception as e:
            logger.warning(f"LLM analysis failed: {str(e)}. Falling back to rule-based analysis.")
            return basic_analysis
