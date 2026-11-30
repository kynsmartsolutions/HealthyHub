import { useEffect, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  canAccessPortal,
  getPortalUser,
  messageFromError,
  portalHome,
  signInToPortal,
  signUpCustomer,
  type PortalKind,
} from "../../lib/portalAuth";

interface Props {
  kind: PortalKind;
  initialMode?: "login" | "register";
}

export function PortalLogin({ kind, initialMode = "login" }: Props) {
  const navigate = useNavigate();
  const location = useLocation();
  const requestedFrom = (location.state as { from?: string } | null)?.from;

  const getValidRedirect = () => {
    if (!requestedFrom) return portalHome(kind);
    if (kind === "shop" && requestedFrom.startsWith("/shop-owner")) return requestedFrom;
    if (kind === "admin" && requestedFrom.startsWith("/admin")) return requestedFrom;
    if (kind === "delivery" && (requestedFrom.startsWith("/delivery") || requestedFrom.startsWith("/delivery-partner"))) return requestedFrom;
    if (kind === "customer" && !requestedFrom.startsWith("/shop") && !requestedFrom.startsWith("/admin") && !requestedFrom.startsWith("/delivery")) return requestedFrom;
    return portalHome(kind);
  };

  const redirectTo = getValidRedirect();

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(true);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    let alive = true;
    void (async () => {
      const user = await getPortalUser(kind);
      if (!alive) return;
      if (user && (await canAccessPortal(user, kind))) {
        setSignedIn(true);
      }
      setChecking(false);
    })();
    return () => {
      alive = false;
    };
  }, [kind]);

  if (checking) {
    return <div className="portal-login__boot">Checking your session…</div>;
  }

  if (signedIn) return <Navigate to={redirectTo} replace />;

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");

    if (!email.trim() || !password) {
      setError("Please provide both email address and password.");
      return;
    }

    if (mode === "register" && kind === "customer") {
      if (password.length < 6) {
        setError("Password must be at least 6 characters long.");
        return;
      }
      if (password !== confirmPassword) {
        setError("Passwords do not match.");
        return;
      }

      setBusy(true);
      try {
        const result = await signUpCustomer(email, password, fullName);
        if (!result.ok) {
          setError(result.error || "Registration failed. Please try again.");
          return;
        }
        // Immediately sign in with the registered credentials
        const loginRes = await signInToPortal(email, password, "customer");
        if (!loginRes.ok) {
          setError(loginRes.error || "Account created! Please sign in with your credentials.");
          setMode("login");
          return;
        }
        navigate(redirectTo, { replace: true });
      } catch (err: unknown) {
        setError(messageFromError(err, "Registration failed. Please try again."));
      } finally {
        setBusy(false);
      }
      return;
    }

    // Login mode for all portals
    setBusy(true);
    try {
      const result = await signInToPortal(email, password, kind);
      if (!result.ok) {
        setError(result.error || "Unable to sign in. Please check your credentials.");
        return;
      }
      navigate(redirectTo, { replace: true });
    } catch (err: unknown) {
      setError(messageFromError(err, "Unable to sign in. Please try again."));
    } finally {
      setBusy(false);
    }
  };

  const getPortalInfo = () => {
    switch (kind) {
      case "customer":
        return {
          badge: "Customer Account",
          title: mode === "register" ? "Create HealthyHub Account" : "Sign in to HealthyHub",
          subtitle:
            mode === "register"
              ? "Register with your email and password to start healthy ordering."
              : "Sign in with your registered email and password to access your account and orders.",
          submitText: busy
            ? mode === "register"
              ? "Creating account…"
              : "Signing in…"
            : mode === "register"
            ? "Create Account & Sign In"
            : "Sign In to HealthyHub",
        };
      case "delivery":
        return {
          badge: "Delivery Fleet Partner",
          title: "Delivery Partner Sign In",
          subtitle: "Use your HealthyHub credentials to access the delivery partner dashboard.",
          submitText: busy ? "Signing in…" : "Sign In to Delivery Portal",
        };
      case "shop":
        return {
          badge: "Kitchen Partner",
          title: "Shop Owner Sign In",
          subtitle: "Use your HealthyHub credentials to continue to the shop owner dashboard.",
          submitText: busy ? "Signing in…" : "Sign In to Shop Owner Portal",
        };
      case "admin":
        return {
          badge: "Super Admin",
          title: "Super Admin Sign In",
          subtitle: "Use your HealthyHub credentials to continue to the admin dashboard.",
          submitText: busy ? "Signing in…" : "Sign In to Admin Portal",
        };
    }
  };

  const portalInfo = getPortalInfo();

  return (
    <div className="portal-login">
      <div className={`portal-login__container ${kind === "customer" ? "portal-login__container--showcase" : ""}`}>
        {/* Laptop/Desktop Visual Showcase for Customer */}
        {kind === "customer" && (
          <aside className="portal-login__showcase" aria-label="HealthyHub Features">
            <div className="portal-login__showcase-brand">
              <span className="portal-login__showcase-logo">H</span>
              <div>
                <strong>HealthyHub</strong>
                <small>Fresh Nutrition Delivered</small>
              </div>
            </div>

            <div className="portal-login__showcase-hero">
              <h2>Fresh organic meals & bowls delivered in minutes.</h2>
              <p>
                Nourish your body every day with calorie-calculated, nutrient-dense ingredients freshly prepared by local cloud kitchens.
              </p>
            </div>

            <div className="portal-login__perks">
              <div className="portal-login__perk-item">
                <span className="portal-login__perk-icon">🥑</span>
                <div className="portal-login__perk-text">
                  <strong>100% Organic & Raw Superfoods</strong>
                  <small>Freshly sourced fruits, nuts, seeds, and crisp leafy greens.</small>
                </div>
              </div>
              <div className="portal-login__perk-item">
                <span className="portal-login__perk-icon">⚡</span>
                <div className="portal-login__perk-text">
                  <strong>Fast Doorstep Dispatch</strong>
                  <small>Live GPS rider tracking with temperature-controlled handling.</small>
                </div>
              </div>
              <div className="portal-login__perk-item">
                <span className="portal-login__perk-icon">🎯</span>
                <div className="portal-login__perk-text">
                  <strong>Calorie & Macro Tracking</strong>
                  <small>Personalized nutrition profiles matched to your fitness targets.</small>
                </div>
              </div>
            </div>

            <div className="portal-login__showcase-footer">
              <span>★ 4.9/5 Rating</span>
              <span>•</span>
              <span>10,000+ Bowls Delivered</span>
            </div>
          </aside>
        )}

        <div className="portal-login__card">
          <div className="portal-login__brand">
            <span>H</span>
            <div>
              <strong>HealthyHub</strong>
              <small>{portalInfo.badge}</small>
            </div>
          </div>

        <h1>{portalInfo.title}</h1>
        <p>{portalInfo.subtitle}</p>

        {kind === "customer" && (
          <div className="portal-login__tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              className={`portal-login__tab ${mode === "login" ? "is-active" : ""}`}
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
              className={`portal-login__tab ${mode === "register" ? "is-active" : ""}`}
              onClick={() => {
                setMode("register");
                setError("");
              }}
            >
              Create Account
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          {kind === "customer" && mode === "register" && (
            <>
              <label htmlFor="customer-fullname">Full Name (optional)</label>
              <input
                id="customer-fullname"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="e.g. Satheesh Kumar"
              />
            </>
          )}

          <label htmlFor={`${kind}-email`}>Email address</label>
          <input
            id={`${kind}-email`}
            type="email"
            autoComplete="email"
            inputMode="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
          />

          <label htmlFor={`${kind}-password`}>Password</label>
          <input
            id={`${kind}-password`}
            type="password"
            autoComplete={mode === "register" ? "new-password" : "current-password"}
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={mode === "register" ? "Choose a strong password (6+ chars)" : "Enter your password"}
          />

          {kind === "customer" && mode === "register" && (
            <>
              <label htmlFor="customer-confirm-password">Confirm Password</label>
              <input
                id="customer-confirm-password"
                type="password"
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Re-enter your password"
              />
            </>
          )}

          {error && <div className="portal-login__error" role="alert">{error}</div>}

          <button type="submit" disabled={busy}>
            {portalInfo.submitText}
          </button>
        </form>

        {kind === "customer" && (
          <div className="portal-login__features">
            <span>🥗 100% Organic Meals</span>
            <span>⚡ Fast Delivery</span>
            <span>🔒 Secure Checkout</span>
          </div>
        )}
        </div>
      </div>
    </div>
  );
}
