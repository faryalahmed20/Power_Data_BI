import { useState, useEffect, useContext } from "react";
import {
  X,
  FileSpreadsheet,
  Calendar,
  User,
  Database,
  Loader2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { Button } from "../material-ui/button";
import { getDatasetRecords } from "../../services/datasetService";
import { BusinessContext } from "../../pages/MainHome";

export default function DatasetPreviewModal({ isOpen, onClose, dataset }) {
  const { currentBusiness } = useContext(BusinessContext);
  const [records, setRecords] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [pagination, setPagination] = useState({
    page: 1,
    page_size: 100,
    total_count: 0,
    total_pages: 0,
  });

  // Fetch records when modal opens
  useEffect(() => {
    if (isOpen && dataset && currentBusiness) {
      fetchRecords();
    }
  }, [isOpen, dataset?.id, currentBusiness?.id]);

  const fetchRecords = async () => {
    if (!dataset || !currentBusiness) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await getDatasetRecords(
        currentBusiness.id,
        dataset.id,
        pagination.page,
        pagination.page_size,
      );

      if (response.success && response.data) {
        setRecords(response.data.records || []);
        setPagination({
          page: response.data.page,
          page_size: response.data.page_size,
          total_count: response.data.total_count,
          total_pages: response.data.total_pages,
        });
      } else {
        setError(response.message || "Failed to load dataset records");
      }
    } catch (err) {
      console.error("Error fetching dataset records:", err);
      setError(err.message || "Failed to load dataset records");
    } finally {
      setIsLoading(false);
    }
  };

  if (!isOpen || !dataset) return null;

  // Get headers from the first record's data if available
  const headers =
    records && records.length > 0 ? Object.keys(records[0].data || {}) : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-[95vw] mx-4 border border-blue-100 animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-100 bg-gray-50/50">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-50 flex items-center justify-center border border-blue-100">
              <FileSpreadsheet className="w-6 h-6 text-blue-600" />
            </div>
            <div>
              <h2
                className="text-xl font-semibold"
                style={{ color: "#2D2D7E" }}
              >
                {dataset.dataset_title || dataset.file_name}
              </h2>
              <div className="flex items-center gap-4 mt-1 text-sm text-gray-500">
                <span className="flex items-center gap-1">
                  <Database className="w-3 h-3" />
                  {pagination.total_count?.toLocaleString() || 0} rows
                </span>
                <span className="flex items-center gap-1">
                  <User className="w-3 h-3" />
                  {dataset.uploaded_by || "Unknown"}
                </span>
                <span className="flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {dataset.created_at}
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors cursor-pointer text-gray-400 hover:text-gray-600"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content - Scrollable Table */}
        <div className="flex-1 overflow-auto p-6">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center h-64">
              <Loader2 className="w-8 h-8 text-blue-600 animate-spin mb-3" />
              <p className="text-gray-600">Loading dataset records...</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center h-64 gap-4">
              <div className="w-12 h-12 rounded-full bg-red-50 flex items-center justify-center">
                <AlertCircle className="w-6 h-6 text-red-500" />
              </div>
              <div className="text-center">
                <p className="text-gray-800 font-medium mb-1">
                  Failed to load data
                </p>
                <p className="text-sm text-red-600 max-w-sm">{error}</p>
              </div>
              <button
                onClick={fetchRecords}
                className="flex items-center gap-2 px-4 py-2 text-sm text-blue-600 border border-blue-200 rounded-lg hover:bg-blue-50 transition-colors"
              >
                <RefreshCw className="w-4 h-4" />
                Retry
              </button>
            </div>
          ) : records && records.length > 0 ? (
            <div className="border border-gray-200 rounded-lg overflow-auto">
              <table className="min-w-full text-sm text-left">
                <thead className="text-xs text-gray-700 uppercase bg-gray-50 border-b border-gray-200">
                  <tr>
                    {headers.map((header) => (
                      <th
                        key={header}
                        className="px-6 py-3 font-medium whitespace-nowrap"
                      >
                        {header.replace(/_/g, " ")}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {records.map((record, index) => (
                    <tr
                      key={record.id || index}
                      className="bg-white hover:bg-gray-50 transition-colors"
                    >
                      {headers.map((header) => (
                        <td
                          key={`${record.id}-${header}`}
                          className="px-6 py-4 whitespace-nowrap text-gray-600"
                        >
                          {record.data && record.data[header] !== undefined
                            ? String(record.data[header])
                            : "-"}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-64 text-gray-500">
              <Database className="w-12 h-12 mb-3 text-gray-300" />
              <p>No data available for this dataset.</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-6 bg-gray-50 border-t border-gray-100">
          <Button
            onClick={onClose}
            className="px-6 py-2 text-white shadow-md hover:shadow-lg transition-all"
            style={{ backgroundColor: "#2D2D7E" }}
          >
            Close Preview
          </Button>
        </div>
      </div>
    </div>
  );
}
