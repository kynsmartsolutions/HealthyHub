import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { navLinks } from "../data/navigation";
import { useCart } from "../context/CartContext";
import { useHealthProfile } from "../context/HealthProfileContext";
import { customerSupabase } from "../lib/supabase";
import { signOutPortal } from "../lib/portalAuth";
import { Logo } from "./Logo";

interface NavbarProps {
  onOpenSearch: () => void;
}

export function Navbar({ onOpenSearch }: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [customerUser, setCustomerUser] = useState<{ id: string; email?: string; name?: string } | null>(null);
  const { count, open: openCart } = useCart();
  const { isConfigured, profile, openProfileModal } = useHealthProfile();
  const location = useLocation();
  const navigate = useNavigate();
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let alive = true;
    const loadUser = async () => {
      const { data } = await customerSupabase.auth.getUser();
      if (!alive) return;
      if (data.user) {
        const name = (data.user.user_metadata?.full_name as string) || data.user.email?.split("@")[0] || "Customer";
        setCustomerUser({ id: data.user.id, email: data.user.email, name });
      } else {
        setCustomerUser(null);
      }
    };

    void loadUser();
    const { data: authListener } = customerSupabase.auth.onAuthStateChange(() => {
      void loadUser();
    });

    return () => {
      alive = false;
      authListener.subscription?.unsubscribe();
    };
  }, []);

  const handleCustomerLogout = async () => {
    await signOutPortal("customer");
    setCustomerUser(null);
    navigate("/login", { replace: true });
  };

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        toggleRef.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  return (
    <header className={`navbar ${scrolled ? "navbar--scrolled" : ""} ${menuOpen ? "navbar--menu-open" : ""}`}>
      <div className="container navbar__inner">
        <Link to="/" className="navbar__brand" aria-label="HealthyHub home">
          <Logo size={36} />
        </Link>

        <nav className="navbar__links" aria-label="Primary">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === "/"}
              className={({ isActive }) => `navbar__link ${isActive ? "is-active" : ""}`}
            >
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="navbar__actions">
          {/* Customer Login / User Profile display */}
          {customerUser ? (
            <div className="navbar__user-menu" style={{ display: "inline-flex", alignItems: "center", gap: "8px", marginRight: "4px" }}>
              <span
                style={{ fontSize: "13px", fontWeight: 600, color: "#065f46", maxWidth: "120px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                title={customerUser.email}
              >
                Hi, {customerUser.name}
              </span>
              <button
                type="button"
                onClick={() => void handleCustomerLogout()}
                className="icon-btn icon-btn--logout"
                title="Log out of Customer account"
                aria-label="Log out"
                style={{ fontSize: "12px", padding: "4px 8px", width: "auto", height: "32px", borderRadius: "6px" }}
              >
                Logout
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="navbar__link navbar__link--auth"
              style={{
                fontSize: "13px",
                fontWeight: 600,
                color: "#059669",
                marginRight: "4px",
                padding: "6px 12px",
                borderRadius: "8px",
                background: "#ecfdf5",
                textDecoration: "none",
              }}
            >
              Sign In
            </Link>
          )}

          {/* Feature 7: Health Profile trigger */}
          <button
            type="button"
            className={`icon-btn icon-btn--profile ${isConfigured ? "is-configured" : ""}`}
            onClick={openProfileModal}
            aria-label={isConfigured ? "View and edit your health profile" : "Create health profile"}
            title={isConfigured && profile ? `Health Profile (${profile.goal.replace(/-/g, " ")})` : "Health Profile"}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
            {isConfigured && <span className="profile-active-dot" aria-hidden="true" />}
          </button>

          {/* Feature 14: Orders & Tracking link */}
          <Link
            to="/orders"
            className="icon-btn icon-btn--orders"
            aria-label="View and track your orders"
            title="My Orders & Tracking"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
          </Link>

          <button
            type="button"
            className="icon-btn icon-btn--search"
            onClick={onOpenSearch}
            aria-label="Search the HealthyHub menu"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
              <circle cx="11" cy="11" r="6.4" stroke="currentColor" strokeWidth="1.9" />
              <path d="m16 16 4.2 4.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            </svg>
          </button>

          <button
            type="button"
            className="icon-btn icon-btn--cart"
            onClick={openCart}
            aria-label={`Open cart, ${count} item${count === 1 ? "" : "s"}`}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
              <path
                d="M4.5 6.5h16l-1.5 11.2a2 2 0 0 1-2 1.8H8a2 2 0 0 1-2-1.8L4.5 6.5Z"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinejoin="round"
              />
              <path
                d="M9 9V6.6a3 3 0 0 1 6 0V9"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
            <span className="cart-badge" aria-hidden="true">
              {count > 99 ? "99+" : count}
            </span>
          </button>

          <button
            ref={toggleRef}
            type="button"
            className="icon-btn hamburger"
            onClick={() => setMenuOpen((v) => !v)}
            aria-expanded={menuOpen}
            aria-controls="mobile-menu"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
          >
            <span className={`hamburger__box ${menuOpen ? "is-open" : ""}`}>
              <span />
              <span />
              <span />
            </span>
          </button>
        </div>
      </div>

      <div className="mobile-menu" id="mobile-menu" hidden={!menuOpen}>
        <nav className="mobile-menu__nav container" aria-label="Mobile">
          {navLinks.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === "/"}
              className={({ isActive }) => `mobile-menu__link ${isActive ? "is-active" : ""}`}
            >
              {link.label}
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" aria-hidden="true">
                <path
                  d="m9 5 7 7-7 7"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </NavLink>
          ))}
          <NavLink
            to="/orders"
            className={({ isActive }) => `mobile-menu__link ${isActive ? "is-active" : ""}`}
            onClick={() => setMenuOpen(false)}
          >
            <span>My Orders &amp; Tracking</span>
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            </svg>
          </NavLink>
          <button
            type="button"
            className="mobile-menu__link mobile-menu__profile-btn"
            onClick={() => {
              setMenuOpen(false);
              openProfileModal();
            }}
          >
            <span>{isConfigured ? "Health Profile (Personalized)" : "Personalized Health Profile"}</span>
            <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </button>
          <button type="button" className="mobile-menu__search" onClick={onOpenSearch}>
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" aria-hidden="true">
              <circle cx="11" cy="11" r="6.4" stroke="currentColor" strokeWidth="1.9" />
              <path d="m16 16 4.2 4.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            </svg>
            Search the menu
          </button>

          {/* Customer Auth in Mobile Menu */}
          {customerUser ? (
            <div style={{ padding: "14px 0", borderTop: "1px solid #e2e8f0", marginTop: "12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <strong style={{ display: "block", fontSize: "14px", color: "#065f46" }}>{customerUser.name}</strong>
                <small style={{ color: "#64748b" }}>{customerUser.email}</small>
              </div>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  void handleCustomerLogout();
                }}
                style={{
                  padding: "8px 14px",
                  fontSize: "13px",
                  fontWeight: 600,
                  color: "#dc2626",
                  background: "#fef2f2",
                  border: "1px solid #fecaca",
                  borderRadius: "8px",
                  cursor: "pointer",
                }}
              >
                Logout
              </button>
            </div>
          ) : (
            <NavLink
              to="/login"
              className={({ isActive }) => `mobile-menu__link ${isActive ? "is-active" : ""}`}
              onClick={() => setMenuOpen(false)}
              style={{ marginTop: "12px", borderTop: "1px solid #e2e8f0", paddingTop: "14px" }}
            >
              <span>Sign In / Register</span>
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                <polyline points="10 17 15 12 10 7" />
                <line x1="15" y1="12" x2="3" y2="12" />
              </svg>
            </NavLink>
          )}
        </nav>
      </div>
    </header>
  );
}
