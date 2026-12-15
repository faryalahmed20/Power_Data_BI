import {
  Sparkles,
  TrendingUp,
  PieChart,
  BarChart3,
  Calendar,
} from "lucide-react";
import { useEffect, useState } from "react";
import apiClient from "../../utils/apiClient";

export default function PromptSuggestions({
  onSelectSuggestion,
  businessId,
  dashboardId,
}) {
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!businessId || !dashboardId) {
      setSuggestions([]);
      setLoading(false);
      return;
    }

    let mounted = true;
    async function fetchSuggestions() {
      setLoading(true);
      setError(null);
      try {
        const res = await apiClient.get(
          `business/${businessId}/dashboard/${dashboardId}/visualization-queries`,
        );
        const responseData = res?.data;
        const queries = Array.isArray(responseData)
          ? responseData
          : Array.isArray(responseData?.data)
            ? responseData.data
            : [];
        if (mounted) setSuggestions(queries);
      } catch (err) {
        if (mounted) setError(err);
      } finally {
        if (mounted) setLoading(false);
      }
    }
    fetchSuggestions();
    return () => {
      mounted = false;
    };
  }, [businessId, dashboardId]);

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="text-center">
        <div
          className="w-12 h-12 mx-auto mb-3 rounded-xl flex items-center justify-center"
          style={{ backgroundColor: "#E8F4F8" }}
        >
          <Sparkles className="w-6 h-6" style={{ color: "#1EA7DE" }} />
        </div>
        <h3 className="font-semibold mb-1" style={{ color: "#2D2D7E" }}>
          Ask Power Data BI
        </h3>
        <p className="text-xs text-gray-600">
          Try these example prompts to get started
        </p>
      </div>
      {/* Tip */}
      <div className="mt-4 p-3 rounded-lg bg-linear-to-r from-purple-50 to-blue-50 border border-purple-100">
        <p className="text-xs text-gray-700">
          <span className="font-semibold" style={{ color: "#2D2D7E" }}>
            💡 Tip:
          </span>{" "}
          You can ask questions in plain English. Be specific about time
          periods, metrics, and dimensions for best results.
        </p>
      </div>
      <div className="space-y-2">
        {loading ? (
          <p className="text-sm text-gray-500">Loading suggestions…</p>
        ) : error ? (
          <p className="text-sm text-red-500">Failed to load suggestions</p>
        ) : suggestions.length === 0 ? (
          <p className="text-sm text-gray-500">No suggestions available.</p>
        ) : (
          suggestions.map((text, idx) => (
            <button
              key={idx}
              onClick={() => onSelectSuggestion(text)}
              className="w-full text-left p-3 rounded-lg border border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition-all duration-200 group"
            >
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-gray-100 group-hover:bg-blue-100 transition-colors">
                  <TrendingUp className="w-4 h-4 text-gray-600 group-hover:text-blue-600 transition-colors" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-700 group-hover:text-gray-900 leading-snug">
                    {text}
                  </p>
                </div>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
