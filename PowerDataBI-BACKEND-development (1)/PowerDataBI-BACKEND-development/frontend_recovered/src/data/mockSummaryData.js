/**
 * Mock summary data for Insight Summarization feature
 */

export const mockExecutiveSummary = {
  id: "summary-2025-03",
  period: "March 2025",
  generatedAt: new Date().toISOString(),
  
  overview: {
    title: "Strong Performance with Growth Opportunities",
    summary: "March 2025 showed exceptional performance with revenue growth of 23% MoM, driven primarily by North American markets and Technology sector. While overall trends are positive, attention is needed for Region B's declining sales and inventory turnover optimization.",
    sentiment: "positive", // positive, neutral, warning
    keyMetrics: {
      revenue: { value: 450000, change: "+23%", trend: "up" },
      customerSatisfaction: { value: 82, change: "+5%", trend: "up" },
      salesVolume: { value: 4500, change: "-2%", trend: "down" },
    },
  },

  keyFindings: [
    {
      id: "finding-1",
      priority: "high",
      category: "Revenue Growth",
      title: "Revenue Accelerating at Record Pace",
      description: "Revenue has grown 23% month-over-month, representing the strongest growth rate in the past 6 months. This momentum is sustainable with current market conditions.",
      impact: "positive",
      confidence: 0.92,
      relatedInsights: ["insight-trend-1"],
    },
    {
      id: "finding-2",
      priority: "critical",
      category: "Regional Performance",
      title: "Region B Requires Immediate Attention",
      description: "Region B experienced an unexpected 12% decline in sales, breaking a 3-month growth streak. Investigation into local market conditions and competitive pressures is recommended.",
      impact: "negative",
      confidence: 0.94,
      relatedInsights: ["insight-anomaly-2"],
    },
    {
      id: "finding-3",
      priority: "medium",
      category: "Market Leadership",
      title: "North America Outperforming by 35%",
      description: "North American region continues to lead with 35% higher performance than other regions, driven by strong Technology sector adoption.",
      impact: "positive",
      confidence: 0.91,
      relatedInsights: ["insight-comparison-1"],
    },
    {
      id: "finding-4",
      priority: "medium",
      category: "Forecasting",
      title: "Q2 Revenue Projected at $1.5M",
      description: "Based on current trends and seasonal patterns, Q2 revenue is forecasted to reach $1.5M, representing an 18% increase over Q1.",
      impact: "positive",
      confidence: 0.87,
      relatedInsights: ["insight-prediction-1"],
    },
  ],

  recommendations: [
    {
      id: "rec-1",
      priority: "critical",
      title: "Investigate Region B Decline",
      description: "Conduct immediate analysis of Region B market conditions, competitive landscape, and customer feedback to identify root causes of the 12% sales decline.",
      expectedImpact: "Prevent further decline, potential recovery of 8-10% in next quarter",
      timeframe: "1-2 weeks",
      effort: "medium",
      category: "Sales Recovery",
    },
    {
      id: "rec-2",
      priority: "high",
      title: "Replicate North America Success",
      description: "Analyze and document successful strategies from North American region, particularly in Technology sector, for implementation in other regions.",
      expectedImpact: "Potential 15-20% improvement in underperforming regions",
      timeframe: "1 month",
      effort: "high",
      category: "Growth Strategy",
    },
    {
      id: "rec-3",
      priority: "medium",
      title: "Optimize Marketing Investment",
      description: "Current marketing ROI is strong at 7.2x. Consider increasing marketing spend by 20-30% to capitalize on momentum while maintaining efficiency.",
      expectedImpact: "Additional $100-150K revenue per month",
      timeframe: "2-3 weeks",
      effort: "low",
      category: "Marketing",
    },
    {
      id: "rec-4",
      priority: "medium",
      title: "Improve Inventory Turnover",
      description: "Implement inventory optimization strategies to increase turnover rate from 6x to 8x per year, reducing holding costs by approximately $11,000.",
      expectedImpact: "24% reduction in holding costs",
      timeframe: "1-2 months",
      effort: "medium",
      category: "Operations",
    },
  ],

  trends: {
    positive: [
      "Revenue growth accelerating",
      "Customer satisfaction improving",
      "North America market leadership",
      "Strong marketing ROI",
    ],
    negative: [
      "Region B sales declining",
      "Inventory turnover slowing",
      "Price sensitivity increasing",
    ],
    neutral: [
      "Seasonal patterns detected",
      "Product A maintaining dominance",
    ],
  },

  riskFactors: [
    {
      risk: "Regional concentration",
      description: "Heavy reliance on North American market creates vulnerability",
      severity: "medium",
      mitigation: "Diversify revenue streams across regions",
    },
    {
      risk: "Inventory costs",
      description: "Holding costs trending upward due to slower turnover",
      severity: "low",
      mitigation: "Implement just-in-time inventory practices",
    },
  ],

  nextSteps: [
    "Schedule Region B performance review meeting",
    "Prepare North America best practices documentation",
    "Review and approve marketing budget increase",
    "Initiate inventory optimization project",
  ],
};

/**
 * Get executive summary for a specific period
 */
export function getExecutiveSummary(period = "current") {
  return mockExecutiveSummary;
}

/**
 * Get summary statistics
 */
export function getSummaryStats() {
  return {
    totalFindings: mockExecutiveSummary.keyFindings.length,
    criticalFindings: mockExecutiveSummary.keyFindings.filter(f => f.priority === "critical").length,
    totalRecommendations: mockExecutiveSummary.recommendations.length,
    highPriorityActions: mockExecutiveSummary.recommendations.filter(r => r.priority === "critical" || r.priority === "high").length,
    positiveTrends: mockExecutiveSummary.trends.positive.length,
    negativeTrends: mockExecutiveSummary.trends.negative.length,
  };
}
