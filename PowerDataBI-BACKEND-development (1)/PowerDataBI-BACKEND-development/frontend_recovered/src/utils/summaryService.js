/**
 * Service for generating insight summaries
 */

import { mockExecutiveSummary } from "../data/mockSummaryData";

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Generate executive summary
 * @param {Object} options - Generation options
 * @returns {Promise<Object>} Generated summary
 */
export async function generateSummary(options = {}) {
  const { period = "current", includeRecommendations = true } = options;
  
  await delay(1500); // Simulate AI processing

  return {
    success: true,
    summary: mockExecutiveSummary,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Export summary in different formats
 * @param {string} format - Export format (pdf, email, json)
 * @returns {Promise<Object>} Export result
 */
export async function exportSummary(format = "pdf") {
  await delay(800);

  return {
    success: true,
    format,
    message: `Summary exported as ${format.toUpperCase()}`,
    downloadUrl: `/downloads/summary-${Date.now()}.${format}`,
  };
}

/**
 * Get priority configuration
 * @param {string} priority - Priority level
 * @returns {Object} Priority configuration
 */
export function getPriorityConfig(priority) {
  const configs = {
    critical: {
      color: "#EF4444",
      bgColor: "#FEE2E2",
      label: "Critical",
      icon: "AlertCircle",
    },
    high: {
      color: "#F59E0B",
      bgColor: "#FEF3C7",
      label: "High",
      icon: "AlertTriangle",
    },
    medium: {
      color: "#3B82F6",
      bgColor: "#DBEAFE",
      label: "Medium",
      icon: "Info",
    },
    low: {
      color: "#10B981",
      bgColor: "#D1FAE5",
      label: "Low",
      icon: "CheckCircle",
    },
  };

  return configs[priority] || configs.medium;
}

/**
 * Get sentiment configuration
 * @param {string} sentiment - Sentiment type
 * @returns {Object} Sentiment configuration
 */
export function getSentimentConfig(sentiment) {
  const configs = {
    positive: {
      color: "#10B981",
      bgColor: "#ECFDF5",
      label: "Positive Outlook",
      icon: "TrendingUp",
    },
    neutral: {
      color: "#3B82F6",
      bgColor: "#EFF6FF",
      label: "Stable Performance",
      icon: "Minus",
    },
    warning: {
      color: "#F59E0B",
      bgColor: "#FEF3C7",
      label: "Needs Attention",
      icon: "AlertTriangle",
    },
  };

  return configs[sentiment] || configs.neutral;
}

/**
 * Format time period
 * @param {string} period - Time period
 * @returns {string} Formatted period
 */
export function formatPeriod(period) {
  if (period === "current") {
    const now = new Date();
    return now.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  }
  return period;
}

/**
 * Calculate summary score (0-100)
 * @param {Object} summary - Summary object
 * @returns {number} Overall score
 */
export function calculateSummaryScore(summary) {
  const { keyFindings, trends } = summary;
  
  // Count positive vs negative findings
  const positiveFindings = keyFindings.filter(f => f.impact === "positive").length;
  const negativeFindings = keyFindings.filter(f => f.impact === "negative").length;
  
  const positiveTrends = trends.positive.length;
  const negativeTrends = trends.negative.length;
  
  // Calculate weighted score
  const findingsScore = ((positiveFindings - negativeFindings) / keyFindings.length) * 50 + 50;
  const trendsScore = ((positiveTrends - negativeTrends) / (positiveTrends + negativeTrends)) * 50 + 50;
  
  return Math.round((findingsScore + trendsScore) / 2);
}
