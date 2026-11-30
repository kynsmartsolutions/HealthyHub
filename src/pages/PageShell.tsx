import type { ReactNode } from "react";
import { Link } from "react-router-dom";

interface PageShellProps {
  eyebrow: string;
  title: string;
  lead: string;
  badge: string;
  bullets?: string[];
  children?: ReactNode;
}

export function PageShell({ eyebrow, title, lead, badge, bullets, children }: PageShellProps) {
  return (
    <article className="page">
      <header className="page__hero">
        <div className="container">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <ol>
              <li>
                <Link to="/">Home</Link>
              </li>
              <li aria-current="page">{title}</li>
            </ol>
          </nav>

          <span className="eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          <p className="page__lead">{lead}</p>
          <span className="chip page__badge">{badge}</span>
        </div>
      </header>

      <div className="container page__body">
        {bullets && bullets.length > 0 && (
          <section className="page__panel" aria-labelledby="standards-title">
            <h2 id="standards-title">HealthyHub Standards &amp; Commitments</h2>
            <ul className="tick-list tick-list--panel">
              {bullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </section>
        )}

        {children}

        <div className="page__cta">
          <Link to="/" className="btn btn--primary">
            Back to homepage
          </Link>
          <Link to="/menu" className="btn btn--ghost">
            Explore the full menu
          </Link>
        </div>
      </div>
    </article>
  );
}
