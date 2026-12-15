import { useState, useEffect } from "react";
import { X, FileText } from "lucide-react";

export default function DashboardNameModal({ isOpen, onClose, onContinue, initialValue = "" }) {
  const [dashboardName, setDashboardName] = useState(initialValue);

  // Update local state when initialValue changes
  useEffect(() => {
    setDashboardName(initialValue);
  }, [initialValue]);

  if (!isOpen) return null;

  const handleContinue = () => {
    if (dashboardName.trim()) {
      onContinue(dashboardName.trim());
      // Don't reset - keep the value for when user comes back
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === "Enter" && dashboardName.trim()) {
      handleContinue();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-md mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-gray-200">
          <div>
            <h2 className="text-xl font-semibold" style={{ color: "#2D2D7E" }}>
              Create New Dashboard
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Give your dashboard a name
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

        {/* Content */}
        <div className="p-5">
          <div className="mb-4">
            <label className="block mb-2">
              <div className="flex items-center gap-2 mb-2">
                <FileText className="w-4 h-4" style={{ color: "#1EA7DE" }} />
                <span className="text-sm font-medium" style={{ color: "#2D2D7E" }}>
                  Dashboard Name
                </span>
                <span className="text-red-500">*</span>
              </div>
            </label>
            <input
              type="text"
              value={dashboardName}
              onChange={(e) => setDashboardName(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="e.g., Sales Performance Q4 2024"
              className="w-full px-3 py-2 text-sm border border-gray-300 rounded-md focus:border-blue-500 focus:ring-1 focus:ring-blue-500 focus:outline-none transition-colors"
              autoFocus
            />
            <p className="text-xs text-gray-500 mt-1.5">
              Choose a descriptive name that reflects the purpose of your dashboard
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 p-4 border-t border-gray-200 bg-gray-50">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm rounded-md font-medium text-gray-700 bg-white border border-gray-300 hover:bg-gray-50 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={handleContinue}
            disabled={!dashboardName.trim()}
            className="px-4 py-2 text-sm rounded-md font-medium text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            style={{
              backgroundColor: dashboardName.trim() ? "#2D2D7E" : "#9CA3AF",
            }}
          >
            Continue
          </button>
        </div>
      </div>
    </div>
  );
}
