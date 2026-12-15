import { useEffect, useState, useRef } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { Loader2, AlertCircle, CheckCircle, XCircle } from "lucide-react";
import invitationService from "../services/invitationService";

/**
 * InviteHandler Component
 * Handles invitation links in the format: /invite/:token/ or //invite/:token/
 * Validates the token and redirects based on whether user exists
 */
export default function InviteHandler() {
  const { token } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [status, setStatus] = useState("validating");
  const [message, setMessage] = useState("Validating your invitation...");
  const hasValidated = useRef(false);

  useEffect(() => {
    const validateAndRedirect = async () => {
      // Prevent duplicate API calls
      if (hasValidated.current) {
        console.log("Validation already in progress or completed, skipping...");
        return;
      }
      hasValidated.current = true;
      console.log("InviteHandler - Full location:", location.pathname);
      console.log("InviteHandler - Token from params:", token);

      // Extract token from pathname if not in params (handles double slash case)
      let actualToken = token;
      if (!actualToken) {
        const pathMatch = location.pathname.match(/\/invite\/([a-f0-9-]+)/);
        actualToken = pathMatch ? pathMatch[1] : null;
        console.log(
          "InviteHandler - Token extracted from pathname:",
          actualToken,
        );
      }

      if (!actualToken) {
        setStatus("error");
        setMessage("Invalid invitation link. No token provided.");
        setTimeout(() => navigate("/login", { replace: true }), 2000);
        return;
      }

      try {
        // Validate invitation token
        const result = await invitationService.validateToken(actualToken);
        console.log("Token validation result:", result);

        if (result.success && result.data?.invitation?.valid) {
          // Valid invitation
          setStatus("success");

          if (result.data.user_acc_exists) {
            // User already has an account - redirect to login
            console.log("User account exists, redirecting to login");
            setMessage("Account found! Redirecting to login...");
            setTimeout(() => {
              navigate("/login", {
                state: {
                  invitationEmail: result.data.user_email,
                  invitationToken: actualToken,
                },
                replace: true,
              });
            }, 1500);
          } else {
            // User doesn't have an account - redirect to signup
            console.log("New user, redirecting to signup");
            setMessage("Invitation valid! Redirecting to signup...");
            setTimeout(() => {
              navigate("/signup", {
                state: {
                  invitationToken: actualToken,
                  invitationEmail: result.data.user_email,
                },
                replace: true,
              });
            }, 1500);
          }
        } else {
          // Invalid invitation
          const reason = result.data?.invitation?.reason;
          setStatus("error");

          if (reason === "ALREADY_USED") {
            setMessage("This invitation has already been used.");
          } else if (reason === "EXPIRED") {
            setMessage("This invitation has expired.");
          } else {
            setMessage(result.message || "This invitation link is invalid.");
          }

          setTimeout(() => navigate("/login", { replace: true }), 3000);
        }
      } catch (error) {
        console.error("Invitation validation error:", error);
        setStatus("error");
        setMessage("Failed to validate invitation. Please try again.");
        setTimeout(() => navigate("/login", { replace: true }), 3000);
      }
    };

    validateAndRedirect();
  }, [token]); // Only depend on token, location and navigate are stable

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl p-8 max-w-md w-full">
        {/* Logo */}
        <div className="flex justify-center mb-6">
          <div className="w-16 h-16 rounded-xl bg-blue-50 flex items-center justify-center">
            <img src="/Icon.svg" alt="Power Data BI Logo" className="w-12 h-12" />
          </div>
        </div>

        {/* Title */}
        <h1
          className="text-2xl font-bold text-center mb-2"
          style={{ color: "#2D2D7E" }}
        >
          Processing Invitation
        </h1>

        {/* Status Content */}
        <div className="mt-8">
          {status === "validating" && (
            <div className="flex flex-col items-center gap-4">
              <Loader2
                className="w-12 h-12 animate-spin"
                style={{ color: "#1EA7DE" }}
              />
              <p className="text-gray-600 text-center">{message}</p>
            </div>
          )}

          {status === "success" && (
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center">
                <CheckCircle className="w-10 h-10 text-green-600" />
              </div>
              <p className="text-gray-700 text-center font-medium">{message}</p>
            </div>
          )}

          {status === "error" && (
            <div className="flex flex-col items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center">
                <XCircle className="w-10 h-10 text-red-600" />
              </div>
              <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                <div className="flex items-start gap-3">
                  <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <p className="text-red-800 text-sm">{message}</p>
                </div>
              </div>
              <p className="text-gray-500 text-sm">Redirecting to login...</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
