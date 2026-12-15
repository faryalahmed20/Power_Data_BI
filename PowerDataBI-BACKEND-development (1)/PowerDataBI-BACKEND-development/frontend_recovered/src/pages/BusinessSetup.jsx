import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, ChevronDown, Check } from "lucide-react";
import * as Select from "@radix-ui/react-select";
import apiClient from "../utils/apiClient";

export default function BusinessSetup() {
  const [formData, setFormData] = useState({
    businessName: "",
    industry: "",
  });
  const [industries, setIndustries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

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
        setLoading(false);
      }
    };

    fetchIndustries();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    try {
      const response = await apiClient.post("/business/", {
        business_name: formData.businessName,
        industry_type: parseInt(formData.industry),
      });

      if (response.data.success) {
        console.log("Business created successfully:", response.data);
        navigate("/business-info");
      }
    } catch (error) {
      console.error("Error creating business:", error);
      alert(
        error.response?.data?.message ||
          "Failed to create business. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
          {/* Logo */}
          <div className="flex justify-center mb-6">
            <img src="/Icon.svg" alt="Logo" className="w-12 h-12" />
          </div>

          {/* Header */}
          <div className="text-center mb-8">
            <h2
              className="text-2xl font-semibold mb-2"
              style={{ color: "#2D2D7E" }}
            >
              Welcome to Power Data BI
            </h2>
            <p className="text-sm text-gray-500">
              Create your business to get started
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Business Name
              </label>
              <input
                type="text"
                placeholder="Enter your business name"
                value={formData.businessName}
                onChange={(e) =>
                  setFormData({ ...formData, businessName: e.target.value })
                }
                required
                className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Industry
              </label>
              <Select.Root
                value={formData.industry}
                onValueChange={(value) =>
                  setFormData({ ...formData, industry: value })
                }
                disabled={loading}
                required
              >
                <Select.Trigger
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all bg-white disabled:bg-gray-50 disabled:cursor-not-allowed flex items-center justify-between"
                  aria-label="Select industry"
                >
                  <Select.Value
                    placeholder={
                      loading ? "Loading industries..." : "Select your industry"
                    }
                  />
                  <Select.Icon>
                    <ChevronDown className="h-4 w-4 text-gray-400" />
                  </Select.Icon>
                </Select.Trigger>

                <Select.Portal>
                  <Select.Content
                    className="overflow-hidden bg-white rounded-lg shadow-lg border border-gray-200 z-50"
                    position="popper"
                    side="top"
                    sideOffset={5}
                  >
                    <Select.Viewport className="p-1">
                      {industries.map((industry) => (
                        <Select.Item
                          key={industry.id}
                          value={industry.id.toString()}
                          className="relative flex items-center px-8 py-2 text-sm rounded cursor-pointer outline-none hover:bg-blue-50 focus:bg-blue-50 data-[state=checked]:bg-blue-100"
                        >
                          <Select.ItemIndicator className="absolute left-2 inline-flex items-center">
                            <Check className="h-4 w-4 text-blue-600" />
                          </Select.ItemIndicator>
                          <Select.ItemText>
                            {industry.industry_name}
                          </Select.ItemText>
                        </Select.Item>
                      ))}
                    </Select.Viewport>
                  </Select.Content>
                </Select.Portal>
              </Select.Root>
              {formData.industry && (
                <p className="text-xs text-gray-500 mt-1">
                  {
                    industries.find(
                      (ind) => ind.id === parseInt(formData.industry),
                    )?.description
                  }
                </p>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full text-white py-2.5 rounded-lg font-medium text-sm shadow-sm hover:shadow hover:opacity-90 transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ backgroundColor: "#2D2D7E" }}
            >
              {submitting ? "Creating Business..." : "Continue"}
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          {/* Footer */}
          <p className="text-center text-xs text-gray-500 mt-6">
            By continuing, you agree to our{" "}
            <a
              href="#"
              className="hover:underline"
              style={{ color: "#1EA7DE" }}
            >
              Terms
            </a>{" "}
            and{" "}
            <a
              href="#"
              className="hover:underline"
              style={{ color: "#1EA7DE" }}
            >
              Privacy Policy
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
