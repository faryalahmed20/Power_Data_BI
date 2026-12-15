import { useState, useRef, useEffect } from "react";
import { Upload, X, User, Building2 } from "lucide-react";

export default function ImageUpload({
  currentImage,
  onImageChange,
  variant = "profile", // "profile" or "logo"
  label = "Upload Image",
}) {
  const [preview, setPreview] = useState(currentImage);
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef(null);

  // Update preview when currentImage prop changes
  useEffect(() => {
    setPreview(currentImage);
  }, [currentImage]);

  const validateFile = (file) => {
    // Check file type
    const validTypes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/svg+xml",
    ];
    if (!validTypes.includes(file.type)) {
      setError("Please upload a JPG, PNG, or SVG file");
      return false;
    }

    // Check file size (5MB max)
    const maxSize = 5 * 1024 * 1024; // 5MB in bytes
    if (file.size > maxSize) {
      setError("File size must be less than 5MB");
      return false;
    }

    setError("");
    return true;
  };

  const handleFileChange = (file) => {
    if (!file) return;

    if (validateFile(file)) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreview(reader.result);
        onImageChange(file, reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    handleFileChange(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleRemove = () => {
    setPreview(null);
    onImageChange(null, null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const isProfile = variant === "profile";
  const Icon = isProfile ? User : Building2;

  return (
    <div className="space-y-2">
      <label className="block text-sm font-medium text-gray-700">{label}</label>

      <div className="flex items-start gap-4">
        {/* Preview */}
        <div
          className={`flex-shrink-0 ${
            isProfile ? "w-24 h-24 rounded-full" : "w-24 h-24 rounded-lg"
          } bg-gray-100 flex items-center justify-center overflow-hidden border-2 border-gray-200`}
        >
          {preview ? (
            <img
              src={preview}
              alt="Preview"
              className="w-full h-full object-cover"
            />
          ) : (
            <Icon className="w-10 h-10 text-gray-400" />
          )}
        </div>

        {/* Upload Area */}
        <div className="flex-1">
          <div
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            className={`border-2 border-dashed rounded-lg p-4 text-center transition-colors cursor-pointer ${
              isDragging
                ? "border-blue-500 bg-blue-50"
                : "border-gray-300 hover:border-gray-400"
            }`}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="w-8 h-8 mx-auto mb-2 text-gray-400" />
            <p className="text-sm text-gray-600 mb-1">
              <span className="font-medium" style={{ color: "#1EA7DE" }}>
                Click to upload
              </span>{" "}
              or drag and drop
            </p>
            <p className="text-xs text-gray-500">JPG, PNG or SVG (max. 5MB)</p>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/svg+xml"
            onChange={(e) => handleFileChange(e.target.files[0])}
            className="hidden"
          />

          {error && <p className="text-xs text-red-600 mt-2">{error}</p>}

          {preview && (
            <button
              onClick={handleRemove}
              className="mt-2 text-xs text-red-600 hover:text-red-700 flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3 h-3" />
              Remove image
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
