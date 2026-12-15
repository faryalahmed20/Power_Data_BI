import { useState, useEffect, useContext } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { FileText, TrendingUp, Loader2 } from "lucide-react";
import Header from "../components/utils/Header";
import MetricsCards from "../components/dashboard-canvas/MetricsCards";
import ChartGrid from "../components/dashboard-canvas/ChartGrid";
import PromptHistory from "../components/dashboard-canvas/PromptHistory";
import ChartModal from "../components/dashboard-canvas/ChartModal";
import InsightsPanel from "../components/insights/InsightsPanel";
import CausalAnalysisPanel from "../components/causal-analysis/CausalAnalysisPanel";
import InsightSummaryPanel from "../components/summary/InsightSummaryPanel";
import TrendAnalysisPanel from "../components/trend-analysis/TrendAnalysisPanel";
import BusinessSimulatorPanel from "../components/business-simulator/BusinessSimulatorPanel";
import ActionToolbar from "../components/dashboard/ActionToolbar";
import { BusinessContext } from "./MainHome";
import {
  getAllGraphs,
  generateVisualization,
  getDashboardDetails,
  deleteGraph,
  getPromptHistory,
  getVisualizationStatus,
} from "../services/dashboardService";
import { resolveVegaDataUrls } from "../utils/vegaSpecParser";

