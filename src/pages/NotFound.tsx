import { Link } from "react-router-dom";

export function NotFound() {
  return (
    <article className="page page--404">
      <div className="container page--404__inner">
        <span className="page--404__code">404</span>
        <h1>This page is not on the menu</h1>
        <p>
          The link you followed may be broken or the dish may have moved. Everything on our
          fresh menu is available to explore.
        </p>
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
