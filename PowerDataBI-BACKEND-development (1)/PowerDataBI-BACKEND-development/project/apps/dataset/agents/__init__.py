"""
Agent package initialization
"""

from .structure_analyzer import FileStructureAnalyzer
from .normalization_agent import DataNormalizationAgent
from .semantic_agent import SemanticEnrichmentAgent
from .trend_analyzer_agent import TrendAnalyzerAgent
from .ai_insights_agent_v2 import AIInsightsAgentV2
from .suggestion_agent import DatasetSuggestionAgent

AIInsightsAgent = AIInsightsAgentV2

__all__ = [
    "FileStructureAnalyzer",
    "DataNormalizationAgent",
    "SemanticEnrichmentAgent",
    "TrendAnalyzerAgent",
    "AIInsightsAgentV2",
    "DatasetSuggestionAgent",
]
