import { useState, useEffect } from "react";
import { X, FileText, AlignLeft } from "lucide-react";
import { Button } from "../material-ui/button";

export default function EditDashboardModal({ isOpen, onClose, onSave, dashboard }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (dashboard) {
      setName(dashboard.title || "");
      setDescription(dashboard.description || "");
    }
  }, [dashboard]);

  if (!isOpen) return null;

  const handleSave = () => {
    if (name.trim()) {
      onSave(dashboard.id, { title: name.trim(), description: description.trim() });
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden border border-blue-100 animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <div>
            <h2 className="text-xl font-semibold" style={{ color: "#2D2D7E" }}>
              Edit Dashboard
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Update your dashboard details
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors cursor-pointer text-gray-400 hover:text-gray-600"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {/* Name Input */}
          <div>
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
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Sales Performance Q4 2024"
              className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-all"
            />
          </div>

          {/* Description Input */}
          <div>
            <label className="block mb-2">
              <div className="flex items-center gap-2 mb-2">
                <AlignLeft className="w-4 h-4" style={{ color: "#1EA7DE" }} />
                <span className="text-sm font-medium" style={{ color: "#2D2D7E" }}>
                  Description
                </span>
              </div>
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the purpose of this dashboard..."
              rows={3}
              className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-all resize-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-6 bg-gray-50 border-t border-gray-100">
          <Button
            variant="outline"
            onClick={onClose}
            className="px-4 py-2 text-gray-700 bg-white border-gray-200 hover:bg-gray-50 hover:text-gray-900"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={!name.trim()}
            className="px-6 py-2 text-white shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ backgroundColor: "#2D2D7E" }}
          >
            Save Changes
          </Button>
        </div>
      </div>
    </div>
  );
}
