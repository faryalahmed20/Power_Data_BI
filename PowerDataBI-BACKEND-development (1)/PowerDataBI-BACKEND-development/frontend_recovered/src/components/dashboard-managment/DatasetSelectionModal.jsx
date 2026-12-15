import { useState, useEffect } from "react";
import { X, Database, Loader2 } from "lucide-react";

export default function DatasetSelectionModal({
  isOpen,
  onClose,
  onBack,
  onContinue,
  dashboardName,
  initialSelectedDatasets = [],
  datasets = [],
  isLoadingDatasets = false,
  datasetsError = null,
}) {
  const [selectedDatasets, setSelectedDatasets] = useState(initialSelectedDatasets);

  useEffect(() => {
    setSelectedDatasets(initialSelectedDatasets);
  }, [initialSelectedDatasets]);

  if (!isOpen) return null;

  const handleSelectDataset = (datasetId) => {
    setSelectedDatasets([datasetId]);
  };

  const handleContinue = () => {
    if (selectedDatasets.length > 0) {
      const selected = datasets.filter((ds) => selectedDatasets.includes(ds.id));
      onContinue(selected);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[85vh] flex flex-col mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-200">
          <div>
            <h2 className="text-xl font-semibold" style={{ color: "#2D2D7E" }}>
              Select Datasets
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Choose a dataset for "{dashboardName}"
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-gray-100 rounded transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-4 h-4 text-gray-400" />
          </button>
        </div>

        {/* Content - Scrollable */}
        <div className="flex-1 overflow-y-auto p-5">
          {isLoadingDatasets ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-5 h-5 animate-spin mr-2" style={{ color: "#1EA7DE" }} />
              <span className="text-sm text-gray-500">Loading datasets...</span>
            </div>
          ) : datasetsError ? (
            <div className="p-4 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {datasetsError}
            </div>
          ) : datasets.length === 0 ? (
            <div className="text-center py-12">
              <Database className="w-12 h-12 mx-auto mb-3 text-gray-300" />
              <p className="text-sm font-medium text-gray-500">No completed datasets available</p>
              <p className="text-xs text-gray-400 mt-1">Upload and process a dataset first before creating a dashboard.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {datasets.map((dataset) => {
                const isSelected = selectedDatasets.includes(dataset.id);
                const displayName = dataset.dataset_title || dataset.file_name;
                return (
                  <button
                    key={dataset.id}
                    onClick={() => handleSelectDataset(dataset.id)}
                    className={`text-left p-4 rounded-lg border-2 transition-all cursor-pointer ${
                      isSelected
                        ? "border-blue-500 bg-blue-50"
                        : "border-gray-200 hover:border-gray-300 bg-white"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex-shrink-0 mt-0.5">
                        <div
                          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                            isSelected
                              ? "border-blue-600"
                              : "border-gray-300"
                          }`}
                        >
                          {isSelected && <div className="w-2.5 h-2.5 rounded-full bg-blue-600" />}
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <Database className="w-4 h-4" style={{ color: "#1EA7DE" }} />
                          <h3 className="text-sm font-semibold truncate" style={{ color: "#2D2D7E" }}>
                            {displayName}
                          </h3>
                        </div>
                        {dataset.description && (
                          <p className="text-xs text-gray-600 mb-2">{dataset.description}</p>
                        )}
                        <div className="flex items-center gap-3 text-xs text-gray-500">
                          <span>{(dataset.record_count ?? 0).toLocaleString()} rows</span>
                          <span>•</span>
                          <span>{dataset.column_count ?? 0} columns</span>
                          <span>•</span>
                          <span className="uppercase">{dataset.file_type}</span>
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between p-4 border-t border-gray-200 bg-gray-50">
          <p className="text-xs text-gray-600">
            {selectedDatasets.length > 0 ? (
              <span>
                <span className="font-semibold" style={{ color: "#2D2D7E" }}>1</span> dataset selected
              </span>
            ) : (
              <span>Select a dataset to continue</span>
            )}
          </p>
          <div className="flex gap-2">
            <button
              onClick={onBack}
              className="px-4 py-2 text-sm rounded-md font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 transition-colors cursor-pointer"
            >
              Back
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm rounded-md font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleContinue}
              disabled={selectedDatasets.length === 0 || isLoadingDatasets}
              className="px-4 py-2 text-sm rounded-md font-medium text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              style={{
                backgroundColor: selectedDatasets.length > 0 ? "#2D2D7E" : "#9CA3AF",
              }}
            >
              Continue
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
