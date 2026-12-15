"""
Pydantic schema for validating the NL4DV LLM response structure.
Deliberately permissive (extra="allow", all fields Optional) so that
valid-but-unexpected outputs still pass and only genuine structural
failures are caught.
"""

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict


class VisItem(BaseModel):
    model_config = ConfigDict(extra="allow")

    attributes: List[str] = []
    queryPhrase: Optional[List[str]] = None
    visType: Optional[str] = None
    tasks: List[str] = []
    inferenceType: Optional[str] = None
    vlSpec: Optional[Dict[str, Any]] = None


class AttributeMapEntry(BaseModel):
    model_config = ConfigDict(extra="allow")

    name: Optional[str] = None
    queryPhrase: Optional[List[str]] = None
    encode: Optional[bool] = None
    metric: Optional[str] = None
    inferenceType: Optional[str] = None
    isAmbiguous: Optional[bool] = None
    ambiguity: Optional[List[str]] = None


class NL4DVResponse(BaseModel):
    model_config = ConfigDict(extra="allow")

    query: Optional[str] = None
    query_raw: Optional[str] = None
    dataset: Optional[str] = None
    title: Optional[str] = None
    visList: List[VisItem] = []
    attributeMap: Dict[str, Any] = {}
    taskMap: Dict[str, Any] = {}
    visType: Optional[str] = None
    visQueryPhrase: Optional[str] = None
