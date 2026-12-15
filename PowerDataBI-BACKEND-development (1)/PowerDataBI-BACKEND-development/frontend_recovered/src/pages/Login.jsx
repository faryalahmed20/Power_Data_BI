import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Eye, EyeOff, ArrowRight, AlertCircle } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import GoogleOAuthButton from "../components/auth/GoogleOAuthButton";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { login, googleAuth } = useAuth();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = await login(username, password);

      if (result.success) {
        // Navigate to dashboard after successful login
        navigate("/home/dashboards");
      } else {
        // Display error message from backend
        setError(result.message || "Login failed. Please try again.");
      }
    } catch (err) {
      setError("An unexpected error occurred. Please try again.");
      console.error("Login error:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (idToken) => {
    setError("");
    setLoading(true);

    try {
      const result = await googleAuth(idToken);

      if (result.success) {
        navigate("/home/dashboards");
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

      <div className="relative z-10 mx-auto w-full max-w-5xl px-4 py-12">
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
                      Analytics Studio
                    </h2>
                  </div>
                </div>
                <p className="mt-6 text-lg text-white/90">
                  Welcome back. Your dashboards, models, and insights are ready.
                </p>
              </div>

              <div className="login-fade-up login-delay-2">
                <div className="rounded-2xl border border-white/20 bg-white/10 p-5">
                  <p className="text-sm uppercase tracking-[0.1em] text-white/70">
                    Today at a glance
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-2xl font-semibold">24</p>
                      <p className="text-xs text-white/70">Active dashboards</p>
                    </div>
                    <div>
                      <p className="text-2xl font-semibold">5 min</p>
                      <p className="text-xs text-white/70">Avg insight cycle</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="login-fade-up login-delay-3">
                <p className="text-sm text-white/70">
                  Secure access with your Power Data BI credentials or Google
                  account.
                </p>
              </div>
            </div>
          </div>

          <div className="px-8 py-10 sm:px-12">
            <div className="login-fade-up login-delay-1">
              <h2 className="text-3xl" style={{ color: "var(--brand-navy)" }}>
                Welcome Back
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                Sign in to continue your analysis journey.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-8 space-y-5">
              {error && (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-red-500" />
                    <p>{error}</p>
                  </div>
                </div>
              )}

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">
                  Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your username"
                  required
                  disabled={loading}
                  className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-3 text-sm text-slate-700 shadow-sm focus:border-[#1EA7DE] focus:outline-none focus:ring-4 focus:ring-[#1EA7DE]/20 disabled:bg-slate-100 disabled:cursor-not-allowed"
                />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-slate-700">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    required
                    disabled={loading}
                    className="w-full rounded-xl border border-slate-200 bg-white/80 px-4 py-3 pr-12 text-sm text-slate-700 shadow-sm focus:border-[#1EA7DE] focus:outline-none focus:ring-4 focus:ring-[#1EA7DE]/20 disabled:bg-slate-100 disabled:cursor-not-allowed"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    disabled={loading}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 disabled:cursor-not-allowed"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 text-sm">
                <label className="flex items-center gap-2 text-slate-600">
                  <input
                    type="checkbox"
                    disabled={loading}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:cursor-not-allowed"
                  />
                  Remember me
                </label>
                <Link
                  to="/forgot-password"
                  className="font-medium hover:underline"
                  style={{ color: "var(--brand-cyan)" }}
                >
                  Forgot password?
                </Link>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="group flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-60"
                style={{ backgroundColor: "var(--brand-navy)" }}
              >
                {loading ? (
                  <>
                    <div className="inline-block h-4 w-4 animate-spin rounded-full border-b-2 border-white" />
                    Signing In...
                  </>
                ) : (
                  <>
                    Sign In
                    <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                  </>
                )}
              </button>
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
                  mode="signin"
                  label="Sign in with your Google account"
                  onSuccess={handleGoogleSuccess}
                  onError={setError}
                  className="w-full"
                />
              </div>
            </div>

            <p className="mt-8 text-center text-sm text-slate-600">
              Don't have an account?{" "}
              <Link
                to="/signup"
                className="font-semibold hover:underline"
                style={{ color: "var(--brand-cyan)" }}
              >
                Sign up
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
