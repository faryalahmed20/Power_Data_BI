import { useState, useEffect } from "react";
import { X, FileText, AlignLeft, AlertCircle, Loader2 } from "lucide-react";
import { Button } from "../material-ui/button";

export default function EditDatasetModal({ isOpen, onClose, onSave, dataset }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (dataset) {
      setName(dataset.dataset_title || "");
      setDescription(dataset.description || "");
      setError(null);
    }
  }, [dataset]);

  // Reset state when modal closes
  useEffect(() => {
    if (!isOpen) {
      setIsSaving(false);
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSave = async () => {
    if (!name.trim()) return;
    setIsSaving(true);
    setError(null);
    try {
      await onSave(dataset.id, {
        dataset_title: name.trim(),
        description: description.trim(),
      });
      // Parent closes the modal on success
    } catch (err) {
      setError(err.message || "Failed to save changes. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden border border-blue-100 animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <div>
            <h2 className="text-xl font-semibold" style={{ color: "#2D2D7E" }}>
              Edit Dataset
            </h2>
            <p className="text-sm text-gray-500 mt-1">Update dataset details</p>
          </div>
          <button
            onClick={onClose}
            disabled={isSaving}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors cursor-pointer text-gray-400 hover:text-gray-600 disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {/* Inline error */}
          {error && (
            <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded-lg">
              <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {/* Name Input */}
          <div>
            <label className="block mb-2">
              <div className="flex items-center gap-2 mb-2">
                <FileText className="w-4 h-4" style={{ color: "#1EA7DE" }} />
                <span
                  className="text-sm font-medium"
                  style={{ color: "#2D2D7E" }}
                >
                  Dataset Name
                </span>
                <span className="text-red-500">*</span>
              </div>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Q4 Sales Data"
              disabled={isSaving}
              className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-all disabled:opacity-50 disabled:bg-gray-50"
            />
          </div>

          {/* Description Input */}
          <div>
            <label className="block mb-2">
              <div className="flex items-center gap-2 mb-2">
                <AlignLeft className="w-4 h-4" style={{ color: "#1EA7DE" }} />
                <span
                  className="text-sm font-medium"
                  style={{ color: "#2D2D7E" }}
                >
                  Description
                </span>
              </div>
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the contents of this dataset..."
              rows={3}
              disabled={isSaving}
              className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 focus:outline-none transition-all resize-none disabled:opacity-50 disabled:bg-gray-50"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-6 bg-gray-50 border-t border-gray-100">
          <Button
            variant="outline"
            onClick={onClose}
            disabled={isSaving}
            className="px-4 py-2 text-gray-700 bg-white border-gray-200 hover:bg-gray-50 hover:text-gray-900 disabled:opacity-50"
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={!name.trim() || isSaving}
            className="px-6 py-2 text-white shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            style={{ backgroundColor: "#2D2D7E" }}
          >
            {isSaving ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Saving...
              </>
            ) : (
              "Save Changes"
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
