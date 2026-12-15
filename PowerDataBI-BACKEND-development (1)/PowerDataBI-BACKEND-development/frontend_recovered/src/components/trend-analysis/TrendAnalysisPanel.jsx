import { useEffect, useState } from "react";
import {
  X,
  ArrowLeft,
  Send,
  Sparkles,
  BarChart3,
  Lightbulb,
  Target,
  Info,
  Calendar,
  Database,
  FileDown,
} from "lucide-react";
import { analyzeTrends } from "../../services/dashboardService";
import apiClient from "../../utils/apiClient";
import { downloadTrendAnalysisPdf } from "../../utils/exportTrendAnalysis";

function normalizeUnbalancedBold(text) {
  if (!text) return "";

  let normalized = text;

  // Handle malformed style like: "Channel dominance:** ..."
  normalized = normalized.replace(/^([^*\n][^:\n]*?):\*\*\s*/, "**$1:** ");

  // Handle malformed style like: "Invest further...segment**, ..."
  normalized = normalized.replace(/^([^*\n]+?)\*\*(?=\s*[,.;:!?])/, "**$1**");

  return normalized;
}

function parseMarkdownLine(text) {
  if (!text) return null;

  const normalized = normalizeUnbalancedBold(text);
  const parts = normalized.split(/(\*\*.*?\*\*)/g);

  return parts.map((part, index) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={index} className="font-semibold text-gray-900">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    ),
  );
}

