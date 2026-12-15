import { useEffect, useRef, useState, useCallback } from "react";
import { Responsive, WidthProvider } from "react-grid-layout";
import "react-grid-layout/css/styles.css";
import "react-resizable/css/styles.css";
import { Card, CardContent, CardHeader, CardTitle } from "../material-ui/card";
import { Button } from "../material-ui/button";
import { Trash2, GripVertical, Copy, Loader2, AlertCircle } from "lucide-react";
import { ChartCardSkeleton } from "../utils/Skeleton";
import DeleteGraphModal from "./DeleteGraphModal";
import { batchUpdateGraphLayouts } from "../../services/dashboardService";

const ResponsiveGridLayout = WidthProvider(Responsive);

// Renders a Vega-Lite spec using vega-embed, resizes with its container.
function VegaChart({ spec }) {
  const containerRef = useRef(null);
  const viewRef = useRef(null);

  // Embed the chart whenever the spec changes.
  useEffect(() => {
    if (!containerRef.current || !spec || Object.keys(spec).length === 0)
      return;

    let cancelled = false;

    import("vega-embed").then(({ default: vegaEmbed }) => {
      if (cancelled || !containerRef.current) return;

      // Finalize any previous view before re-embedding.
      if (viewRef.current) {
        viewRef.current.finalize();
        viewRef.current = null;
      }

      const { clientWidth: w, clientHeight: h } = containerRef.current;

      const responsiveSpec = {
        ...spec,
        width: Math.max(w - 16, 100),
        height: Math.max(h - 16, 100),
        autosize: { type: "fit", contains: "padding" },
      };

      vegaEmbed(containerRef.current, responsiveSpec, {
        actions: false,
        renderer: "canvas",
      })
        .then((result) => {
          if (!cancelled) viewRef.current = result.view;
        })
        .catch((err) => {
          console.error("Vega embed error:", err);
        });
    });

    return () => {
      cancelled = true;
      if (viewRef.current) {
        viewRef.current.finalize();
        viewRef.current = null;
      }
    };
  }, [spec]);

  // Watch the container and update the live vega view when it resizes —
  // no re-embed needed, just update width/height signals and call resize().
  useEffect(() => {
    if (!containerRef.current) return;

    const observer = new ResizeObserver((entries) => {
      if (!viewRef.current) return;
      const { width, height } = entries[0].contentRect;
      try {
        viewRef.current
          .width(Math.max(width - 16, 100))
          .height(Math.max(height - 16, 100))
          .resize()
          .run();
      } catch {
        // view may have been finalized between events
      }
    });

    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  return <div ref={containerRef} className="w-full h-full overflow-hidden" />;
}

// rowHeight=30, marginY=16 → item pixel height = h*(30+16) - 16 = 46h - 16
// Card header ≈ 60px. Solve for h: h = ceil((specHeight + 60 + 16) / 46)
function specHeightToGridH(specHeight) {
  if (typeof specHeight !== "number") return 8; // keep original default
  return Math.max(Math.ceil((specHeight + 76) / 46), 6);
}

// Build layouts from saved layout_config in graphs
function buildLayoutsFromSaved(graphs) {
  const cols = { lg: 12, md: 10, sm: 6, xs: 4, xxs: 2 };
  const layouts = {};

  Object.entries(cols).forEach(([bp, colCount]) => {
    layouts[bp] = graphs.map((graph) => {
      const savedLayout = graph.layout_config?.[bp];

      if (savedLayout) {
        // Use saved layout
        return {
          i: String(graph.id),
          x: savedLayout.x,
          y: savedLayout.y,
          w: savedLayout.w,
          h: savedLayout.h,
          minW: Math.min(4, Math.floor(colCount / 2)),
          minH: 6,
        };
      }

      // Fallback to default if no saved layout for this breakpoint
      const index = graphs.indexOf(graph);
      const col = index % 2;
      const row = Math.floor(index / 2);
      const w = Math.floor(colCount / 2);
      const h = specHeightToGridH(graph.vega_spec?.height);

      return {
        i: String(graph.id),
        x: col * w,
        y: row * (h + 1),
        w,
        h,
        minW: Math.min(4, w),
        minH: 6,
      };
    });
  });

  return layouts;
}

function buildDefaultLayouts(graphs) {
  // Check if any graph has saved layouts
  const hasSavedLayouts = graphs.some(
    (g) => g.layout_config && Object.keys(g.layout_config).length > 0,
  );

  if (hasSavedLayouts) {
    return buildLayoutsFromSaved(graphs);
  }

  // Build default 2-column layout
  const cols = { lg: 12, md: 10, sm: 6, xs: 4, xxs: 2 };
  const layouts = {};

  const gridHeights = graphs.map((g) => specHeightToGridH(g.vega_spec?.height));

  // Cumulative y per row (2 columns). Each row height = max of its two items.
  const rowYOffsets = [0];
  for (let r = 1; r < Math.ceil(graphs.length / 2); r++) {
    const prevH = Math.max(
      gridHeights[(r - 1) * 2] ?? 8,
      gridHeights[(r - 1) * 2 + 1] ?? 8,
    );
    rowYOffsets[r] = rowYOffsets[r - 1] + prevH;
  }

  Object.entries(cols).forEach(([bp, colCount]) => {
    layouts[bp] = graphs.map((graph, index) => {
      const col = index % 2;
      const row = Math.floor(index / 2);
      const w = Math.floor(colCount / 2);
      return {
        i: String(graph.id),
        x: col * w,
        y: rowYOffsets[row],
        w,
        h: gridHeights[index],
        minW: Math.min(4, w),
        minH: 6,
      };
    });
  });

  return layouts;
}

const GENERATION_STEPS = [
  { key: "pending", step: 1, total: 4, label: "Queued, waiting to start..." },
  { key: "analyzing", step: 2, total: 4, label: "Analyzing your data..." },
  { key: "generating", step: 3, total: 4, label: "Building visualization..." },
  { key: "completed", step: 4, total: 4, label: "Completing..." },
];

function getGenerationStep(status) {
  return GENERATION_STEPS.find((s) => s.key === status) || GENERATION_STEPS[0];
}

export default function ChartGrid({
  graphs = [],
  onChartSelect,
  onDeleteGraph,
  currentBusiness,
  dashboardId,
  highlightedGraphId = null,
}) {
  const [layouts, setLayouts] = useState({});
  const [isDragging, setIsDragging] = useState(false);
  const [chartInstances, setChartInstances] = useState([]);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [graphToDelete, setGraphToDelete] = useState(null);
  const isInitialLoadRef = useRef(true);
  const previousGraphIdsRef = useRef([]);
  const isUserInteractionRef = useRef(false);

  // Check if any graph is generating
  const hasGenerating = graphs.some((g) =>
    ["pending", "analyzing", "generating"].includes(g.status),
  );

  // Sync chart instances and layouts when graphs are added/removed (not on status updates)
  useEffect(() => {
    const currentIds = graphs.map((g) => String(g.id));
    const previousIds = previousGraphIdsRef.current;

    // Only rebuild layouts if graph IDs changed (add/remove) or initial load
    const idsChanged =
      currentIds.length !== previousIds.length ||
      currentIds.some((id) => !previousIds.includes(id)) ||
      previousIds.some((id) => !currentIds.includes(id));

    if (idsChanged || isInitialLoadRef.current) {
      isUserInteractionRef.current = false; // Prevent save on programmatic changes
      setChartInstances(currentIds);
      const newLayouts = buildDefaultLayouts(graphs);
      setLayouts(newLayouts);
      isInitialLoadRef.current = false;
    }

    previousGraphIdsRef.current = currentIds;
  }, [graphs]);

  // Debounced save function for layout changes
  const saveLayoutsToBackend = useCallback(
    async (layoutsToSave, graphsToSave) => {
      if (!currentBusiness || !dashboardId || graphsToSave.length === 0) {
        console.log("[Layout Save] Skipped - missing required data");
        return;
      }

      try {
        // Extract layout config for all graphs
        const updates = graphsToSave.map((graph) => {
          const graphId = String(graph.id);
          const layout_config = {};

          Object.keys(layoutsToSave).forEach((breakpoint) => {
            const itemLayout = layoutsToSave[breakpoint].find(
              (l) => l.i === graphId,
            );
            if (itemLayout) {
              layout_config[breakpoint] = {
                x: itemLayout.x,
                y: itemLayout.y,
                w: itemLayout.w,
                h: itemLayout.h,
              };
            }
          });

          return { graph_id: graph.id, layout_config };
        });

        console.log(
          "[Layout Save] Sending updates:",
          JSON.stringify(updates, null, 2),
        );

        // Batch update all graph layouts
        const response = await batchUpdateGraphLayouts(
          currentBusiness.id,
          dashboardId,
          updates,
        );

        if (response.success) {
          console.log("✓ Layout saved successfully");
        } else {
          console.error("Failed to save layout:", response.message);
        }
      } catch (error) {
        console.error("Failed to save layout:", error);
      }
    },
    [currentBusiness, dashboardId],
  );

  // Debounce layout saves (wait 1.5s after user stops dragging/resizing)
  const timeoutRef = useRef(null);

  const debouncedSaveLayout = useCallback(
    (layoutsToSave, graphsToSave) => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      timeoutRef.current = setTimeout(() => {
        saveLayoutsToBackend(layoutsToSave, graphsToSave);
      }, 1500);
    },
    [saveLayoutsToBackend],
  );

  const handleDelete = (graphId, e) => {
    e.stopPropagation();
    const baseId = graphId.split("-copy-")[0];
    setGraphToDelete(Number(baseId));
    setDeleteModalOpen(true);
  };

  const confirmDelete = () => {
    if (onDeleteGraph && graphToDelete !== null) {
      onDeleteGraph(graphToDelete);
    }
    setDeleteModalOpen(false);
    setGraphToDelete(null);
  };

  const closeDeleteModal = () => {
    setDeleteModalOpen(false);
    setGraphToDelete(null);
  };

  const _handleDuplicate = (graphId, e) => {
    e.stopPropagation();
    isUserInteractionRef.current = false; // Don't save duplicate action
    const newId = `${graphId}-copy-${Date.now()}`;
    setChartInstances((prev) => [...prev, newId]);
    const newLayouts = {};
    Object.entries(layouts).forEach(([bp, items]) => {
      const original = items.find((l) => l.i === graphId);
      newLayouts[bp] = [
        ...items,
        original
          ? { ...original, i: newId, y: original.y + original.h }
          : { i: newId, x: 0, y: 999, w: 6, h: 8 },
      ];
    });
    setLayouts(newLayouts);
  };

  const onLayoutChange = (_, allLayouts) => {
    setLayouts(allLayouts);

    // Only save if this change is from user interaction (drag/resize)
    if (isUserInteractionRef.current) {
      console.log("[Layout Change] User interaction detected, triggering save");
      debouncedSaveLayout(allLayouts, graphs);
    }
  };

  const handleDragStart = () => {
    setIsDragging(true);
    isUserInteractionRef.current = true;
  };

  const handleDragStop = () => {
    setIsDragging(false);
    // Layout already saved via onLayoutChange
  };

  const handleResizeStart = () => {
    isUserInteractionRef.current = true;
  };

  const handleResizeStop = () => {
    // Layout already saved via onLayoutChange
  };

  if (graphs.length === 0 && !hasGenerating) {
    return null; // Dashboard.jsx handles empty state
  }

  return (
    <div className="w-full">
      <ResponsiveGridLayout
        className="layout"
        layouts={layouts}
        breakpoints={{ lg: 1200, md: 996, sm: 768, xs: 480, xxs: 0 }}
        cols={{ lg: 12, md: 10, sm: 6, xs: 4, xxs: 2 }}
        rowHeight={30}
        onLayoutChange={onLayoutChange}
        onDragStart={handleDragStart}
        onDragStop={handleDragStop}
        onResizeStart={handleResizeStart}
        onResizeStop={handleResizeStop}
        draggableHandle=".drag-handle"
        containerPadding={[0, 0]}
        margin={[16, 16]}
        compactType="vertical"
        preventCollision={false}
      >
        {chartInstances.map((instanceId) => {
          // Find graph by id (instanceId may be "id" or "id-copy-timestamp")
          const baseId = instanceId.split("-copy-")[0];
          const graph = graphs.find((g) => String(g.id) === baseId);

          if (!graph) return null;

          const isThisGenerating = [
            "pending",
            "analyzing",
            "generating",
          ].includes(graph.status);
          const isPending = isThisGenerating;
          const isFailed = graph.status === "failed";
          const isCompleted = graph.status === "completed";
          const canDelete = isCompleted || isFailed;
          const hasSpec =
            graph.vega_spec && Object.keys(graph.vega_spec).length > 0;
          const isHighlighted =
            highlightedGraphId !== null &&
            String(highlightedGraphId) === String(graph.id);

          // Debug logging
          if (isThisGenerating || isPending) {
            console.log(
              `[ChartGrid] Rendering graph ${graph.id} - Status: ${graph.status}, isThisGenerating: ${isThisGenerating}, isPending: ${isPending}`,
            );
          }

          return (
            <div
              key={instanceId}
              className={`relative ${isHighlighted ? "new-chart-highlight" : ""}`}
            >
              <Card
                className={`h-full bg-white border border-gray-200 hover:shadow-lg transition-shadow duration-200 overflow-hidden group flex flex-col ${
                  isHighlighted ? "new-chart-highlight-card" : ""
                }`}
                style={{ cursor: isDragging ? "grabbing" : "default" }}
              >
                {/* Card Header */}
                <CardHeader className="flex flex-row items-center justify-between py-3 px-4 border-b border-gray-100 shrink-0">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <div className="drag-handle cursor-grab active:cursor-grabbing opacity-40 hover:opacity-100 transition-opacity">
                      <GripVertical className="w-4 h-4 text-gray-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <CardTitle
                        className="text-sm font-semibold truncate"
                        style={{ color: "#2D2D7E" }}
                      >
                        {isPending || isThisGenerating
                          ? "Generating chart..."
                          : graph.title || `Chart ${graph.id}`}
                      </CardTitle>
                      {graph.query && (
                        <p className="text-xs text-gray-500 mt-0.5 truncate">
                          {graph.query}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    {/* <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 hover:bg-gray-100 cursor-pointer"
                      onClick={(e) => handleDuplicate(instanceId, e)}
                      title="Duplicate"
                    >
                      <Copy className="w-3.5 h-3.5 text-gray-600" />
                    </Button> */}
                    <Button
                      size="sm"
                      variant="ghost"
                      className="h-7 w-7 p-0 hover:bg-red-50 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                      onClick={(e) => canDelete && handleDelete(instanceId, e)}
                      title={
                        canDelete
                          ? "Delete"
                          : "Cannot delete while chart is generating"
                      }
                      disabled={!canDelete}
                    >
                      <Trash2
                        className={`w-3.5 h-3.5 ${canDelete ? "text-red-600" : "text-gray-400"}`}
                      />
                    </Button>
                  </div>
                </CardHeader>

                {/* Chart Content */}
                <CardContent
                  className="flex-1 p-3 overflow-hidden cursor-pointer"
                  onClick={() =>
                    !isDragging &&
                    !isPending &&
                    hasSpec &&
                    onChartSelect &&
                    onChartSelect(graph, String(graph.id))
                  }
                >
                  <div className="w-full h-full flex items-center justify-center">
                    {isPending || isThisGenerating ? (
                      <div className="flex flex-col items-center gap-3 text-gray-500 w-full px-4">
                        <Loader2
                          className="w-8 h-8 animate-spin"
                          style={{ color: "#2D2D7E" }}
                        />
                        {isThisGenerating ? (
                          (() => {
                            const step = getGenerationStep(
                              graph.status || "pending",
                            );
                            return (
                              <>
                                <span
                                  className="text-sm font-medium"
                                  style={{ color: "#2D2D7E" }}
                                >
                                  {step.label}
                                </span>
                                {/* Step dots */}
                                <div className="flex items-center gap-1.5">
                                  {Array.from({ length: step.total }).map(
                                    (_, i) => (
                                      <div
                                        key={i}
                                        className="rounded-full transition-all duration-500"
                                        style={{
                                          width: i < step.step ? 20 : 8,
                                          height: 6,
                                          backgroundColor:
                                            i < step.step
                                              ? "#2D2D7E"
                                              : "#e2e8f0",
                                        }}
                                      />
                                    ),
                                  )}
                                </div>
                                <span className="text-xs text-gray-400">
                                  Step {step.step} of {step.total}
                                </span>
                              </>
                            );
                          })()
                        ) : (
                          <span className="text-sm text-gray-500">
                            Generating visualization...
                          </span>
                        )}
                      </div>
                    ) : isFailed ? (
                      <div className="flex flex-col items-center gap-2 text-red-500">
                        <AlertCircle className="w-8 h-8" />
                        <span className="text-sm">
                          Failed to generate chart
                        </span>
                      </div>
                    ) : hasSpec ? (
                      <VegaChart spec={graph.vega_spec} />
                    ) : (
                      <div className="flex flex-col items-center gap-2 text-gray-400">
                        <AlertCircle className="w-6 h-6" />
                        <span className="text-xs">No visualization data</span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          );
        })}
      </ResponsiveGridLayout>

      <style
        dangerouslySetInnerHTML={{
          __html: `
        .react-grid-layout { background: transparent !important; }
        .react-grid-item { transition: all 200ms ease; transition-property: left, top, width, height; }
        .react-grid-item.cssTransforms { transition-property: transform, width, height; }
        .react-grid-item.resizing { transition: none; z-index: 100; }
        .react-grid-item.react-draggable-dragging { transition: none; z-index: 100; opacity: 0.9; }
        .react-grid-item.dropping { visibility: hidden; }
        .react-grid-item.react-grid-placeholder {
          background: #e0f2fe; opacity: 0.3; transition-duration: 100ms;
          z-index: 2; border-radius: 8px; border: 2px dashed #0ea5e9;
        }
        .react-grid-item > .react-resizable-handle { position: absolute; width: 20px; height: 20px; }
        .react-grid-item > .react-resizable-handle::after {
          content: ""; position: absolute; right: 3px; bottom: 3px;
          width: 5px; height: 5px;
          border-right: 2px solid rgba(0,0,0,0.4);
          border-bottom: 2px solid rgba(0,0,0,0.4);
        }

        .new-chart-highlight-card {
          border-color: #1EA7DE !important;
          box-shadow: 0 0 0 1px rgba(30, 167, 222, 0.45), 0 10px 28px rgba(30, 167, 222, 0.2);
          animation: newChartPulse 1.2s ease-in-out 3;
        }

        @keyframes newChartPulse {
          0% { box-shadow: 0 0 0 1px rgba(30, 167, 222, 0.35), 0 8px 20px rgba(30, 167, 222, 0.12); }
          50% { box-shadow: 0 0 0 4px rgba(30, 167, 222, 0.28), 0 14px 30px rgba(30, 167, 222, 0.28); }
          100% { box-shadow: 0 0 0 1px rgba(30, 167, 222, 0.35), 0 8px 20px rgba(30, 167, 222, 0.12); }
        }
      `,
        }}
      />

      <DeleteGraphModal
        isOpen={deleteModalOpen}
        onClose={closeDeleteModal}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
