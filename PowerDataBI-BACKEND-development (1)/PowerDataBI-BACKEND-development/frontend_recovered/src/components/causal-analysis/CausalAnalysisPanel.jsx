import { useState, useEffect } from "react";
import {
  X,
  GitBranch,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  ChevronDown,
  Play,
  Loader2,
  AlertCircle,
  Activity,
  Sliders,
  Target,
  Lightbulb,
  RefreshCw,
  ArrowRight,
  Zap,
} from "lucide-react";
import {
  runCausalAnalysis,
  simulateCausalAnalysis,
} from "../../services/dashboardService";
import { getDatasetColumns } from "../../services/datasetService";

// ─── Helpers ──────────────────────────────────────────────────────────────────

const formatName = (name) => {
  if (!name) return "";
  return name.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
};

const fmt = (n, decimals = 2) =>
  typeof n === "number" ? n.toFixed(decimals) : String(n ?? "");

/** Render a string that may contain **bold** markdown markers as JSX */
function parseMarkdownLine(text) {
  if (!text) return null;
  const parts = text.split(/(\*\*.*?\*\*)/g);
  return parts.map((p, i) =>
    p.startsWith("**") && p.endsWith("**") ? (
      <strong key={i} className="font-semibold text-gray-900">
        {p.slice(2, -2)}
      </strong>
    ) : (
      p
    ),
  );
}

const TABS = [
  { key: "overview", label: "Overview", icon: Target },
  { key: "relationships", label: "Relationships", icon: GitBranch },
  { key: "scenarios", label: "Scenarios", icon: TrendingUp },
  { key: "simulate", label: "Simulate", icon: Sliders },
];

// ─── Confidence Badge ─────────────────────────────────────────────────────────
function ConfidenceBadge({ score }) {
  const cfg =
    score >= 70
      ? { bg: "#DCFCE7", text: "#166534", label: "High" }
      : score >= 40
        ? { bg: "#FEF9C3", text: "#854D0E", label: "Medium" }
        : { bg: "#FEE2E2", text: "#991B1B", label: "Low" };
  return (
    <span
      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold"
      style={{ backgroundColor: cfg.bg, color: cfg.text }}
    >
      <span
        className="w-1.5 h-1.5 rounded-full"
        style={{ backgroundColor: cfg.text }}
      />
      {score}% Confidence ({cfg.label})
    </span>
  );
}

