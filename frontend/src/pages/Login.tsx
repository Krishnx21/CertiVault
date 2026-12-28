import { AuthShowcase } from "../components/AuthShowcase.js";
import React, { useEffect, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { LogIn, Mail, Lock, AlertCircle, ShieldCheck } from "lucide-react";
import { API_BASE_URL } from "../config.js";
import Input from "../components/Input.js";

const Login: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuth();
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [searchParams] = useSearchParams();
  const [error, setError] = useState(searchParams.has("error") ? "Google sign-in could not be completed. Please try again." : "");
  const [isLoading, setIsLoading] = useState(false);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    setError("");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    try {
      await login(formData.email, formData.password);
      const next = sessionStorage.getItem("afterLogin");
      sessionStorage.removeItem("afterLogin");
      navigate(next?.startsWith("/vault/shared?invite=") ? next : "/dashboard", { replace: true });
    } catch (err: any) {
      setError(err.message || "Login failed. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const [googleStatus, setGoogleStatus] = useState<"checking" | "enabled" | "disabled" | "unavailable">("checking");
  const [googleCheck, setGoogleCheck] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setGoogleStatus("checking");
    const timeout = window.setTimeout(() => controller.abort(), 12000);
    fetch(`${API_BASE_URL}/api/auth/providers`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Provider check failed");
        const data = await response.json();
        if (typeof data?.data?.google !== "boolean") throw new Error("Invalid provider response");
        if (active) setGoogleStatus(data.data.google ? "enabled" : "disabled");
      })
      .catch(() => { if (active) setGoogleStatus("unavailable"); })
      .finally(() => window.clearTimeout(timeout));
    return () => { active = false; window.clearTimeout(timeout); controller.abort(); };
  }, [googleCheck]);

  const handleGoogleLogin = () => {
    window.location.href = `${API_BASE_URL}/api/auth/google`;
  };

  return (
    <div className="auth-page auth-split"><AuthShowcase />
      <div className="auth-card">
        {/* Brand */}
        <div className="auth-brand">
          <div className="auth-brand-mark">
            <ShieldCheck size={26} />
          </div>
          <h1>Welcome back</h1>
          <p>Sign in to your CertiVault account</p>
        </div>

        {/* Error */}
        {error && (
          <div className="auth-error" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} noValidate style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
          <Input
            id="email"
            name="email"
            type="email"
            label="Email address"
            leftIcon={Mail}
            autoComplete="email"
            required
            value={formData.email}
            onChange={handleChange}
            placeholder="you@example.com"
          />

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontSize: "0.875rem", fontWeight: 500, color: "var(--text-primary)" }}>Password</span>
            <Link
              to="/forgot-password"
              style={{ fontSize: "0.8125rem", color: "var(--accent-blue)" }}
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            name="password"
            type="password"
            leftIcon={Lock}
            showPasswordToggle
            autoComplete="current-password"
            required
            value={formData.password}
            onChange={handleChange}
            placeholder="••••••••"
          />

<button
            type="submit"
            disabled={isLoading}
            className="button primary"
            style={{ width: "100%", justifyContent: "center", marginTop: "0.25rem", minHeight: "44px" }}
          >
            {isLoading ? (
              <>
                <div className="spinner spinner-sm" aria-hidden="true" />
                Signing in…
              </>
            ) : (
              <>
                <LogIn size={17} aria-hidden="true" />
                Sign in
              </>
            )}
          </button>
        </form>

        <>
        <div className="auth-divider">Or continue with</div>

        {/* Google */}
        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={googleStatus !== "enabled"}
          className="button ghost"
          style={{ width: "100%", justifyContent: "center", minHeight: "44px" }}
        >
          <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true">
            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
          </svg>
          Sign in with Google
        </button>
        {googleStatus === "disabled" && (
          <p role="status" className="auth-provider-note">Google sign-in is not configured on the server.</p>
        )}
        {googleStatus === "unavailable" && (
          <p role="status" className="auth-provider-note">
            Could not check Google sign-in availability.{" "}
            <button type="button" className="auth-provider-retry" onClick={() => setGoogleCheck(n => n + 1)}>Retry</button>
          </p>
        )}
        {googleStatus === "checking" && <p role="status" className="auth-provider-note">Checking Google sign-in…</p>}
        </>

        {/* Footer link */}
        <p style={{ textAlign: "center", fontSize: "0.875rem", color: "var(--text-secondary)", marginTop: "1.5rem" }}>
          Don't have an account?{" "}
          <Link to="/register" style={{ color: "var(--accent-blue)", fontWeight: 500 }}>
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
