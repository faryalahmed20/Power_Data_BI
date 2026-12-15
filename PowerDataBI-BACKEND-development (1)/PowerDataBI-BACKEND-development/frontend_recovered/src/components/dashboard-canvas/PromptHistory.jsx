import {
  Send,
  X,
  AlertCircle,
  CheckCircle2,
  Clock,
  Copy,
  Check,
} from "lucide-react";
import { useRef, useEffect, useState, useCallback } from "react";
import PromptLoadingState from "./PromptLoadingState";
import PromptSuggestions from "./PromptSuggestions";

// Map a server prompt-history item to the internal prompt shape.
function mapHistoryItem(item) {
  const graphStatus = item.response_graph?.status;
  const status =
    graphStatus === "failed"
      ? "error"
      : ["pending", "processing", "analyzing", "generating"].includes(
            graphStatus,
          )
        ? "processing"
        : "completed";
  return {
    id: item.id,
    text: item.prompt_text,
    status,
    timestamp: item.executed_at,
    user: item.user?.full_name || null,
    graphId: item.response_graph?.id || null,
    isHistory: true,
  };
}

const GENERATION_STATUS_LABELS = {
  pending: "Queued, waiting to start...",
  analyzing: "Analyzing your data...",
  generating: "Building visualization...",
};

