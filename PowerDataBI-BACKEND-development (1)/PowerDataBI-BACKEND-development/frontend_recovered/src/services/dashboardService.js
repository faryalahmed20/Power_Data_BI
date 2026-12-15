import apiClient from "../utils/apiClient";

/**
 * Create a new dashboard
 * @param {number} businessId - Business ID
 * @param {string} title - Dashboard title
 * @param {string} description - Dashboard description
 * @param {number[]} datasetIds - Array of dataset IDs
 * @param {Object[]} contextQuestions - Array of context questions with answers
 * @returns {Promise<Object>} - { success, message, data }
 */
export const createDashboard = async (
  businessId,
  title,
  description,
  datasetIds,
  contextQuestions = [],
) => {
  try {
    const response = await apiClient.post(
      `/business/${businessId}/dashboard/`,
      {
        title,
        description,
        dataset_ids: datasetIds,
        context_questions: contextQuestions,
      },
    );
    return response.data;
  } catch (error) {
    console.error("Error creating dashboard:", error);
    return {
      success: false,
      message:
        error.response?.data?.message ||
        error.message ||
        "Failed to create dashboard",
      data: null,
    };
  }
};

/**
 * Get all dashboards for a business
 * @param {number} businessId - Business ID
 * @returns {Promise<Object>} - { success, message, data[] }
 */
export const getAllDashboards = async (businessId) => {
  try {
    const response = await apiClient.get(`/business/${businessId}/dashboard/`);
    return response.data;
  } catch (error) {
    console.error("Error fetching dashboards:", error);
    return {
      success: false,
      message:
        error.response?.data?.message ||
        error.message ||
        "Failed to fetch dashboards",
      data: [],
    };
  }
};

/**
 * Get dashboard details
 * @param {number} businessId - Business ID
 * @param {number} dashboardId - Dashboard ID
 * @returns {Promise<Object>} - { success, message, data }
 */