export default function Dashboard() {
  const { id, chartId } = useParams();
  const navigate = useNavigate();
  const { currentBusiness } = useContext(BusinessContext);

  const [selectedChart, setSelectedChart] = useState(null);
  const [showPromptHistory, setShowPromptHistory] = useState(false);
  const [showInsightsPanel, setShowInsightsPanel] = useState(false);
  const [showCausalPanel, setShowCausalPanel] = useState(false);
  const [showSummaryPanel, setShowSummaryPanel] = useState(false);
  const [showTrendPanel, setShowTrendPanel] = useState(false);
  const [notification, setNotification] = useState(null);
  const [highlightedGraphId, setHighlightedGraphId] = useState(null);

  // Dashboard data
  const [dashboardDetails, setDashboardDetails] = useState(null);
  const [datasetInfo, setDatasetInfo] = useState(null);
  const [graphs, setGraphs] = useState([]);
  const [promptHistory, setPromptHistory] = useState([]);
  const [isLoadingGraphs, setIsLoadingGraphs] = useState(true);
  const [loadError, setLoadError] = useState(null);

  // Graph generation state
  const [generationError, setGenerationError] = useState(null);
  const [graphQueryInput, setGraphQueryInput] = useState("");

  // Multi-graph polling: poll ALL in-progress graphs simultaneously
  useEffect(() => {
    if (!currentBusiness || !id) return;

    // Find all graphs that need polling
    const inProgressGraphs = graphs.filter((g) =>
      ["pending", "analyzing", "generating"].includes(g.status),
    );

    if (inProgressGraphs.length === 0) return;

    let cancelled = false;
    let intervalId = null;

    const pollAllGraphs = async () => {
      if (cancelled) return;

      const statusChecks = inProgressGraphs.map(async (graph) => {
        try {
          const response = await getVisualizationStatus(
            currentBusiness.id,
            id,
            graph.id,
          );

          if (cancelled) return null;

          if (response.success && response.data) {
            console.log(
              `[Dashboard] Multi-poll - Graph ${graph.id}: ${response.data.status}`,
            );
            return response.data;
          }
        } catch (err) {
          console.error(
            `[Dashboard] Polling error for graph ${graph.id}:`,
            err,
          );
        }
        return null;
      });

      const results = await Promise.all(statusChecks);

      if (cancelled) return;

      // Update graphs with new statuses
      setGraphs((prev) => {
        let updated = [...prev];
        results.forEach((statusData) => {
          if (!statusData) return;

          const { graph_id, status: newStatus, title, vega_spec } = statusData;
          updated = updated.map((g) =>
            String(g.id) === String(graph_id)
              ? {
                  ...g,
                  status: newStatus,
                  title: title || g.title,
                  vega_spec: vega_spec || g.vega_spec,
                }
              : g,
          );

          // Handle completion
          if (newStatus === "completed") {
            setHighlightedGraphId(String(graph_id));
            setNotification({
              type: "success",
              message: `Chart "${title || "Untitled"}" generated successfully!`,
            });
            setTimeout(() => setNotification(null), 5000);

            // Reload to get full graph data
            loadDashboard(true);
          } else if (newStatus === "failed") {
            setNotification({
              type: "error",
              message: `Chart generation failed`,
            });
            setTimeout(() => setNotification(null), 5000);
          }
        });
        return updated;
      });
    };

    // Poll immediately, then every 2 seconds
    pollAllGraphs();
    intervalId = setInterval(pollAllGraphs, 2000);

    console.log(
      `[Dashboard] Started multi-polling for ${inProgressGraphs.length} graph(s)`,
      inProgressGraphs.map((g) => g.id),
    );

    return () => {
      cancelled = true;
      if (intervalId) {
        clearInterval(intervalId);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [graphs, currentBusiness, id]);

  // Keep the newly generated chart highlighted briefly so users can spot it
  useEffect(() => {
    if (!highlightedGraphId) return;

    const timeoutId = setTimeout(() => {
      setHighlightedGraphId(null);
    }, 4000);

    return () => clearTimeout(timeoutId);
  }, [highlightedGraphId]);

  // Load dashboard and graphs on mount
  useEffect(() => {
    if (currentBusiness && id) {
      loadDashboard();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, currentBusiness]);

  const loadDashboard = async (silent = false) => {
    if (!silent) setIsLoadingGraphs(true);
    setLoadError(null);

    try {
      // Load dashboard details
      const dashDetails = await getDashboardDetails(currentBusiness.id, id);
      if (dashDetails.success && dashDetails.data) {
        setDashboardDetails(dashDetails.data);
      } else {
        console.error("Failed to load dashboard details:", dashDetails.message);
      }

      // Load all graphs
      const graphsResponse = await getAllGraphs(currentBusiness.id, id);
      if (graphsResponse.success && graphsResponse.data) {
        const rawGraphs = graphsResponse.data.graphs || [];
        if (graphsResponse.data.dashboard?.dataset) {
          setDatasetInfo(graphsResponse.data.dashboard.dataset);
        }
        const resolvedGraphs = await Promise.all(
          rawGraphs.map(async (graph) => {
            if (!graph.vega_spec || Object.keys(graph.vega_spec).length === 0) {
              return graph;
            }
            const resolvedSpec = await resolveVegaDataUrls(graph.vega_spec);
            return { ...graph, vega_spec: resolvedSpec };
          }),
        );
        setGraphs(resolvedGraphs);

        // Multi-polling will automatically pick up any in-progress graphs
      } else {
        if (!silent)
          setLoadError(graphsResponse.message || "Failed to load graphs");
        if (!silent) setGraphs([]);
      }

      // Load prompt history (non-blocking — don't fail the whole load if this errors)
      const historyResponse = await getPromptHistory(currentBusiness.id, id);
      if (historyResponse.success && historyResponse.data) {
        setPromptHistory(historyResponse.data);
      }
    } catch (error) {
      console.error("Error loading dashboard:", error);
      if (!silent) setLoadError("Failed to load dashboard");
      if (!silent) setGraphs([]);
    } finally {
      if (!silent) setIsLoadingGraphs(false);
    }
  };

  const handleGenerateGraph = async (queryText) => {
    const query = queryText || graphQueryInput;

    if (!query.trim() || !currentBusiness) {
      return;
    }

    setGenerationError(null);

    try {
      const response = await generateVisualization(
        currentBusiness.id,
        id,
        query,
      );

      if (response.success && response.data) {
        const graphId = response.data.graph_id;

        // Add temporary graph to list while generating
        const tempGraph = {
          id: graphId,
          title: `Generating chart...`,
          query: query,
          status: "pending",
          vega_spec: {},
          graph_type: null,
          created_by: "You",
          created_at: new Date().toLocaleString(),
        };

        setGraphs((prev) => [tempGraph, ...prev]);
        setGraphQueryInput("");

        setNotification({
          type: "info",
          message: "Generating chart... This may take a few minutes.",
        });

        // Return the graph_id so PromptHistory can associate it with the prompt
        return graphId;
      } else {
        const errMsg = response.message || "Failed to generate visualization";
        setGenerationError(errMsg);
        throw new Error(errMsg);
      }
    } catch (error) {
      console.error("Error generating visualization:", error);
      setGenerationError(error.message || "Failed to generate visualization");
      throw error;
    }
  };

  const handleChartSelect = (chartData, chartKey) => {
    setSelectedChart(chartData);
    navigate(`/dashboard/${id}/chart/${chartKey}`);
  };

  const handleGraphUpdate = (graphId, updates) => {
    setGraphs((prev) =>
      prev.map((g) => (g.id === graphId ? { ...g, ...updates } : g)),
    );
    setSelectedChart((prev) =>
      prev?.id === graphId ? { ...prev, ...updates } : prev,
    );
  };

  const handleChartClose = () => {
    setSelectedChart(null);
    navigate(`/dashboard/${id}`);
  };

  const handleDeleteGraph = async (graphId) => {
    if (!currentBusiness) return;

    try {
      const response = await deleteGraph(currentBusiness.id, id, graphId);

      if (response.success) {
        setNotification({
          type: "success",
          message: "Chart deleted successfully!",
        });

        // Remove the deleted graph from the list
        setGraphs((prev) => prev.filter((g) => g.id !== graphId));

        // Close the modal if it's open
        if (selectedChart) {
          handleChartClose();
        }

        setTimeout(() => {
          setNotification(null);
        }, 3000);
      } else {
        setNotification({
          type: "error",
          message: response.message || "Failed to delete chart",
        });
      }
    } catch (error) {
      console.error("Error deleting graph:", error);
      setNotification({
        type: "error",
        message: "An error occurred while deleting the chart",
      });
    }
  };

  useEffect(() => {
    if (chartId && !selectedChart) {
      // TODO: Load chart data based on chartId
    }
  }, [chartId, selectedChart]);

  return (
    <main className="h-screen bg-linear-to-br from-blue-50 via-white to-blue-50 overflow-hidden flex flex-col">
      {/* Top Navbar */}
      <Header
        dashboardName={dashboardDetails?.title || "Dashboard"}
        dataset={datasetInfo}
      />

      {/* Full-width Dashboard Content */}
      <div className="flex-1 overflow-hidden relative">
        {!currentBusiness ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-blue-600" />
              <p className="text-gray-600">Loading business information...</p>
            </div>
          </div>
        ) : isLoadingGraphs ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center">
              <Loader2 className="w-8 h-8 animate-spin mx-auto mb-4 text-blue-600" />
              <p className="text-gray-600">Loading dashboard...</p>
            </div>
          </div>
        ) : loadError ? (
          <div className="p-4 bg-red-50 border border-red-200 rounded-lg m-4">
            <p className="text-red-700">{loadError}</p>
          </div>
        ) : graphs.length === 0 ? (
          <div className="relative w-full h-full overflow-hidden">
            {/* Miro-style dot grid background */}
            <div
              className="absolute inset-0"
              style={{
                backgroundImage: `radial-gradient(circle, #9ca3af 0.6px, transparent 0.6px)`,
                backgroundSize: "24px 24px",
                backgroundPosition: "center center",
              }}
            />

            {/* Left Action Toolbar */}
            <div className="absolute left-0 top-1/2 -translate-y-1/2 z-30">
              <ActionToolbar
                onShowSummary={() => setShowSummaryPanel(true)}
                onShowCausal={() => setShowCausalPanel(true)}
                onShowTrend={() => setShowTrendPanel(true)}
                onShowInsights={() => setShowInsightsPanel(true)}
              />
            </div>

            {/* Canvas content - centered welcome message */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="text-center pointer-events-auto px-4">
                <div
                  className="w-20 h-20 mx-auto mb-4 rounded-2xl flex items-center justify-center"
                  style={{ backgroundColor: "#E8F4F8" }}
                >
                  <svg
                    className="w-10 h-10"
                    style={{ color: "#1EA7DE" }}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                    />
                  </svg>
                </div>
                <h3
                  className="text-2xl font-bold mb-2"
                  style={{ color: "#2D2D7E" }}
                >
                  Empty Dashboard
                </h3>
                <p className="text-gray-600 mb-6 max-w-md mx-auto">
                  Start by generating your first chart using the floating prompt
                  button below
                </p>
              </div>
            </div>

            {/* Circular Prompt Button FAB */}
            <button
              onClick={() => setShowPromptHistory(true)}
              className="absolute bottom-6 right-6 flex h-20 w-20 items-center justify-center rounded-full shadow-lg hover:shadow-xl hover:scale-110 transition-all duration-300 cursor-pointer group z-40"
              aria-label="Open prompt history"
              style={{
                backgroundColor: "#2D2D7E",
                boxShadow:
                  "0 4px 20px rgba(45, 45, 126, 0.4), 0 0 1px rgba(0, 0, 0, 0.1)",
              }}
            >
              <div className="absolute inset-0 rounded-full bg-linear-to-br from-blue-400/20 to-purple-400/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              <img
                src="/Icon.svg"
                alt="Power Data BI"
                className="w-9 h-9 relative z-10"
                style={{ filter: "brightness(0) invert(1)" }}
              />
            </button>
          </div>
        ) : (
          <div className="relative w-full h-full overflow-hidden">
            {/* Miro-style dot grid background */}
            <div
              className="absolute inset-0"
              style={{
                backgroundImage: `radial-gradient(circle, #9ca3af 0.6px, transparent 0.6px)`,
                backgroundSize: "24px 24px",
                backgroundPosition: "center center",
              }}
            />

            {/* Left Action Toolbar */}
            <div className="absolute left-0 top-1/2 -translate-y-1/2 z-30">
              <ActionToolbar
                onShowSimulator={() => setShowBusinessSimulator(true)}
                onShowSummary={() => setShowSummaryPanel(true)}
                onShowCausal={() => setShowCausalPanel(true)}
                onShowTrend={() => setShowTrendPanel(true)}
                onShowInsights={() => setShowInsightsPanel(true)}
              />
            </div>

            {/* Content area with padding */}
            <div className="relative z-10 h-full overflow-y-auto p-6">
              <div className="max-w-screen-2xl mx-auto">
                {/* Error message for generation */}
                {generationError && (
                  <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
                    <p className="text-red-700">{generationError}</p>
                  </div>
                )}

                {/* Charts Grid */}
                <ChartGrid
                  graphs={graphs}
                  onChartSelect={handleChartSelect}
                  onDeleteGraph={handleDeleteGraph}
                  currentBusiness={currentBusiness}
                  dashboardId={id}
                  highlightedGraphId={highlightedGraphId}
                />
              </div>
            </div>

            {/* Circular Prompt Button FAB */}
            <button
              onClick={() => setShowPromptHistory(true)}
              className="absolute bottom-6 right-6 flex h-20 w-20 items-center justify-center rounded-full shadow-lg hover:shadow-xl hover:scale-110 transition-all duration-300 cursor-pointer group z-40"
              aria-label="Open prompt history"
              style={{
                backgroundColor: "#2D2D7E",
                boxShadow:
                  "0 4px 20px rgba(45, 45, 126, 0.4), 0 0 1px rgba(0, 0, 0, 0.1)",
              }}
            >
              <div className="absolute inset-0 rounded-full bg-linear-to-br from-blue-400/20 to-purple-400/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
              <img
                src="/Icon.svg"
                alt="Power Data BI"
                className="w-9 h-9 relative z-10"
                style={{ filter: "brightness(0) invert(1)" }}
              />
            </button>
          </div>
        )}
      </div>

      {/* Modals and Panels */}
      {notification && (
        <div className="fixed top-6 right-6 z-50 animate-in slide-in-from-top duration-300">
          <div
            className={`rounded-lg shadow-xl border px-4 py-3 flex items-center gap-3 min-w-[300px] ${
              notification.type === "success"
                ? "bg-green-50 border-green-200"
                : "bg-red-50 border-red-200"
            }`}
          >
            {notification.type === "success" ? (
              <svg
                className="w-5 h-5 text-green-600 shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            ) : (
              <svg
                className="w-5 h-5 text-red-600 shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
            )}
            <p
              className={`text-sm font-medium ${
                notification.type === "success"
                  ? "text-green-800"
                  : "text-red-800"
              }`}
            >
              {notification.message}
            </p>
            <button
              onClick={() => setNotification(null)}
              className="ml-auto p-1 hover:bg-white/50 rounded transition-colors"
            >
              <svg
                className="w-4 h-4 text-gray-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M6 18L18 6M6 6l12 12"
                />
              </svg>
            </button>
          </div>
        </div>
      )}

      {selectedChart && (
        <ChartModal
          chartData={selectedChart}
          onClose={handleChartClose}
          onDelete={handleDeleteGraph}
          onGraphUpdate={handleGraphUpdate}
        />
      )}
      <PromptHistory
        isOpen={showPromptHistory}
        onClose={() => setShowPromptHistory(false)}
        onGenerateGraph={handleGenerateGraph}
        promptHistory={promptHistory}
        graphs={graphs}
        businessId={currentBusiness?.id}
        dashboardId={id}
      />
      {showInsightsPanel && (
        <InsightsPanel
          onClose={() => setShowInsightsPanel(false)}
          businessId={currentBusiness?.id}
          dashboardId={id}
        />
      )}
      {showCausalPanel && (
        <CausalAnalysisPanel
          onClose={() => setShowCausalPanel(false)}
          businessId={currentBusiness?.id}
          dashboardId={id}
        />
      )}
      {showSummaryPanel && (
        <InsightSummaryPanel
          onClose={() => setShowSummaryPanel(false)}
          businessId={currentBusiness?.id}
          dashboardId={id}
        />
      )}
      {showTrendPanel && (
        <TrendAnalysisPanel
          onClose={() => setShowTrendPanel(false)}
          businessId={currentBusiness?.id}
          dashboardId={id}
        />
      )}
    </main>
  );
}
