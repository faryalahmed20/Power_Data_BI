/**
 * Mock API service for processing natural language prompts
 * Simulates backend AI processing and chart generation
 */

// Simulated delay to mimic API call
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Mock chart configurations based on prompt keywords
const chartTemplates = {
  revenue: {
    type: "line",
    title: "Revenue Trends",
    description: "Monthly revenue performance over time",
  },
  sales: {
    type: "bar",
    title: "Sales Analysis",
    description: "Sales breakdown by category",
  },
  region: {
    type: "bar",
    title: "Regional Performance",
    description: "Performance comparison across regions",
  },
  product: {
    type: "bar",
    title: "Product Performance",
    description: "Top products by revenue",
  },
  comparison: {
    type: "grouped-bar",
    title: "Period Comparison",
    description: "Comparative analysis across time periods",
  },
  trend: {
    type: "line",
    title: "Trend Analysis",
    description: "Historical trends and patterns",
  },
};

/**
 * Process a natural language prompt and return chart configurations
 * @param {string} prompt - The user's natural language query
 * @returns {Promise<Object>} - Processing result with charts and insights
 */
export async function processPrompt(prompt) {
  // Simulate processing time
  await delay(5500); // Total time for all loading stages

  const promptLower = prompt.toLowerCase();
  const charts = [];

  // Simple keyword matching to determine which charts to generate
  if (promptLower.includes("revenue") || promptLower.includes("income")) {
    charts.push({
      id: `chart-${Date.now()}-1`,
      ...chartTemplates.revenue,
      prompt: prompt,
    });
  }

  if (promptLower.includes("sales")) {
    charts.push({
      id: `chart-${Date.now()}-2`,
      ...chartTemplates.sales,
      prompt: prompt,
    });
  }

  if (promptLower.includes("region") || promptLower.includes("location")) {
    charts.push({
      id: `chart-${Date.now()}-3`,
      ...chartTemplates.region,
      prompt: prompt,
    });
  }

  if (promptLower.includes("product") || promptLower.includes("top")) {
    charts.push({
      id: `chart-${Date.now()}-4`,
      ...chartTemplates.product,
      prompt: prompt,
    });
  }

  if (
    promptLower.includes("compare") ||
    promptLower.includes("vs") ||
    promptLower.includes("versus")
  ) {
    charts.push({
      id: `chart-${Date.now()}-5`,
      ...chartTemplates.comparison,
      prompt: prompt,
    });
  }

  if (promptLower.includes("trend")) {
    charts.push({
      id: `chart-${Date.now()}-6`,
      ...chartTemplates.trend,
      prompt: prompt,
    });
  }

  // Default chart if no keywords matched
  if (charts.length === 0) {
    charts.push({
      id: `chart-${Date.now()}-default`,
      type: "bar",
      title: "Data Analysis",
      description: "Analysis based on your query",
      prompt: prompt,
    });
  }

  // Generate mock insights
  const insights = [
    {
      type: "info",
      message: `Generated ${charts.length} visualization${charts.length > 1 ? "s" : ""} based on your query.`,
    },
  ];

  return {
    success: true,
    charts,
    insights,
    timestamp: new Date().toISOString(),
  };
}

/**
 * Validate a prompt before processing
 * @param {string} prompt - The prompt to validate
 * @returns {Object} - Validation result
 */
export function validatePrompt(prompt) {
  if (!prompt || prompt.trim().length === 0) {
    return {
      valid: false,
      error: "Please enter a prompt",
    };
  }

  if (prompt.trim().length < 5) {
    return {
      valid: false,
      error: "Prompt is too short. Please be more specific.",
    };
  }

  if (prompt.trim().length > 500) {
    return {
      valid: false,
      error: "Prompt is too long. Please keep it under 500 characters.",
    };
  }

  return {
    valid: true,
  };
}

/**
 * Get prompt suggestions based on available data
 * @returns {Array} - Array of suggested prompts
 */
export function getPromptSuggestions() {
  return [
    "Show me revenue trends for the last 6 months",
    "Compare sales performance by region",
    "What are my top 5 products by revenue?",
    "Show Q1 vs Q2 performance metrics",
    "Analyze customer growth trends",
    "Display monthly sales breakdown",
  ];
}