// ─── Overview Tab ─────────────────────────────────────────────────────────────
function OverviewTab({ data }) {
  const overview = data.ui_sections.overview;
  const insights = data.key_insights || [];
  const recs = data.ui_sections.recommendations || [];

  return (
    <div className="space-y-5">
      {/* Executive Summary card */}
      <div
        className="rounded-xl p-5 border"
        style={{
          background: "linear-gradient(135deg, #f0f0fc 0%, #ffffff 100%)",
          borderColor: "#d8d8f0",
        }}
      >
        <div className="flex items-center gap-2 mb-3">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center"
            style={{ backgroundColor: "#2D2D7E" }}
          >
            <Lightbulb className="w-4 h-4 text-white" />
          </div>
          <h3 className="font-bold text-sm" style={{ color: "#2D2D7E" }}>
            Executive Summary
          </h3>
        </div>
        <p className="text-sm text-gray-700 leading-relaxed">
          {overview.executive_summary}
        </p>
        <div className="mt-4">
          <ConfidenceBadge score={overview.confidence_score} />
        </div>
      </div>

      {/* Key Insights */}
      {insights.length > 0 && (
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">
            Key Insights
          </h3>
          <div className="space-y-2">
            {insights.map((insight, i) => (
              <div
                key={i}
                className="flex items-start gap-3 bg-white rounded-lg p-3 border border-gray-100 hover:shadow-sm transition-shadow"
              >
                <div
                  className="w-5 h-5 rounded-full shrink-0 flex items-center justify-center mt-0.5"
                  style={{ backgroundColor: "#EFF6FF" }}
                >
                  <Zap className="w-3 h-3" style={{ color: "#1EA7DE" }} />
                </div>
                <p className="text-sm text-gray-700 leading-relaxed">
                  {parseMarkdownLine(insight)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Recommendations */}
      {recs.length > 0 && (
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">
            Recommendations
          </h3>
          <div className="space-y-2">
            {recs.map((rec, i) => (
              <div
                key={i}
                className="flex gap-3 items-start bg-white rounded-lg p-3 border border-gray-100 hover:border-blue-200 transition-colors"
              >
                <div
                  className="w-6 h-6 rounded-full shrink-0 flex items-center justify-center text-xs font-bold text-white mt-0.5"
                  style={{ backgroundColor: "#2D2D7E" }}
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
  );
}

// ─── Relationships Tab ────────────────────────────────────────────────────────
function RelationshipsTab({ data }) {
  const rels = [...(data.ui_sections.detected_relationships || [])].sort(
    (a, b) => b.strength - a.strength,
  );
  const outcome = data.outcome_column;

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-500">
        Causal relationships detected for{" "}
        <span className="font-semibold" style={{ color: "#2D2D7E" }}>
          {formatName(outcome)}
        </span>
        , ranked by impact strength.
      </p>

      {rels.map((rel, i) => {
        const isPos = rel.direction === "positive";
        const isImmediate = rel.time_lag === "Immediate" || !rel.time_lag;

        return (
          <div
            key={i}
            className="bg-white rounded-xl border border-gray-100 p-4 hover:shadow-md transition-all"
          >
            {/* Header row */}
            <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
              <div className="flex items-center gap-2 flex-wrap">
                {/* Direction badge */}
                <span
                  className="flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: isPos ? "#F0FDF4" : "#FEF2F2",
                    color: isPos ? "#166534" : "#991B1B",
                  }}
                >
                  {isPos ? (
                    <TrendingUp className="w-3 h-3" />
                  ) : (
                    <TrendingDown className="w-3 h-3" />
                  )}
                  {isPos ? "Positive" : "Negative"}
                </span>
                {/* Relationship label */}
                <span className="text-sm font-semibold text-gray-800">
                  {formatName(rel.column_name)}
                  <span className="text-gray-400 mx-1">→</span>
                  <span style={{ color: "#2D2D7E" }}>
                    {formatName(outcome)}
                  </span>
                </span>
              </div>
              {/* Time lag pill */}
              <span
                className="text-xs px-2 py-0.5 rounded-full font-medium"
                style={{
                  backgroundColor: isImmediate ? "#EFF6FF" : "#FEF9C3",
                  color: isImmediate ? "#1d4ed8" : "#92400e",
                }}
              >
                {isImmediate ? "Immediate" : `Lag: ${rel.time_lag}`}
              </span>
            </div>

            {/* Strength bar */}
            <div className="mb-2">
              <div className="flex justify-between text-xs text-gray-500 mb-1">
                <span>Strength</span>
                <span
                  className="font-semibold"
                  style={{ color: isPos ? "#166534" : "#991B1B" }}
                >
                  {rel.strength}%
                </span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${rel.strength}%`,
                    backgroundColor: isPos ? "#10b981" : "#ef4444",
                  }}
                />
              </div>
            </div>

            {/* Confidence row */}
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1.5">
                <div className="w-24 bg-gray-100 rounded-full h-1.5 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: `${rel.confidence}%`,
                      backgroundColor: "#1EA7DE",
                    }}
                  />
                </div>
                <span className="text-xs text-gray-500">
                  Confidence:{" "}
                  <span className="font-semibold text-gray-700">
                    {rel.confidence}%
                  </span>
                </span>
              </div>
              {/* Coefficient */}
              <span
                className="text-xs font-mono font-semibold px-2 py-0.5 rounded"
                style={{ backgroundColor: "#f0f0fc", color: "#2D2D7E" }}
              >
                coeff: {fmt(rel.coefficient, 4)}
              </span>
            </div>

            {/* Description */}
            <p className="text-xs text-gray-500 leading-relaxed">
              {rel.description}
            </p>
          </div>
        );
      })}
    </div>
  );
}

// ─── Scenarios Tab ────────────────────────────────────────────────────────────
function ScenariosTab({ data }) {
  const scenarios = data.ui_sections.quick_scenarios || [];

  return (
    <div className="space-y-4">
      <p className="text-sm text-gray-500">
        Pre-computed scenarios showing predicted impact on{" "}
        <span className="font-semibold" style={{ color: "#2D2D7E" }}>
          {formatName(data.outcome_column)}
        </span>
        .
      </p>

      {scenarios.map((s, i) => {
        const isPos = s.impact_percent >= 0;
        return (
          <div
            key={i}
            className="bg-white rounded-xl border border-gray-100 p-4 hover:shadow-md transition-all group relative overflow-hidden"
          >
            {/* Left accent bar */}
            <div
              className="absolute left-0 top-0 h-full w-1 rounded-l-xl"
              style={{ backgroundColor: isPos ? "#10b981" : "#ef4444" }}
            />
            <div className="pl-3">
              {/* Title + description */}
              <div className="flex items-center justify-between mb-1">
                <h4 className="font-bold text-sm text-gray-800">{s.title}</h4>
                <span
                  className="text-sm font-bold"
                  style={{ color: isPos ? "#166534" : "#991B1B" }}
                >
                  {isPos ? "+" : ""}
                  {fmt(s.impact_percent, 1)}%
                </span>
              </div>
              <p className="text-xs text-gray-500 mb-4">{s.description}</p>

              {/* Current → Predicted */}
              <div className="flex items-center gap-3">
                <div className="flex-1 bg-gray-50 rounded-lg p-3 text-center">
                  <span className="block text-xs text-gray-400 mb-0.5">
                    Current
                  </span>
                  <span className="text-lg font-bold text-gray-700">
                    {fmt(s.current_outcome)}
                  </span>
                </div>
                <ArrowRight className="w-5 h-5 text-gray-300 shrink-0" />
                <div
                  className="flex-1 rounded-lg p-3 text-center border"
                  style={{
                    backgroundColor: isPos ? "#F0FDF4" : "#FEF2F2",
                    borderColor: isPos ? "#bbf7d0" : "#fecaca",
                  }}
                >
                  <span
                    className="block text-xs mb-0.5"
                    style={{ color: isPos ? "#166534" : "#991B1B" }}
                  >
                    Predicted
                  </span>
                  <span
                    className="text-lg font-bold"
                    style={{ color: isPos ? "#166534" : "#991B1B" }}
                  >
                    {fmt(s.predicted_outcome)}
                  </span>
                </div>
              </div>

              {/* Impact + confidence interval */}
              <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs text-gray-400">Impact:</span>
                  <span
                    className="text-xs font-semibold"
                    style={{ color: isPos ? "#166534" : "#991B1B" }}
                  >
                    {isPos ? "+" : ""}
                    {fmt(s.impact_value)}
                  </span>
                </div>
                {s.confidence_interval && (
                  <span className="text-xs text-gray-400">
                    Range:{" "}
                    <span className="text-gray-600">
                      {fmt(s.confidence_interval.min)} –{" "}
                      {fmt(s.confidence_interval.max)}
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Simulate Tab ─────────────────────────────────────────────────────────────
// Each driver gets its own card: slider + "Simulate" button + inline result
function SimulateTab({
  data,
  sliderValues,
  onSliderChange,
  onSimulate,
  simulatingDrivers,
  simulationResults,
}) {
  const rels = data.ui_sections.detected_relationships || [];

  return (
    <div className="space-y-4">
      {/* Explainer */}
      <div
        className="rounded-xl p-4 border text-sm text-gray-600 leading-relaxed"
        style={{ backgroundColor: "#f8f8fd", borderColor: "#e0e0f0" }}
      >
        Adjust each driver's value and click{" "}
        <strong className="text-gray-800">Simulate</strong> to see its predicted
        impact on{" "}
        <span className="font-semibold" style={{ color: "#2D2D7E" }}>
          {formatName(data.outcome_column)}
        </span>
        .
      </div>

      {rels.map((rel) => {
        const baseline = rel.current_value ?? 1;
        const min = parseFloat((baseline * 0.3).toFixed(4));
        const max = parseFloat((baseline * 2.5).toFixed(4));
        const step = parseFloat(Math.max(baseline * 0.01, 0.001).toFixed(4));
        const value = sliderValues[rel.column_name] ?? baseline;
        const pct = Math.max(
          0,
          Math.min(100, ((value - min) / (max - min)) * 100),
        );
        const delta =
          baseline !== 0 ? ((value - baseline) / baseline) * 100 : 0;
        const isDeltaPos = delta >= 0;
        const isImmediate = rel.time_lag === "Immediate" || !rel.time_lag;
        const simulating = simulatingDrivers[rel.column_name] ?? false;
        const result = simulationResults[rel.column_name] ?? null;

        return (
          <div
            key={rel.column_name}
            className="bg-white rounded-xl border border-gray-100 overflow-hidden"
          >
            {/* Card header */}
            <div className="px-4 pt-4 pb-2">
              <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-gray-800">
                    {formatName(rel.column_name)}
                  </span>
                  <span
                    className="text-xs font-mono px-1.5 py-0.5 rounded"
                    style={{ backgroundColor: "#f0f0fc", color: "#2D2D7E" }}
                  >
                    coeff: {fmt(rel.coefficient, 4)}
                  </span>
                  <span
                    className="text-xs px-1.5 py-0.5 rounded-full"
                    style={{
                      backgroundColor: isImmediate ? "#EFF6FF" : "#FEF9C3",
                      color: isImmediate ? "#1d4ed8" : "#92400e",
                    }}
                  >
                    {isImmediate ? "Immediate" : rel.time_lag}
                  </span>
                </div>
                <span
                  className="text-base font-bold tabular-nums"
                  style={{ color: "#2D2D7E" }}
                >
                  {fmt(value, 3)}
                </span>
              </div>

              {/* Min / baseline / max row */}
              <div className="flex justify-between text-[10px] text-gray-400 mb-1.5">
                <span>{fmt(min, 2)}</span>
                <span className="font-medium">
                  baseline: {fmt(baseline, 2)}
                </span>
                <span>{fmt(max, 2)}</span>
              </div>

              {/* Slider */}
              <input
                type="range"
                min={min}
                max={max}
                step={step}
                value={value}
                onChange={(e) =>
                  onSliderChange(rel.column_name, parseFloat(e.target.value))
                }
                className="w-full h-2 rounded-full appearance-none cursor-pointer"
                style={{
                  background: `linear-gradient(to right, #2D2D7E ${pct}%, #e5e7eb ${pct}%)`,
                }}
              />

              {/* Delta from baseline */}
              <div className="mt-1.5 flex items-center justify-between">
                <span className="text-[10px] text-gray-400">
                  strength: {rel.strength}%
                </span>
                {Math.abs(delta) >= 0.1 && (
                  <span
                    className="text-xs font-semibold"
                    style={{ color: isDeltaPos ? "#166534" : "#991B1B" }}
                  >
                    {isDeltaPos ? "+" : ""}
                    {fmt(delta, 1)}% from baseline
                  </span>
                )}
              </div>
            </div>

            {/* Simulate button */}
            <div className="px-4 pb-4">
              <button
                onClick={() => onSimulate(rel)}
                disabled={simulating}
                className="w-full mt-2 py-2 rounded-lg font-semibold text-xs text-white flex items-center justify-center gap-1.5 transition-all hover:opacity-90 disabled:opacity-60 disabled:cursor-not-allowed"
                style={{ backgroundColor: "#2D2D7E" }}
              >
                {simulating ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Simulating...
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    Simulate this driver
                  </>
                )}
              </button>
            </div>

            {/* Inline result */}
            {result && !result._error && (
              <div className="border-t border-gray-100 px-4 pb-4 pt-3 bg-gray-50/40">
                <SimulationResult
                  result={result}
                  outcomeColumn={data.outcome_column}
                />
              </div>
            )}
            {result?._error && (
              <div className="border-t border-gray-100 px-4 pb-3 pt-2 bg-red-50">
                <p className="text-xs text-red-600">{result._error}</p>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function SimulationResult({ result, outcomeColumn }) {
  // Handle both possible response shapes gracefully
  const predicted =
    result.predicted_outcome ?? result.predicted_value ?? result[outcomeColumn];
  const impactPct = result.impact_percent ?? result.impact_pct ?? null;
  const impactVal = result.impact_value ?? null;
  const isPos = impactPct !== null ? impactPct >= 0 : true;

  return (
    <div
      className="rounded-xl border p-5 animate-in fade-in slide-in-from-bottom-4 duration-300"
      style={{ borderColor: "#d8d8f0", backgroundColor: "#f8f8fd" }}
    >
      <h4
        className="font-bold text-sm mb-4 flex items-center gap-2"
        style={{ color: "#2D2D7E" }}
      >
        <Activity className="w-4 h-4" />
        Simulation Result
      </h4>

      {predicted !== undefined && (
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm text-gray-600">
            Predicted {formatName(outcomeColumn)}
          </span>
          <span className="text-2xl font-bold" style={{ color: "#2D2D7E" }}>
            {fmt(predicted)}
          </span>
        </div>
      )}

      {impactPct !== null && (
        <div
          className="flex items-center justify-between rounded-lg p-3"
          style={{ backgroundColor: isPos ? "#F0FDF4" : "#FEF2F2" }}
        >
          <span
            className="text-sm font-medium"
            style={{ color: isPos ? "#166534" : "#991B1B" }}
          >
            Change from actual
          </span>
          <div className="text-right">
            <div
              className="text-base font-bold"
              style={{ color: isPos ? "#166534" : "#991B1B" }}
            >
              {isPos ? "+" : ""}
              {fmt(impactPct, 1)}%
            </div>
            {impactVal !== null && (
              <div
                className="text-xs font-semibold"
                style={{ color: isPos ? "#166534" : "#991B1B" }}
              >
                {isPos && impactVal > 0 ? "+" : ""}
                {fmt(impactVal)}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Fallback: if the response has unexpected shape, show raw */}
      {predicted === undefined && impactPct === null && (
        <pre className="text-xs text-gray-600 overflow-auto max-h-40 bg-white rounded p-2 border border-gray-100">
          {JSON.stringify(result, null, 2)}
        </pre>
      )}
    </div>
  );
}

// ─── Main Panel ───────────────────────────────────────────────────────────────
export default function CausalAnalysisPanel({
  businessId,
  dashboardId,
  onClose,
}) {
  const [analysisData, setAnalysisData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [columns, setColumns] = useState([]);
  const [selectedOutcome, setSelectedOutcome] = useState(null);
  const [pendingOutcome, setPendingOutcome] = useState(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [sliderValues, setSliderValues] = useState({});
  // Per-driver: { [column_name]: resultData | null }
  const [simulationResults, setSimulationResults] = useState({});
  // Per-driver: { [column_name]: bool }
  const [simulatingDrivers, setSimulatingDrivers] = useState({});

  const initSliders = (data) => {
    const init = {};
    (data.ui_sections?.detected_relationships || []).forEach((r) => {
      init[r.column_name] = r.current_value;
    });
    setSliderValues(init);
    setSimulationResults({});
    setSimulatingDrivers({});
  };

  const loadAnalysis = async (outcomeColumn = null, restart = false) => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await runCausalAnalysis(
        businessId,
        dashboardId,
        outcomeColumn,
        restart,
      );
      if (!res.success) {
        setError(res.message || "Failed to run causal analysis");
        return;
      }
      setAnalysisData(res.data);
      setSelectedOutcome(res.data.outcome_column);
      setPendingOutcome(res.data.outcome_column);
      initSliders(res.data);

      // Fetch columns for dropdown using dataset_id from response
      const datasetId = res.data.dataset_id ?? res.data.metadata?.dataset_id;
      if (datasetId) {
        const colRes = await getDatasetColumns(businessId, datasetId);
        if (colRes.success && Array.isArray(colRes.data)) {
          console.log("DATASET COLUMNS:", colRes.data);
          setColumns(colRes.data);
        }
      }
    } catch (err) {
      setError("An unexpected error occurred");
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadAnalysis();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleReanalyze = async () => {
    if (!pendingOutcome || pendingOutcome === selectedOutcome) return;
    await loadAnalysis(pendingOutcome, false);
  };

  const handleRestartAnalysis = async () => {
    await loadAnalysis(pendingOutcome || selectedOutcome || null, true);
  };

  const handleSliderChange = (columnName, value) => {
    setSliderValues((prev) => ({ ...prev, [columnName]: value }));
  };

  // Simulate a single driver: sends only that driver's coefficient and adjustment
  const handleSimulate = async (rel) => {
    const col = rel.column_name;
    setSimulatingDrivers((prev) => ({ ...prev, [col]: true }));
    try {
      const res = await simulateCausalAnalysis(
        businessId,
        dashboardId,
        selectedOutcome,
        [{ column_name: col, coefficient: rel.coefficient }],
        { [col]: sliderValues[col] ?? rel.current_value },
      );
      setSimulationResults((prev) => ({
        ...prev,
        [col]: res.success && res.data ? res.data : { _error: res.message },
      }));
    } catch (err) {
      console.error(err);
      setSimulationResults((prev) => ({
        ...prev,
        [col]: { _error: "Simulation failed" },
      }));
    } finally {
      setSimulatingDrivers((prev) => ({ ...prev, [col]: false }));
    }
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Panel */}
      <div className="fixed right-0 top-0 h-screen z-50 w-[640px] bg-white shadow-2xl animate-in slide-in-from-right duration-300 flex flex-col">
        {/* ── Header ── */}
        <div className="bg-white border-b border-gray-200 px-6 py-4 shrink-0">
          <div className="flex items-start justify-between mb-3">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: "#2D2D7E" }}
              >
                <GitBranch className="w-5 h-5 text-white" />
              </div>
              <div>
                <h2 className="text-lg font-bold text-gray-900">
                  Causal Analysis
                </h2>
                {selectedOutcome && (
                  <p className="text-xs text-gray-500 mt-0.5">
                    Outcome:{" "}
                    <span
                      className="font-semibold px-1.5 py-0.5 rounded"
                      style={{ color: "#2D2D7E", backgroundColor: "#f0f0fc" }}
                    >
                      {formatName(selectedOutcome)}
                    </span>
                  </p>
                )}
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-full text-gray-400 hover:text-gray-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Outcome column selector */}
          {columns.length > 0 && (
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <select
                  value={pendingOutcome || ""}
                  onChange={(e) => setPendingOutcome(e.target.value)}
                  className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 pr-8 appearance-none bg-white text-gray-700 focus:outline-none cursor-pointer"
                >
                  {columns.map((col) => (
                    <option key={col.column_name} value={col.column_name}>
                      {formatName(col.column_name)}
                      {col.data_type ? ` (${col.data_type})` : ""}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-gray-400 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
              <button
                onClick={handleReanalyze}
                disabled={
                  isLoading ||
                  !pendingOutcome ||
                  pendingOutcome === selectedOutcome
                }
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white transition-all hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                style={{ backgroundColor: "#1EA7DE" }}
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Analyze
              </button>
              <button
                onClick={handleRestartAnalysis}
                disabled={isLoading}
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold border border-gray-200 text-gray-700 bg-white transition-all hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Restart
              </button>
            </div>
          )}
        </div>

        {/* ── Tabs ── */}
        {analysisData && (
          <div className="border-b border-gray-200 px-4 flex items-center bg-gray-50/50 shrink-0">
            {TABS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                className={`flex items-center gap-1.5 py-3.5 px-3 text-sm font-medium relative transition-colors ${
                  activeTab === key
                    ? "text-[#2D2D7E]"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
                {activeTab === key && (
                  <span
                    className="absolute bottom-0 left-0 w-full h-0.5 rounded-t-full"
                    style={{ backgroundColor: "#2D2D7E" }}
                  />
                )}
              </button>
            ))}
          </div>
        )}

        {/* ── Content ── */}
        <div className="flex-1 overflow-y-auto p-6 bg-gray-50/20">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-full gap-4">
              <Loader2
                className="w-10 h-10 animate-spin"
                style={{ color: "#2D2D7E" }}
              />
              <p className="text-sm font-medium text-gray-500">
                Running causal analysis...
              </p>
              <p className="text-xs text-gray-400">This may take a moment</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center h-full gap-4">
              <div className="w-12 h-12 rounded-2xl bg-red-50 flex items-center justify-center">
                <AlertCircle className="w-6 h-6 text-red-500" />
              </div>
              <div className="text-center">
                <p className="font-semibold text-gray-800 mb-1">
                  Analysis Failed
                </p>
                <p className="text-sm text-gray-500 max-w-xs">{error}</p>
              </div>
              <button
                onClick={() => loadAnalysis(null, true)}
                className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white"
                style={{ backgroundColor: "#2D2D7E" }}
              >
                <RefreshCw className="w-4 h-4" />
                Retry
              </button>
            </div>
          ) : analysisData ? (
            <>
              {activeTab === "overview" && <OverviewTab data={analysisData} />}
              {activeTab === "relationships" && (
                <RelationshipsTab data={analysisData} />
              )}
              {activeTab === "scenarios" && (
                <ScenariosTab data={analysisData} />
              )}
              {activeTab === "simulate" && (
                <SimulateTab
                  data={analysisData}
                  sliderValues={sliderValues}
                  onSliderChange={handleSliderChange}
                  onSimulate={handleSimulate}
                  simulatingDrivers={simulatingDrivers}
                  simulationResults={simulationResults}
                />
              )}
            </>
          ) : null}
        </div>

        {/* ── Footer ── */}
        {analysisData && (
          <div className="px-6 py-3 border-t border-gray-100 bg-white flex items-center justify-between text-xs text-gray-400 shrink-0">
            <span>
              {analysisData.metadata?.records_analyzed} records analyzed ·{" "}
              {(analysisData.ui_sections?.detected_relationships || []).length}{" "}
              relationships detected
            </span>
            <ConfidenceBadge
              score={analysisData.metadata?.confidence_score ?? 0}
            />
          </div>
        )}
      </div>

      {/* Slider thumb styling */}
      <style>{`
        input[type="range"]::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 18px; height: 18px;
          border-radius: 50%;
          background: #2D2D7E;
          cursor: pointer;
          border: 2px solid white;
          box-shadow: 0 1px 4px rgba(0,0,0,0.2);
        }
        input[type="range"]::-moz-range-thumb {
          width: 18px; height: 18px;
          border-radius: 50%;
          background: #2D2D7E;
          cursor: pointer;
          border: 2px solid white;
          box-shadow: 0 1px 4px rgba(0,0,0,0.2);
        }
      `}</style>
    </>
  );
}