export const getDashboardDetails = async (businessId, dashboardId) => {
  try {
    const response = await apiClient.get(
      `/business/${businessId}/dashboard/${dashboardId}/`,
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching dashboard details:", error);
    return {
      success: false,
      message:
        error.response?.data?.message ||
        error.message ||
        "Failed to fetch dashboard details",
      data: null,
    };
  }
};

/**
 * Delete a dashboard
 * @param {number} businessId - Business ID
 * @param {number} dashboardId - Dashboard ID
 * @returns {Promise<Object>} - { success, message, data }
 */
export const deleteDashboard = async (businessId, dashboardId) => {
  try {
    const response = await apiClient.delete(
      `/business/${businessId}/dashboard/${dashboardId}/`,
    );
    const raw = response.data;
    if (raw && typeof raw.success === "boolean") return raw;
    return {
      success: true,
      message: raw?.message || "Deleted successfully",
      data: raw,
    };
  } catch (error) {
    console.error("Error deleting dashboard:", error);
    return {
      success: false,
      message:
        error.response?.data?.message ||
        error.message ||
        "Failed to delete dashboard",
      data: null,
    };
  }
};

/**
 * Update dashboard (title and/or description)
 * @param {number} businessId - Business ID
 * @param {number} dashboardId - Dashboard ID
 * @param {Object} updates - { title?, description? }
 * @returns {Promise<Object>} - { success, message, data }
 */
export const updateDashboard = async (businessId, dashboardId, updates) => {
  try {
    const response = await apiClient.patch(
      `/business/${businessId}/dashboard/${dashboardId}/`,
      updates,
    );
    return response.data;
  } catch (error) {
    console.error("Error updating dashboard:", error);
    return {
      success: false,
      message:
        error.response?.data?.message ||
        error.message ||
        "Failed to update dashboard",
      data: null,
    };
  }
};

/**
 * Get visualization status for polling
 * @param {number} businessId - Business ID
 * @param {number} dashboardId - Dashboard ID
 * @param {number} graphId - Graph ID
 * @returns {Promise<Object>} - { success, message, data }
 */
export const getVisualizationStatus = async (
  businessId,
  dashboardId,
  graphId,
) => {
  try {
    const response = await apiClient.get(
      `/business/${businessId}/dashboard/${dashboardId}/graphs/${graphId}/status/`,
    );
    const raw = response.data;
    // Normalize: some endpoints return { success, data } wrapper; others return the
    // status object directly. Always return the { success, data } shape so polling
    // hooks can use a consistent check.
    if (raw && typeof raw.success === "boolean") {
      return raw; // already wrapped
    }
    return { success: true, data: raw };
  } catch (error) {
    console.error("Error fetching visualization status:", error);
    return {
      success: false,
      message:
        error.response?.data?.message ||
        error.message ||
        "Failed to fetch status",
      data: null,
    };
  }
};

/**
 * Generate a new visualization (graph)
 * @param {number} businessId - Business ID
 * @param {number} dashboardId - Dashboard ID
 * @param {string} query - User query for graph generation
 * @returns {Promise<Object>} - { success, message, data }
 */
export const generateVisualization = async (businessId, dashboardId, query) => {
  try {
    const response = await apiClient.post(
      `/business/${businessId}/dashboard/${dashboardId}/graphs/generate/`,
      { query },
    );
    return response.data;
  } catch (error) {
    console.error("Error generating visualization:", error);
    return {
      success: false,
      message:
        error.response?.data?.message ||
        error.message ||
        "Failed to generate visualization",
      data: null,
    };
  }
};

/**
 * Get prompt history for a dashboard
 * @param {number} businessId - Business ID
 * @param {number} dashboardId - Dashboard ID
 * @returns {Promise<Object>} - { success, message, data }
 */
export const getPromptHistory = async (businessId, dashboardId) => {
  try {
    const response = await apiClient.get(
      `/business/${businessId}/dashboard/${dashboardId}/prompt-history/`,
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching prompt history:", error);
    return {
      success: false,
      message:
        error.response?.data?.message ||
        error.message ||
        "Failed to fetch prompt history",
      data: null,
    };
  }
};

/**
 * Get edit history for a specific graph
 * @param {number} businessId - Business ID
 * @param {number} dashboardId - Dashboard ID
 * @param {number} graphId - Graph ID
 * @returns {Promise<Object>} - { success, message, data }
 */
export const getGraphEditHistory = async (businessId, dashboardId, graphId) => {
  try {
    const response = await apiClient.get(
      `/business/${businessId}/dashboard/${dashboardId}/graphs/${graphId}/history/`,
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching graph edit history:", error);
    return {
      success: false,
      message:
        error.response?.data?.message ||
        error.message ||
        "Failed to fetch edit history",
      data: null,
    };
  }
};

/**
 * Get all graphs for a dashboard
 * @param {number} businessId - Business ID
 * @param {number} dashboardId - Dashboard ID
 * @returns {Promise<Object>} - { success, message, data }
 */
export const getAllGraphs = async (businessId, dashboardId) => {
  try {
    const response = await apiClient.get(
      `/business/${businessId}/dashboard/${dashboardId}/graphs/`,
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching graphs:", error);
    return {
      success: false,
      message:
        error.response?.data?.message ||
        error.message ||
        "Failed to fetch graphs",
      data: null,
    };
  }
};

/**
 * Update a graph (title and/or description)
 * @param {number} businessId - Business ID
 * @param {number} dashboardId - Dashboard ID
 * @param {number} graphId - Graph ID
 * @param {Object} updates - { title?, description?, vega_spec? }
 * @returns {Promise<Object>} - { success, message, data }
 */
export const updateGraph = async (
  businessId,
  dashboardId,
  graphId,
  updates,
) => {
  try {
    const response = await apiClient.patch(
      `/business/${businessId}/dashboard/${dashboardId}/graphs/${graphId}/`,
      updates,
    );
    const raw = response.data;
    if (raw && typeof raw.success === "boolean") return raw;
    return {
      success: true,
      message: raw?.message || "Updated successfully",
      data: raw,
    };
  } catch (error) {
    console.error("Error updating graph:", error);
    return {
      success: false,
      message:
        error.response?.data?.message ||
        error.message ||
        "Failed to update graph",
      data: null,
    };
  }
};

/**
 * Edit graph by prompt (async operation)
 * @param {number} businessId - Business ID
 * @param {number} dashboardId - Dashboard ID
 * @param {number} graphId - Graph ID
 * @param {string} query - User query for editing the graph
 * @returns {Promise<Object>} - { success, message, data }
 */
export const editGraphByPrompt = async (
  businessId,
  dashboardId,
  graphId,
  query,
) => {
  try {
    const response = await apiClient.post(
      `/business/${businessId}/dashboard/${dashboardId}/graphs/${graphId}/edit/`,
      { query },
    );
    const raw = response.data;
    if (raw && typeof raw.success === "boolean") return raw;
    return {
      success: true,
      message: raw?.message || "Edit initiated",
      data: raw,
    };
  } catch (error) {
    console.error("Error editing graph by prompt:", error);
    return {
      success: false,
      message:
        error.response?.data?.message ||
        error.message ||
        "Failed to edit graph",
      data: null,
    };
  }
};

/**
 * Delete a graph
 * @param {number} businessId - Business ID
 * @param {number} dashboardId - Dashboard ID
 * @param {number} graphId - Graph ID
 * @returns {Promise<Object>} - { success, message, data }
 */
export const deleteGraph = async (businessId, dashboardId, graphId) => {
  try {
    const response = await apiClient.delete(
      `/business/${businessId}/dashboard/${dashboardId}/graphs/${graphId}/`,
    );
    const raw = response.data;
    if (raw && typeof raw.success === "boolean") return raw;
    return {
      success: true,
      message: raw?.message || "Deleted successfully",
      data: raw,
    };
  } catch (error) {
    console.error("Error deleting graph:", error);
    return {
      success: false,
      message:
        error.response?.data?.message ||
        error.message ||
        "Failed to delete graph",
      data: null,
    };
  }
};

/**
 * Batch update graph layouts
 * @param {number} businessId - Business ID
 * @param {number} dashboardId - Dashboard ID
 * @param {Array} layoutUpdates - Array of {graph_id, layout_config}
 * @returns {Promise<Object>} - { success, message, data }
 */
export const batchUpdateGraphLayouts = async (
  businessId,
  dashboardId,
  layoutUpdates,
) => {
  try {
    const response = await apiClient.post(
      `/business/${businessId}/dashboard/${dashboardId}/graphs/batch-update-layout/`,
      { updates: layoutUpdates },
    );
    const raw = response.data;
    if (raw && typeof raw.success === "boolean") return raw;
    return {
      success: true,
      message: raw?.message || "Layouts updated successfully",
      data: raw,
    };
  } catch (error) {
    console.error("Error batch updating layouts:", error);
    return {
      success: false,
      message:
        error.response?.data?.message ||
        error.message ||
        "Failed to update layouts",
      data: null,
    };
  }
};

/**
 * Analyze trends for a dashboard
 * @param {number} businessId - Business ID
 * @param {number} dashboardId - Dashboard ID
 * @param {string} query - User question for trend analysis
 * @returns {Promise<Object>} - { success, message, data }
 */
export const analyzeTrends = async (businessId, dashboardId, question) => {
  try {
    const response = await apiClient.post(
      `/business/${businessId}/dashboard/${dashboardId}/trend-analyze/`,
      { question },
    );
    return response.data;
  } catch (error) {
    console.error("Error analyzing trends:", error);
    return {
      success: false,
      message:
        error.response?.data?.message ||
        error.message ||
        "Failed to analyze trends",
      data: null,
    };
  }
};

/**
 * Run causal analysis for a dashboard
 * @param {number} businessId - Business ID
 * @param {number} dashboardId - Dashboard ID
 * @param {string|null} outcomeColumn - Column to use as outcome (null = auto-select)
 * @param {boolean} restart - Whether to force regeneration of the analysis
 * @returns {Promise<Object>} - { success, message, data }
 */
export const runCausalAnalysis = async (
  businessId,
  dashboardId,
  outcomeColumn = null,
  restart = false,
) => {
  try {
    const body = outcomeColumn ? { outcome_column: outcomeColumn } : {};
    const query = restart ? "?restart=true" : "";
    const response = await apiClient.post(
      `/business/${businessId}/dashboard/${dashboardId}/causal-analysis/${query}`,
      body,
    );
    return response.data;
  } catch (error) {
    console.error("Error running causal analysis:", error);
    return {
      success: false,
      message:
        error.response?.data?.message ||
        error.message ||
        "Failed to run causal analysis",
      data: null,
    };
  }
};

/**
 * Simulate causal analysis with adjusted driver values
 * @param {number} businessId - Business ID
 * @param {number} dashboardId - Dashboard ID
 * @param {string} outcomeColumn - Outcome column name
 * @param {Array} drivers - [{ column_name, coefficient }]
 * @param {Object} adjustments - { [column_name]: value }
 * @returns {Promise<Object>} - { success, message, data }
 */
export const simulateCausalAnalysis = async (
  businessId,
  dashboardId,
  outcomeColumn,
  drivers,
  adjustments,
) => {
  try {
    const response = await apiClient.post(
      `/business/${businessId}/dashboard/${dashboardId}/causal-analysis/simulate/`,
      { outcome_column: outcomeColumn, drivers, adjustments },
    );
    return response.data;
  } catch (error) {
    console.error("Error simulating causal analysis:", error);
    return {
      success: false,
      message:
        error.response?.data?.message ||
        error.message ||
        "Failed to simulate causal analysis",
      data: null,
    };
  }
};

/**
 * Get executive summary for a dashboard
 * @param {number} businessId - Business ID
 * @param {number} dashboardId - Dashboard ID
 * @param {boolean} restart - Whether to force regeneration of the summary
 * @returns {Promise<Object>} - { success, message, data }
 */
export const getExecutiveSummary = async (
  businessId,
  dashboardId,
  restart = false,
) => {
  try {
    const query = restart ? "?restart=true" : "";
    const response = await apiClient.post(
      `/business/${businessId}/dashboard/${dashboardId}/executive-summary/${query}`,
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching executive summary:", error);
    return {
      success: false,
      message:
        error.response?.data?.message ||
        error.message ||
        "Failed to fetch executive summary",
      data: null,
    };
  }
};
