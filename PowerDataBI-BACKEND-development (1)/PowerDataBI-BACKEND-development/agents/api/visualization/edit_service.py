"""
Graph Edit Service - Handle graph editing with Custom Agent support

This service uses the GraphEditAgent to modify visualizations based on
natural language queries, dataset schema, and conversation history.
"""

import logging
from typing import Tuple, Optional, Dict, Any, List

from apps.dashboard.models.graphs import Graphs
from apps.dashboard.models.graph_edit_prompt_history import GraphEditPromptHistory
from apps.dataset.models import Dataset
from agents.domain.visualization.data_adapter import DataAdapter
from agents.domain.visualization.edit_agent import GraphEditAgent

logger = logging.getLogger(__name__)


def get_conversation_history(graph_id: int) -> List[Dict[str, Any]]:
    """
    Retrieve conversation history for the agent context.
    
    Args:
        graph_id: The graph ID
        
    Returns:
        List of dicts: [{'query': '...', 'spec': {...}}, ...]
    """
    edit_history = GraphEditPromptHistory.objects.filter(
        graph_id=graph_id,
        edit_status='completed'
    ).order_by('executed_at')
    
    history = []
    for turn in edit_history:
        history_item = {
            "query": turn.prompt_text,
            # We can include the resulting spec if needed, but for now just the query 
            # helps establish intent history without consuming too many tokens.
            # "spec": turn.new_visualization 
        }
        history.append(history_item)
        
    return history


def edit_graph_async(
    graph_id: int,
    user_query: str,
    user_id: int
) -> Tuple[bool, Optional[Dict], Optional[str], Optional[str], Optional[Dict], Optional[str]]:
    """
    Edit a graph using the custom GraphEditAgent.
    
    Args:
        graph_id: ID of the graph to edit
        user_query: Natural language edit instruction
        user_id: ID of the user making the edit
        
    Returns:
        Tuple of (success, new_vega_spec, dialog_id, query_id, agent_response, error)
        Note: dialog_id and query_id are kept for API compatibility but may be dummy values.
    """
    logger.info(f"[GRAPH-EDIT] Starting edit for graph {graph_id}, user {user_id}")
    logger.info(f"[GRAPH-EDIT] Query: {user_query}")
    
    try:
        # 1. Fetch the graph
        try:
            graph = Graphs.objects.select_related('dashboard').get(id=graph_id)
        except Graphs.DoesNotExist:
            error = f"Graph {graph_id} not found"
            logger.error(f"[GRAPH-EDIT] {error}")
            return False, None, None, None, None, error
            
        # 2. Get the dataset linked to the graph's dashboard
        dataset = graph.dashboard.datasets.first()
        if not dataset:
            error = "No dataset linked to dashboard"
            logger.error(f"[GRAPH-EDIT] {error}")
            return False, None, None, None, None, error
            
        logger.info(f"[GRAPH-EDIT] Using dataset: {dataset.dataset_title or dataset.file_name} (ID: {dataset.id})")
        
        # 3. Get Dataset Schema (Columns & Types)
        logger.info("[GRAPH-EDIT] Extracting dataset schema")
        column_metadata = DataAdapter.get_column_metadata(dataset)
        
        # 4. Get Conversation History
        history = get_conversation_history(graph_id)
        logger.info(f"[GRAPH-EDIT] Retrieved {len(history)} previous conversation turns")
        
        # 5. Initialize Agent
        agent = GraphEditAgent()
        
        # 6. Execute Edit
        logger.info("[GRAPH-EDIT] Calling GraphEditAgent...")
        current_spec = graph.vega_spec or {}
        
        try:
            new_spec = agent.modify_visualization(
                current_spec=current_spec,
                dataset_schema=column_metadata,
                user_query=user_query,
                history=history
            )
        except Exception as e:
            error = f"Agent failed to modify visualization: {str(e)}"
            logger.error(f"[GRAPH-EDIT] {error}")
            return False, None, None, None, None, error

        if not new_spec:
            error = "Agent returned empty specification"
            logger.error(f"[GRAPH-EDIT] {error}")
            return False, None, None, None, None, error

        # 7. Inject data URL (Optimization)
        # The agent is instructed not to touch data.url, but we ensure it here just in case
        # or if the agent generated embedded data by mistake.
        data_url = f"/api/business/{dataset.business.id}/dataset/{dataset.id}/json/"
        logger.info(f"[GRAPH-EDIT] Injecting data URL: {data_url}")
        
        if "data" not in new_spec:
            new_spec["data"] = {}
        
        # Force URL-based data source
        if "values" in new_spec["data"]:
            del new_spec["data"]["values"]
        new_spec["data"]["url"] = data_url
        
        # 8. Prepare Return Values
        # We don't use NL4DV's dialog/query IDs anymore, but we can generate UUIDs or use simple placeholders
        # to satisfy the tuple signature and for tracking if needed.
        import uuid
        dialog_id = "agent-session" 
        query_id = str(uuid.uuid4())
        
        # We can store the full agent response metadata if we want (e.g. usage stats), 
        # but for now we just return the spec as the "response" or a simple dict.
        agent_response = {"source": "GraphEditAgent", "model": agent.model}
        
        logger.info("[GRAPH-EDIT] Edit completed successfully")
        return True, new_spec, dialog_id, query_id, agent_response, None
        
    except Exception as e:
        error_msg = f"Unexpected error during graph edit: {str(e)}"
        logger.exception(f"[GRAPH-EDIT] {error_msg}")
        return False, None, None, None, None, error_msg
