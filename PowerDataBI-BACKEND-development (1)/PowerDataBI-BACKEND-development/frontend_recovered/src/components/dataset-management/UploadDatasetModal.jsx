import { useState, useRef } from "react";
import { X, UploadCloud, FileText, AlignLeft, File } from "lucide-react";
import { Button } from "../material-ui/button";

export default function UploadDatasetModal({ isOpen, onClose, onUpload }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      setFile(droppedFile);
      // Auto-fill name if empty
      if (!name) {
        setName(droppedFile.name.split('.')[0]);
      }
    }
  };

  const handleFileSelect = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile) {
      setFile(selectedFile);
      if (!name) {
        setName(selectedFile.name.split('.')[0]);
      }
    }
  };

  const handleSubmit = () => {
    if (name && file) {
      onUpload({
        name,
        description,
        file,
        fileName: file.name,
        size: (file.size / (1024 * 1024)).toFixed(2) + " MB"
      });
      // Reset form
      setName("");
      setDescription("");
      setFile(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden border border-blue-100 animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <div>
            <h2 className="text-xl font-semibold" style={{ color: "#2D2D7E" }}>
              Upload Dataset
            </h2>
            <p className="text-sm text-gray-500 mt-1">
              Upload a CSV, Excel, or JSON file
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-full transition-colors cursor-pointer text-gray-400 hover:text-gray-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {/* File Upload Area */}
          <div
            className={`border-2 border-dashed rounded-xl p-8 text-center transition-all cursor-pointer ${
              isDragging
                ? "border-blue-500 bg-blue-50"
                : "border-gray-200 hover:border-blue-400 hover:bg-gray-50"
            }`}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              type="file"
              ref={fileInputRef}
              className="hidden"
              accept=".csv,.xlsx,.json"
              onChange={handleFileSelect}
            />
            
            {file ? (
              <div className="flex flex-col items-center">
                <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center mb-3">
                  <File className="w-6 h-6 text-green-600" />
                </div>
                <p className="font-medium text-gray-900">{file.name}</p>
                <p className="text-xs text-gray-500 mt-1">
                  {(file.size / 1024).toFixed(2)} KB
                </p>
                <button 
                  onClick={(e) => {
                    e.stopPropagation();
                    setFile(null);
                  }}
                  className="mt-3 text-xs text-red-500 hover:text-red-700 font-medium"
                >
                  Remove file
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center">
                <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center mb-3">
                  <UploadCloud className="w-6 h-6 text-blue-600" />
                </div>
                <p className="font-medium text-gray-900">
                  Click to upload or drag and drop
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  CSV, Excel, or JSON (max 10MB)
                </p>
              </div>
            )}
          </div>

          {/* Name Input */}
          <div>
            <label className="block mb-2">
              <div className="flex items-center gap-2 mb-2">
                <FileText className="w-4 h-4" style={{ color: "#1EA7DE" }} />
                <span className="text-sm font-medium" style={{ color: "#2D2D7E" }}>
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
              placeholder="Describe the contents of this dataset..."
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
            onClick={handleSubmit}
            disabled={!name.trim() || !file}
            className="px-6 py-2 text-white shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ backgroundColor: "#2D2D7E" }}
          >
            Upload Dataset
          </Button>
        </div>
      </div>
    </div>
  );
}
