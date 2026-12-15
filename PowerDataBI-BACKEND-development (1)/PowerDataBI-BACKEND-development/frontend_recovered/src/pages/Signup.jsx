import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Button } from "../components/material-ui/button";
import { Eye, EyeOff, AlertCircle, Loader2, AlertTriangle } from "lucide-react";
import GoogleOAuthButton from "../components/auth/GoogleOAuthButton";

export default function Signup() {
  const location = useLocation();
  const navigate = useNavigate();
  const { register, googleAuth } = useAuth();

  // Check if this is an invitation signup
  const invitationToken = location.state?.invitationToken || null;
  const invitationEmail = location.state?.invitationEmail || "";
  const isInvitation = !!invitationToken;

  const [formData, setFormData] = useState({
    email: invitationEmail,
    username: "",
    password: "",
    password2: "",
    first_name: "",
    last_name: "",
    country: "",
    profile_image: null,
  });

  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [invitationWarning, setInvitationWarning] = useState(null);

  // Update email if invitation email changes
  useEffect(() => {
    if (invitationEmail) {
      setFormData((prev) => ({ ...prev, email: invitationEmail }));
    }
  }, [invitationEmail]);

  const handleChange = (e) => {
    const { name, value, files } = e.target;

    if (name === "profile_image") {
      setFormData({ ...formData, [name]: files[0] });
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setInvitationWarning(null);

    // Validation
    if (!agreedToTerms) {
      setError("Please agree to the terms and conditions");
      return;
    }

    if (formData.password !== formData.password2) {
      setError("Passwords don't match!");
      return;
    }

    if (formData.password.length < 8) {
      setError("Password must be at least 8 characters long");
      return;
    }

    setLoading(true);

    try {
      // Prepare registration data
      const registrationData = {
        username: formData.username,
        password: formData.password,
        password2: formData.password2,
        email: formData.email,
        first_name: formData.first_name,
        last_name: formData.last_name,
        country: formData.country,
      };

      // Add profile image if provided
      if (formData.profile_image) {
        registrationData.profile_image = formData.profile_image;
      }

      // Always include token field (empty string if no invitation)
      // This works around a backend bug where missing token causes None return
      registrationData.token = invitationToken || "";

      const result = await register(registrationData);

      if (result.success) {
        // Check invitation status
        if (result.invitation) {
          if (!result.invitation.valid) {
            const reason = result.invitation.reason;
            if (reason === "ALREADY_USED") {
              setInvitationWarning(
                "This invitation has already been used, but your account was created successfully.",
              );
            } else if (reason === "EXPIRED") {
              setInvitationWarning(
                "This invitation has expired, but your account was created successfully.",
              );
            }

            // Show warning for 3 seconds then redirect
            setTimeout(() => {
              navigate("/home/dashboards");
            }, 3000);
          } else {
            // Valid invitation - redirect immediately
            navigate("/home/dashboards");
          }
        } else {
          // Normal signup without invitation
          navigate("/business-setup");
        }
      } else {
        // Handle error response
        // Check if this is an invitation-related error
        if (
          result.data?.invitation &&
          !result.data.invitation.valid &&
          isInvitation
        ) {
          const reason = result.data.invitation.reason;
          let errorMsg = "An error occurred with your invitation.";

          if (reason === "ALREADY_USED") {
            errorMsg =
              "This invitation has already been used. The account may have been created previously.";
          } else if (reason === "EXPIRED") {
            errorMsg =
              "This invitation has expired. Please ask the business owner to send a new invitation.";
          }

          setError(errorMsg);
        } else {
          // Handle error with fallback to check error details
          let errorMsg =
            result.message || "Registration failed. Please try again.";

          // If error details exist, use them for more specific messages
          if (result.error) {
            // Check if it's a password validation error
            if (typeof result.error === "object") {
              if (result.error.password) {
                // Join multiple password errors if they exist
                const passwordErrors = Array.isArray(result.error.password)
                  ? result.error.password.join(", ")
                  : result.error.password;
                errorMsg = passwordErrors;
              } else if (result.error.detail) {
                errorMsg = result.error.detail;
              } else {
                // Try to find any error message in the error object
                const firstError = Object.values(result.error).find(
                  (val) => val,
                );
                if (firstError) {
                  errorMsg = Array.isArray(firstError)
                    ? firstError.join(", ")
                    : firstError;
                }
              }
            } else if (typeof result.error === "string") {
              errorMsg = result.error;
            }
          }

          setError(errorMsg);
        }
      }
    } catch (err) {
      setError("An unexpected error occurred. Please try again.");
      console.error("Registration error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (idToken) => {
    setError("");
    setInvitationWarning(null);
    setLoading(true);

    try {
      const result = await googleAuth(idToken);

      if (result.success) {
        if (isInvitation) {
          navigate("/home/dashboards");
        } else {
          navigate("/business-setup");
        }
      } else {
        setError(result.message || "Google sign-in failed. Please try again.");
      }
    } catch (err) {
      setError("An unexpected error occurred. Please try again.");
      console.error("Google sign-in error:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="relative min-h-screen overflow-hidden"
      style={{
        background:
          "radial-gradient(700px circle at 12% 18%, rgba(30, 167, 222, 0.28), transparent 62%), radial-gradient(520px circle at 88% 14%, rgba(45, 45, 126, 0.16), transparent 60%), linear-gradient(135deg, #e8f6ff 0%, #f4f7ff 45%, #ffffff 100%)",
      }}
    >
      <div
        className="absolute inset-0 opacity-30"
        style={{
          backgroundImage:
            "linear-gradient(rgba(30, 167, 222, 0.18) 1px, transparent 1px), linear-gradient(90deg, rgba(30, 167, 222, 0.18) 1px, transparent 1px)",
          backgroundSize: "32px 32px",
        }}
      />
      <div
        className="absolute -top-24 -left-24 h-72 w-72 rounded-full blur-3xl login-float"
        style={{ background: "rgba(30, 167, 222, 0.35)" }}
      />
      <div
        className="absolute bottom-0 right-0 h-80 w-80 rounded-full blur-3xl login-float"
        style={{ background: "rgba(45, 45, 126, 0.18)" }}
      />

      <div className="relative z-10 mx-auto w-full max-w-6xl px-4 py-12">
        <div className="grid overflow-hidden rounded-3xl border border-white/60 bg-white/70 shadow-2xl backdrop-blur lg:grid-cols-2">
          <div
            className="relative px-8 py-10 sm:px-12"
            style={{ backgroundColor: "var(--brand-navy)" }}
          >
            <div
              className="absolute inset-0 opacity-30"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 20% 20%, rgba(255, 255, 255, 0.35) 0, transparent 55%), radial-gradient(circle at 80% 10%, rgba(255, 255, 255, 0.18) 0, transparent 60%)",
              }}
            />
            <div className="relative z-10 flex h-full flex-col justify-between gap-10 text-white">
              <div className="login-fade-up login-delay-1">
                <div className="flex items-center gap-3">
                  <div className="rounded-2xl bg-white/85 p-2 shadow-sm">
                    <img src="/Icon.svg" alt="Logo" className="h-10 w-10" />
                  </div>
                  <div>
                    <p className="text-2xl font-semibold tracking-[0.01em] text-white">
                      Power Data BI
                    </p>
                    <h2 className="text-sm uppercase tracking-[0.2em] text-white/75">
                      Create Your Workspace
                    </h2>
                  </div>
                </div>
                <p className="mt-6 text-lg text-white/90">
                  {isInvitation
                    ? "You have been invited to join a team. Complete your details to get started."
                    : "Build dashboards, analyze datasets, and share insights with your team."}
                </p>
              </div>

              <div className="login-fade-up login-delay-2">
                <div className="rounded-2xl border border-white/20 bg-white/10 p-5">
                  <p className="text-sm uppercase tracking-[0.2em] text-white/70">
                    Setup highlights
                  </p>
                  <ul className="mt-4 space-y-3 text-sm text-white/85">
                    <li className="flex items-center gap-3">
                      <span className="h-2 w-2 rounded-full bg-white/70" />
                      Connect datasets in minutes
                    </li>
                    <li className="flex items-center gap-3">
                      <span className="h-2 w-2 rounded-full bg-white/70" />
                      Auto-generate actionable charts
                    </li>
                    <li className="flex items-center gap-3">
                      <span className="h-2 w-2 rounded-full bg-white/70" />
                      Collaborate with your team
                    </li>
                  </ul>
                </div>
              </div>

              <div className="login-fade-up login-delay-3">
                <p className="text-sm text-white/70">
                  Secure onboarding with your Power Data BI account or Google.
                </p>
              </div>
            </div>
          </div>

          <div className="px-8 py-10 sm:px-12">
            <div className="login-fade-up login-delay-1">
              <h2 className="text-3xl" style={{ color: "var(--brand-navy)" }}>
                {isInvitation ? "Complete Your Registration" : "Create Account"}
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                {isInvitation
                  ? "Finish your profile to join your team workspace."
                  : "Tell us a few details to personalize your experience."}
              </p>
            </div>

            {isInvitation && (
              <div className="mt-5 rounded-2xl border border-slate-200 bg-white/80 px-4 py-3 text-sm text-slate-600">
                Invitation detected. Your email is pre-filled.
              </div>
            )}

            {error && (
              <div className="mt-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-red-500" />
                  <p>{error}</p>
                </div>
              </div>
            )}

            {invitationWarning && (
              <div className="mt-4 rounded-2xl border border-yellow-200 bg-yellow-50 px-4 py-3 text-sm text-yellow-800">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5 text-yellow-600" />
                  <p>{invitationWarning}</p>
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">
                  Email
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  disabled={isInvitation}
                  required
                  className={`w-full rounded-xl border border-slate-200 px-4 py-3 text-sm text-slate-700 shadow-sm focus:border-[#1EA7DE] focus:outline-none focus:ring-4 focus:ring-[#1EA7DE]/20 disabled:cursor-not-allowed ${
                    isInvitation ? "bg-slate-100" : "bg-white/80"
                  }`}
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">
                  Username
                </label>
                <input
                  type="text"
                  name="username"
                  value={formData.username}
                  onChange={handleChange}
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-3 text-sm text-slate-700 shadow-sm focus:border-[#1EA7DE] focus:outline-none focus:ring-4 focus:ring-[#1EA7DE]/20"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">
                    First Name
                  </label>
                  <input
                    type="text"
                    name="first_name"
                    value={formData.first_name}
                    onChange={handleChange}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-3 text-sm text-slate-700 shadow-sm focus:border-[#1EA7DE] focus:outline-none focus:ring-4 focus:ring-[#1EA7DE]/20"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">
                    Last Name
                  </label>
                  <input
                    type="text"
                    name="last_name"
                    value={formData.last_name}
                    onChange={handleChange}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-3 text-sm text-slate-700 shadow-sm focus:border-[#1EA7DE] focus:outline-none focus:ring-4 focus:ring-[#1EA7DE]/20"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">
                  Country
                </label>
                <input
                  type="text"
                  name="country"
                  value={formData.country}
                  onChange={handleChange}
                  required
                  className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-3 text-sm text-slate-700 shadow-sm focus:border-[#1EA7DE] focus:outline-none focus:ring-4 focus:ring-[#1EA7DE]/20"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-3 pr-12 text-sm text-slate-700 shadow-sm focus:border-[#1EA7DE] focus:outline-none focus:ring-4 focus:ring-[#1EA7DE]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showPassword ? (
                      <EyeOff className="h-5 w-5" />
                    ) : (
                      <Eye className="h-5 w-5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">
                  Confirm Password
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? "text" : "password"}
                    name="password2"
                    value={formData.password2}
                    onChange={handleChange}
                    required
                    className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-3 pr-12 text-sm text-slate-700 shadow-sm focus:border-[#1EA7DE] focus:outline-none focus:ring-4 focus:ring-[#1EA7DE]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-5 w-5" />
                    ) : (
                      <Eye className="h-5 w-5" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">
                  Profile Image{" "}
                  <span className="text-xs text-slate-400">(optional)</span>
                </label>
                <input
                  type="file"
                  name="profile_image"
                  accept="image/*"
                  onChange={handleChange}
                  className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-3 text-sm text-slate-600 shadow-sm focus:border-[#1EA7DE] focus:outline-none focus:ring-4 focus:ring-[#1EA7DE]/20"
                />
              </div>

              <div className="flex items-start gap-2 text-sm text-slate-600">
                <input
                  type="checkbox"
                  id="terms"
                  checked={agreedToTerms}
                  onChange={(e) => setAgreedToTerms(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <label htmlFor="terms">
                  I agree to the terms and conditions
                </label>
              </div>

              <Button
                type="submit"
                disabled={loading}
                className="w-full rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60"
                style={{ backgroundColor: "var(--brand-navy)" }}
              >
                {loading ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Signing up...
                  </>
                ) : (
                  "Sign up"
                )}
              </Button>
            </form>

            <div className="mt-8">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="h-px w-full bg-slate-200" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-white px-3 text-xs tracking-[0.2em] text-slate-400">
                    Or continue with
                  </span>
                </div>
              </div>

              <div className="mt-5">
                <GoogleOAuthButton
                  mode="signup"
                  label="Continue with Google"
                  onSuccess={handleGoogleSuccess}
                  onError={setError}
                  className="w-full"
                />
              </div>
            </div>

            <p className="mt-8 text-center text-sm text-slate-600">
              Already have an account?{" "}
              <Link
                to="/login"
                className="font-semibold hover:underline"
                style={{ color: "var(--brand-cyan)" }}
              >
                Login now!
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
