import axios from "axios";

// Base URL for the backend API
const BASE_URL = import.meta.env.VITE_API_BASE_URL;

/**
 * Extracts a human-readable error message from an Axios error.
 * Checks server response fields in order: message → detail → error → field-level validation.
 */
export const extractErrorMessage = (
  error,
  fallback = "An unexpected error occurred",
) => {
  if (error?.response?.data) {
    const data = error.response.data;
    if (typeof data.message === "string" && data.message) return data.message;
    if (typeof data.detail === "string" && data.detail) return data.detail;
    if (typeof data.error === "string" && data.error) return data.error;
    // Field-level validation errors: { field_name: ["error msg", ...] }
    if (typeof data === "object" && !Array.isArray(data)) {
      const fieldErrors = Object.entries(data)
        .map(([key, val]) => {
          const msgs = Array.isArray(val) ? val.join(", ") : String(val);
          return `${key}: ${msgs}`;
        })
        .join("; ");
      if (fieldErrors) return fieldErrors;
    }
  }
  if (error?.message === "Network Error")
    return "Cannot connect to server. Please check your connection.";
  if (error?.message) return error.message;
  return fallback;
};

// Create axios instance with default config
const apiClient = axios.create({
  baseURL: BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true, // Allow cookies and credentials
});

// Request interceptor to add JWT token to headers
apiClient.interceptors.request.use(
  (config) => {
    if (!config.headers) {
      config.headers = {};
    }
    config.headers["ngrok-skip-browser-warning"] = "true";
    const token = localStorage.getItem("access_token");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  },
);

// Response interceptor to handle errors globally
apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    // Handle 401 Unauthorized errors (token expired or invalid)
    if (error.response && error.response.status === 401) {
      // Clear tokens and redirect to login
      localStorage.removeItem("access_token");
      localStorage.removeItem("refresh_token");
      localStorage.removeItem("user");

      // Only redirect if not already on login page
      if (window.location.pathname !== "/login") {
        window.location.href = "/login";
      }
    }

    return Promise.reject(error);
  },
);

export default apiClient;