export default function PromptHistory({
  isOpen = false,
  onClose,
  onGenerateGraph,
  promptHistory = [],
  graphs = [],
  businessId,
  dashboardId,
}) {
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  const [prompts, setPrompts] = useState(() =>
    promptHistory.map(mapHistoryItem),
  );
  const [inputValue, setInputValue] = useState("");
  const [error, setError] = useState(null);
  const [copiedId, setCopiedId] = useState(null);

  const handleCopy = useCallback((prompt) => {
    navigator.clipboard.writeText(prompt.text).then(() => {
      setCopiedId(prompt.id);
      setTimeout(() => setCopiedId(null), 2000);
    });
  }, []);

  // Sync server prompt history into local state; preserve any in-progress local entry
  useEffect(() => {
    if (!promptHistory || promptHistory.length === 0) return;
    setPrompts((prev) => {
      const localProcessing = prev.filter(
        (p) => !p.isHistory && p.status === "processing",
      );
      return [...promptHistory.map(mapHistoryItem), ...localProcessing];
    });
  }, [promptHistory]);

  // When the graphs list updates, resolve any in-progress local prompts that
  // have reached a terminal state (completed / failed).
  useEffect(() => {
    if (!graphs || graphs.length === 0) return;
    setPrompts((prev) =>
      prev.map((p) => {
        if (p.status !== "processing" || !p.graphId) return p;
        const graph = graphs.find((g) => String(g.id) === String(p.graphId));
        if (!graph) return p;
        if (graph.status === "completed") return { ...p, status: "completed" };
        if (graph.status === "failed")
          return { ...p, status: "error", error: "Chart generation failed" };
        return p;
      }),
    );
  }, [graphs]);

  // Auto-scroll to bottom when new prompts are added
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [prompts]);

  // Focus input when panel opens
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  // Handle prompt submission — calls the real generate graph API
  const handleSubmit = async (promptText = inputValue) => {
    const trimmed = promptText.trim();
    if (!trimmed) return;

    setError(null);
    setInputValue("");

    // Add prompt to history with processing status (graphId will be set after API call)
    const newPrompt = {
      id: `prompt-${Date.now()}`,
      text: trimmed,
      status: "processing",
      timestamp: new Date().toISOString(),
      graphId: null,
    };
    setPrompts((prev) => [...prev, newPrompt]);

    try {
      // Call parent's handleGenerateGraph — returns the graph_id
      const graphId = await onGenerateGraph(trimmed);
      // Update the prompt with the graph_id
      if (graphId) {
        setPrompts((prev) =>
          prev.map((p) => (p.id === newPrompt.id ? { ...p, graphId } : p)),
        );
      }
    } catch (err) {
      setPrompts((prev) =>
        prev.map((p) =>
          p.id === newPrompt.id
            ? { ...p, status: "error", error: err.message }
            : p,
        ),
      );
      setError("Failed to generate chart. Please try again.");
    }
  };

  // Handle Enter key press
  const handleKeyPress = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  // Handle suggestion selection
  const handleSelectSuggestion = (suggestionText) => {
    setInputValue(suggestionText);
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  // Get status icon and color
  const getStatusDisplay = (status) => {
    switch (status) {
      case "completed":
        return {
          icon: CheckCircle2,
          color: "#1EA7DE",
          label: "Sent for generation",
        };
      case "processing":
        return { icon: Clock, color: "#F59E0B", label: "Processing..." };
      case "error":
        return { icon: AlertCircle, color: "#EF4444", label: "Failed" };
      default:
        return null;
    }
  };

  // Format timestamp
  const formatTimestamp = (timestamp) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)}h ago`;
    return date.toLocaleDateString();
  };

  return (
    <>
      {/* Backdrop — only when open */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/20 backdrop-blur-sm"
          onClick={onClose}
        />
      )}

      {/* Panel — always in DOM, slides in/out via CSS transform to preserve state */}
      <div
        className={`fixed right-0 top-0 h-screen z-50 transition-transform duration-300 ${
          isOpen ? "translate-x-0" : "translate-x-full pointer-events-none"
        }`}
      >
        <div className="bg-white flex flex-col h-full w-96 rounded-l-2xl shadow-2xl border-l border-gray-200">
          {/* Header */}
          <div className="flex flex-row items-center justify-between p-6 border-b border-gray-200">
            <div>
              <h2
                className="font-semibold text-lg"
                style={{ color: "#2D2D7E" }}
              >
                Power Data BI
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Natural language queries
              </p>
            </div>
            <button
              onClick={onClose}
              className="h-8 w-8 p-0 flex items-center justify-center hover:bg-gray-100 rounded-lg transition-colors"
              aria-label="Close panel"
            >
              <X className="w-5 h-5 text-gray-600" />
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 flex flex-col p-6 overflow-hidden">
            {/* Prompt History */}
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto space-y-4 mb-4 pr-2"
            >
              {prompts.length === 0 ? (
                <PromptSuggestions
                  onSelectSuggestion={handleSelectSuggestion}
                  businessId={businessId}
                  dashboardId={dashboardId}
                />
              ) : (
                <>
                  {prompts.map((prompt) => {
                    // Find this prompt's associated graph to get its live status
                    const promptGraph = prompt.graphId
                      ? graphs.find(
                          (g) => String(g.id) === String(prompt.graphId),
                        )
                      : null;
                    const liveGraphStatus = promptGraph?.status || null;

                    const statusDisplay = getStatusDisplay(prompt.status);
                    const StatusIcon = statusDisplay?.icon;

                    const isActiveProcessing =
                      prompt.status === "processing" && promptGraph;
                    const liveLabel = isActiveProcessing
                      ? GENERATION_STATUS_LABELS[liveGraphStatus] ||
                        statusDisplay?.label
                      : statusDisplay?.label;

                    return (
                      <div key={prompt.id} className="space-y-2">
                        {/* Prompt bubble */}
                        <div
                          className={`p-3 rounded-lg text-sm group/bubble ${
                            prompt.status === "completed"
                              ? "text-gray-700"
                              : prompt.status === "error"
                                ? "bg-red-50 text-red-700 border border-red-200"
                                : "bg-gray-50 text-gray-600"
                          }`}
                          style={
                            prompt.status === "completed"
                              ? { backgroundColor: "#E8F4F8" }
                              : {}
                          }
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              {prompt.user && (
                                <p className="text-xs text-gray-400 mb-1">
                                  {prompt.user}
                                </p>
                              )}
                              <p className="leading-relaxed">{prompt.text}</p>
                            </div>
                            <button
                              onClick={() => handleCopy(prompt)}
                              title="Copy prompt"
                              className="shrink-0 p-1 rounded opacity-0 group-hover/bubble:opacity-100 hover:bg-black/10 transition-all"
                            >
                              {copiedId === prompt.id ? (
                                <Check className="w-3.5 h-3.5 text-green-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5 text-gray-400" />
                              )}
                            </button>
                          </div>

                          {/* Status */}
                          {statusDisplay && (
                            <div className="mt-2 flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <StatusIcon
                                  className="w-3.5 h-3.5"
                                  style={{ color: statusDisplay.color }}
                                />
                                <span
                                  className="text-xs font-medium"
                                  style={{ color: statusDisplay.color }}
                                >
                                  {liveLabel}
                                </span>
                              </div>
                              <span className="text-xs text-gray-500">
                                {formatTimestamp(prompt.timestamp)}
                              </span>
                            </div>
                          )}

                          {/* Error message */}
                          {prompt.status === "error" && prompt.error && (
                            <p className="mt-2 text-xs text-red-600">
                              {prompt.error}
                            </p>
                          )}
                        </div>

                        {/* Loading state for any active processing prompt */}
                        {prompt.status === "processing" && promptGraph && (
                          <PromptLoadingState status={liveGraphStatus} />
                        )}
                      </div>
                    );
                  })}

                  {/* Show suggestions after history if not generating */}
                  {prompts.filter((p) => p.status === "processing").length ===
                    0 &&
                    prompts.length > 0 && (
                      <div className="pt-4">
                        <p className="text-xs text-gray-500 mb-3 font-medium">
                          Try another query:
                        </p>
                        <PromptSuggestions
                          onSelectSuggestion={handleSelectSuggestion}
                          businessId={businessId}
                          dashboardId={dashboardId}
                        />
                      </div>
                    )}
                </>
              )}
            </div>

            {/* Input Section */}
            <div className="border-t border-gray-200 pt-4">
              {/* Error message */}
              {error && (
                <div className="mb-3 p-2 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <p className="text-xs text-red-700">{error}</p>
                </div>
              )}

              {/* Input field */}
              <div className="flex gap-2">
                <input
                  ref={inputRef}
                  type="text"
                  value={inputValue}
                  onChange={(e) => {
                    setInputValue(e.target.value);
                    setError(null);
                  }}
                  onKeyPress={handleKeyPress}
                  placeholder="Ask Power Data BI anything..."
                  className="flex-1 px-3 py-2.5 rounded-lg border border-gray-300 text-sm focus:outline-none focus:ring-2 focus:border-transparent disabled:bg-gray-50 disabled:text-gray-500 transition-all"
                  style={{ "--tw-ring-color": "#1EA7DE33" }}
                />
                <button
                  onClick={() => handleSubmit()}
                  disabled={!inputValue.trim()}
                  className="text-white rounded-lg px-4 py-2.5 flex items-center justify-center transition-all disabled:opacity-50 disabled:cursor-not-allowed hover:shadow-md"
                  style={{ backgroundColor: "#2D2D7E" }}
                  aria-label="Send prompt"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>

              {/* Character count */}
              <div className="mt-2 flex justify-between items-center text-xs text-gray-500">
                <span>Press Enter to send</span>
                <span className={inputValue.length > 500 ? "text-red-600" : ""}>
                  {inputValue.length}/500
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
