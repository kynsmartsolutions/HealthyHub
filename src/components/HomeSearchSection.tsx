import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { Product } from "../data/products";
import { categories } from "../data/categories";
import { useCustomerCatalog } from "../hooks/useCustomerCatalog";
import { formatINR } from "../lib/format";
import { productPricing } from "../lib/product";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { SmartImage } from "./SmartImage";
import { NutritionBadge } from "./NutritionBadge";
import { ProductDetailsModal } from "./ProductDetailsModal";

export function HomeSearchSection() {
  const [query, setQuery] = useState("");
  const [selectedCat, setSelectedCat] = useState("all");
  const [dietFilter, setDietFilter] = useState<"all" | "veg" | "non-veg">("all");
  const [quickCategory, setQuickCategory] = useState<"all" | "veg" | "non-veg" | "fruit-bowls" | "healthy-meals" | "special-bowls">("all");
  const [sortBy, setSortBy] = useState("recommended");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const { add, lastAddedId } = useCart();
  const { notify } = useToast();
  const { products, loading: catalogueLoading } = useCustomerCatalog();

  const searchTokens = useMemo(
    () => query.trim().toLowerCase().split(/\s+/).filter(Boolean),
    [query],
  );

  const filteredProducts = useMemo(() => {
    const list = products.filter((p) => {
      const searchable = [
        p.name,
        p.categoryName,
        p.category,
        p.shortDescription,
        p.description,
        p.diet === "veg" ? "vegetarian veg pure-veg" : "non-vegetarian non-veg chicken egg meat",
        ...p.ingredients,
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        searchTokens.length === 0 || searchTokens.every((token) => searchable.includes(token));

      const matchesCat = selectedCat === "all" || p.categorySlug === selectedCat;
      const matchesDiet = dietFilter === "all" || p.diet === dietFilter;

      const matchesQuick = (() => {
        if (quickCategory === "all") return true;
        if (quickCategory === "veg") return p.diet === "veg";
        if (quickCategory === "non-veg") return p.diet === "non-veg";
        if (quickCategory === "fruit-bowls") return p.categorySlug.includes("fruit") || p.name.toLowerCase().includes("fruit");
        if (quickCategory === "healthy-meals") return p.categorySlug === "healthy-meals";
        if (quickCategory === "special-bowls") return Boolean(p.featured) || Boolean(p.popular) || Boolean(p.customizable) || p.categorySlug === "custom-fruit-bowls";
        return true;
      })();

      return matchesSearch && matchesCat && matchesDiet && matchesQuick;
    });

    if (sortBy === "price-ascending") return list.sort((a, b) => productPricing(a).finalPrice - productPricing(b).finalPrice);
    if (sortBy === "price-descending") return list.sort((a, b) => productPricing(b).finalPrice - productPricing(a).finalPrice);
    if (sortBy === "calories-ascending") return list.sort((a, b) => a.calories - b.calories);
    if (sortBy === "protein-descending") return list.sort((a, b) => b.protein - a.protein);
    return list;
  }, [products, searchTokens, selectedCat, dietFilter, quickCategory, sortBy]);

  const handleAddToCart = (product: Product) => {
    if (product.availability === "sold-out") return;
    add({
      id: product.id,
      slug: product.slug,
      name: product.name,
      price: productPricing(product).finalPrice,
      image: product.image,
      alt: product.alt,
      shopId: product.shopId,
      shopName: product.shopName,
      productId: product.shopId ? product.id : undefined,
      diet: product.diet,
    });
    notify(`${product.name} added to your cart`);
  };

  const clearAllFilters = () => {
    setQuery("");
    setSelectedCat("all");
    setDietFilter("all");
    setQuickCategory("all");
    setSortBy("recommended");
  };

  const hasActiveFilters =
    query.trim() !== "" || selectedCat !== "all" || dietFilter !== "all" || quickCategory !== "all" || sortBy !== "recommended";

  return (
    <section className="home-search-section" id="menu-search" aria-labelledby="home-search-heading">
      <div className="container">
        {/* Section Header */}
        <div className="home-search-header">
          <span className="eyebrow">Explore Fresh Dishes</span>
          <h2 id="home-search-heading">Find Your Favourite Healthy Bowl or Meal</h2>
          <p className="home-search-subhead">
            Browse our fresh kitchen offerings. Search by fruit, chicken, salad ingredients, or healthy nutritional goals.
          </p>
        </div>

        {/* FruitPlaza-Inspired Main Search Card */}
        <div className="home-search-card">
          <div className="home-search-input-wrap">
            <svg
              className="home-search-icon"
              viewBox="0 0 24 24"
              width="22"
              height="22"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
              <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            <input
              id="homepage-main-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search fresh fruit bowls, salads, grilled chicken, paneer, juices, eggs…"
              aria-label="Search dishes, fruits, salads, chicken, and ingredients"
            />
            {query && (
              <button
                type="button"
                className="home-search-clear"
                onClick={() => setQuery("")}
                aria-label="Clear search input"
              >
                ✕
              </button>
            )}
          </div>

          {/* Quick Search Chips */}
          <div className="home-search-suggestions" aria-label="Popular search shortcuts">
            <span className="home-search-suggestions-label">Popular searches:</span>
            {[
              { label: "Fruit Bowls", val: "Fruit Bowl" },
              { label: "Paneer Salad", val: "Paneer" },
              { label: "Grilled Chicken", val: "Chicken" },
              { label: "High Protein", val: "Protein" },
              { label: "Quinoa Meals", val: "Quinoa" },
              { label: "Fresh Juices", val: "Juice" },
            ].map((chip) => (
              <button
                key={chip.label}
                type="button"
                className={`home-search-chip ${query.toLowerCase() === chip.val.toLowerCase() ? "is-active" : ""}`}
                onClick={() => setQuery(chip.val)}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        {/* Quick Food Categories & Dietary Tabs (Requirement 3) */}
        <div className="home-quick-filter-tabs" role="tablist" aria-label="Food category dietary and bowl filters">
          {[
            { id: "all", label: "All", icon: "🥗" },
            { id: "veg", label: "Veg", icon: "🟢", isDiet: "veg" },
            { id: "non-veg", label: "Non-Veg", icon: "🔴", isDiet: "non-veg" },
            { id: "fruit-bowls", label: "Fruit Bowls", icon: "🍎" },
            { id: "healthy-meals", label: "Healthy Meals", icon: "🍱" },
            { id: "special-bowls", label: "Special Bowls", icon: "⭐" },
          ].map((tab) => {
            const isSelected = quickCategory === tab.id;
            const count = products.filter((p) => {
              if (tab.id === "all") return true;
              if (tab.id === "veg") return p.diet === "veg";
              if (tab.id === "non-veg") return p.diet === "non-veg";
              if (tab.id === "fruit-bowls") return p.categorySlug.includes("fruit") || p.name.toLowerCase().includes("fruit");
              if (tab.id === "healthy-meals") return p.categorySlug === "healthy-meals";
              if (tab.id === "special-bowls") return Boolean(p.featured) || Boolean(p.popular) || Boolean(p.customizable) || p.categorySlug === "custom-fruit-bowls";
              return true;
            }).length;

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                className={`quick-cat-btn ${isSelected ? "is-active" : ""} ${tab.isDiet ? `quick-cat-btn--${tab.isDiet}` : ""}`}
                onClick={() => {
                  setQuickCategory(tab.id as typeof quickCategory);
                  if (tab.id === "veg") setDietFilter("veg");
                  else if (tab.id === "non-veg") setDietFilter("non-veg");
                  else if (tab.id === "all") setDietFilter("all");
                }}
              >
                <span className="quick-cat-icon" aria-hidden="true">{tab.icon}</span>
                <span className="quick-cat-label">{tab.label}</span>
                <span className="quick-cat-count">({count})</span>
              </button>
            );
          })}
        </div>

        {/* Filters and Controls Bar */}
        <div className="home-search-controls">
          {/* Category Tabs */}
          <div className="home-search-cat-tabs" role="tablist" aria-label="Categories">
            <button
              type="button"
              role="tab"
              aria-selected={selectedCat === "all"}
              className={`home-search-tab ${selectedCat === "all" ? "is-active" : ""}`}
              onClick={() => setSelectedCat("all")}
            >
              All Dishes ({products.length})
            </button>
            {categories.map((cat) => (
              <button
                key={cat.slug}
                type="button"
                role="tab"
                aria-selected={selectedCat === cat.slug}
                className={`home-search-tab ${selectedCat === cat.slug ? "is-active" : ""}`}
                onClick={() => setSelectedCat(cat.slug)}
              >
                {cat.name}
              </button>
            ))}
          </div>

          {/* Secondary Filters (Sort) */}
          <div className="home-search-subcontrols">
            <div className="home-search-sort">
              <label htmlFor="home-sort-select">Sort by:</label>
              <select
                id="home-sort-select"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="recommended">Recommended</option>
                <option value="price-ascending">Price: Low to High</option>
                <option value="price-descending">Price: High to Low</option>
                <option value="calories-ascending">Calories: Lowest First</option>
                <option value="protein-descending">Protein: Highest First</option>
              </select>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                className="btn btn--ghost btn--xs home-search-reset-btn"
                onClick={clearAllFilters}
              >
                Reset All Filters
              </button>
            )}
          </div>
        </div>

        {/* Status / Results Count */}
        <div className="home-search-status" role="status" aria-live="polite">
          <span>
            {catalogueLoading ? (
              "Loading live dishes…"
            ) : (
              <>
                Showing <strong>{filteredProducts.length}</strong> {filteredProducts.length === 1 ? "dish" : "dishes"}
                {query.trim() ? ` matching "${query}"` : ""}
                {selectedCat !== "all"
                  ? ` in ${categories.find((c) => c.slug === selectedCat)?.name || ""}`
                  : ""}
              </>
            )}
          </span>
          {query.trim() && (
            <button
              type="button"
              className="home-search-clear-link"
              onClick={() => setQuery("")}
            >
              Clear search query
            </button>
          )}
        </div>

        {/* Live Matching Products Grid */}
        {filteredProducts.length > 0 ? (
          <div className="home-search-grid">
            {filteredProducts.map((product) => {
              const isVeg = product.diet === "veg";
              const justAdded = lastAddedId === product.id;
              const soldOut = product.availability === "sold-out";

              return (
                <article
                  key={product.id}
                  className={`home-search-card-item ${soldOut ? "is-sold-out" : ""}`}
                >
                  <div className="home-search-item-media">
                    <SmartImage
                      src={product.image}
                      alt={product.alt}
                      className="home-search-item-img"
                    />
                    <span className={`chip chip--${isVeg ? "veg" : "nonveg"} home-search-item-diet`}>
                      <span
                        className={`diet-badge-indicator diet-badge-indicator--${isVeg ? "veg" : "nonveg"}`}
                        aria-hidden="true"
                      />
                      {isVeg ? "Veg" : "Non-Veg"}
                    </span>
                    {product.popular && (
                      <span className="home-search-item-badge">Popular</span>
                    )}
                  </div>

                  <div className="home-search-item-body">
                    <span className="home-search-item-cat">{product.categoryName}</span>
                    <h3 className="home-search-item-title">
                      <button type="button" onClick={() => setSelectedProduct(product)}>
                        {product.name}
                      </button>
                    </h3>
                    <p className="home-search-item-desc">{product.shortDescription}</p>

                    {/* Macro Nutrition Badge */}
                    <NutritionBadge product={product} compact />

                    <div className="home-search-item-foot">
                      <div className="home-search-item-price">
                        <strong>{formatINR(productPricing(product).finalPrice)}</strong>
                        {productPricing(product).hasDiscount && <s className="price-strike">{formatINR(product.price)}</s>}
                        {productPricing(product).hasDiscount && <span className="price-save-badge">{productPricing(product).discountPercent}% off</span>}
                        <small>incl. taxes</small>
                      </div>

                      <div className="home-search-item-actions">
                        <button
                          type="button"
                          className="btn btn--ghost btn--xs"
                          onClick={() => setSelectedProduct(product)}
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          className={`btn btn--primary btn--xs ${justAdded ? "is-added" : ""}`}
                          onClick={() => handleAddToCart(product)}
                          disabled={soldOut}
                        >
                          {justAdded ? "Added ✓" : soldOut ? "Sold Out" : "+ Add"}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          /* FruitPlaza-Inspired Empty Search State */
          <div className="home-search-empty" role="alert">
            <span className="home-search-empty-icon" aria-hidden="true">
              🥗
            </span>
            <h3>{products.length === 0 ? "No live dishes are listed yet" : "No dishes found matching your search"}</h3>
            <p>
              {products.length === 0 ? (
                "Approved shops will appear here as soon as they publish products."
              ) : (
                <>
                  We couldn't find any dishes matching <strong>&ldquo;{query}&rdquo;</strong>
                  {selectedCat !== "all"
                    ? ` in ${categories.find((c) => c.slug === selectedCat)?.name}`
                    : ""}.
                  Try searching for ingredients like <em>mango</em>, <em>chicken</em>, <em>paneer</em>, <em>papaya</em>, or <em>chia seeds</em>.
                </>
              )}
            </p>
            <div className="home-search-empty-actions">
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={clearAllFilters}
              >
                Reset All Filters
              </button>
              {selectedCat !== "all" && (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => setSelectedCat("all")}
                >
                  Search Across All Categories
                </button>
              )}
            </div>
          </div>
        )}

        {/* View Full Menu Footer Link */}
        <div className="home-search-bottom-cta">
          <Link to="/menu" className="btn btn--primary">
            View Complete Interactive Menu ({products.length} items) →
          </Link>
        </div>
      </div>

      {/* Product Details Modal */}
      <ProductDetailsModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </section>
  );
}
