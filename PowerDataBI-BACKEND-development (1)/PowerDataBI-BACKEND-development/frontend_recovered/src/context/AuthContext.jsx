import { createContext, useState, useContext, useEffect } from "react";
import authService from "../services/authService";

// Create Auth Context
const AuthContext = createContext(null);

// Session timeout constants (in milliseconds)
const SESSION_TIMEOUT = 30 * 60 * 1000; // 30 minutes
const SESSION_CHECK_INTERVAL = 5 * 60 * 1000; // Check every 5 minutes

/**
 * Custom hook to use auth context
 * @returns {Object} Auth context value
 */
export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

/**
 * Decode JWT token to get expiration
 * @param {string} token - JWT token
 * @returns {Object|null} Decoded token or null
 */
const decodeToken = (token) => {
  try {
    const base64Url = token.split(".")[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split("")
        .map((c) => {
          return "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2);
        })
        .join(""),
    );
    return JSON.parse(jsonPayload);
  } catch (error) {
    console.error("Error decoding token:", error);
    return null;
  }
};

/**
 * Check if token is expired
 * @param {string} token - JWT token
 * @returns {boolean} True if token is expired
 */
const isTokenExpired = (token) => {
  const decoded = decodeToken(token);
  if (!decoded || !decoded.exp) {
    return true; // Treat invalid tokens as expired
  }
  // exp is in seconds, convert to milliseconds
  const expirationTime = decoded.exp * 1000;
  const currentTime = Date.now();
  return currentTime > expirationTime;
};

/**
 * Auth Provider Component
 * Manages authentication state across the application
 */
export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Initialize auth state from localStorage on mount
  useEffect(() => {
    const initializeAuth = () => {
      try {
        const token = authService.getAccessToken();
        const currentUser = authService.getCurrentUser();

        // Check if token exists and is not expired
        if (token && currentUser && !isTokenExpired(token)) {
          setUser(currentUser);
        } else {
          // Token is expired or missing, clear auth
          authService.clearAuth();
          setUser(null);
        }
      } catch (error) {
        console.error("Error initializing auth:", error);
        authService.clearAuth();
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    initializeAuth();
  }, []);

  // Set up periodic session validation
  useEffect(() => {
    if (!user) return; // Only check if user is logged in

    const checkSessionValidity = () => {
      const token = authService.getAccessToken();

      // If no token or token is expired, logout
      if (!token || isTokenExpired(token)) {
        console.log("Session expired, logging out...");
        authService.clearAuth();
        setUser(null);
      }
    };

    // Check session validity periodically
    const sessionCheckInterval = setInterval(
      checkSessionValidity,
      SESSION_CHECK_INTERVAL,
    );

    return () => clearInterval(sessionCheckInterval);
  }, [user]);

  /**
   * Login function
   * @param {string} username - User's username
   * @param {string} password - User's password
   * @returns {Promise} Login result
   */
  const login = async (username, password) => {
    try {
      const result = await authService.login(username, password);

      if (result.success) {
        setUser(result.data.user);
        return {
          success: true,
          message: result.message,
          data: result.data,
        };
      } else {
        return {
          success: false,
          message: result.message,
          error: result.error,
        };
      }
    } catch (error) {
      return {
        success: false,
        message: "An unexpected error occurred",
        error: error.message,
      };
    }
  };

  /**
   * Register function
   * @param {Object} userData - User registration data
   * @returns {Promise} Registration result
   */
  const register = async (userData) => {
    try {
      const result = await authService.register(userData);

      if (result.success) {
        // Set user from stored data (auto-login)
        const currentUser = authService.getCurrentUser();
        setUser(currentUser);

        return {
          success: true,
          message: result.message,
          data: result.data,
          invitation: result.invitation,
        };
      } else {
        return {
          success: false,
          message: result.message,
          error: result.error,
        };
      }
    } catch (error) {
      return {
        success: false,
        message: "An unexpected error occurred",
        error: error.message,
      };
    }
  };

  /**
   * Google auth function
   * @param {string} idToken - Google ID token
   * @returns {Promise} Google auth result
   */
  const googleAuth = async (idToken) => {
    try {
      const result = await authService.googleAuth(idToken);

      if (result.success) {
        const currentUser = authService.getCurrentUser();
        setUser(currentUser);

        return {
          success: true,
          message: result.message,
          data: result.data,
        };
      }

      return {
        success: false,
        message: result.message,
        error: result.error,
        data: result.data,
      };
    } catch (error) {
      return {
        success: false,
        message: "An unexpected error occurred",
        error: error.message,
      };
    }
  };

  /**
   * Logout function
   */
  const logout = async () => {
    try {
      await authService.logout();
      setUser(null);
    } catch (error) {
      console.error("Logout error:", error);
      // Clear user state even if API call fails
      authService.clearAuth();
      setUser(null);
    }
  };

  /**
   * Check if user is authenticated
   * @returns {boolean}
   */
  const isAuthenticated = () => {
    const token = authService.getAccessToken();
    const user = authService.getCurrentUser();

    // Must have both user and valid token
    if (!user || !token) {
      return false;
    }

    // Check if token is expired
    if (isTokenExpired(token)) {
      // Clear auth if token is expired
      authService.clearAuth();
      setUser(null);
      return false;
    }

    return true;
  };

  const value = {
    user,
    login,
    register,
    googleAuth,
    logout,
    isAuthenticated,
    loading,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthContext;
