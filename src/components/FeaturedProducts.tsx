import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { Product } from "../data/products";
import { useCustomerCatalog } from "../hooks/useCustomerCatalog";
import { formatINR } from "../lib/format";
import { productPricing } from "../lib/product";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { SectionHeading } from "./SectionHeading";
import { SmartImage } from "./SmartImage";

type Filter = "all" | "veg" | "non-veg";

const filters: { id: Filter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "veg", label: "Vegetarian" },
  { id: "non-veg", label: "Non-Vegetarian" },
];

function ProductCard({ product }: { product: Product }) {
  const { add, lastAddedId } = useCart();
  const { notify } = useToast();
  const navigate = useNavigate();
  const justAdded = lastAddedId === product.id;
  const pricing = productPricing(product);

  const handleAdd = () => {
    add({
      id: product.id,
      slug: product.slug,
      name: product.name,
      price: pricing.finalPrice,
      image: product.image,
      alt: product.alt,
      shopId: product.shopId,
      shopName: product.shopName,
      productId: product.shopId ? product.id : undefined,
      diet: product.diet,
    });
    notify(`${product.name} added to your cart`);
  };

  const handleCardClick = () => {
    navigate(`/product/${product.slug}`);
  };

  return (
    <article className="product-card card-clickable reveal" onClick={handleCardClick}>
      <div className="product-card__media">
        <SmartImage src={product.image} alt={product.alt} className="product-card__img" />
        <span className={`chip chip--${product.diet === "veg" ? "veg" : "nonveg"} product-card__diet`}>
          {product.diet === "veg" ? "Veg" : "Non-Veg"}
        </span>
        {product.popular && <span className="product-card__flag">Popular</span>}
      </div>

      <div className="product-card__body">
        <span className="product-card__category">{product.categoryName}</span>
        <h3 className="product-card__name">{product.name}</h3>
        <p className="product-card__desc">{product.description}</p>

        <ul className="product-card__facts">
          <li>
            <strong>{product.calories}</strong>
            <span>kcal</span>
          </li>
          <li>
            <strong>{product.protein}g</strong>
            <span>protein</span>
          </li>
          <li>
            <strong>{product.prepTime}</strong>
            <span>prep</span>
          </li>
        </ul>

        <div className="product-card__foot">
          <div className="product-card__price">
            <span className="product-card__price-value">{formatINR(pricing.finalPrice)}</span>
            {pricing.hasDiscount && <s className="price-strike">{formatINR(pricing.originalPrice)}</s>}
            {pricing.hasDiscount && <span className="price-save-badge">{pricing.discountPercent}% off</span>}
            <span className="product-card__price-note">incl. of taxes</span>
          </div>
          <div className="product-card__actions">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={(event) => {
                event.stopPropagation();
                navigate(`/product/${product.slug}`);
              }}
            >
              View Details
            </button>
            <button
              type="button"
              className={`btn btn--primary btn--sm ${justAdded ? "is-added" : ""}`}
              onClick={(event) => {
                event.stopPropagation();
                handleAdd();
              }}
            >
              {justAdded ? (
                <>
                  <svg viewBox="0 0 20 20" width="15" height="15" fill="none" aria-hidden="true">
                    <path
                      d="m4.5 10.5 3.5 3.5 7.5-8"
                      stroke="currentColor"
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                  Added
                </>
              ) : (
                <>
                  <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true">
                    <path d="M12 6v12M6 12h12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
                  </svg>
                  Add to Cart
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

const INITIAL_VISIBLE_COUNT = 6;

export function FeaturedProducts() {
  const [filter, setFilter] = useState<Filter>("all");
  const [showAll, setShowAll] = useState(false);
  const { products: catalogue, loading } = useCustomerCatalog();

  const featured = useMemo(() => {
    const marked = catalogue.filter((product) => product.featured);
    return marked.length > 0 ? marked : catalogue.slice(0, INITIAL_VISIBLE_COUNT);
  }, [catalogue]);

  const filtered = filter === "all" ? featured : featured.filter((p) => p.diet === filter);
  const visible = showAll ? filtered : filtered.slice(0, INITIAL_VISIBLE_COUNT);
  const hasMore = filtered.length > INITIAL_VISIBLE_COUNT;

  const handleFilter = (nextFilter: Filter) => {
    setFilter(nextFilter);
    setShowAll(false);
  };

  return (
    <section className="section section--cream" id="featured" aria-labelledby="featured-title">
      <div className="container">
        <SectionHeading
          eyebrow="Featured today"
          title="Popular picks from the HealthyHub kitchen"
          description="Fresh favourites from verified HealthyHub shops with calories and macros clearly displayed."
          action={
            <div className="filter-pills" role="group" aria-label="Filter products by diet">
              {filters.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`filter-pill ${filter === f.id ? "is-active" : ""}`}
                  onClick={() => handleFilter(f.id)}
                  aria-pressed={filter === f.id}
                >
                  {f.label}
                </button>
              ))}
            </div>
          }
        />
        <h2 id="featured-title" className="sr-only">
          Featured products
        </h2>

        {loading ? (
          <div className="empty-state">
            <p>Loading live products…</p>
          </div>
        ) : visible.length === 0 ? (
          <div className="empty-state">
            <p>{catalogue.length === 0 ? "No products are listed by approved shops yet." : "No products match this filter yet."}</p>
            {catalogue.length > 0 && (
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => handleFilter("all")}>
                Show all products
              </button>
            )}
          </div>
        ) : (
          <ul className="product-grid">
            {visible.map((p) => (
              <li key={p.id}>
                <ProductCard product={p} />
              </li>
            ))}
          </ul>
        )}

        {hasMore && !showAll && (
          <div className="section-footnote reveal">
            <button type="button" className="btn btn--primary" onClick={() => setShowAll(true)}>
              View All Products
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true">
                <path
                  d="M5 12h13m-5-6 6 6-6 6"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          </div>
        )}

        <p className="section-footnote reveal">
          Handcrafted fresh to order with whole natural ingredients. All prices inclusive of taxes.{" "}
          <Link to="/menu" className="link-arrow">
            Browse all {catalogue.length} menu items
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true">
              <path d="M5 12h13m-5-6 6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
        </p>
      </div>
    </section>
  );
}
