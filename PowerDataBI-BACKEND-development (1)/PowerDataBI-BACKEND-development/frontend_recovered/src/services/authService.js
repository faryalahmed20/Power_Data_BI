import apiClient from "../utils/apiClient";

/**
 * Authentication Service
 * Handles all authentication-related API calls
 */

const authService = {
  /**
   * Store an authenticated session in localStorage.
   * @param {Object} token - Token pair with access and refresh values
   * @param {Object} user - User payload to persist
   */
  storeAuthSession: (token, user) => {
    localStorage.setItem("access_token", token.access);
    localStorage.setItem("refresh_token", token.refresh);
    localStorage.setItem("user", JSON.stringify(user));
  },

  /**
   * Login user with username and password
   * @param {string} username - User's username
   * @param {string} password - User's password
   * @returns {Promise} Response with tokens and user data
   */
  login: async (username, password) => {
    try {
      const response = await apiClient.post("/auth/login/", {
        username,
        password,
      });

      // Check if login was successful
      if (response.data.success) {
        const { token, user } = response.data.data;

        // Store tokens and user data in localStorage
        authService.storeAuthSession(token, user);

        return {
          success: true,
          data: response.data.data,
          message: response.data.message,
        };
      } else {
        return {
          success: false,
          message: response.data.message || "Login failed",
          error: response.data.error,
        };
      }
    } catch (error) {
      // Handle network errors or server errors
      const errorMessage =
        error.response?.data?.message || "Network error. Please try again.";
      const errorDetails = error.response?.data?.error || error.message;

      return {
        success: false,
        message: errorMessage,
        error: errorDetails,
      };
    }
  },

  /**
   * Register new user
   * @param {Object} userData - User registration data
   * @returns {Promise} Response with tokens and invitation status
   */
  register: async (userData) => {
    try {
      // Create FormData for file upload support
      const formData = new FormData();

      // Append all fields to FormData
      Object.keys(userData).forEach((key) => {
        if (userData[key] !== null && userData[key] !== undefined) {
          formData.append(key, userData[key]);
        }
      });

      const response = await apiClient.post("/auth/register/", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      // Check if registration was successful
      if (response.data.success) {
        const { token, invitation } = response.data.data;

        // Store tokens and user data in localStorage (auto-login)

        // Note: User data will be fetched after login or we can decode from JWT
        // For now, store basic info from registration
        const userInfo = {
          username: userData.username,
          email: userData.email,
          first_name: userData.first_name,
          last_name: userData.last_name,
        };
        authService.storeAuthSession(token, userInfo);

        return {
          success: true,
          data: response.data.data,
          message: response.data.message,
          invitation: invitation, // Contains valid status and reason if invalid
        };
      } else {
        return {
          success: false,
          message: response.data.message || "Registration failed",
          error: response.data.error,
          data: response.data.data,
          invitation: response.data.data?.invitation,
        };
      }
    } catch (error) {
      // Handle network errors or server errors
      const errorMessage =
        error.response?.data?.message || "Network error. Please try again.";
      const errorDetails = error.response?.data?.error || error.message;
      const errorData = error.response?.data?.data;

      return {
        success: false,
        message: errorMessage,
        error: errorDetails,
        data: errorData,
        invitation: errorData?.invitation,
      };
    }
  },

  /**
   * Authenticate a user with a Google ID token.
   * @param {string} idToken - Google ID token returned by Google Identity Services
   * @returns {Promise} Response with tokens and user data
   */
  googleAuth: async (idToken) => {
    try {
      const response = await apiClient.post("/auth/google-auth/", {
        id_token: idToken,
      });

      if (response.data.success) {
        const { token, user } = response.data.data;
        authService.storeAuthSession(token, user);

        return {
          success: true,
          data: response.data.data,
          message: response.data.message,
        };
      }

      return {
        success: false,
        message: response.data.message || "Google sign-in failed",
        error: response.data.error,
        data: response.data.data,
      };
    } catch (error) {
      const errorMessage =
        error.response?.data?.message || "Network error. Please try again.";
      const errorDetails = error.response?.data?.error || error.message;

      return {
        success: false,
        message: errorMessage,
        error: errorDetails,
      };
    }
  },

  /**
   * Logout user
   * @returns {Promise} Response from logout endpoint
   */
  logout: async () => {
    try {
      // Get refresh token before clearing storage
      const refreshToken = localStorage.getItem("refresh_token");

      // Send refresh token to backend for blacklisting
      const response = await apiClient.post("/auth/logout/", {
        refresh: refreshToken,
      });

      // Clear local storage after successful logout
      localStorage.removeItem("access_token");
      localStorage.removeItem("refresh_token");
      localStorage.removeItem("user");

      return {
        success: true,
        message: response.data.message || "Logged out successfully",
      };
    } catch (error) {
      // Clear local storage even if API call fails
      localStorage.removeItem("access_token");
      localStorage.removeItem("refresh_token");
      localStorage.removeItem("user");

      return {
        success: true,
        message: "Logged out successfully",
      };
    }
  },

  /**
   * Get current user from localStorage
   * @returns {Object|null} User object or null if not logged in
   */
  getCurrentUser: () => {
    try {
      const userStr = localStorage.getItem("user");
      return userStr ? JSON.parse(userStr) : null;
    } catch (error) {
      console.error("Error parsing user data:", error);
      return null;
    }
  },

  /**
   * Get access token from localStorage
   * @returns {string|null} Access token or null
   */
  getAccessToken: () => {
    return localStorage.getItem("access_token");
  },

  /**
   * Get refresh token from localStorage
   * @returns {string|null} Refresh token or null
   */
  getRefreshToken: () => {
    return localStorage.getItem("refresh_token");
  },

  /**
   * Check if user is authenticated
   * @returns {boolean} True if user has valid token
   */
  isAuthenticated: () => {
    const token = localStorage.getItem("access_token");
    const user = localStorage.getItem("user");
    return !!(token && user);
  },

  /**
   * Clear all authentication data
   */
  clearAuth: () => {
    localStorage.removeItem("access_token");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("user");
  },

  /**
   * Change password for authenticated user
   * @param {string} currentPassword - User's current password
   * @param {string} newPassword - New password
   * @param {string} confirmPassword - Password confirmation
   * @returns {Promise} Response from change password endpoint
   */
  changePassword: async (currentPassword, newPassword, confirmPassword) => {
    try {
      const response = await apiClient.post("/auth/change-password/", {
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });

      if (response.data.success) {
        return {
          success: true,
          data: response.data.data,
          message: response.data.message || "Password changed successfully",
        };
      } else {
        return {
          success: false,
          message: response.data.message || "Failed to change password",
          error: response.data.error,
        };
      }
    } catch (error) {
      const errorMessage =
        error.response?.data?.message || "Network error. Please try again.";
      const errorDetails = error.response?.data?.error || error.message;

      return {
        success: false,
        message: errorMessage,
        error: errorDetails,
      };
    }
  },

  /**
   * Send password reset email
   * @param {string} email - User's email address
   * @returns {Promise} Response from send reset email endpoint
   */
  sendResetPasswordEmail: async (email) => {
    try {
      const response = await apiClient.post(
        "/auth/send-reset-password-email/",
        {
          email,
        },
      );

      if (response.data.success) {
        return {
          success: true,
          data: response.data.data,
          message:
            response.data.message || "Reset password email sent successfully",
        };
      } else {
        return {
          success: false,
          message: response.data.message || "Failed to send reset email",
          error: response.data.error,
        };
      }
    } catch (error) {
      const errorMessage =
        error.response?.data?.message || "Network error. Please try again.";
      const errorDetails = error.response?.data?.error || error.message;

      return {
        success: false,
        message: errorMessage,
        error: errorDetails,
      };
    }
  },

  /**
   * Reset password using token from email
   * @param {string} uid - User ID from reset token
   * @param {string} token - Reset token from email
   * @param {string} newPassword - New password
   * @param {string} confirmPassword - Password confirmation
   * @returns {Promise} Response from reset password endpoint
   */
  resetPassword: async (uid, token, newPassword, confirmPassword) => {
    try {
      const response = await apiClient.post(
        `/auth/reset-password/${uid}/${token}/`,
        {
          password: newPassword,
          password2: confirmPassword,
        },
      );

      if (response.data.success) {
        return {
          success: true,
          data: response.data.data,
          message: response.data.message || "Password reset successfully",
        };
      } else {
        return {
          success: false,
          message: response.data.message || "Failed to reset password",
          error: response.data.error,
        };
      }
    } catch (error) {
      const errorMessage =
        error.response?.data?.message || "Network error. Please try again.";
      const errorDetails = error.response?.data?.error || error.message;

      return {
        success: false,
        message: errorMessage,
        error: errorDetails,
      };
    }
  },
};

export default authService;
