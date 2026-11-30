import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Link, useParams } from "react-router-dom";
import { MenuProductCard } from "../components/MenuProductCard";
import { ProductDetailsModal } from "../components/ProductDetailsModal";
import { SmartImage } from "../components/SmartImage";
import {
  loadApprovedShopBySlug,
  loadShopProducts,
  type CustomerShop,
} from "../lib/customerShops";
import type { Product } from "../data/products";

type Status = "loading" | "ready" | "not-found" | "error";

export function ShopDetailPage() {
  const { slug = "" } = useParams();
  const [shop, setShop] = useState<CustomerShop | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [selected, setSelected] = useState<Product | null>(null);

  useEffect(() => {
    let alive = true;
    setStatus("loading");
    setShop(null);
    setProducts([]);

    loadApprovedShopBySlug(slug)
      .then(async (found) => {
        if (!alive) return;
        if (!found) {
          setStatus("not-found");
          return;
        }
        setShop(found);
        const items = await loadShopProducts(found);
        if (!alive) return;
        setProducts(items);
        setStatus("ready");
      })
      .catch(() => {
        if (alive) setStatus("error");
      });

    return () => {
      alive = false;
    };
  }, [slug]);

  const closeModal = useCallback(() => setSelected(null), []);

  if (status === "loading") {
    return (
      <article className="shops-page">
        <div className="container shops-page__body">
          <div className="shop-detail-loading" role="status">
            <div className="shop-detail-loading__banner" />
            <span>Loading kitchen details…</span>
          </div>
        </div>
      </article>
    );
  }

  if (status === "not-found" || status === "error") {
    return (
      <article className="shops-page">
        <div className="container shops-page__body">
          <div className="nearby-empty-state">
            <h2>{status === "not-found" ? "Shop not available" : "Could not load this shop"}</h2>
            <p>
              {status === "not-found"
                ? "This kitchen may be pending approval or no longer available."
                : "Please try again in a moment."}
            </p>
            <div className="nearby-empty-suggestions">
              <Link to="/shops" className="btn btn--primary btn--sm">
                Browse All Shops
              </Link>
              <Link to="/menu" className="btn btn--outline btn--sm">
                Explore Menu
              </Link>
            </div>
          </div>
        </div>
      </article>
    );
  }

  if (!shop) return null;

  return (
    <article className="shops-page">
      <header className="shop-detail-hero">
        <div className="container">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <ol>
              <li>
                <Link to="/">Home</Link>
              </li>
              <li>
                <Link to="/shops">Shops</Link>
              </li>
              <li aria-current="page">{shop.name}</li>
            </ol>
          </nav>

          <div className="shop-detail-hero__card">
            <div className="shop-detail-hero__cover">
              <SmartImage src={shop.image} alt={`${shop.name} kitchen`} className="shop-detail-hero__cover-img" eager />
              <span className={`shop-detail-hero__status ${shop.isOpen ? "is-open" : "is-closed"}`}>
                {shop.isOpen ? "Open now" : "Closed"}
              </span>
            </div>
            <div className="shop-detail-hero__body">
              <div className="shop-detail-hero__identity">
                {shop.logoUrl ? (
                  <SmartImage src={shop.logoUrl} alt={`${shop.name} logo`} className="shop-detail-hero__logo" />
                ) : (
                  <span className="shop-detail-hero__logo shop-detail-hero__logo--initial" aria-hidden="true">
                    {shop.name.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div>
                  <span className="eyebrow">
                    {`${shop.locality || "Local"} kitchen`}
                  </span>
                  <h1>{shop.name}</h1>
                  <p className="shop-detail-hero__description">
                    {shop.description || `Fresh healthy food prepared by ${shop.ownerName || shop.name}.`}
                  </p>
                </div>
              </div>

              <div className="shop-detail-hero__meta">
                <span className="shop-detail-meta-chip">
                  <strong>★ {shop.rating != null ? shop.rating.toFixed(1) : "New"}</strong>
                  rating
                </span>
                <span className="shop-detail-meta-chip">
                  <strong>{shop.readyTime}</strong>
                  ready
                </span>
                <span className="shop-detail-meta-chip">
                  <strong>{shop.estimatedPrepTimeMinutes} min</strong>
                  prep time
                </span>
                <span className="shop-detail-meta-chip">
                  <strong>{products.length}</strong>
                  dishes
                </span>
              </div>

              <div className="shop-detail-hero__footer">
                <p>
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z" />
                    <circle cx="12" cy="10" r="3" />
                  </svg>
                  {shop.address || shop.locality}
                </p>
                <p>🕒 {shop.openingHours}</p>
                {shop.phone && <a href={`tel:${shop.phone}`}>Call kitchen</a>}
              </div>

              <div className="nearby-shop-categories">
                {shop.foodCategories.length > 0 ? (
                  shop.foodCategories.map((category) => (
                    <span key={category} className="nearby-category-pill">
                      {category}
                    </span>
                  ))
                ) : (
                  <span className="nearby-category-pill">Healthy Kitchen</span>
                )}
              </div>

              {!shop.isOpen && (
                <p className="shop-detail-hero__notice">
                  This kitchen is not accepting new orders right now. You can still browse its menu.
                </p>
              )}
            </div>
          </div>
        </div>
      </header>

      <div className="container shops-page__body">
        <section aria-labelledby="shop-menu-title">
          <div className="shops-page__heading">
            <h2 id="shop-menu-title">Dishes from {shop.name}</h2>
            <p>Add dishes to your cart and checkout securely through HealthyHub.</p>
          </div>

          {products.length > 0 ? (
            <ul className="menu-grid">
              {products.map((product, index) => (
                <li key={product.id} style={{ "--i": Math.min(index, 9) } as CSSProperties}>
                  <MenuProductCard product={product} onOpen={setSelected} />
                </li>
              ))}
            </ul>
          ) : (
            <div className="nearby-empty-state">
              <h3>This kitchen has not published dishes yet</h3>
              <p>
                {shop.name} is approved but has no live menu items right now. Explore the full
                HealthyHub menu while you wait.
              </p>
              <Link to="/menu" className="btn btn--primary btn--sm">
                Explore Full Menu
              </Link>
            </div>
          )}
        </section>
      </div>

      <ProductDetailsModal product={selected} onClose={closeModal} />
    </article>
  );
}
