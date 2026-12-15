import { useState, useContext, useEffect, useMemo } from "react";
import {
  Database,
  UploadCloud,
  FileText,
  MoreVertical,
  Trash2,
  Eye,
  Pencil,
  CheckCircle,
  Clock,
  AlertCircle,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Search,
  X,
} from "lucide-react";

const SORT_OPTIONS = [
  { value: "created_desc", label: "Newest First" },
  { value: "created_asc", label: "Oldest First" },
  { value: "name_asc", label: "Name (A–Z)" },
  { value: "name_desc", label: "Name (Z–A)" },
  { value: "records_desc", label: "Most Records" },
  { value: "records_asc", label: "Fewest Records" },
];

const PROCESSING_STATUSES = new Set(["pending", "analyzing", "extracting", "enriching"]);

const STATUS_CONFIG = {
  pending:    { label: "Pending",    textColor: "text-gray-500",    iconColor: "text-gray-400",   spin: false, icon: "clock"  },
  analyzing:  { label: "Analyzing",  textColor: "text-purple-600",  iconColor: "text-purple-500", spin: true,  icon: "loader" },
  extracting: { label: "Extracting", textColor: "text-amber-600",   iconColor: "text-amber-500",  spin: true,  icon: "loader" },
  enriching:  { label: "Enriching",  textColor: "text-indigo-600",  iconColor: "text-indigo-500", spin: true,  icon: "loader" },
  completed:  { label: "Completed",  textColor: "text-green-600",   iconColor: "text-green-500",  spin: false, icon: "check"  },
  failed:     { label: "Failed",     textColor: "text-red-600",     iconColor: "text-red-500",    spin: false, icon: "alert"  },
};

const STATUS_FILTERS = [
  { value: "all",        label: "All",        activeColor: "#2D2D7E", inactiveClass: "bg-white border border-gray-200 text-gray-600 hover:border-gray-400" },
  { value: "completed",  label: "Completed",  activeColor: "#16a34a", inactiveClass: "bg-white border border-green-200 text-green-700 hover:border-green-400" },
  { value: "processing", label: "Processing", activeColor: "#2563eb", inactiveClass: "bg-white border border-blue-200 text-blue-700 hover:border-blue-400" },
  { value: "failed",     label: "Failed",     activeColor: "#dc2626", inactiveClass: "bg-white border border-red-200 text-red-700 hover:border-red-400" },
];
import { Button } from "../components/material-ui/button";
import BackButton from "../components/utils/BackButton";
import { BusinessContext } from "./MainHome";
import {
  uploadDataset,
  getAllDatasets,
  deleteDataset,
  updateDataset,
} from "../services/datasetService";
import DatasetListSkeleton from "../components/dataset-management/DatasetListSkeleton";
import UploadDatasetModal from "../components/dataset-management/UploadDatasetModal";
import DatasetPreviewModal from "../components/dataset-management/DatasetPreviewModal";
import DeleteDatasetModal from "../components/dataset-management/DeleteDatasetModal";
import EditDatasetModal from "../components/dataset-management/EditDatasetModal";

