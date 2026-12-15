import { useState, useContext, useEffect, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "../components/material-ui/button";
import { Plus, Search, X } from "lucide-react";
import DashboardCard from "../components/dashboard-managment/DashboardCard";
import DashboardNameModal from "../components/dashboard-managment/DashboardNameModal";
import EditDashboardModal from "../components/dashboard-managment/EditDashboardModal";
import DatasetSelectionModal from "../components/dashboard-managment/DatasetSelectionModal";
import ContextQuestionsModal from "../components/dashboard-managment/ContextQuestionsModal";
import LoadingSpinner from "../components/utils/LoadingSpinner";
import DeleteDashboardModal from "../components/dashboard-managment/DeleteDashboardModal";
import { DashboardCardSkeleton } from "../components/utils/Skeleton";
import { BusinessContext } from "./MainHome";
import {
  createDashboard,
  getAllDashboards,
  deleteDashboard,
  updateDashboard,
} from "../services/dashboardService";
import { getAllDatasets } from "../services/datasetService";

const SORT_OPTIONS = [
  { value: "updated_desc", label: "Recently Updated" },
  { value: "updated_asc", label: "Oldest Updated" },
  { value: "name_asc", label: "Name (A–Z)" },
  { value: "name_desc", label: "Name (Z–A)" },
  { value: "datasets_desc", label: "Most Datasets" },
  { value: "datasets_asc", label: "Fewest Datasets" },
];

export default function ManageDashboards() {
  const navigate = useNavigate();
  const { currentBusiness, isLoadingBusiness } = useContext(BusinessContext);

  // Workflow state
  const [showNameModal, setShowNameModal] = useState(false);
  const [showDatasetModal, setShowDatasetModal] = useState(false);
  const [showQuestionsModal, setShowQuestionsModal] = useState(false);
  const [dashboardName, setDashboardName] = useState("");
  const [selectedDatasets, setSelectedDatasets] = useState([]);
  const [selectedDatasetIds, setSelectedDatasetIds] = useState([]);
  const [questionAnswers, setQuestionAnswers] = useState({});

  // Edit modal state
  const [showEditModal, setShowEditModal] = useState(false);
  const [dashboardToEdit, setDashboardToEdit] = useState(null);

  // Dashboard list state
  const [dashboards, setDashboards] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  // Delete modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [dashboardToDelete, setDashboardToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Create state
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState(null);

  // Filter & sort state
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState("updated_desc");

  // Dataset selection state
  const [completedDatasets, setCompletedDatasets] = useState([]);
  const [isLoadingDatasets, setIsLoadingDatasets] = useState(false);
  const [datasetsError, setDatasetsError] = useState(null);

  // Load dashboards on mount / business change
  useEffect(() => {
    loadDashboards();
  }, [currentBusiness?.id]);

  const loadDashboards = async () => {
    if (!currentBusiness) {
      setDashboards([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setLoadError(null);

    try {
      const response = await getAllDashboards(currentBusiness.id);
      if (response.success && response.data) {
        setDashboards(response.data);
      } else {
        setLoadError(response.message || "Failed to load dashboards");
        setDashboards([]);
      }
    } catch (error) {
      console.error("Error loading dashboards:", error);
      setLoadError("Failed to load dashboards");
      setDashboards([]);
    } finally {
      setIsLoading(false);
    }
  };

  // Filtered & sorted dashboards
  const filteredDashboards = useMemo(() => {
    let result = [...dashboards];

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (d) =>
          d.title?.toLowerCase().includes(q) ||
          d.description?.toLowerCase().includes(q),
      );
    }

    // Sort
    result.sort((a, b) => {
      switch (sortBy) {
        case "name_asc":
          return (a.title || "").localeCompare(b.title || "");
        case "name_desc":
          return (b.title || "").localeCompare(a.title || "");
        case "datasets_desc":
          return (b.dataset_count || 0) - (a.dataset_count || 0);
        case "datasets_asc":
          return (a.dataset_count || 0) - (b.dataset_count || 0);
        case "updated_asc":
          return new Date(a.updated_at) - new Date(b.updated_at);
        case "updated_desc":
        default:
          return new Date(b.updated_at) - new Date(a.updated_at);
      }
    });

    return result;
  }, [dashboards, searchQuery, sortBy]);

  // Handlers for creating a new dashboard
  const handleNewDashboard = () => {
    setCreateError(null);
    setShowNameModal(true);
  };

  const loadCompletedDatasets = async () => {
    if (!currentBusiness) return;
    setIsLoadingDatasets(true);
    setDatasetsError(null);
    try {
      const response = await getAllDatasets(currentBusiness.id, {
        ingestionStatus: "completed",
      });
      if (response.success && response.data) {
        setCompletedDatasets(response.data);
      } else {
        setDatasetsError(response.message || "Failed to load datasets");
        setCompletedDatasets([]);
      }
    } catch (error) {
      setDatasetsError(error.message || "Failed to load datasets");
      setCompletedDatasets([]);
    } finally {
      setIsLoadingDatasets(false);
    }
  };

  const handleNameSubmit = (name) => {
    setDashboardName(name);
    setShowNameModal(false);
    loadCompletedDatasets();
    setShowDatasetModal(true);
  };

  const handleDatasetSelection = (datasets) => {
    setSelectedDatasets(datasets);
    setSelectedDatasetIds(datasets.map((ds) => ds.id));
    setShowDatasetModal(false);
    setShowQuestionsModal(true);
  };

  const handleQuestionsSubmit = async (answers) => {
    setQuestionAnswers(answers);
    setIsCreating(true);
    setCreateError(null);

    const contextQuestions = Object.entries(answers).map(
      ([question, answer]) => ({
        question,
        answer,
      }),
    );

    try {
      const response = await createDashboard(
        currentBusiness.id,
        dashboardName,
        "",
        selectedDatasetIds,
        contextQuestions,
      );

      if (response.success && response.data) {
        console.log("Dashboard created:", response.data);
        setShowQuestionsModal(false);
        setDashboardName("");
        setSelectedDatasets([]);
        setSelectedDatasetIds([]);
        setQuestionAnswers({});
        await loadDashboards();
        navigate(`/dashboard/${response.data.id}`);
      } else {
        setCreateError(response.message || "Failed to create dashboard");
      }
    } catch (error) {
      console.error("Error creating dashboard:", error);
      setCreateError("Failed to create dashboard");
    } finally {
      setIsCreating(false);
    }
  };

  const handleBackToDatasets = () => {
    setShowQuestionsModal(false);
    setShowDatasetModal(true);
  };

  const handleBackToName = () => {
    setShowDatasetModal(false);
    setShowNameModal(true);
  };

  const handleCloseModals = () => {
    setShowNameModal(false);
    setShowDatasetModal(false);
    setShowQuestionsModal(false);
    setShowEditModal(false);
  };

  // Delete handlers
  const openDeleteModal = (dashboardId) => {
    setDashboardToDelete(dashboardId);
    setDeleteModalOpen(true);
  };

  const closeDeleteModal = () => {
    setDeleteModalOpen(false);
    setDashboardToDelete(null);
  };

  // Edit handler
  const handleEditDashboard = (dashboardId) => {
    const dashboard = dashboards.find((d) => d.id === dashboardId);
    if (dashboard) {
      setDashboardToEdit(dashboard);
      setShowEditModal(true);
    }
  };

  const handleEditSave = async (dashboardId, updates) => {
    try {
      const response = await updateDashboard(
        currentBusiness.id,
        dashboardId,
        updates,
      );
      if (response.success) {
        setDashboards((prev) =>
          prev.map((d) => (d.id === dashboardId ? { ...d, ...updates } : d)),
        );
        setShowEditModal(false);
        setDashboardToEdit(null);
      } else {
        console.error("Failed to update dashboard:", response.message);
      }
    } catch (error) {
      console.error("Error updating dashboard:", error);
    }
  };

  const confirmDelete = async () => {
    setIsDeleting(true);
    try {
      const response = await deleteDashboard(
        currentBusiness.id,
        dashboardToDelete,
      );
      if (response.success) {
        setDashboards((prev) => prev.filter((d) => d.id !== dashboardToDelete));
        setIsDeleting(false);
        closeDeleteModal();
      } else {
        console.error("Failed to delete dashboard:", response.message);
        setIsDeleting(false);
      }
    } catch (error) {
      console.error("Error deleting dashboard:", error);
      setIsDeleting(false);
    }
  };

  return (
    <div className="min-h-full bg-gradient-to-br from-blue-50 via-white to-blue-50">
      {/* Content */}
      <div className="px-8 py-6">
        <div className="max-w-screen-xl mx-auto">
          {/* Page header */}
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2
                className="text-2xl font-semibold mb-1"
                style={{ color: "#2D2D7E" }}
              >
                My Dashboards
              </h2>
              <p className="text-sm text-gray-600">
                Create and manage your analytics dashboards
              </p>
            </div>
            <Button
              onClick={handleNewDashboard}
              disabled={!currentBusiness || isCreating}
              className="gap-2 text-white rounded-md px-4 py-2 text-sm shadow-sm hover:shadow cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ backgroundColor: "#2D2D7E" }}
            >
              <Plus className="h-4 w-4" />
              <span>New Dashboard</span>
            </Button>
          </div>

          {/* Filter & sort bar — only shown when dashboards exist */}
          {!isLoadingBusiness &&
            !isLoading &&
            currentBusiness &&
            dashboards.length > 0 && (
              <div className="mb-5 flex flex-col sm:flex-row gap-3">
                {/* Search */}
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search dashboards..."
                    className="w-full pl-9 pr-8 py-2 text-sm border border-gray-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:border-transparent"
                    style={{ "--tw-ring-color": "#2D2D7E" }}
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

                {/* Sort */}
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="px-3 py-2 text-sm border border-gray-200 rounded-md bg-white focus:outline-none focus:ring-2 focus:border-transparent cursor-pointer text-gray-700"
                  style={{ "--tw-ring-color": "#2D2D7E" }}
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                {/* Result count */}
                <div className="flex items-center text-sm text-gray-500 whitespace-nowrap">
                  {filteredDashboards.length} of {dashboards.length}
                </div>
              </div>
            )}

          {/* Error Messages */}
          {loadError && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-700">{loadError}</p>
            </div>
          )}

          {createError && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-700">{createError}</p>
            </div>
          )}

          {/* States */}
          {isLoadingBusiness || isLoading ? (
            <DashboardCardSkeleton count={5} />
          ) : !currentBusiness ? (
            <div className="text-center py-12">
              <div className="text-gray-400 mb-4">
                <svg
                  className="w-16 h-16 mx-auto mb-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-gray-600 mb-2">
                No Business Selected
              </h3>
              <p className="text-sm text-gray-500 mb-6">
                You haven't joined any business yet. Please create or join a
                business to view dashboards.
              </p>
              <Link to="/business-setup" className="inline-block">
                <button
                  className="px-4 py-2 text-white rounded-md transition-colors cursor-pointer text-sm font-medium shadow-sm hover:shadow hover:opacity-90"
                  style={{ backgroundColor: "#2D2D7E" }}
                >
                  Create Business
                </button>
              </Link>
            </div>
          ) : isDeleting ? (
            <LoadingSpinner message="Deleting dashboard..." />
          ) : dashboards.length === 0 ? (
            <div className="text-center py-12">
              <div className="text-gray-400 mb-4">
                <svg
                  className="w-16 h-16 mx-auto mb-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={1.5}
                    d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
              </div>
              <h3 className="text-lg font-medium text-gray-600 mb-2">
                No Dashboards Yet
              </h3>
              <p className="text-sm text-gray-500 mb-6">
                Create your first dashboard to get started with analytics.
              </p>
              <button
                onClick={handleNewDashboard}
                className="px-4 py-2 text-white rounded-md transition-colors cursor-pointer text-sm font-medium shadow-sm hover:shadow hover:opacity-90 inline-flex items-center gap-2"
                style={{ backgroundColor: "#2D2D7E" }}
              >
                <Plus className="h-4 w-4" />
                <span>Create Dashboard</span>
              </button>
            </div>
          ) : filteredDashboards.length === 0 ? (
            <div className="text-center py-12">
              <Search className="w-12 h-12 mx-auto mb-4 text-gray-300" />
              <h3 className="text-lg font-medium text-gray-600 mb-2">
                No matching dashboards
              </h3>
              <p className="text-sm text-gray-500 mb-4">
                No dashboards match your search for "{searchQuery}".
              </p>
              <button
                onClick={() => setSearchQuery("")}
                className="text-sm underline cursor-pointer"
                style={{ color: "#2D2D7E" }}
              >
                Clear search
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredDashboards.map((dashboard) => (
                <DashboardCard
                  key={dashboard.id}
                  dashboard={dashboard}
                  onDelete={openDeleteModal}
                  onEdit={handleEditDashboard}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      <DashboardNameModal
        isOpen={showNameModal}
        onClose={handleCloseModals}
        onContinue={handleNameSubmit}
        initialValue={dashboardName}
      />

      <EditDashboardModal
        isOpen={showEditModal}
        onClose={handleCloseModals}
        onSave={handleEditSave}
        dashboard={dashboardToEdit}
      />

      <DatasetSelectionModal
        isOpen={showDatasetModal}
        onClose={handleCloseModals}
        onBack={handleBackToName}
        onContinue={handleDatasetSelection}
        dashboardName={dashboardName}
        initialSelectedDatasets={selectedDatasetIds}
        datasets={completedDatasets}
        isLoadingDatasets={isLoadingDatasets}
        datasetsError={datasetsError}
      />

      <ContextQuestionsModal
        isOpen={showQuestionsModal}
        onClose={handleCloseModals}
        onBack={handleBackToDatasets}
        onSubmit={handleQuestionsSubmit}
        selectedDatasets={selectedDatasets}
        initialAnswers={questionAnswers}
        isLoading={isCreating}
      />

      <DeleteDashboardModal
        isOpen={deleteModalOpen}
        onClose={closeDeleteModal}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
