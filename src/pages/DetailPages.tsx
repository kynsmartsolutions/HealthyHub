import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { Link, useParams } from "react-router-dom";
import { PageShell } from "./PageShell";
import { getPage } from "../data/pages";
import { getCategory } from "../data/categories";
import type { Product } from "../data/products";
import { loadMenuProducts } from "../data/menu";
import { formatINR } from "../lib/format";
import { availabilityLabel, dietLabel, productPricing } from "../lib/product";
import { SmartImage } from "../components/SmartImage";
import { MenuProductCard } from "../components/MenuProductCard";
import { ProductDetailsModal } from "../components/ProductDetailsModal";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { NotFound } from "./NotFound";

export function StaticPage({ pageKey }: { pageKey: string }) {
  const page = getPage(pageKey);
  return (
    <PageShell
      eyebrow={page.eyebrow}
      title={page.title}
      lead={page.lead}
      badge={page.feature}
      bullets={page.bullets}
    />
  );
}

export function CategoryPage() {
  const { slug } = useParams();
  const category = getCategory(slug);
  const [selected, setSelected] = useState<Product | null>(null);
  const [liveItems, setLiveItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const closeModal = useCallback(() => setSelected(null), []);

  useEffect(() => {
    if (!category) {
      setLiveItems([]);
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    loadMenuProducts()
      .then((items) => {
        if (alive) {
          setLiveItems(items.filter((item) => item.categorySlug === category.slug));
          setLoading(false);
        }
      })
      .catch(() => {
        if (alive) {
          setLiveItems([]);
          setLoading(false);
        }
      });
    return () => {
      alive = false;
    };
  }, [category?.slug]);

  if (!category) return <NotFound />;

  const items = liveItems;
  const total = items.length;

  return (
    <article className="menu-page">
      <header className="menu-hero menu-hero--category">
        <div className="container">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <ol>
              <li>
                <Link to="/">Home</Link>
              </li>
              <li>
                <Link to="/menu">Menu</Link>
              </li>
              <li aria-current="page">{category.name}</li>
            </ol>
          </nav>

          <span className="eyebrow">Food category</span>
          <h1>{category.name}</h1>
          <p className="page__lead">{category.description}</p>

          <div className="menu-hero__chips">
            <span
              className={`chip chip--${
                category.diet === "non-veg" ? "nonveg" : "veg"
              }`}
            >
              {category.diet === "both" ? "Veg & Non-Veg" : dietLabel(category.diet)}
            </span>
            <span className="chip">
              {total} item{total === 1 ? "" : "s"}
            </span>
            {category.badge && <span className="chip chip--accent">{category.badge}</span>}
          </div>
        </div>
      </header>

      <div className="container menu-body">
        <div className="cat-intro">
          <SmartImage src={category.image} alt={category.alt} className="cat-intro__img" eager />
          <div className="cat-intro__note">
            <h2>Fresh from the kitchen</h2>
            <p>
              Every item in this category is prepared to order. Prices include taxes, and each card
              shows calories, protein and prep time.
            </p>
            <Link to="/menu" className="link-arrow">
              Browse the full menu
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true">
                <path
                  d="M5 12h13m-5-6 6 6-6 6"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </Link>
          </div>
        </div>

        <section className="menu-section" aria-labelledby="category-items-title">
          <div className="menu-section__head">
            <h2 id="category-items-title">
              {total} item{total === 1 ? "" : "s"} in {category.name}
            </h2>
            <p>Select any item for ingredients, nutrition and allergen detail.</p>
          </div>

          {loading ? (
            <div className="empty-state">
              <p>Loading live items…</p>
            </div>
          ) : items.length === 0 ? (
            <div className="empty-state">
              <p>No items are listed in this category yet.</p>
              <Link to="/menu" className="btn btn--ghost btn--sm">
                Back to the full menu
              </Link>
            </div>
          ) : (
            <ul className="menu-grid">
              {items.map((item, index) => (
                <li key={item.id} style={{ "--i": Math.min(index, 9) } as CSSProperties}>
                  <MenuProductCard product={item} onOpen={setSelected} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <p className="menu-note">
          All food items are prepared fresh to order by the kitchen that lists them. Availability is updated in real time.
        </p>
      </div>

      <ProductDetailsModal product={selected} onClose={closeModal} />
    </article>
  );
}

export function ProductPage() {
  const { slug } = useParams();
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const { add } = useCart();
  const { notify } = useToast();

  useEffect(() => {
    if (!slug) {
      setProduct(null);
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);
    loadMenuProducts()
      .then((items) => {
        if (cancelled) return;
        setProduct(items.find((item) => item.slug === slug) ?? null);
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setProduct(null);
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="container page__body">
        <p role="status">Loading product…</p>
      </div>
    );
  }

  if (!product) return <NotFound />;

  const pricing = productPricing(product);
  const soldOut = product.availability === "sold-out";

  const handleAdd = () => {
    if (soldOut) return;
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

  const nutritionSummary = [
    `${product.calories} kcal`,
    `${product.protein} g protein`,
    product.nutrition.carbs != null ? `${product.nutrition.carbs} g carbs` : null,
    product.nutrition.fat != null ? `${product.nutrition.fat} g fat` : null,
    product.nutrition.fiber != null ? `${product.nutrition.fiber} g fibre` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <PageShell
      eyebrow={product.categoryName}
      title={product.name}
      lead={product.description}
      badge={availabilityLabel(product)}
    >
      <div className="page__product">
        <div className="page__product-media">
          <SmartImage src={product.image} alt={product.alt} className="page__img" eager />
        </div>

        <div className="page__product-info">
          <div className="page__product-tags">
            <span className={`chip chip--${product.diet === "veg" ? "veg" : "nonveg"}`}>
              {product.diet === "veg" ? "Vegetarian" : "Non-Vegetarian"}
            </span>
            <span className={`chip menu-status menu-status--${product.availability}`}>
              {availabilityLabel(product)}
            </span>
            {product.popular && <span className="chip chip--accent">Popular</span>}
          </div>

          <p className="page__product-price">
            {formatINR(pricing.finalPrice)}
            {pricing.hasDiscount && <s className="price-strike">{formatINR(pricing.originalPrice)}</s>}
            {pricing.hasDiscount && <span className="price-save-badge">{pricing.discountPercent}% off</span>}
          </p>
          <p className="page__product-note">Inclusive of all taxes.</p>

          <ul className="product-card__facts page__product-facts">
            <li>
              <strong>{product.servingSize}</strong>
              <span>serving</span>
            </li>
            <li>
              <strong>{product.calories}</strong>
              <span>calories</span>
            </li>
            <li>
              <strong>{product.protein}g</strong>
              <span>protein</span>
            </li>
            <li>
              <strong>{product.prepTime}</strong>
              <span>prep time</span>
            </li>
          </ul>

          <p className="page__product-meta">
            <strong>Ingredients:</strong> {product.ingredients.join(", ")}
          </p>
          <p className="page__product-meta">
            <strong>Allergens:</strong>{" "}
            {product.allergens.length > 0 ? product.allergens.join(", ") : "None declared"}
          </p>
          <p className="page__product-meta">
            <strong>Nutrition:</strong> {nutritionSummary}
          </p>

          <div className="page__product-actions">
            <button
              type="button"
              className="btn btn--primary"
              onClick={handleAdd}
              disabled={soldOut}
            >
              {soldOut ? "Currently sold out" : "Add to Cart"}
            </button>
            <Link to="/menu" className="btn btn--ghost">
              Back to the menu
            </Link>
          </div>

          <p className="page__product-disclaimer">
            Menu photography represents genuine kitchen presentation. Nutrition figures are calculated based on standard portion weights; slight variations may occur as each bowl is made fresh by hand.
          </p>
        </div>
      </div>
    </PageShell>
  );
}
