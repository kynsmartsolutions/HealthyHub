import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { categories } from "../data/categories";
import { useCustomerCatalog } from "../hooks/useCustomerCatalog";
import { formatINR } from "../lib/format";
import { productPricing } from "../lib/product";
import { useScrollLock } from "../context/ToastContext";
import { SmartImage } from "./SmartImage";

interface SearchOverlayProps {
  open: boolean;
  onClose: () => void;
}

export function SearchOverlay({ open, onClose }: SearchOverlayProps) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const { products } = useCustomerCatalog();

  useScrollLock(open);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);

    return () => {
      window.clearTimeout(t);
      document.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) setQuery("");
  }, [open]);

  const term = query.trim().toLowerCase();
  const searchTokens = useMemo(() => term.split(/\s+/).filter(Boolean), [term]);

  const productHits = useMemo(() => {
    if (searchTokens.length === 0) return [];
    return products.filter((p) => {
      const haystack = [
        p.name,
        p.description,
        p.shortDescription,
        p.categoryName,
        p.diet === "veg" ? "vegetarian veg" : "non-vegetarian non-veg chicken egg",
        ...p.ingredients,
      ]
        .join(" ")
        .toLowerCase();
      return searchTokens.every((t) => haystack.includes(t));
    });
  }, [products, searchTokens]);

  const categoryHits = useMemo(() => {
    if (searchTokens.length === 0) return [];
    return categories.filter((c) => {
      const haystack = `${c.name} ${c.description}`.toLowerCase();
      return searchTokens.every((t) => haystack.includes(t));
    });
  }, [searchTokens]);

  const go = (path: string) => {
    onClose();
    navigate(path);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      go(`/menu?q=${encodeURIComponent(query.trim())}`);
    }
  };

  const hasResults = productHits.length > 0 || categoryHits.length > 0;

  return (
    <div className={`search-root ${open ? "is-open" : ""}`} aria-hidden={!open}>
      <button type="button" className="search-backdrop" onClick={onClose} tabIndex={-1} aria-label="Close search" />

      <div
        className="search-panel"
        role="dialog"
        aria-modal="true"
        aria-label="Search HealthyHub"
      >
        <div className="container search-panel__inner">
          <form className="search-bar" onSubmit={handleSubmit} role="search">
            <span className="search-bar__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="21" height="21" fill="none">
                <circle cx="11" cy="11" r="6.4" stroke="currentColor" strokeWidth="1.9" />
                <path d="m16 16 4.2 4.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
              </svg>
            </span>
            <label className="sr-only" htmlFor="site-search">
              Search bowls, salads, meals and drinks
            </label>
            <input
              id="site-search"
              ref={inputRef}
              type="search"
              autoComplete="off"
              placeholder="Search fruits, salads, chicken, paneer, meals, drinks…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
              <button
                type="button"
                className="icon-btn search-bar__clear"
                onClick={() => setQuery("")}
                aria-label="Clear search text"
              >
                ✕
              </button>
            )}
            <button type="submit" className="btn btn--primary btn--sm search-bar__submit">
              Search
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={onClose}>
              Close
            </button>
          </form>

          <div className="search-results">
            {!term && (
              <div className="search-hint">
                <p>Start typing or select a popular healthy search:</p>
                <ul className="search-suggestions">
                  {["Fruit Bowl", "Grilled Chicken", "Paneer Salad", "Boiled Egg", "Quinoa Meal", "Cold-Pressed Juice"].map((s) => (
                    <li key={s}>
                      <button type="button" className="chip chip--clickable" onClick={() => setQuery(s)}>
                        {s}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {term && !hasResults && (
              <div className="search-empty">
                <p>
                  No dishes matched “<strong>{query.trim()}</strong>”.
                </p>
                <p className="search-empty__note">
                  Try another keyword or tap one of our fresh suggestions below:
                </p>
                <ul className="search-suggestions" style={{ marginTop: "1rem" }}>
                  {["Fruit Bowls", "Paneer", "Chicken", "Salad", "High Protein"].map((s) => (
                    <li key={s}>
                      <button type="button" className="chip chip--clickable" onClick={() => setQuery(s)}>
                        {s}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {categoryHits.length > 0 && (
              <section className="search-group" aria-label="Categories">
                <h3>Categories ({categoryHits.length})</h3>
                <ul>
                  {categoryHits.map((c) => (
                    <li key={c.slug}>
                      <button type="button" className="search-hit" onClick={() => go(`/category/${c.slug}`)}>
                        <span className="search-hit__media">
                          <SmartImage src={c.image} alt="" className="search-hit__img" />
                        </span>
                        <span className="search-hit__text">
                          <strong>{c.name}</strong>
                          <small>Category</small>
                        </span>
                        <span className="search-hit__go" aria-hidden="true">→</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {productHits.length > 0 && (
              <section className="search-group" aria-label="Products">
                <div className="search-group-header">
                  <h3>Products ({productHits.length})</h3>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => go(`/menu?q=${encodeURIComponent(query.trim())}`)}
                  >
                    View All in Menu →
                  </button>
                </div>
                <ul>
                  {productHits.slice(0, 8).map((p) => (
                    <li key={p.id}>
                      <button type="button" className="search-hit" onClick={() => go(`/product/${p.slug}`)}>
                        <span className="search-hit__media">
                          <SmartImage src={p.image} alt="" className="search-hit__img" />
                        </span>
                        <span className="search-hit__text">
                          <strong>{p.name}</strong>
                          <small>{p.categoryName} · {p.calories} kcal</small>
                        </span>
                        <span className="search-hit__price">
                          {formatINR(productPricing(p).finalPrice)}
                          {productPricing(p).hasDiscount && <s className="price-strike">{formatINR(p.price)}</s>}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
                {productHits.length > 8 && (
                  <div style={{ marginTop: "1rem", textAlign: "center" }}>
                    <button
                      type="button"
                      className="btn btn--primary btn--sm"
                      onClick={() => go(`/menu?q=${encodeURIComponent(query.trim())}`)}
                    >
                      View All {productHits.length} Dishes on Full Menu
                    </button>
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
