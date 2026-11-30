import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ShopCard } from "../components/ShopCard";
import {
  loadApprovedShops,
  loadShopCategories,
  shopMatchesCategory,
  type CustomerShop,
  type ShopCategory,
} from "../lib/customerShops";

export function ShopsPage() {
  const [params, setParams] = useSearchParams();
  const [shops, setShops] = useState<CustomerShop[]>([]);
  const [categories, setCategories] = useState<ShopCategory[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [query, setQuery] = useState("");
  const activeCategorySlug = params.get("category") || "";
  const activeCategory = categories.find((category) => category.slug === activeCategorySlug);

  useEffect(() => {
    let alive = true;
    Promise.allSettled([loadApprovedShops(), loadShopCategories()])
      .then(([shopResult, categoryResult]) => {
        if (!alive) return;
        if (shopResult.status === "fulfilled") {
          setShops(shopResult.value);
          setStatus("ready");
        } else {
          setStatus("error");
        }
        setCategories(categoryResult.status === "fulfilled" ? categoryResult.value : []);
      })
      .catch(() => {
        if (alive) setStatus("error");
      });
    return () => {
      alive = false;
    };
  }, []);

  const visible = useMemo(() => {
    const clean = query.trim().toLowerCase();
    return shops.filter((shop) => {
      const matchesCategory =
        !activeCategory || shopMatchesCategory(activeCategory.name, shop.foodCategories);
      if (!matchesCategory) return false;
      if (!clean) return true;
      return [shop.name, shop.locality, shop.address, ...shop.foodCategories]
        .filter(Boolean)
        .some((value) => value.toLowerCase().includes(clean));
    });
  }, [query, shops, activeCategory]);

  return (
    <article className="shops-page">
      <header className="menu-hero">
        <div className="container">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <ol>
              <li>
                <Link to="/">Home</Link>
              </li>
              <li aria-current="page">Shops</li>
            </ol>
          </nav>
          <span className="eyebrow">Explore Healthy Kitchens</span>
          <h1>Fresh Food From Approved HealthyHub Shops</h1>
          <p className="page__lead">
            {activeCategory
              ? `Browse approved ${activeCategory.name.toLowerCase()} shops and order directly from the kitchen preparing your meal.`
              : "Browse every approved kitchen on HealthyHub and order directly from the shop preparing your meal."}
          </p>
          {activeCategory && (
            <div className="shops-page__active-category">
              <span>{activeCategory.name}</span>
              <button type="button" onClick={() => setParams({}, { replace: true })}>
                Clear category
              </button>
            </div>
          )}
          <div className="menu-hero__search-card">
            <div className="menu-hero__search-input-wrap">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="search"
                placeholder="Search shops by name, locality or food category…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                aria-label="Search shops"
                className="menu-hero__search-input"
              />
            </div>
          </div>
        </div>
      </header>

      <div className="container shops-page__body">
        {status === "loading" && (
          <p className="shops-page__status" role="status">
            Loading approved shops…
          </p>
        )}

        {status === "error" && (
          <div className="empty-state">
            <h3>We couldn’t load the shops just now</h3>
            <p>Please refresh the page and try again.</p>
          </div>
        )}

        {status === "ready" && visible.length > 0 && (
          <>
            <div className="shops-page__heading">
              <h2>{visible.length} Approved Kitchen{visible.length === 1 ? "" : "s"}</h2>
              <p>Every shop is verified before it can accept HealthyHub orders.</p>
            </div>
            <div className="nearby-shops-grid">
              {visible.map((shop) => (
                <ShopCard key={shop.id} shop={shop} />
              ))}
            </div>
          </>
        )}

        {status === "ready" && visible.length === 0 && (
          <div className="nearby-empty-state">
            <div className="nearby-empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 9 5 3h14l2 6" />
                <path d="M3 9h18v11H3z" />
                <path d="M9 20v-6h6v6" />
              </svg>
            </div>
            <h3>{query ? `No shops match “${query}”` : "No approved shops yet"}</h3>
            <p>
              {query
                ? "Try a different shop name, locality or food category."
                : "New HealthyHub kitchens will appear here as soon as they are approved."}
            </p>
            {query && (
              <button type="button" className="btn btn--outline btn--sm" onClick={() => setQuery("")}>
                Clear Search
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
