"""
Graph Edit Agent
----------------
A custom agent that uses LLMs to modify Vega-Lite visualizations based on natural language queries,
dataset schema, and conversation history. This replaces the NL4DV-based approach for better
performance and flexibility in edit operations.
"""

import json
import logging
import os
from typing import Dict, Any, List, Optional

from litellm import completion
from agents.agents_config.config import get_nl4dv_lm_config  # Reusing config for consistency

logger = logging.getLogger(__name__)


class GraphEditAgent:
    """
    Agent responsible for modifying Vega-Lite specifications based on user queries.
    It maintains no internal state; all context must be passed to modify_visualization.
    """

    def __init__(self):
        self.lm_config = get_nl4dv_lm_config()
        self.model = self.lm_config.get("model", "gpt-4o")
        self.temperature = self.lm_config.get("temperature", 0.1)
        self.api_key = self.lm_config.get("api_key")
        self.api_base = self.lm_config.get("api_base")

    def modify_visualization(
        self,
        current_spec: Dict[str, Any],
        dataset_schema: Dict[str, Any],
        user_query: str,
        history: List[Dict[str, Any]] = None
    ) -> Dict[str, Any]:
        """
        Modify the given Vega-Lite specification based on the user's query and context.
        """
        try:
            history = history or []
            
            # Construct the prompt
            messages = self._construct_messages(current_spec, dataset_schema, user_query, history)
            
            logger.info(f"[GRAPH-EDIT-AGENT] Sending request to {self.model}")
            
            # Call LLM
            response = completion(
                model=self.model,
                messages=messages,
                temperature=self.temperature,
                api_key=self.api_key,
                api_base=self.api_base,
                response_format={"type": "json_object"}
            )
            
            content = response.choices[0].message.content
            logger.debug(f"[GRAPH-EDIT-AGENT] Received response: {content[:100]}...")
            
            # Parse response
            try:
                result = json.loads(content)
                
                # Log reasoning if available
                if "reasoning" in result:
                    logger.info(f"[GRAPH-EDIT-AGENT] Reasoning: {result['reasoning']}")
                
                # Extract spec
                if "spec" in result:
                    new_spec = result["spec"]
                elif "vega_lite" in result:
                    new_spec = result["vega_lite"]
                else:
                    # Fallback if LLM just returned the spec directly
                    new_spec = result
                    
                return new_spec
                
            except json.JSONDecodeError as e:
                logger.error(f"[GRAPH-EDIT-AGENT] Failed to parse JSON response: {e}")
                logger.error(f"[GRAPH-EDIT-AGENT] Raw content: {content}")
                raise ValueError("Agent failed to return valid JSON")

        except Exception as e:
            logger.error(f"[GRAPH-EDIT-AGENT] Error in modify_visualization: {str(e)}")
            raise

    def _construct_messages(
        self,
        current_spec: Dict[str, Any],
        dataset_schema: Dict[str, Any],
        user_query: str,
        history: List[Dict[str, Any]]
    ) -> List[Dict[str, str]]:
        """Construct the message history for the LLM"""
        
        system_prompt = self._get_system_prompt(dataset_schema)
        
        messages = [{"role": "system", "content": system_prompt}]
        
        # Add conversation history context
        if history:
            messages.append({
                "role": "user", 
                "content": "Here is the history of our edits so far on this graph. Please use this to understand the context of the current request."
            })
            
            for turn in history:
                messages.append({
                    "role": "user",
                    "content": f"User: {turn.get('query')}"
                })
        
        # Add current state and request
        user_content = f"""
CURRENT VEGA-LITE SPECIFICATION:
```json
{json.dumps(current_spec, indent=2)}
```

USER REQUEST:
"{user_query}"

Provide the modification in the required JSON format.
"""
        messages.append({"role": "user", "content": user_content})
        
        return messages

    def _get_system_prompt(self, dataset_schema: Dict[str, Any]) -> str:
        """Construct the robust system prompt with schema context"""
        
        # Format schema for prompt
        columns_info = []
        for col, info in dataset_schema.items():
            dtype = info.get('original_data_type', 'unknown')
            sample = info.get('statistics', {}).get('sample_values', [])
            columns_info.append(f"- {col} ({dtype}): Examples {sample}")
            
        schema_str = "\n".join(columns_info)
        
        return f"""
You are an expert data visualization assistant specializing in Vega-Lite v5.
Your task is to modify existing Vega-Lite specifications based on user natural language queries.

### DATASET SCHEMA
The visualization is based on a dataset with the following columns. 
Use ONLY these columns for any new data references.
{schema_str}

PLEASE ensure that the schema used in your Vega-Lite specification is https://vega.github.io/schema/vega-lite/v5.json.

Refer to the below JSON schema or the Vega-Lite documentation at https://vega.github.io/vega-lite/docs/ for details on the a design aspects. Extract every design aspect visible in the chart images; we will use them later in Part 2.
            
            For specific properties, refer to the following URLS:
            
            Marks:
            https://vega.github.io/vega-lite/docs/mark.html
            
            Axis: 
            https://vega.github.io/vega-lite/docs/axis.html

            Encodings:
            https://vega.github.io/vega-lite/docs/encoding.html

            Legends:
            https://vega.github.io/vega-lite/docs/legend.html

            Titles and subtitles:
            https://vega.github.io/vega-lite/docs/title.html

            Chart size and background:
            https://vega.github.io/vega-lite/docs/size.html
            https://vega.github.io/vega-lite/docs/config.html#background

### ANALYTIC TASKS
Understand the user's intent based on these core analytic tasks:
1. **Filter**: "Find data cases satisfying conditions" (e.g., "Show only USA", "Remove outlier").
2. **Derived Value**: "Compute an aggregate numeric representation" (e.g., "Total sales", "Average cost").
3. **Distribution**: "Characterize the distribution of an attribute" (e.g., "Histogram of age").
4. **Correlation**: "Show relationship between two attributes" (e.g., "Scatter plot of price vs rating").
5. **Comparison**: "Compare values across categories" (e.g., "Bar chart of sales by region").
6. **Trend**: "Show change over time" (e.g., "Line chart of profit over year").

### FOLLOW-UP OPERATIONS
Classify the user's request into one of these operations if applicable:
- **Add Attribute**: "Color by Region", "Group by specific column".
- **Remove Attribute**: "Remove color", "Don't group by X".
- **Replace Attribute**: "Use Profit instead of Sales", "Change X axis to Date".
- **Sort/Rank**: "Sort by descending", "Show top 5".
- **Styling**: "Change color to red", "Move legend to top", "Add gridlines".

### CRITICAL RULES
1. **Preserve Data Integrity**: Do not change the underlying data source (`data.url`).
2. **Minimal Changes**: Only modify parts of the spec relevant to the user's request. Preserve existing encodings if they are not the target of the edit.
3. **Schema Compliance**: Do not hallucinate column names. Use exact names from the Dataset Schema.
4. **Valid Syntax**: Ensure the output is a valid Vega-Lite v5 specification.
5. **Handle Ambiguity**: If the user's request is ambiguous (e.g., "Show me the data"), infer the best visualization based on the current spec and schema (e.g., a summary table or distribution).

### OUTPUT FORMAT
You MUST return a JSON object with the following structure:
{{
  "reasoning": "Brief explanation of what change you are making and why (e.g., 'User asked to filter by Country=USA, so I added a transform filter').",
  "spec": {{ ... The complete, modified Vega-Lite JSON specification ... }}
}}
"""
