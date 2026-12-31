import { Lock, Mail, Moon, Sun, User } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Button from "../../components/common/Button";
import GlassCard from "../../components/common/GlassCard";
import Input from "../../components/common/Input";
import { useAuth } from "../../hooks/useAuth";
import { useTheme } from "../../hooks/useTheme";
import { useToast } from "../../hooks/useToast";
import { GOOGLE_CLIENT_ID } from "../../services/googleIdentity";
import GoogleLinkForm from "./GoogleLinkForm";
import GoogleSignInButton from "./GoogleSignInButton";
import "./Auth.css";

export default function AuthPage() {
  const [searchParams] = useSearchParams();
  const [mode, setMode] = useState(() =>
    searchParams.get("mode") === "register" ? "register" : "login"
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  // Google ID token waiting for the existing account's password
  const [linkToken, setLinkToken] = useState(null);

  const { login, register, loginWithGoogle, linkGoogle } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      if (mode === "register") {
        if (password !== passwordConfirmation) {
          throw new Error("Passwords do not match");
        }
        await register({ name, email, password, passwordConfirmation });
        toast.success("Account created! Welcome to Trackit.");
      } else {
        await login({ email, password });
        toast.success("Welcome back!");
      }
      navigate("/", { replace: true });
    } catch (err) {
      setError(err.message);
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleCredential = async (idToken) => {
    setError("");
    setGoogleLoading(true);

    try {
      await loginWithGoogle(idToken);
      toast.success("Signed in with Google. Welcome!");
      navigate("/", { replace: true });
    } catch (err) {
      if (err.data?.code === "google_link_required") {
        setLinkToken(idToken);
      } else {
        setError(err.message);
        toast.error(err.message);
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleLink = async (linkPassword) => {
    setError("");
    setSubmitting(true);

    try {
      await linkGoogle({ idToken: linkToken, password: linkPassword });
      toast.success("Google connected. Welcome back!");
      navigate("/", { replace: true });
    } catch (err) {
      // Only a wrong password can be retried with the same Google token
      if (err.data?.code !== "invalid_password" && err.status) setLinkToken(null);
      setError(err.message);
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const cancelLink = () => {
    setLinkToken(null);
    setError("");
  };

  return (
    <>
      <div className="ambient-backdrop" aria-hidden="true">
        <div className="ambient-orb ambient-orb-1" />
        <div className="ambient-orb ambient-orb-2" />
        <div className="ambient-orb ambient-orb-3" />
      </div>

      <div className="auth-theme-toggle">
        <Button
          variant="secondary"
          size="sm"
          onClick={toggleTheme}
          aria-label="Toggle color theme"
        >
          {theme === "light" ? <Moon size={16} /> : <Sun size={16} />}
          {theme === "light" ? "Dark" : "Light"}
        </Button>
      </div>

      <div className="auth-page">
        <GlassCard variant="strong" className="auth-card animate-fade-in">
          <div className="auth-header">
            <Link to="/" className="auth-logo" aria-label="Back to home">
              T
            </Link>
            <h1 className="auth-title">Trackit</h1>
            <p className="auth-subtitle">
              Finances, documents, notes & habits in one glass workspace
            </p>
          </div>

          {linkToken ? (
            <GoogleLinkForm
              onSubmit={handleLink}
              onCancel={cancelLink}
              submitting={submitting}
              error={error}
            />
          ) : (
            <>
              <div className="auth-tabs" role="tablist">
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "login"}
                  className={`auth-tab ${mode === "login" ? "auth-tab--active" : ""}`}
                  onClick={() => {
                    setMode("login");
                    setError("");
                  }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "register"}
                  className={`auth-tab ${
                    mode === "register" ? "auth-tab--active" : ""
                  }`}
                  onClick={() => {
                    setMode("register");
                    setError("");
                  }}
                >
                  Create Account
                </button>
              </div>

              <form className="auth-form" onSubmit={handleSubmit}>
                {mode === "register" && (
                  <Input
                    label="Full Name"
                    type="text"
                    placeholder="e.g. Vignesh"
                    icon={<User size={16} />}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                )}

                <Input
                  label="Email Address"
                  type="email"
                  placeholder="you@example.com"
                  icon={<Mail size={16} />}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />

                <Input
                  label="Password"
                  type="password"
                  placeholder="At least 6 characters"
                  icon={<Lock size={16} />}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={6}
                  required
                />

                {mode === "register" && (
                  <Input
                    label="Confirm Password"
                    type="password"
                    placeholder="Re-enter password"
                    icon={<Lock size={16} />}
                    value={passwordConfirmation}
                    onChange={(e) => setPasswordConfirmation(e.target.value)}
                    minLength={6}
                    required
                  />
                )}

                {error && <div className="auth-error">{error}</div>}

                <Button type="submit" size="lg" fullWidth loading={submitting} disabled={googleLoading}>
                  {mode === "login" ? "Sign In" : "Create Free Account"}
                </Button>
              </form>

              {GOOGLE_CLIENT_ID && (
                <>
                  <div className="auth-divider">or</div>
                  <GoogleSignInButton
                    onCredential={handleGoogleCredential}
                    loading={googleLoading}
                    disabled={submitting}
                  />
                </>
              )}
            </>
          )}
        </GlassCard>
      </div>
    </>
  );
}
