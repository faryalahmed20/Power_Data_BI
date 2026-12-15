import { useState, useEffect } from "react";
import { X, RefreshCw, Filter, Sparkles } from "lucide-react";
import InsightCard from "./InsightCard";
import { generateInsights, refreshInsights } from "../../utils/insightsService";

export default function InsightsPanel({ onClose, businessId, dashboardId }) {
  const [insights, setInsights] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [filterType, setFilterType] = useState("all");
  const [filterSeverity, setFilterSeverity] = useState("all");

  // Load insights on mount
  useEffect(() => {
    if (businessId && dashboardId) {
      loadInsights();
    }
  }, [businessId, dashboardId]);

  const loadInsights = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const result = await generateInsights({ businessId, dashboardId });
      if (result.success) {
        setInsights(result.insights);
      } else {
        setError(result.message || "Failed to load insights.");
        setInsights([]);
      }
    } catch (err) {
      console.error("Failed to load insights:", err);
      setError("An error occurred while loading insights.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    setError(null);
    try {
      const result = await refreshInsights({ businessId, dashboardId });
      if (result.success) {
        setInsights(result.insights);
      } else {
        setError(result.message || "Failed to refresh insights.");
      }
    } catch (err) {
      console.error("Failed to refresh insights:", err);
      setError("An error occurred while refreshing insights.");
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleInsightAction = (insight, action) => {
    console.log("Insight action:", action, insight);
    // Handle different actions
    switch (action) {
      case "highlight":
        // TODO: Highlight related charts on dashboard
        console.log("Highlighting charts:", insight.relatedCharts);
        break;
      case "export":
        // TODO: Export insight
        console.log("Exporting insight:", insight.id);
        break;
      case "expand":
        // Already handled by InsightCard
        break;
      default:
        console.log("Unknown action:", action);
    }
  };

  // Filter insights
  const filteredInsights = insights.filter((insight) => {
    const typeMatch = filterType === "all" || insight.type === filterType;
    const severityMatch =
      filterSeverity === "all" || insight.severity === filterSeverity;
    return typeMatch && severityMatch;
  });

  // Group insights by type
  const groupedInsights = {
    trend: filteredInsights.filter((i) => i.type === "trend"),
    anomaly: filteredInsights.filter((i) => i.type === "anomaly"),
    comparison: filteredInsights.filter((i) => i.type === "comparison"),
    prediction: filteredInsights.filter((i) => i.type === "prediction"),
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm"
        onClick={onClose}
      ></div>

      {/* Panel */}
      <div className="fixed right-0 top-0 h-screen z-50 animate-in slide-in-from-right duration-300">
        <div className="bg-white flex flex-col h-full w-[480px] rounded-l-2xl shadow-2xl border-l border-gray-200">
          {/* Header */}
          <div className="flex flex-row items-center justify-between p-6 border-b border-gray-200">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: "#E8F4F8" }}
              >
                <Sparkles className="w-5 h-5" style={{ color: "#1EA7DE" }} />
              </div>
              <div>
                <h2
                  className="font-semibold text-lg"
                  style={{ color: "#2D2D7E" }}
                >
                  AI Insights
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  {filteredInsights.length} insights found
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
                aria-label="Refresh insights"
              >
                <RefreshCw
                  className={`w-5 h-5 text-gray-600 ${
                    isRefreshing ? "animate-spin" : ""
                  }`}
                />
              </button>
              <button
                onClick={onClose}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
                aria-label="Close panel"
              >
                <X className="w-5 h-5 text-gray-600" />
              </button>
            </div>
          </div>

          {/* Filters */}
          <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
            <div className="flex items-center gap-3">
              <Filter className="w-4 h-4 text-gray-500" />
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="text-sm border border-gray-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Types</option>
                <option value="trend">Trends</option>
                <option value="anomaly">Anomalies</option>
                <option value="comparison">Comparisons</option>
                <option value="prediction">Predictions</option>
              </select>
              <select
                value={filterSeverity}
                onChange={(e) => setFilterSeverity(e.target.value)}
                className="text-sm border border-gray-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Severities</option>
                <option value="positive">Positive</option>
                <option value="info">Info</option>
                <option value="warning">Warning</option>
                <option value="critical">Critical</option>
              </select>
            </div>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-y-auto p-6">
            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                {error}
              </div>
            )}
            {isLoading ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <RefreshCw className="w-8 h-8 text-blue-500 animate-spin mx-auto mb-3" />
                  <p className="text-sm text-gray-600">Generating insights...</p>
                </div>
              </div>
            ) : filteredInsights.length === 0 ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <Sparkles className="w-12 h-12 text-gray-300 mx-auto mb-3" />
                  <h3
                    className="text-lg font-semibold mb-2"
                    style={{ color: "#2D2D7E" }}
                  >
                    No Insights Found
                  </h3>
                  <p className="text-sm text-gray-600 max-w-xs mx-auto">
                    Try adjusting your filters or refresh to generate new insights.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Trends */}
                {groupedInsights.trend.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                      <span
                        className="w-1 h-4 rounded-full"
                        style={{ backgroundColor: "#8B5CF6" }}
                      ></span>
                      Trend Analysis ({groupedInsights.trend.length})
                    </h3>
                    <div className="space-y-3">
                      {groupedInsights.trend.map((insight) => (
                        <InsightCard
                          key={insight.id}
                          insight={insight}
                          onAction={handleInsightAction}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Anomalies */}
                {groupedInsights.anomaly.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                      <span
                        className="w-1 h-4 rounded-full"
                        style={{ backgroundColor: "#F59E0B" }}
                      ></span>
                      Anomaly Detection ({groupedInsights.anomaly.length})
                    </h3>
                    <div className="space-y-3">
                      {groupedInsights.anomaly.map((insight) => (
                        <InsightCard
                          key={insight.id}
                          insight={insight}
                          onAction={handleInsightAction}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Comparisons */}
                {groupedInsights.comparison.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                      <span
                        className="w-1 h-4 rounded-full"
                        style={{ backgroundColor: "#EC4899" }}
                      ></span>
                      Comparative Analysis ({groupedInsights.comparison.length})
                    </h3>
                    <div className="space-y-3">
                      {groupedInsights.comparison.map((insight) => (
                        <InsightCard
                          key={insight.id}
                          insight={insight}
                          onAction={handleInsightAction}
                        />
                      ))}
                    </div>
                  </div>
                )}

                {/* Predictions */}
                {groupedInsights.prediction.length > 0 && (
                  <div>
                    <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                      <span
                        className="w-1 h-4 rounded-full"
                        style={{ backgroundColor: "#06B6D4" }}
                      ></span>
                      Predictive Insights ({groupedInsights.prediction.length})
                    </h3>
                    <div className="space-y-3">
                      {groupedInsights.prediction.map((insight) => (
                        <InsightCard
                          key={insight.id}
                          insight={insight}
                          onAction={handleInsightAction}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
