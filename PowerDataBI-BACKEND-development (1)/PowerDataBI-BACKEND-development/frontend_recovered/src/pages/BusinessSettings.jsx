import { useState, useContext, useEffect } from "react";
import { Building2, Save, X, ShieldAlert } from "lucide-react";
import BackButton from "../components/utils/BackButton";
import ImageUpload from "../components/utils/ImageUpload";
import { mockUser } from "../data/mockUserData";
import { BusinessContext } from "./MainHome";
import { canChangeBusinessSettings } from "../utils/rolePermissions";
import apiClient from "../utils/apiClient";

export default function BusinessSettings() {
  const { currentBusiness, currentUserRole, refreshBusinesses } =
    useContext(BusinessContext);
  const canEdit = canChangeBusinessSettings(currentUserRole);

  const [formData, setFormData] = useState({
    name: "",
    industry: "",
    logo: null,
  });

  const [originalData, setOriginalData] = useState({
    name: "",
    industry: "",
    logo: null,
  });

  const [industries, setIndustries] = useState([]);
  const [errors, setErrors] = useState({});
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [logoFile, setLogoFile] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingIndustries, setIsLoadingIndustries] = useState(true);
  const [isLoadingBusinessDetails, setIsLoadingBusinessDetails] =
    useState(false);

  // Fetch industries on component mount
  useEffect(() => {
    const fetchIndustries = async () => {
      try {
        const response = await apiClient.get("/business/industry/");
        if (response.data.success) {
          setIndustries(response.data.data);
        }
      } catch (error) {
        console.error("Error fetching industries:", error);
      } finally {
        setIsLoadingIndustries(false);
      }
    };

    fetchIndustries();
  }, []);

  // Fetch detailed business data when currentBusiness changes
  useEffect(() => {
    if (currentBusiness?.id) {
      const fetchBusinessDetails = async () => {
        setIsLoadingBusinessDetails(true);
        try {
          const response = await apiClient.get(
            `/business/${currentBusiness.id}/`,
          );
          if (response.data.success) {
            const businessData = response.data.data;

            // Find the industry ID that matches the industry_type name
            let industryId = "";
            if (businessData.industry_type && industries.length > 0) {
              const matchedIndustry = industries.find(
                (ind) => ind.industry_name === businessData.industry_type,
              );
              industryId = matchedIndustry ? String(matchedIndustry.id) : "";
            }

            // Map API response to form data
            const initialData = {
              name: businessData.business_name || "",
              industry: industryId,
              logo: businessData.logo || null,
            };

            setFormData(initialData);
            setOriginalData(initialData);
            setSuccessMessage("");
            setErrorMessage("");
            setErrors({});
          }
        } catch (error) {
          console.error("Error fetching business details:", error);
          setErrorMessage("Failed to load business settings");
        } finally {
          setIsLoadingBusinessDetails(false);
        }
      };

      fetchBusinessDetails();
    }
  }, [currentBusiness?.id, industries]);

  const handleInputChange = (field, value) => {
    setFormData({ ...formData, [field]: value });
    // Clear error for this field
    if (errors[field]) {
      setErrors({ ...errors, [field]: "" });
    }
  };

  const handleImageChange = (file, preview) => {
    setLogoFile(file);
    setFormData({ ...formData, logo: preview });
  };

  const validateForm = () => {
    const newErrors = {};

    if (!formData.name.trim()) {
      newErrors.name = "Business name is required";
    }
    if (!formData.industry) {
      newErrors.industry = "Please select an industry";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    setSuccessMessage("");
    setErrorMessage("");

    if (validateForm()) {
      setIsLoading(true);

      try {
        const nameChanged = formData.name !== originalData.name;
        const industryChanged = formData.industry !== originalData.industry;
        const logoChanged = formData.logo !== originalData.logo;

        // Only make API call if there are changes
        if (!nameChanged && !industryChanged && !logoChanged) {
          setErrorMessage("No changes to save");
          setIsLoading(false);
          return;
        }

        let response;

        if (logoChanged && logoFile) {
          // A new logo file was selected — must use multipart/form-data
          const fd = new FormData();
          if (nameChanged) fd.append("business_name", formData.name);
          if (industryChanged)
            fd.append("industry_type", parseInt(formData.industry));
          fd.append("logo", logoFile);
          response = await apiClient.put(
            `/business/${currentBusiness?.id}/`,
            fd,
            {
              headers: { "Content-Type": "multipart/form-data" },
            },
          );
        } else {
          // No new file — use regular JSON (covers name/industry changes, or logo removal)
          const payload = {};
          if (nameChanged) payload.business_name = formData.name;
          if (industryChanged)
            payload.industry_type = parseInt(formData.industry);
          if (logoChanged) payload.logo = formData.logo; // null when removed
          response = await apiClient.put(
            `/business/${currentBusiness?.id}/`,
            payload,
          );
        }

        if (response.data.success) {
          setSuccessMessage("Business settings saved successfully!");

          // Update original data to reflect saved changes
          setOriginalData(formData);
          setLogoFile(null);

          // Refresh businesses list to update everywhere
          await refreshBusinesses();

          // Scroll to top to show success message
          window.scrollTo({ top: 0, behavior: "smooth" });

          // Clear success message after 3 seconds
          setTimeout(() => setSuccessMessage(""), 3000);
        }
      } catch (error) {
        console.error("Error updating business:", error);
        setErrorMessage(
          error.response?.data?.message ||
            "Failed to update business settings. Please try again.",
        );

        // Scroll to top to show error message
        window.scrollTo({ top: 0, behavior: "smooth" });
      } finally {
        setIsLoading(false);
      }
    }
  };

  const handleCancel = () => {
    setFormData(originalData);
    setLogoFile(null);
    setErrors({});
    setSuccessMessage("");
    setErrorMessage("");
  };

  // If no business is selected, show no business selected view
  if (!currentBusiness) {
    return (
      <div className="min-h-full bg-gradient-to-br from-blue-50 via-white to-blue-50">
        <div className="px-8 py-6">
          <div className="max-w-4xl mx-auto">
            <BackButton to="/home/dashboards" label="Back to Home" />

            <div className="mb-6">
              <h2
                className="text-2xl font-semibold mb-1"
                style={{ color: "#2D2D7E" }}
              >
                Business Settings
              </h2>
              <p className="text-sm text-gray-600">
                Manage your business information and settings
              </p>
            </div>

            {/* No Business Selected */}
            <div className="bg-white rounded-lg p-12 text-center border border-gray-200 shadow-sm">
              <div
                className="w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center"
                style={{ backgroundColor: "#EFF6FF" }}
              >
                <Building2 className="w-8 h-8" style={{ color: "#1EA7DE" }} />
              </div>
              <h3
                className="text-xl font-semibold mb-2"
                style={{ color: "#2D2D7E" }}
              >
                No Business Selected
              </h3>
              <p className="text-sm text-gray-600 mb-6 max-w-md mx-auto">
                You need to select a business to view and manage its settings.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // If user doesn't have permission to edit settings, show access denied view
  if (!canEdit) {
    return (
      <div className="min-h-full bg-gradient-to-br from-blue-50 via-white to-blue-50">
        <div className="px-8 py-6">
          <div className="max-w-4xl mx-auto">
            <BackButton to="/home/dashboards" label="Back to Home" />

            <div className="mb-6">
              <h2
                className="text-2xl font-semibold mb-1"
                style={{ color: "#2D2D7E" }}
              >
                Business Settings
              </h2>
              <p className="text-sm text-gray-600">
                Manage your business information and settings
              </p>
            </div>

            {/* Access Denied */}
            <div className="bg-white rounded-lg p-12 text-center border border-gray-200 shadow-sm">
              <div
                className="w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center"
                style={{ backgroundColor: "#FEF2F2" }}
              >
                <ShieldAlert className="w-8 h-8 text-red-600" />
              </div>
              <h3
                className="text-xl font-semibold mb-2"
                style={{ color: "#2D2D7E" }}
              >
                Access Denied
              </h3>
              <p className="text-sm text-gray-600 mb-6 max-w-md mx-auto">
                You don't have permission to modify business settings. Your
                current role ({currentUserRole}) does not allow changes to
                business configuration. Please contact the business owner if you
                need to make changes.
              </p>

              {/* Read-only Business Info */}
              <div className="max-w-md mx-auto mt-8 p-6 bg-gray-50 rounded-lg border border-gray-200">
                <h4 className="text-sm font-semibold text-gray-700 mb-4">
                  Current Business Information
                </h4>
                <div className="space-y-3 text-left">
                  <div>
                    <p className="text-xs text-gray-500">Business Name</p>
                    <p className="text-sm font-medium text-gray-900">
                      {currentBusiness?.name}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Industry</p>
                    <p className="text-sm font-medium text-gray-900">
                      {currentBusiness?.industry}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Owner view - editable form
  return (
    <div className="min-h-full bg-gradient-to-br from-blue-50 via-white to-blue-50">
      <div className="px-8 py-6">
        <div className="max-w-4xl mx-auto">
          <BackButton to="/home/dashboards" label="Back to Home" />

          <div className="mb-6">
            <h2
              className="text-2xl font-semibold mb-1"
              style={{ color: "#2D2D7E" }}
            >
              Business Settings
            </h2>
            <p className="text-sm text-gray-600">
              Manage your business information and settings
            </p>
          </div>

          {/* Success Message */}
          {successMessage && (
            <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-sm text-green-800">{successMessage}</p>
            </div>
          )}

          {/* Error Message */}
          {errorMessage && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-800">{errorMessage}</p>
            </div>
          )}

          {/* Loading Business Details */}
          {isLoadingBusinessDetails && (
            <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <div className="flex items-center gap-2">
                <div className="w-4 h-4 border-2 border-blue-300 border-t-blue-600 rounded-full animate-spin"></div>
                <p className="text-sm text-blue-800">
                  Loading business details...
                </p>
              </div>
            </div>
          )}

          <div className="space-y-6">
            {/* Business Logo Section */}
            <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
              <h3
                className="text-lg font-semibold mb-4"
                style={{ color: "#2D2D7E" }}
              >
                Business Logo
              </h3>
              <ImageUpload
                currentImage={formData.logo}
                onImageChange={handleImageChange}
                variant="logo"
                label="Upload Business Logo"
              />
            </div>

            {/* Business Information Section */}
            <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
              <h3
                className="text-lg font-semibold mb-4"
                style={{ color: "#2D2D7E" }}
              >
                Business Information
              </h3>

              <div className="space-y-4">
                {/* Business Name */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Business Name
                  </label>
                  <div className="relative">
                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      value={formData.name}
                      onChange={(e) =>
                        handleInputChange("name", e.target.value)
                      }
                      className={`w-full pl-10 pr-3 py-2 border rounded-lg focus:outline-none focus:ring-2 ${
                        errors.name
                          ? "border-red-300 focus:ring-red-200"
                          : "border-gray-300 focus:ring-blue-200"
                      }`}
                      placeholder="Enter business name"
                    />
                  </div>
                  {errors.name && (
                    <p className="text-xs text-red-600 mt-1">{errors.name}</p>
                  )}
                </div>

                {/* Industry */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Industry
                  </label>
                  <select
                    value={formData.industry}
                    onChange={(e) =>
                      handleInputChange("industry", e.target.value)
                    }
                    disabled={isLoadingIndustries}
                    className={`w-full px-3 py-2 border rounded-lg focus:outline-none focus:ring-2 disabled:bg-gray-50 disabled:cursor-not-allowed ${
                      errors.industry
                        ? "border-red-300 focus:ring-red-200"
                        : "border-gray-300 focus:ring-blue-200"
                    }`}
                  >
                    <option value="">
                      {isLoadingIndustries
                        ? "Loading industries..."
                        : "Select an industry"}
                    </option>
                    {industries.map((industry) => (
                      <option key={industry.id} value={industry.id}>
                        {industry.industry_name}
                      </option>
                    ))}
                  </select>
                  {errors.industry && (
                    <p className="text-xs text-red-600 mt-1">
                      {errors.industry}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-end gap-3">
              <button
                onClick={handleCancel}
                className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors flex items-center gap-2 cursor-pointer"
              >
                <X className="w-4 h-4" />
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={isLoading}
                className="px-4 py-2 text-white rounded-lg transition-colors flex items-center gap-2 cursor-pointer shadow-sm hover:shadow disabled:opacity-50 disabled:cursor-not-allowed"
                style={{ backgroundColor: "#2D2D7E" }}
              >
                {isLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Save Changes
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