export default function TrendAnalysisPanel({
  onClose,
  businessId,
  dashboardId,
}) {
  const [question, setQuestion] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [suggestions, setSuggestions] = useState([]);
  const [suggestionsLoading, setSuggestionsLoading] = useState(true);

  useEffect(() => {
    if (!businessId || !dashboardId) {
      setSuggestions([]);
      setSuggestionsLoading(false);
      return;
    }

    let mounted = true;

    async function fetchSuggestions() {
      setSuggestionsLoading(true);
      try {
        const res = await apiClient.get(
          `business/${businessId}/dashboard/${dashboardId}/trend-analyzer-queries`,
        );
        const responseData = res?.data;
        const queries = Array.isArray(responseData)
          ? responseData
          : Array.isArray(responseData?.data)
            ? responseData.data
            : [];

        if (mounted) setSuggestions(queries);
      } catch {
        if (mounted) setSuggestions([]);
      } finally {
        if (mounted) setSuggestionsLoading(false);
      }
    }

    fetchSuggestions();

    return () => {
      mounted = false;
    };
  }, [businessId, dashboardId]);

  const handleAnalyze = async () => {
    if (!question.trim() || !businessId || !dashboardId) return;

    setIsLoading(true);
    setError(null);
    try {
      const response = await analyzeTrends(businessId, dashboardId, question);
      if (response.success && response.data) {
        // The analysis fields are nested inside response.data.result
        const analysisData = response.data.result || response.data;
        setResult(analysisData);
      } else {
        setError(response.message || "Analysis failed. Please try again.");
      }
    } catch (err) {
      console.error("Analysis failed:", err);
      setError("An error occurred while analyzing trends.");
    } finally {
      setIsLoading(false);
    }
  };

  const resetAnalysis = () => {
    setResult(null);
    setQuestion("");
    setError(null);
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleAnalyze();
    }
  };

  const handleDownloadPdf = async () => {
    if (!result) return;

    setIsExporting(true);
    try {
      await downloadTrendAnalysisPdf(result, question);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm"
        onClick={onClose}
      />

      <div className="fixed right-0 top-0 h-screen z-50 w-[600px] bg-white shadow-2xl animate-in slide-in-from-right duration-300 flex flex-col">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 p-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center">
              <Sparkles className="w-6 h-6 text-indigo-600" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900 leading-tight">
                Trend Analyzer
              </h2>
              <p className="text-sm text-gray-500">
                AI-Powered Business Intelligence
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto bg-gray-50/30 flex flex-col">
          {!result ? (
            // --- Input State ---
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
              <div className="bg-white p-4 rounded-full shadow-lg mb-6 shadow-indigo-100">
                <Sparkles className="w-12 h-12 text-indigo-500" />
              </div>
              <h3 className="text-2xl font-bold text-gray-800 mb-2">
                What would you like to know?
              </h3>
              <p className="text-gray-500 mb-8 max-w-md">
                Ask about sales trends, customer behavior, or operational costs.
                I'll analyze historical data to find the answers.
              </p>

              {error && (
                <div className="w-full max-w-md mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
                  {error}
                </div>
              )}

              <div className="w-full max-w-md relative">
                <textarea
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyDown={handleKeyPress}
                  placeholder="e.g., Why did sales drop in November compared to March?"
                  className="w-full p-4 pr-12 rounded-xl border border-gray-200 shadow-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 resize-none h-32 text-gray-700 text-sm"
                />
                <button
                  onClick={handleAnalyze}
                  disabled={!question.trim() || isLoading}
                  className="absolute bottom-3 right-3 p-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                >
                  {isLoading ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Send className="w-5 h-5" />
                  )}
                </button>
              </div>

              <div className="w-full max-w-md mt-4 text-left">
                <p className="text-xs font-medium text-gray-500 mb-2">
                  Try a suggestion
                </p>
                {suggestionsLoading ? (
                  <p className="text-sm text-gray-400">Loading suggestions…</p>
                ) : suggestions.length === 0 ? (
                  <p className="text-sm text-gray-400">
                    No suggestions available.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {suggestions.map((suggestion, index) => (
                      <button
                        key={index}
                        onClick={() => setQuestion(suggestion)}
                        className="px-3 py-2 rounded-full border border-gray-200 bg-white text-xs text-gray-700 hover:border-indigo-300 hover:text-indigo-700 transition-colors text-left"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              
            </div>
          ) : (
            // --- Results State ---
            <div className="p-6 space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex items-center justify-between gap-3">
                <button
                  onClick={resetAnalysis}
                  className="text-sm text-gray-500 hover:text-indigo-600 flex items-center gap-1 font-medium transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" /> Ask a new question
                </button>
                <button
                  onClick={handleDownloadPdf}
                  disabled={isExporting}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-sm font-semibold text-white shadow-sm hover:shadow transition-all"
                  style={{ backgroundColor: "#2D2D7E" }}
                >
                  <FileDown className="w-4 h-4" />
                  {isExporting ? "Preparing PDF..." : "Download PDF"}
                </button>
              </div>

              {/* General Observation */}
              {result.general_observation && (
                <div className="bg-white rounded-xl shadow-sm border border-indigo-100 overflow-hidden">
                  <div className="bg-linear-to-r from-indigo-50 to-white px-6 py-4 border-b border-indigo-100">
                    <h3 className="font-bold text-indigo-900 flex items-center gap-2">
                      <Sparkles className="w-4 h-4" /> AI Analysis
                    </h3>
                  </div>
                  <div className="p-6 text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                    {parseMarkdownLine(result.general_observation)}
                  </div>
                </div>
              )}

              {/* Key Metrics */}
              {result.key_metrics &&
                Object.keys(result.key_metrics).length > 0 && (
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 mb-4 uppercase tracking-wide flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-indigo-500" /> Key
                      Metrics
                    </h3>
                    <div className="grid grid-cols-2 gap-3">
                      {Object.entries(result.key_metrics).map(
                        ([key, value], i) => (
                          <div
                            key={i}
                            className="bg-white border border-gray-100 p-4 rounded-xl shadow-sm hover:shadow-md transition-shadow"
                          >
                            <span className="text-xs font-medium text-gray-500 block mb-1">
                              {key.replace(/^-\s*/, "")}
                            </span>
                            <span className="text-lg font-bold text-gray-900">
                              {parseMarkdownLine(value)}
                            </span>
                          </div>
                        ),
                      )}
                    </div>
                  </div>
                )}

              {/* Key Findings */}
              {result.key_findings && result.key_findings.length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-gray-900 mb-4 uppercase tracking-wide flex items-center gap-2">
                    <Lightbulb className="w-4 h-4 text-amber-500" /> Key
                    Findings
                  </h3>
                  <div className="space-y-3">
                    {result.key_findings.map((finding, i) => (
                      <div
                        key={i}
                        className="bg-white border border-gray-100 rounded-xl p-4 shadow-sm flex gap-3 items-start"
                      >
                        <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                          {i + 1}
                        </div>
                        <p className="text-sm text-gray-700 leading-relaxed">
                          {parseMarkdownLine(finding)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Recommendations */}
              {result.recommendations && result.recommendations.length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-gray-900 mb-4 uppercase tracking-wide flex items-center gap-2">
                    <Target className="w-4 h-4 text-green-500" />{" "}
                    Recommendations
                  </h3>
                  <div className="space-y-3">
                    {result.recommendations.map((rec, i) => (
                      <div
                        key={i}
                        className="bg-white border-l-4 border-green-400 rounded-r-xl p-4 shadow-sm"
                      >
                        <div className="flex gap-3 items-start">
                          <div className="w-6 h-6 rounded-full bg-green-100 text-green-700 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                            {i + 1}
                          </div>
                          <p className="text-sm text-gray-700 leading-relaxed">
                            {parseMarkdownLine(rec)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Conclusion */}
              {result.conclusion && (
                <div className="bg-gray-100 rounded-xl p-6">
                  <h3 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                    <Info className="w-4 h-4" /> Conclusion
                  </h3>
                  <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line">
                    {parseMarkdownLine(result.conclusion)}
                  </p>
                </div>
              )}

              {/* Metadata Footer */}
              {result.metadata && (
                <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                  <div className="flex flex-wrap gap-4 text-xs text-gray-500">
                    {result.metadata.dataset_name && (
                      <span className="flex items-center gap-1">
                        <Database className="w-3 h-3" />
                        {result.metadata.dataset_name}
                      </span>
                    )}
                    {result.metadata.period_analyzed && (
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        {result.metadata.period_analyzed}
                      </span>
                    )}
                    {result.metadata.records_analyzed && (
                      <span>
                        {result.metadata.records_analyzed} records analyzed
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
