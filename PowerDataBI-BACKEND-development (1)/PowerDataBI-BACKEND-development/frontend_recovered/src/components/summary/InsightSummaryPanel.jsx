import { useState, useEffect } from "react";
import {
  X,
  FileText,
  FileDown,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  Lightbulb,
  Target,
  RefreshCw,
  AlertCircle,
  Loader2,
  Calendar,
} from "lucide-react";
import { getExecutiveSummary } from "../../services/dashboardService";
import { downloadAsPdf, downloadAsDocx } from "../../utils/exportSummary";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const fmt = (dateStr) => {
  if (!dateStr) return "—";
  try {
    return new Date(dateStr).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return dateStr;
  }
};

/** Render a string that may contain **bold** markdown markers as JSX */
function parseMarkdownLine(text) {
  if (!text) return null;
  const parts = text.split(/(\*\*.*?\*\*)/g);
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

// ─── Section Header ───────────────────────────────────────────────────────────
function SectionHeader({ icon, label, count, color = "#1EA7DE" }) {
  const Icon = icon;
  return (
    <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3 flex items-center gap-2">
      <Icon className="w-3.5 h-3.5" style={{ color }} />
      {label}
      {count !== undefined && (
        <span
          className="ml-auto text-xs font-semibold px-2 py-0.5 rounded-full"
          style={{ backgroundColor: "#f0f0fc", color: "#2D2D7E" }}
        >
          {count}
        </span>
      )}
    </h3>
  );
}

// ─── Main Panel ───────────────────────────────────────────────────────────────
export default function InsightSummaryPanel({
  onClose,
  businessId,
  dashboardId,
}) {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = async (restart = false) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await getExecutiveSummary(businessId, dashboardId, restart);
      if (res.success && res.data) {
        setData(res.data);
      } else {
        setError(res.message || "Failed to load executive summary");
      }
    } catch (err) {
      setError("An unexpected error occurred");
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [businessId, dashboardId]);

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Panel */}
      <div className="fixed right-0 top-0 h-screen z-50 w-[620px] bg-white shadow-2xl animate-in slide-in-from-right duration-300 flex flex-col">
        {/* ── Header ── */}
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ backgroundColor: "#E8F4F8" }}
            >
              <FileText className="w-5 h-5" style={{ color: "#1EA7DE" }} />
            </div>
            <div>
              <h2 className="text-lg font-bold" style={{ color: "#2D2D7E" }}>
                Executive Summary
              </h2>
              {data?.generated_at && (
                <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {fmt(data.generated_at)}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {data && (
              <>
                <button
                  onClick={() => downloadAsPdf(data)}
                  title="Download as PDF"
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors flex items-center gap-1 text-xs text-gray-500 font-medium"
                >
                  <FileDown className="w-4 h-4" />
                  PDF
                </button>
                <button
                  onClick={() => downloadAsDocx(data)}
                  title="Download as Word"
                  className="p-2 hover:bg-gray-100 rounded-lg transition-colors flex items-center gap-1 text-xs text-gray-500 font-medium"
                >
                  <FileDown className="w-4 h-4" />
                  DOCX
                </button>
              </>
            )}
            <button
              onClick={() => load(true)}
              disabled={isLoading}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors disabled:opacity-50"
              title="Refresh"
            >
              <RefreshCw
                className={`w-4 h-4 text-gray-500 ${isLoading ? "animate-spin" : ""}`}
              />
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="w-5 h-5 text-gray-500" />
            </button>
          </div>
        </div>

        {/* ── Content ── */}
        <div className="flex-1 overflow-y-auto p-6 bg-gray-50/20">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-full gap-4">
              <Loader2
                className="w-10 h-10 animate-spin"
                style={{ color: "#2D2D7E" }}
              />
              <p className="text-sm font-medium text-gray-500">
                Generating summary...
              </p>
              <p className="text-xs text-gray-400">
                Analyzing your dashboard data
              </p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center h-full gap-4">
              <div className="w-12 h-12 rounded-2xl bg-red-50 flex items-center justify-center">
                <AlertCircle className="w-6 h-6 text-red-500" />
              </div>
              <div className="text-center">
                <p className="font-semibold text-gray-800 mb-1">
                  Failed to Load
                </p>
                <p className="text-sm text-gray-500 max-w-xs">{error}</p>
              </div>
              <button
                onClick={load}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white"
                style={{ backgroundColor: "#2D2D7E" }}
              >
                <RefreshCw className="w-4 h-4" />
                Retry
              </button>
            </div>
          ) : data ? (
            <div className="space-y-6">
              {/* ── Overall Outlook ── */}
              {data.overall_outlook && (
                <div
                  className="rounded-xl p-4 border"
                  style={{
                    background:
                      "linear-gradient(135deg, #f0f0fc 0%, #ffffff 100%)",
                    borderColor: "#d8d8f0",
                  }}
                >
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                    Overall Outlook
                  </p>
                  <p className="text-sm text-gray-700 leading-relaxed">
                    {parseMarkdownLine(data.overall_outlook)}
                  </p>
                </div>
              )}

              {/* ── Key Findings ── */}
              {data.key_findings?.length > 0 && (
                <div>
                  <SectionHeader
                    icon={Target}
                    label="Key Findings"
                    count={data.key_findings.length}
                    color="#1EA7DE"
                  />
                  <div className="space-y-2">
                    {data.key_findings.map((finding, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-3 bg-white rounded-lg p-3 border border-gray-100 hover:shadow-sm transition-shadow"
                      >
                        <div
                          className="w-6 h-6 rounded-full shrink-0 flex items-center justify-center text-xs font-bold text-white mt-0.5"
                          style={{ backgroundColor: "#2D2D7E" }}
                        >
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

              {/* ── Positives & Concerns (2-col) ── */}
              {(data.positives?.length > 0 || data.concerns?.length > 0) && (
                <div className="grid grid-cols-2 gap-4">
                  {/* Positives */}
                  {data.positives?.length > 0 && (
                    <div className="bg-green-50 border border-green-200 rounded-xl p-4">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-green-800 mb-3 flex items-center gap-1.5">
                        <TrendingUp className="w-3.5 h-3.5" />
                        Positives
                      </h4>
                      <ul className="space-y-2">
                        {data.positives.map((item, i) => (
                          <li
                            key={i}
                            className="flex items-start gap-2 text-xs text-green-800"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-green-600 shrink-0 mt-0.5" />
                            <span className="leading-relaxed">
                              {parseMarkdownLine(item)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Concerns */}
                  {data.concerns?.length > 0 && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800 mb-3 flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Concerns
                      </h4>
                      <ul className="space-y-2">
                        {data.concerns.map((item, i) => (
                          <li
                            key={i}
                            className="flex items-start gap-2 text-xs text-amber-800"
                          >
                            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                            <span className="leading-relaxed">
                              {parseMarkdownLine(item)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* ── Recommendations ── */}
              {data.recommendations?.length > 0 && (
                <div>
                  <SectionHeader
                    icon={Lightbulb}
                    label="Recommendations"
                    count={data.recommendations.length}
                    color="#f59e0b"
                  />
                  <div className="space-y-2">
                    {data.recommendations.map((rec, i) => (
                      <div
                        key={i}
                        className="flex items-start gap-3 bg-white rounded-lg p-3 border border-gray-100 hover:border-blue-200 transition-colors"
                      >
                        <div
                          className="w-6 h-6 rounded-full shrink-0 flex items-center justify-center text-xs font-bold text-white mt-0.5"
                          style={{ backgroundColor: "#1EA7DE" }}
                        >
                          {i + 1}
                        </div>
                        <p className="text-sm text-gray-700 leading-relaxed">
                          {parseMarkdownLine(rec)}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>

        {/* ── Footer ── */}
        {data && (
          <div className="px-6 py-3 border-t border-gray-100 bg-white flex items-center justify-end text-xs text-gray-400 shrink-0">
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {fmt(data.generated_at)}
            </span>
          </div>
        )}
      </div>
    </>
  );
}
