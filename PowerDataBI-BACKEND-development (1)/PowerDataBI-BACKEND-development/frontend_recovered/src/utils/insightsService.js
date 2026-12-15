/**
 * Service for generating and managing AI-driven insights
 * Integrates with backend AI insights API
 */

import apiClient from "./apiClient";

// De-duplicate concurrent requests (e.g., React StrictMode double effects in dev)
const inFlightInsightsRequests = new Map();

/**
 * Map API type names (plural) to UI type names (singular)
 */
const TYPE_MAP = {
  trends: "trend",
  anomalies: "anomaly",
  comparisons: "comparison",
  predictions: "prediction",
  // Also accept singular forms in case the API changes
  trend: "trend",
  anomaly: "anomaly",
  comparison: "comparison",
  prediction: "prediction",
};

/**
 * Derive a severity level from insight content since the API doesn't provide one.
 * Heuristic based on keywords and change values.
 */
function deriveSeverity(insight) {
  const desc = (insight.description || "").toLowerCase();
  const change = (insight.change || "").toLowerCase();
  const title = (insight.title || "").toLowerCase();

  // Critical signals
  if (
    desc.includes("imbalance") ||
    desc.includes("severe") ||
    desc.includes("immediate attention") ||
    desc.includes("critical") ||
    desc.includes("declined") ||
    title.includes("imbalance")
  ) {
    return "critical";
  }

  // Warning signals
  if (
    desc.includes("warning") ||
    desc.includes("⚠") ||
    desc.includes("concentration") ||
    desc.includes("underperforming") ||
    title.includes("warning") ||
    title.includes("concentration")
  ) {
    return "warning";
  }

  // Positive signals
  if (
    desc.includes("leads") ||
    desc.includes("outperforms") ||
    desc.includes("strongest") ||
    desc.includes("growth") ||
    desc.includes("solid market positioning") ||
    change.startsWith("+")
  ) {
    return "positive";
  }

  // Default
  return "info";
}

/**
 * Transform a raw API insight into the shape the UI expects
 */
function transformInsight(apiInsight, index) {
  const type = TYPE_MAP[apiInsight.type] || "trend";
  const severity = deriveSeverity(apiInsight);

  // Parse confidence string like "90%" → 0.9
  let confidence = null;
  if (apiInsight.confidence) {
    const parsed = parseFloat(String(apiInsight.confidence).replace("%", ""));
    if (!isNaN(parsed)) confidence = parsed / 100;
  }

  return {
    id: `insight-${type}-${index}`,
    type,
    severity,
    title: apiInsight.title,
    description: apiInsight.description,
    details: {
      metric: apiInsight.metric || null,
      change: apiInsight.change || null,
      confidence,
      period: apiInsight.period || null,
    },
    relatedCharts: [],
    timestamp: apiInsight.timestamp || new Date().toISOString(),
    actions: [
      { label: "View Details", action: "expand" },
      { label: "Export", action: "export" },
    ],
  };
}

/**
 * Generate insights for a dashboard via the real API
 * @param {Object} options - { businessId, dashboardId, restart? }
 * @returns {Promise<Object>} { success, insights, metadata }
 */
export async function generateInsights({
  businessId,
  dashboardId,
  restart = false,
}) {
  const requestKey = `${businessId}:${dashboardId}:${restart ? "restart" : "normal"}`;
  if (inFlightInsightsRequests.has(requestKey)) {
    return inFlightInsightsRequests.get(requestKey);
  }

  const requestPromise = (async () => {
    try {
      const query = restart ? "?restart=true" : "";
      const response = await apiClient.post(
        `/business/${businessId}/dashboard/${dashboardId}/ai-insights/${query}`,
      );
      const data = response.data;

      if (data.success && data.data) {
        const rawInsights = data.data.insights || [];
        const insights = rawInsights.map((item, i) =>
          transformInsight(item, i),
        );
        return {
          success: true,
          insights,
          metadata: data.data.metadata || null,
        };
      }

      return { success: false, insights: [], message: data.message };
    } catch (error) {
      console.error("Error generating insights:", error);
      return {
        success: false,
        insights: [],
        message:
          error.response?.data?.message ||
          error.message ||
          "Failed to generate insights",
      };
    } finally {
      inFlightInsightsRequests.delete(requestKey);
    }
  })();

  inFlightInsightsRequests.set(requestKey, requestPromise);
  return requestPromise;
}

/**
 * Refresh insights (re-fetches from API)
 * @param {Object} options - { businessId, dashboardId }
 * @returns {Promise<Object>} { success, insights, metadata }
 */
export async function refreshInsights({ businessId, dashboardId }) {
  return generateInsights({ businessId, dashboardId, restart: true });
}

/**
 * Export insight as different formats
 * @param {Object} insight - Insight to export
 * @param {string} format - Export format (json, csv, pdf)
 * @returns {Object} Export result
 */
export function exportInsight(insight, format = "json") {
  const exportData = {
    insight,
    exportedAt: new Date().toISOString(),
    format,
  };

  console.log(`Exporting insight ${insight.id} as ${format}`, exportData);

  return {
    success: true,
    message: `Insight exported as ${format}`,
    data: exportData,
  };
}

/**
 * Get severity configuration (colors, icons, labels)
 * @param {string} severity - Severity level
 * @returns {Object} Severity configuration
 */
export function getSeverityConfig(severity) {
  const configs = {
    positive: {
      color: "#10B981",
      bgColor: "#ECFDF5",
      borderColor: "#A7F3D0",
      icon: "TrendingUp",
      label: "Positive",
      priority: 1,
    },
    info: {
      color: "#3B82F6",
      bgColor: "#EFF6FF",
      borderColor: "#BFDBFE",
      icon: "Info",
      label: "Information",
      priority: 2,
    },
    warning: {
      color: "#F59E0B",
      bgColor: "#FEF3C7",
      borderColor: "#FDE68A",
      icon: "AlertTriangle",
      label: "Warning",
      priority: 3,
    },
    critical: {
      color: "#EF4444",
      bgColor: "#FEE2E2",
      borderColor: "#FECACA",
      icon: "AlertCircle",
      label: "Critical",
      priority: 4,
    },
  };

  return configs[severity] || configs.info;
}

/**
 * Get type configuration (colors, icons, labels)
 * @param {string} type - Insight type
 * @returns {Object} Type configuration
 */
export function getTypeConfig(type) {
  const configs = {
    trend: {
      color: "#8B5CF6",
      icon: "TrendingUp",
      label: "Trend Analysis",
    },
    anomaly: {
      color: "#F59E0B",
      icon: "AlertTriangle",
      label: "Anomaly Detection",
    },
    comparison: {
      color: "#EC4899",
      icon: "BarChart3",
      label: "Comparative Analysis",
    },
    prediction: {
      color: "#06B6D4",
      icon: "Sparkles",
      label: "Predictive Insight",
    },
  };

  return configs[type] || configs.trend;
}