export default function ManageDataset() {
  const { currentBusiness } = useContext(BusinessContext);
  const [datasets, setDatasets] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeDropdown, setActiveDropdown] = useState(null);
  const [uploadError, setUploadError] = useState(null);
  const [fetchError, setFetchError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Modal States
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedDataset, setSelectedDataset] = useState(null);

  // Pagination
  const PAGE_SIZE = 5;
  const [currentPage, setCurrentPage] = useState(1);

  // Filter & sort state
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("created_desc");
  const [statusFilter, setStatusFilter] = useState("all");

  // Reset to page 1 whenever filters/sort change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, sortBy, statusFilter]);

  // Load datasets
  useEffect(() => {
    loadDatasets();
  }, [currentBusiness?.id]);

  const loadDatasets = async () => {
    setIsLoading(true);
    setFetchError(null);
    if (!currentBusiness) {
      setDatasets([]);
      setIsLoading(false);
      return;
    }

    try {
      const response = await getAllDatasets(currentBusiness.id);
      if (response.success) {
        setDatasets(response.data || []);
      } else {
        setFetchError(response.message || "Failed to load datasets");
        setDatasets([]);
      }
    } catch (error) {
      setFetchError(error.message || "Failed to load datasets");
      setDatasets([]);
    } finally {
      setIsLoading(false);
    }
  };

  // Filtered & sorted datasets
  const filteredDatasets = useMemo(() => {
    let result = [...datasets];

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (d) =>
          (d.dataset_title || d.file_name || "").toLowerCase().includes(q) ||
          (d.description || "").toLowerCase().includes(q),
      );
    }

    // Status filter
    if (statusFilter === "processing") {
      result = result.filter((d) => PROCESSING_STATUSES.has(d.ingestion_status));
    } else if (statusFilter !== "all") {
      result = result.filter((d) => d.ingestion_status === statusFilter);
    }

    // Sort
    result.sort((a, b) => {
      switch (sortBy) {
        case "name_asc":
          return (a.dataset_title || a.file_name || "").localeCompare(
            b.dataset_title || b.file_name || "",
          );
        case "name_desc":
          return (b.dataset_title || b.file_name || "").localeCompare(
            a.dataset_title || a.file_name || "",
          );
        case "records_desc":
          return (b.record_count || 0) - (a.record_count || 0);
        case "records_asc":
          return (a.record_count || 0) - (b.record_count || 0);
        case "created_asc":
          return new Date(a.created_at) - new Date(b.created_at);
        case "created_desc":
        default:
          return new Date(b.created_at) - new Date(a.created_at);
      }
    });

    return result;
  }, [datasets, searchQuery, sortBy, statusFilter]);

  // Background refresh while any datasets are still processing
  const hasProcessingDatasets = datasets.some((d) =>
    PROCESSING_STATUSES.has(d.ingestion_status),
  );

  useEffect(() => {
    if (!hasProcessingDatasets || !currentBusiness) return;

    const interval = setInterval(async () => {
      try {
        const response = await getAllDatasets(currentBusiness.id);
        if (response.success) {
          setDatasets(response.data || []);
        }
      } catch {
        // silently ignore background refresh errors
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [hasProcessingDatasets, currentBusiness?.id]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = () => setActiveDropdown(null);
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  const handleUpload = async (newDatasetData) => {
    setShowUploadModal(false);
    setUploadError(null);

    if (!currentBusiness) {
      setUploadError("No business selected");
      return;
    }

    try {
      const response = await uploadDataset(
        currentBusiness.id,
        newDatasetData.file,
        newDatasetData.name,
        newDatasetData.description,
      );

      if (response.success && response.data) {
        const datasetId = response.data.id;

        // Add temporary dataset row immediately while backend processes
        const tempDataset = {
          id: datasetId,
          dataset_title: newDatasetData.name,
          file_name: response.data.file_name,
          description: newDatasetData.description,
          ingestion_status: "pending",
          uploaded_by: "You",
          is_preprocessed: false,
          record_count: 0,
          column_count: 0,
          created_at: "Just now",
        };

        setDatasets((prev) => [tempDataset, ...prev]);
      } else {
        setUploadError(response.message || "Failed to upload dataset");
      }
    } catch (error) {
      console.error("Error uploading dataset:", error);
      setUploadError(error.message || "Failed to upload dataset");
    }
  };

  const handleDelete = async () => {
    if (!selectedDataset || !currentBusiness) return;

    const response = await deleteDataset(
      currentBusiness.id,
      selectedDataset.id,
    );
    if (response.success) {
      setDatasets(datasets.filter((ds) => ds.id !== selectedDataset.id));
      setShowDeleteModal(false);
      setSelectedDataset(null);

      setSuccessMessage("Dataset deleted successfully");
      setTimeout(() => {
        setSuccessMessage(null);
      }, 3000);
    } else {
      throw new Error(response.message || "Failed to delete dataset");
    }
  };

  const handleEdit = async (id, updates) => {
    if (!currentBusiness) throw new Error("No business selected");

    const response = await updateDataset(currentBusiness.id, id, updates);
    if (response.success) {
      setDatasets(
        datasets.map((ds) => (ds.id === id ? { ...ds, ...updates } : ds)),
      );
      setShowEditModal(false);
      setSelectedDataset(null);
    } else {
      throw new Error(response.message || "Failed to update dataset");
    }
  };

  const toggleDropdown = (e, id) => {
    e.stopPropagation();
    setActiveDropdown(activeDropdown === id ? null : id);
  };

  return (
    <div className="min-h-full bg-gradient-to-br from-blue-50 via-white to-blue-50">
      <div className="px-6 lg:px-8 py-8">
        <div className="max-w-screen-xl mx-auto">
          <BackButton to="/home/dashboards" label="Back to Home" />

          {/* Delete Success Message */}
          {successMessage && (
            <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg flex items-center gap-3 animate-in fade-in">
              <CheckCircle className="w-5 h-5 text-green-600" />
              <p className="text-green-700 font-medium">{successMessage}</p>
            </div>
          )}

          {/* Error Message */}
          {uploadError && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3 animate-in fade-in">
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
              <p className="text-red-700 font-medium">{uploadError}</p>
            </div>
          )}

          {/* Fetch Error (loading datasets failed) */}
          {fetchError && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center justify-between gap-3 animate-in fade-in">
              <div className="flex items-center gap-3">
                <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
                <p className="text-red-700 font-medium">{fetchError}</p>
              </div>
              <button
                onClick={loadDatasets}
                className="text-sm text-red-600 underline hover:text-red-800 flex-shrink-0 cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          <div className="mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2
                className="text-2xl font-semibold mb-2"
                style={{ color: "#2D2D7E" }}
              >
                Manage Dataset
              </h2>
              <p className="text-mdtext-gray-600">
                Upload and manage your data sources for {currentBusiness?.name}
              </p>
            </div>
            <Button
              onClick={() => setShowUploadModal(true)}
              disabled={!currentBusiness}
              className="gap-2 text-white rounded-lg px-6 py-2.5 shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ backgroundColor: "#2D2D7E" }}
            >
              <UploadCloud className="w-5 h-5" />
              Upload Dataset
            </Button>
          </div>

          {/* Filter & sort bar — only shown when datasets exist */}
          {!isLoading && currentBusiness && datasets.length > 0 && (
            <div className="mb-5 flex flex-col sm:flex-row gap-3 flex-wrap">
              {/* Search */}
              <div className="relative flex-1 min-w-[200px]">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search datasets..."
                  className="w-full pl-9 pr-8 py-2 text-sm border border-gray-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:border-transparent"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Status filter pills */}
              <div className="flex items-center gap-1.5">
                {STATUS_FILTERS.map((s) => (
                  <button
                    key={s.value}
                    onClick={() => setStatusFilter(s.value)}
                    className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                      statusFilter === s.value
                        ? "text-white"
                        : s.inactiveClass
                    }`}
                    style={
                      statusFilter === s.value
                        ? { backgroundColor: s.activeColor }
                        : {}
                    }
                  >
                    {s.label}
                  </button>
                ))}
              </div>

              {/* Sort */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-2 text-sm border border-gray-200 rounded-md bg-white focus:outline-none cursor-pointer text-gray-700"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {/* Result count */}
              <div className="flex items-center text-sm text-gray-500 whitespace-nowrap">
                {filteredDatasets.length} of {datasets.length}
              </div>
            </div>
          )}

          {isLoading ? (
            <DatasetListSkeleton count={PAGE_SIZE} />
          ) : !currentBusiness ? (
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
              <div className="text-gray-400 mb-4">
                <Database className="w-16 h-16 mx-auto" />
              </div>
              <h3 className="text-lg font-medium text-gray-600 mb-2">
                No Business Selected
              </h3>
              <p className="text-sm text-gray-500">
                You need to select a business to manage datasets.
              </p>
            </div>
          ) : datasets.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center shadow-sm border border-gray-200">
              <div className="w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center bg-blue-50">
                <Database className="w-8 h-8 text-blue-500" />
              </div>
              <h3
                className="text-xl font-semibold mb-2"
                style={{ color: "#2D2D7E" }}
              >
                No Datasets Found
              </h3>
              <p className="text-gray-600 mb-6 max-w-md mx-auto">
                Upload your first dataset to start analyzing your business data.
                We support CSV, Excel, and JSON formats.
              </p>
              <Button
                onClick={() => setShowUploadModal(true)}
                className="gap-2 text-white rounded-lg px-6 py-2.5 shadow-md hover:shadow-lg transition-all"
                style={{ backgroundColor: "#2D2D7E" }}
              >
                <UploadCloud className="w-5 h-5" />
                Upload Dataset
              </Button>
            </div>
          ) : filteredDatasets.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-12 text-center shadow-sm">
              <Search className="w-12 h-12 mx-auto mb-4 text-gray-300" />
              <h3 className="text-lg font-medium text-gray-600 mb-2">
                No matching datasets
              </h3>
              <p className="text-sm text-gray-500 mb-4">
                Try adjusting your search or filter criteria.
              </p>
              <div className="flex items-center justify-center gap-3">
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="text-sm underline cursor-pointer"
                    style={{ color: "#2D2D7E" }}
                  >
                    Clear search
                  </button>
                )}
                {statusFilter !== "all" && (
                  <button
                    onClick={() => setStatusFilter("all")}
                    className="text-sm underline cursor-pointer"
                    style={{ color: "#2D2D7E" }}
                  >
                    Show all statuses
                  </button>
                )}
              </div>
            </div>
          ) : (
            (() => {
              const totalPages = Math.ceil(filteredDatasets.length / PAGE_SIZE);
              const paginatedDatasets = filteredDatasets.slice(
                (currentPage - 1) * PAGE_SIZE,
                currentPage * PAGE_SIZE,
              );
              const startItem = (currentPage - 1) * PAGE_SIZE + 1;
              const endItem = Math.min(
                currentPage * PAGE_SIZE,
                filteredDatasets.length,
              );

              return (
                <div className="bg-white rounded-xl border border-gray-200 overflow-hidden shadow-sm">
                  {/* Scrollable list */}
                  <div className="overflow-y-auto max-h-[520px] divide-y divide-gray-100">
                    {paginatedDatasets.map((dataset) => (
                      <div
                        key={dataset.id}
                        className="p-5 hover:bg-gray-50 transition-colors"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex items-start gap-4">
                            <div
                              className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${
                                dataset.is_processed
                                  ? "bg-blue-50"
                                  : "bg-yellow-50"
                              }`}
                            >
                              <Database
                                className={`w-6 h-6 ${
                                  dataset.is_processed
                                    ? "text-blue-600"
                                    : "text-yellow-600"
                                }`}
                              />
                            </div>

                            <div>
                              <h3
                                className="text-lg font-semibold mb-1"
                                style={{ color: "#2D2D7E" }}
                              >
                                {dataset.dataset_title || dataset.file_name}
                              </h3>
                              <p className="text-sm text-gray-600 mb-3 line-clamp-1">
                                {dataset.description || "No description"}
                              </p>

                              <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500">
                                <span className="flex items-center gap-1.5 bg-gray-50 px-2 py-1 rounded-md border border-gray-100">
                                  <FileText className="w-3.5 h-3.5 text-gray-400" />
                                  {dataset.file_name}
                                </span>
                                <span className="flex items-center gap-1.5">
                                  <Clock className="w-3.5 h-3.5" />
                                  {dataset.created_at}
                                </span>
                                <span className="flex items-center gap-1.5">
                                  {(() => {
                                    const cfg = STATUS_CONFIG[dataset.ingestion_status] ?? { label: dataset.ingestion_status, textColor: "text-gray-500", iconColor: "text-gray-400", spin: false, icon: "loader" };
                                    const IconEl = cfg.icon === "check" ? CheckCircle : cfg.icon === "alert" ? AlertCircle : cfg.icon === "clock" ? Clock : Loader2;
                                    return (
                                      <>
                                        <IconEl className={`w-3.5 h-3.5 ${cfg.iconColor}${cfg.spin ? " animate-spin" : ""}`} />
                                        <span className={`${cfg.textColor} font-medium`}>{cfg.label}</span>
                                        {dataset.ingestion_status === "completed" && (
                                          <>
                                            <span className="text-gray-300">|</span>
                                            <span>{dataset.record_count?.toLocaleString() || 0} rows</span>
                                          </>
                                        )}
                                      </>
                                    );
                                  })()}
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="relative">
                            <button
                              onClick={(e) => toggleDropdown(e, dataset.id)}
                              className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-400 hover:text-gray-600 cursor-pointer"
                            >
                              <MoreVertical className="w-5 h-5" />
                            </button>

                            {activeDropdown === dataset.id && (
                              <div className="absolute right-0 mt-2 w-48 bg-white rounded-xl shadow-xl border border-gray-100 z-10 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
                                <div className="py-1">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedDataset(dataset);
                                      setShowPreviewModal(true);
                                      setActiveDropdown(null);
                                    }}
                                    disabled={
                                      dataset.ingestion_status !== "completed"
                                    }
                                    className="flex items-center gap-2 w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                  >
                                    <Eye className="w-4 h-4" /> View Data
                                  </button>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedDataset(dataset);
                                      setShowEditModal(true);
                                      setActiveDropdown(null);
                                    }}
                                    disabled={PROCESSING_STATUSES.has(dataset.ingestion_status)}
                                    title={
                                      PROCESSING_STATUSES.has(dataset.ingestion_status)
                                        ? "Cannot edit while dataset is processing"
                                        : ""
                                    }
                                    className="flex items-center gap-2 w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                  >
                                    <Pencil className="w-4 h-4" /> Edit Details
                                  </button>
                                  <div className="h-px bg-gray-100 my-1"></div>
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedDataset(dataset);
                                      setShowDeleteModal(true);
                                      setActiveDropdown(null);
                                    }}
                                    disabled={PROCESSING_STATUSES.has(dataset.ingestion_status)}
                                    title={
                                      PROCESSING_STATUSES.has(dataset.ingestion_status)
                                        ? "Cannot delete while dataset is processing"
                                        : ""
                                    }
                                    className="flex items-center gap-2 w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                                  >
                                    <Trash2 className="w-4 h-4" /> Delete
                                    Dataset
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Pagination footer */}
                  <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100 bg-gray-50/60">
                    <p className="text-sm text-gray-500">
                      Showing{" "}
                      <span className="font-medium text-gray-700">
                        {startItem}–{endItem}
                      </span>{" "}
                      of{" "}
                      <span className="font-medium text-gray-700">
                        {filteredDatasets.length}
                      </span>{" "}
                      datasets
                    </p>
                    {totalPages > 1 && (
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => setCurrentPage((p) => p - 1)}
                          disabled={currentPage === 1}
                          className="p-1.5 rounded-lg hover:bg-gray-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-gray-600 cursor-pointer"
                          aria-label="Previous page"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>

                        {Array.from(
                          { length: totalPages },
                          (_, i) => i + 1,
                        ).map((page) => (
                          <button
                            key={page}
                            onClick={() => setCurrentPage(page)}
                            className={`min-w-[32px] h-8 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                              page === currentPage
                                ? "text-white shadow-sm"
                                : "text-gray-600 hover:bg-gray-200"
                            }`}
                            style={
                              page === currentPage
                                ? { backgroundColor: "#2D2D7E" }
                                : {}
                            }
                          >
                            {page}
                          </button>
                        ))}

                        <button
                          onClick={() => setCurrentPage((p) => p + 1)}
                          disabled={currentPage === totalPages}
                          className="p-1.5 rounded-lg hover:bg-gray-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-gray-600 cursor-pointer"
                          aria-label="Next page"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })()
          )}
        </div>
      </div>

      {/* Modals */}
      <UploadDatasetModal
        isOpen={showUploadModal}
        onClose={() => setShowUploadModal(false)}
        onUpload={handleUpload}
      />

      <DatasetPreviewModal
        isOpen={showPreviewModal}
        onClose={() => setShowPreviewModal(false)}
        dataset={selectedDataset}
      />

      <EditDatasetModal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        onSave={handleEdit}
        dataset={selectedDataset}
      />

      <DeleteDatasetModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onConfirm={handleDelete}
        datasetName={selectedDataset?.name}
      />
    </div>
  );
}
