import { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";

/**
 * Resets scroll on navigation, or honours a `#hash` target when present.
 */
export function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    if (hash) {
      const id = hash.replace("#", "");
      const run = () => {
        const el = document.getElementById(id);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "start" });
          return true;
        }
        return false;
      };
      const t = window.setTimeout(() => {
        if (!run()) window.scrollTo({ top: 0 });
      }, 80);
      return () => window.clearTimeout(t);
    }
    window.scrollTo({ top: 0, left: 0 });
  }, [pathname, hash]);

  return null;
}

/**
 * Route change announcer for screen readers.
 */
export function RouteAnnouncer() {
  const { pathname } = useLocation();
  return (
    <span className="sr-only" role="status" aria-live="polite">
      {pathname === "/" ? "Home page" : `Navigated to ${pathname}`}
    </span>
  );
}

export function BackHome({ label = "Back to homepage" }: { label?: string }) {
  const { pathname } = useLocation();
  if (pathname === "/") return null;
  return (
    <Link to="/" className="link-arrow breadcrumb-back">
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true">
        <path d="M19 12H6m5 6-6-6 6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {label}
    </Link>
  );
}
