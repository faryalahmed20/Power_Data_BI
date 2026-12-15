import {
  X,
  Download,
  Trash2,
  Edit3,
  Lightbulb,
  Send,
  Sparkles,
  TrendingUp,
  AlertCircle,
  CheckCircle,
  Brain,
  Settings,
  Clock,
  Loader2,
  Copy,
  Check,
} from "lucide-react";
import { Button } from "../material-ui/button";
import { useState, useRef, useEffect, useContext } from "react";
import { useVegaEmbed } from "react-vega";
import DynamicGraphEditor from "../graph-editor/DynamicGraphEditor";
import {
  editGraphByPrompt,
  updateGraph,
  getGraphEditHistory,
} from "../../services/dashboardService";
import { useGraphEditPolling } from "../../hooks/use-graph-edit-polling";
import { BusinessContext } from "../../pages/MainHome";
import { useParams } from "react-router-dom";

export default function ChartModal({
  chartData,
  onClose,
  onDelete,
  onGraphUpdate,
}) {
  const { id: dashboardId } = useParams();
  const { currentBusiness } = useContext(BusinessContext);
  const businessId = currentBusiness?.id;

  const [activeTab, setActiveTab] = useState("insight");
  const [promptInput, setPromptInput] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [insightMessages, setInsightMessages] = useState([]);
  const [editMessages, setEditMessages] = useState([]);
  const [editingGraphId, setEditingGraphId] = useState(null);
  const [editHistory, setEditHistory] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [copiedEditId, setCopiedEditId] = useState(null);
  const messagesEndRef = useRef(null);
  const vegaRef = useRef(null);
  const editHistoryRef = useRef([]);

  // Polling for graph edits
  const { status: editPollingStatus, isPolling: isEditPolling } =
    useGraphEditPolling(
      currentBusiness?.id,
      dashboardId,
      editingGraphId,
      !!editingGraphId,
    );

  // Editable title and description
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [isEditingDescription, setIsEditingDescription] = useState(false);
  const [chartTitle, setChartTitle] = useState(chartData?.title || "");
  const [chartDescription, setChartDescription] = useState(
    chartData?.description || "",
  );
  const [tempTitle, setTempTitle] = useState("");
  const [tempDescription, setTempDescription] = useState("");

  const [isSavingTitle, setIsSavingTitle] = useState(false);
  const [isSavingDescription, setIsSavingDescription] = useState(false);

  // Current spec for real-time preview
  const [currentSpec, setCurrentSpec] = useState(chartData?.vega_spec || {});

  useVegaEmbed({
    ref: vegaRef,
    spec: currentSpec || {},
    options: { actions: false },
  });

  // Update local state when chartData changes
  useEffect(() => {
    if (chartData) {
      setChartTitle(chartData.title || "");
      setChartDescription(chartData.description || "");
      // Only update spec if a valid vega_spec is provided
      if (chartData.vega_spec && Object.keys(chartData.vega_spec).length > 0) {
        setCurrentSpec(chartData.vega_spec);
      }
    }
  }, [chartData]);

  // Fetch edit history when modal opens or tab switches to edit
  useEffect(() => {
    const fetchEditHistory = async () => {
      if (
        !businessId ||
        !dashboardId ||
        !chartData?.id ||
        activeTab !== "edit"
      ) {
        return;
      }

      setIsLoadingHistory(true);
      try {
        const response = await getGraphEditHistory(
          businessId,
          dashboardId,
          chartData.id,
        );

        if (response.success && response.data?.results) {
          setEditHistory(response.data.results);
          editHistoryRef.current = response.data.results;
        }
      } catch (error) {
        console.error("Failed to fetch edit history:", error);
      } finally {
        setIsLoadingHistory(false);
      }
    };

    fetchEditHistory();
  }, [businessId, dashboardId, chartData?.id, activeTab]);

  // Default insights for the chart
  const defaultInsights = [
    {
      type: "trend",
      title: "Key Trend Identified",
      description:
        "Revenue shows a 23% increase compared to the previous period, with the strongest growth in Q3.",
      icon: TrendingUp,
      color: "#10b981",
    },
    {
      type: "alert",
      title: "Attention Required",
      description:
        "Expenses in the Marketing category exceeded budget by 15%. Consider reviewing allocation.",
      icon: AlertCircle,
      color: "#f59e0b",
    },
    {
      type: "success",
      title: "Performance Highlight",
      description:
        "Customer retention rate improved by 8%, indicating successful engagement strategies.",
      icon: CheckCircle,
      color: "#3b82f6",
    },
  ];

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [insightMessages, editHistory]);

  // Handle edit polling status updates
  useEffect(() => {
    if (!editingGraphId || !editPollingStatus) {
      return;
    }

    const pollingStatus = editPollingStatus.status;
    console.log("Graph edit status:", pollingStatus);

    // Update in-progress history items with current status
    if (pollingStatus === "pending" || pollingStatus === "processing") {
      setEditHistory((prev) => {
        const updated = prev.map((item) => {
          if (
            item.edit_status === "pending" ||
            item.edit_status === "processing"
          ) {
            return { ...item, edit_status: pollingStatus };
          }
          return item;
        });
        editHistoryRef.current = updated;
        return updated;
      });
    }

    if (pollingStatus === "completed") {
      // Update the current spec only if a new vega_spec is returned
      if (editPollingStatus.vega_spec) {
        const newSpec = editPollingStatus.vega_spec;
        setCurrentSpec(newSpec);
        onGraphUpdate?.(chartData.id, { vega_spec: newSpec });
      }

      // Refresh edit history to show completed status
      const refreshHistory = async () => {
        try {
          const historyResponse = await getGraphEditHistory(
            businessId,
            dashboardId,
            chartData.id,
          );
          if (historyResponse.success && historyResponse.data?.results) {
            setEditHistory(historyResponse.data.results);
            editHistoryRef.current = historyResponse.data.results;
          }
        } catch (error) {
          console.error("Failed to refresh history:", error);
        }
      };
      refreshHistory();

      setEditingGraphId(null);
      setIsProcessing(false);
    } else if (pollingStatus === "failed") {
      // Refresh edit history to show failed status
      const refreshHistory = async () => {
        try {
          const historyResponse = await getGraphEditHistory(
            businessId,
            dashboardId,
            chartData.id,
          );
          if (historyResponse.success && historyResponse.data?.results) {
            setEditHistory(historyResponse.data.results);
            editHistoryRef.current = historyResponse.data.results;
          }
        } catch (error) {
          console.error("Failed to refresh history:", error);
        }
      };
      refreshHistory();

      setEditingGraphId(null);
      setIsProcessing(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    editPollingStatus,
    editingGraphId,
    businessId,
    dashboardId,
    chartData?.id,
  ]);

  const handleStartEditTitle = () => {
    setTempTitle(chartTitle);
    setIsEditingTitle(true);
  };

  const handleSaveTitle = async () => {
    if (!tempTitle.trim()) return;
    setIsSavingTitle(true);
    try {
      await updateGraph(currentBusiness.id, dashboardId, chartData.id, {
        title: tempTitle.trim(),
      });
      setChartTitle(tempTitle.trim());
      setIsEditingTitle(false);
      onGraphUpdate?.(chartData.id, { title: tempTitle.trim() });
    } catch (err) {
      console.error("Failed to update title:", err);
    } finally {
      setIsSavingTitle(false);
    }
  };

  const handleCancelTitle = () => {
    setTempTitle("");
    setIsEditingTitle(false);
  };

  const handleStartEditDescription = () => {
    setTempDescription(chartDescription);
    setIsEditingDescription(true);
  };

  const handleSaveDescription = async () => {
    setIsSavingDescription(true);
    try {
      await updateGraph(currentBusiness.id, dashboardId, chartData.id, {
        description: tempDescription.trim(),
      });
      setChartDescription(tempDescription.trim());
      setIsEditingDescription(false);
      onGraphUpdate?.(chartData.id, { description: tempDescription.trim() });
    } catch (err) {
      console.error("Failed to update description:", err);
    } finally {
      setIsSavingDescription(false);
    }
  };

  const handleCancelDescription = () => {
    setTempDescription("");
    setIsEditingDescription(false);
  };

  const handleEditGraphByPrompt = async (userPrompt) => {
    if (!currentBusiness || !dashboardId || !chartData?.id) {
      console.error("Unable to edit chart: missing required information.");
      setIsProcessing(false);
      return;
    }

    setIsProcessing(true);

    // Call the API to edit the graph
    try {
      const response = await editGraphByPrompt(
        currentBusiness.id,
        dashboardId,
        chartData.id,
        userPrompt,
      );

      if (response.success && response.data) {
        // Start polling for the edit completion
        setEditingGraphId(chartData.id);

        // Refresh edit history immediately to show the new pending edit
        const historyResponse = await getGraphEditHistory(
          currentBusiness.id,
          dashboardId,
          chartData.id,
        );
        if (historyResponse.success && historyResponse.data?.results) {
          setEditHistory(historyResponse.data.results);
          editHistoryRef.current = historyResponse.data.results;
        }
      } else {
        setEditMessages((prev) => [
          ...prev,
          {
            id: Date.now(),
            type: "ai",
            content:
              response.message ||
              "Failed to update the chart. Please try again.",
          },
        ]);
        setIsProcessing(false);
      }
    } catch (error) {
      console.error("Error editing graph:", error);
      setEditMessages((prev) => [
        ...prev,
        {
          id: Date.now(),
          type: "ai",
          content:
            "An error occurred while updating the chart. Please try again.",
        },
      ]);
      setIsProcessing(false);
    }
  };

  const simulateInsightResponse = async () => {
    setIsProcessing(true);

    await new Promise((resolve) => setTimeout(resolve, 1500));

    const insights = [
      "Based on the data analysis, the highest performing segment shows a 34% conversion rate, significantly above the average of 22%.",
      "The correlation between marketing spend and revenue indicates an optimal ROI of 3.2x, suggesting efficient budget allocation.",
      "Seasonal patterns reveal peak performance during Q4, with a 45% increase in activity compared to other quarters.",
      "The data suggests implementing targeted campaigns during off-peak periods could improve overall annual performance by an estimated 18%.",
    ];

    const randomInsight = insights[Math.floor(Math.random() * insights.length)];

    setInsightMessages((prev) => [
      ...prev,
      {
        id: Date.now(),
        type: "ai",
        content: randomInsight,
      },
    ]);

    setIsProcessing(false);
  };

  // Check if there are any in-progress edits
  const hasInProgressEdit =
    activeTab === "edit" &&
    editHistory.some(
      (item) =>
        item.edit_status === "pending" || item.edit_status === "processing",
    );

  const handleSendMessage = async () => {
    if (!promptInput.trim() || isProcessing || hasInProgressEdit) return;

    const userMessage = {
      id: Date.now(),
      type: "user",
      content: promptInput,
    };

    // Add user message to appropriate history (only for insight tab)
    if (activeTab === "insight") {
      setInsightMessages((prev) => [...prev, userMessage]);
    }

    const currentPrompt = promptInput;
    setPromptInput("");

    if (activeTab === "edit") {
      await handleEditGraphByPrompt(currentPrompt);
    } else {
      await simulateInsightResponse();
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleCopyEditPrompt = (text, id) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedEditId(id);
      setTimeout(() => setCopiedEditId(null), 2000);
    });
  };

  const handleDeleteClick = () => {
    if (!chartData?.id) return;

    if (
      window.confirm(
        "Are you sure you want to delete this chart? This action cannot be undone.",
      )
    ) {
      onDelete(chartData.id);
    }
  };

  if (!chartData) return null;

  // Get current messages based on active tab
  const currentMessages =
    activeTab === "insight" ? insightMessages : editMessages;

  return (
    <div className="fixed inset-0 z-50 flex bg-black/30 backdrop-blur-md">
      {/* Main Content Area */}
      <div className="flex flex-1 flex-col items-center justify-center p-6">
        <div
          className="flex w-full max-w-5xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/5"
          style={{ height: "92vh" }}
        >
          {/* Minimalist Header */}
          <div className="flex-shrink-0 border-b border-gray-100 bg-white/80 backdrop-blur-sm px-6 py-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                {/* Editable Title */}
                {isEditingTitle ? (
                  <div className="flex items-center gap-2 mb-2">
                    <input
                      type="text"
                      value={tempTitle}
                      onChange={(e) => setTempTitle(e.target.value)}
                      className="flex-1 text-lg font-semibold border-b-2 border-blue-500 focus:outline-none"
                      style={{ color: "#2D2D7E" }}
                      autoFocus
                    />
                    <button
                      onClick={handleSaveTitle}
                      disabled={isSavingTitle}
                      className="px-3 py-1 text-xs font-medium text-white rounded-md transition-colors disabled:opacity-50"
                      style={{ backgroundColor: "#2D2D7E" }}
                    >
                      {isSavingTitle ? "Saving..." : "Save"}
                    </button>
                    <button
                      onClick={handleCancelTitle}
                      className="px-3 py-1 text-xs font-medium text-gray-600 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 group mb-2">
                    <h3
                      className="text-lg font-semibold truncate"
                      style={{ color: "#2D2D7E" }}
                    >
                      {chartTitle}
                    </h3>
                    <button
                      onClick={handleStartEditTitle}
                      className="opacity-0 group-hover:opacity-100 p-1 hover:bg-gray-100 rounded transition-all"
                      title="Edit title"
                    >
                      <Edit3 className="h-3.5 w-3.5 text-gray-500" />
                    </button>
                  </div>
                )}

                {/* Editable Description */}
                {isEditingDescription ? (
                  <div className="flex items-start gap-2">
                    <textarea
                      value={tempDescription}
                      onChange={(e) => setTempDescription(e.target.value)}
                      className="flex-1 text-sm text-gray-600 border border-gray-300 rounded-md p-2 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                      rows={2}
                      placeholder="Add a description..."
                      autoFocus
                    />
                    <div className="flex flex-col gap-1">
                      <button
                        onClick={handleSaveDescription}
                        disabled={isSavingDescription}
                        className="px-3 py-1 text-xs font-medium text-white rounded-md transition-colors disabled:opacity-50"
                        style={{ backgroundColor: "#2D2D7E" }}
                      >
                        {isSavingDescription ? "Saving..." : "Save"}
                      </button>
                      <button
                        onClick={handleCancelDescription}
                        className="px-3 py-1 text-xs font-medium text-gray-600 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2 group">
                    {chartDescription ? (
                      <p className="text-sm text-gray-600 leading-relaxed">
                        {chartDescription}
                      </p>
                    ) : (
                      <p className="text-sm text-gray-400 italic">
                        No description added
                      </p>
                    )}
                    <button
                      onClick={handleStartEditDescription}
                      className="opacity-0 group-hover:opacity-100 p-1 hover:bg-gray-100 rounded transition-all flex-shrink-0"
                      title="Edit description"
                    >
                      <Edit3 className="h-3.5 w-3.5 text-gray-500" />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-9 w-9 p-0 hover:bg-gray-100 text-gray-600 rounded-lg transition-colors"
                >
                  <Download className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-9 w-9 p-0 hover:bg-red-50 text-red-600 rounded-lg transition-colors"
                  onClick={handleDeleteClick}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
                <div className="h-5 w-px bg-gray-200 mx-1"></div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={onClose}
                  className="h-9 w-9 p-0 hover:bg-gray-100 text-gray-500 rounded-lg transition-colors"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>

          {/* Chart Content - Clean & Spacious */}
          <div className="flex-1 overflow-hidden bg-gray-50/50 p-8">
            <div className="h-full w-full rounded-xl border border-gray-200/80 bg-white p-6 shadow-sm">
              <div ref={vegaRef} className="w-full h-full" />
            </div>
          </div>
        </div>
      </div>

      {/* Right Sidebar - AI Assistant */}
      <div className="flex h-screen w-96 flex-col bg-white border-l border-gray-200 shadow-2xl">
        {/* Mode Toggle - Premium Design */}
        {/* Mode Toggle - Premium Design with 3 Modes */}
        <div className="border-b border-gray-100 p-4">
          <div className="relative flex rounded-xl bg-gray-100 p-1.5 shadow-inner">
            {/* Sliding background indicator - now supports 3 positions */}
            <div
              className="absolute top-1.5 bottom-1.5 rounded-lg transition-all duration-300 ease-out shadow-md"
              style={{
                left:
                  activeTab === "insight"
                    ? "6px"
                    : activeTab === "edit"
                      ? "calc(33.33% + 2px)"
                      : "calc(66.66% - 2px)",
                width: "calc(33.33% - 8px)",
                backgroundColor: "#2D2D7E",
              }}
            />

            <button
              onClick={() => setActiveTab("insight")}
              className={`relative flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition-all duration-300 z-10 ${
                activeTab === "insight"
                  ? "text-white"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <Lightbulb
                className={`h-4 w-4 transition-all duration-300 ${
                  activeTab === "insight" ? "animate-pulse" : ""
                }`}
              />
              <span>Insights</span>
            </button>

            <button
              onClick={() => setActiveTab("edit")}
              className={`relative flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition-all duration-300 z-10 ${
                activeTab === "edit"
                  ? "text-white"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <Edit3
                className={`h-4 w-4 transition-all duration-300 ${
                  activeTab === "edit" ? "animate-pulse" : ""
                }`}
              />
              <span>Edit</span>
            </button>
            <button
              onClick={() => setActiveTab("manual")}
              className={`relative flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition-all duration-300 z-10 ${
                activeTab === "manual"
                  ? "text-white"
                  : "text-gray-600 hover:text-gray-900"
              }`}
            >
              <Settings
                className={`h-4 w-4 transition-all duration-300 ${
                  activeTab === "manual" ? "animate-pulse" : ""
                }`}
              />
              <span>Manual</span>
            </button>
          </div>
        </div>
        {/* Content Area */}
        <div className="flex-1 overflow-y-auto">
          {activeTab === "insight" ? (
            <div className="p-4 space-y-4">
              {/* Default Insights */}
              {currentMessages.length === 0 && (
                <>
                  <div className="flex items-center gap-2 mb-4">
                    <Sparkles
                      className="h-4 w-4"
                      style={{ color: "#2D2D7E" }}
                    />
                    <h4
                      className="text-sm font-semibold"
                      style={{ color: "#2D2D7E" }}
                    >
                      AI-Generated Insights
                    </h4>
                  </div>

                  {defaultInsights.map((insight, index) => (
                    <div
                      key={index}
                      className="rounded-lg border border-gray-200 bg-white p-4 hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className="flex-shrink-0 rounded-lg p-2"
                          style={{ backgroundColor: `${insight.color}15` }}
                        >
                          <insight.icon
                            className="h-4 w-4"
                            style={{ color: insight.color }}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h5 className="text-sm font-medium text-gray-900 mb-1">
                            {insight.title}
                          </h5>
                          <p className="text-xs text-gray-600 leading-relaxed">
                            {insight.description}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}

                  <div className="mt-6 pt-4 border-t border-gray-100">
                    <p className="text-xs text-gray-500 text-center mb-2">
                      Ask questions about this data
                    </p>
                  </div>
                </>
              )}

              {/* Conversation Messages */}
              {currentMessages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${message.type === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-lg px-4 py-2.5 ${
                      message.type === "user"
                        ? "bg-gray-900 text-white"
                        : "bg-gray-100 text-gray-900 border border-gray-200"
                    }`}
                  >
                    {message.type === "ai" && (
                      <div className="flex items-center gap-2 mb-1.5">
                        <Brain
                          className="h-3.5 w-3.5"
                          style={{ color: "#2D2D7E" }}
                        />
                        <span
                          className="text-xs font-medium"
                          style={{ color: "#2D2D7E" }}
                        >
                          AI Assistant
                        </span>
                      </div>
                    )}
                    <p className="text-sm leading-relaxed">{message.content}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : activeTab === "edit" ? (
            <div className="p-4 space-y-4">
              {/* Edit History Section */}
              {editHistory.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center gap-2 mb-3">
                    <Clock className="h-4 w-4" style={{ color: "#2D2D7E" }} />
                    <h4
                      className="text-sm font-semibold"
                      style={{ color: "#2D2D7E" }}
                    >
                      Recent Edits
                    </h4>
                  </div>

                  {editHistory.map((item) => {
                    const isInProgress =
                      item.edit_status === "pending" ||
                      item.edit_status === "processing";
                    const isCompleted = item.edit_status === "completed";
                    const isFailed = item.edit_status === "failed";

                    return (
                      <div
                        key={item.id}
                        className={`rounded-lg border p-3 transition-all group/editcard ${
                          isInProgress
                            ? "border-blue-200 bg-blue-50/30"
                            : isCompleted
                              ? "border-green-200 bg-green-50/30"
                              : isFailed
                                ? "border-red-200 bg-red-50/30"
                                : "border-gray-200 bg-white"
                        }`}
                      >
                        <div className="flex items-start gap-2">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <p className="text-sm text-gray-900">
                                {item.prompt_text}
                              </p>
                              <button
                                onClick={() => handleCopyEditPrompt(item.prompt_text, item.id)}
                                title="Copy prompt"
                                className="shrink-0 p-1 rounded opacity-0 group-hover/editcard:opacity-100 hover:bg-black/10 transition-all"
                              >
                                {copiedEditId === item.id ? (
                                  <Check className="w-3.5 h-3.5 text-green-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5 text-gray-400" />
                                )}
                              </button>
                            </div>
                            <div className="flex items-center gap-2">
                              {isInProgress && (
                                <>
                                  <Loader2 className="h-3 w-3 text-blue-600 animate-spin" />
                                  <span className="text-xs text-blue-700 font-medium">
                                    {item.edit_status === "pending"
                                      ? "Queued..."
                                      : "Processing..."}
                                  </span>
                                </>
                              )}
                              {isCompleted && (
                                <>
                                  <CheckCircle className="h-3 w-3 text-green-600" />
                                  <span className="text-xs text-green-700 font-medium">
                                    Completed
                                  </span>
                                </>
                              )}
                              {isFailed && (
                                <>
                                  <AlertCircle className="h-3 w-3 text-red-600" />
                                  <span className="text-xs text-red-700 font-medium">
                                    Failed
                                  </span>
                                </>
                              )}
                              <span className="text-xs text-gray-500">•</span>
                              <span className="text-xs text-gray-500">
                                {new Date(item.executed_at).toLocaleDateString(
                                  undefined,
                                  {
                                    month: "short",
                                    day: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  },
                                )}
                              </span>
                              {item.user?.username && (
                                <>
                                  <span className="text-xs text-gray-500">
                                    •
                                  </span>
                                  <span className="text-xs text-gray-500">
                                    {item.user.username}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}

                  <div className="border-t border-gray-200 pt-3 mt-3">
                    <p className="text-xs text-gray-500 text-center">
                      Start a new edit below
                    </p>
                  </div>
                </div>
              )}

              {/* Loading State */}
              {isLoadingHistory && editHistory.length === 0 && (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-5 w-5 text-gray-400 animate-spin" />
                  <span className="ml-2 text-sm text-gray-500">
                    Loading history...
                  </span>
                </div>
              )}

              {/* Edit Mode Header - Only show when history is empty and not processing */}
              {!isLoadingHistory &&
                editHistory.length === 0 &&
                !isProcessing && (
                  <div className="text-center py-8">
                    <div
                      className="w-12 h-12 rounded-full mx-auto mb-3 flex items-center justify-center"
                      style={{ backgroundColor: "#2D2D7E15" }}
                    >
                      <Edit3 className="h-5 w-5" style={{ color: "#2D2D7E" }} />
                    </div>
                    <h4
                      className="text-sm font-semibold mb-2"
                      style={{ color: "#2D2D7E" }}
                    >
                      Edit Your Chart
                    </h4>
                    <p className="text-xs text-gray-600 max-w-xs mx-auto leading-relaxed">
                      Describe the changes you'd like to make. I'll update
                      colors, values, labels, or any other aspect of your
                      visualization.
                    </p>
                  </div>
                )}

              {/* Live Polling Status */}
              {isEditPolling && (
                <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-4">
                  <div className="flex items-center gap-2 mb-3">
                    <Brain className="h-4 w-4 text-blue-600 animate-pulse" />
                    <span className="text-xs font-medium text-blue-900">
                      AI Processing
                    </span>
                  </div>
                  <div className="space-y-3">
                    {/* Animated progress bar */}
                    <div className="w-full h-1.5 bg-blue-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full animate-pulse"
                        style={{ width: "60%", backgroundColor: "#2D2D7E" }}
                      />
                    </div>
                    <div className="flex items-center gap-2 text-xs text-blue-800">
                      <div className="w-3.5 h-3.5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin shrink-0" />
                      <span>
                        {editPollingStatus?.status === "pending"
                          ? "Queued — waiting to start..."
                          : editPollingStatus?.status === "processing"
                            ? "Updating your visualization..."
                            : "Applying changes..."}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Edit conversation removed - now using history only */}
            </div>
          ) : activeTab === "manual" ? (
            <DynamicGraphEditor
              spec={currentSpec}
              onSpecChange={(newSpec) => {
                // Update spec in real-time for preview
                setCurrentSpec(newSpec);
              }}
              onSave={async (newSpec) => {
                try {
                  await updateGraph(
                    currentBusiness.id,
                    dashboardId,
                    chartData.id,
                    { vega_spec: newSpec },
                  );
                  setCurrentSpec(newSpec);
                  onGraphUpdate?.(chartData.id, { vega_spec: newSpec });
                } catch (err) {
                  console.error("Failed to save spec:", err);
                }
              }}
            />
          ) : null}

          <div ref={messagesEndRef} />
        </div>

        {/* Input Area - Clean & Focused */}
        <div className="border-t border-gray-100 p-4 bg-white">
          <div className="relative">
            <input
              type="text"
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder={
                activeTab === "insight"
                  ? "Ask a question about the data..."
                  : activeTab === "edit"
                    ? "Describe the changes you want..."
                    : ""
              }
              disabled={
                isProcessing || activeTab === "manual" || hasInProgressEdit
              }
              className="w-full rounded-lg border border-gray-200 bg-gray-50 py-3 pl-4 pr-12 text-sm placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all disabled:opacity-50"
            />
            <button
              onClick={handleSendMessage}
              disabled={
                !promptInput.trim() || isProcessing || hasInProgressEdit
              }
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-white transition-all disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90"
              style={{ backgroundColor: "#2D2D7E" }}
            >
              {isProcessing ? (
                <div className="h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
            </button>
          </div>
          <p className="text-xs text-gray-400 mt-2 text-center">
            {hasInProgressEdit ? (
              <span className="text-amber-500">
                Please wait for the current edit to complete before sending
                another
              </span>
            ) : (
              "Press Enter to send • Shift + Enter for new line"
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
