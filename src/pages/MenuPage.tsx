import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { categories, type Category } from "../data/categories";
import { loadMenuProducts } from "../data/menu";
import type { Product } from "../data/products";
import { productPricing } from "../lib/product";
import { CategoryNav } from "../components/CategoryNav";
import { MenuProductCard } from "../components/MenuProductCard";
import { ProductDetailsModal } from "../components/ProductDetailsModal";
import { SmartImage } from "../components/SmartImage";
import { PersonalizedRecommendations } from "../components/PersonalizedRecommendations";
import { SaladsSection } from "../components/SaladsSection";

type Status = "loading" | "ready" | "error";

const skeletons = Array.from({ length: 8 });

function DietPill({ diet }: { diet: Category["diet"] }) {
  if (diet === "both") return <span className="chip">Veg &amp; Non-Veg</span>;
  if (diet === "veg") {
    return (
      <span className="chip chip--veg">
        <span className="diet-badge-indicator diet-badge-indicator--veg" aria-hidden="true" />
        Veg
      </span>
    );
  }
  return (
    <span className="chip chip--nonveg">
      <span className="diet-badge-indicator diet-badge-indicator--nonveg" aria-hidden="true" />
      Non-Veg
    </span>
  );
}

export function MenuPage() {
  const [params, setParams] = useSearchParams();
  const [catalogue, setCatalogue] = useState<Product[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [reloadKey, setReloadKey] = useState(0);
  const [selected, setSelected] = useState<Product | null>(null);

  const urlQ = params.get("q") || params.get("search") || "";
  const [query, setQuery] = useState(urlQ);
  const [diet, setDiet] = useState<"all" | Product["diet"]>("all");
  const [activeFilterTab, setActiveFilterTab] = useState<"all" | "veg" | "non-veg" | "fruit-bowls" | "healthy-meals" | "special-bowls">("all");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState("recommended");
  const sectionRef = useRef<HTMLElement>(null);
  const categoriesRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const qFromUrl = params.get("q") || params.get("search");
    if (qFromUrl !== null && qFromUrl !== query) {
      setQuery(qFromUrl);
    }
  }, [params]);

  const requested = params.get("category") ?? "all";
  const active = categories.some((category) => category.slug === requested) ? requested : "all";
  const activeCategory = categories.find((category) => category.slug === active);

  const liveCounts = useMemo(
    () => Object.fromEntries(categories.map((category) => [category.slug, catalogue.filter((product) => product.categorySlug === category.slug).length])),
    [catalogue],
  );
  const liveTotal = catalogue.length;

  useEffect(() => {
    let alive = true;
    setStatus("loading");
    loadMenuProducts()
      .then((items) => {
        if (!alive) return;
        setCatalogue(items);
        setStatus("ready");
      })
      .catch(() => {
        if (alive) setStatus("error");
      });
    return () => {
      alive = false;
    };
  }, [reloadKey]);

  const selectCategory = useCallback(
    (slug: string, scroll = true) => {
      setParams(slug === "all" ? {} : { category: slug }, { replace: true });
      if (scroll) {
        const node = sectionRef.current;
        if (node) {
          const top = node.getBoundingClientRect().top + window.scrollY - 130;
          window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
        }
      }
    },
    [setParams],
  );

  const closeModal = useCallback(() => setSelected(null), []);

  const priceError = useMemo(() => {
    const minimum = minPrice === "" ? null : Number(minPrice);
    const maximum = maxPrice === "" ? null : Number(maxPrice);
    if (
      (minimum !== null && (!Number.isFinite(minimum) || minimum < 0)) ||
      (maximum !== null && (!Number.isFinite(maximum) || maximum < 0))
    ) {
      return "Enter valid prices of ₹0 or more.";
    }
    if (minimum !== null && maximum !== null && minimum > maximum) {
      return "Minimum price must not exceed maximum price.";
    }
    return "";
  }, [minPrice, maxPrice]);

  const searchTokens = useMemo(() => query.trim().toLowerCase().split(/\s+/).filter(Boolean), [query]);

  const visible = useMemo(() => {
    const minimum = minPrice === "" ? null : Number(minPrice);
    const maximum = maxPrice === "" ? null : Number(maxPrice);
    const matches = catalogue.filter((product) => {
      const searchable = [
        product.name,
        product.category,
        product.categoryName,
        product.shortDescription,
        product.description,
        product.diet === "veg" ? "vegetarian veg pure-veg" : "non-vegetarian non-veg chicken egg meat",
        ...product.ingredients,
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        searchTokens.length === 0 || searchTokens.every((token) => searchable.includes(token));

      const matchesQuickTab = (() => {
        if (activeFilterTab === "all") return true;
        if (activeFilterTab === "veg") return product.diet === "veg";
        if (activeFilterTab === "non-veg") return product.diet === "non-veg";
        if (activeFilterTab === "fruit-bowls") {
          return (
            product.categorySlug === "fresh-fruit-bowls" ||
            product.categorySlug === "custom-fruit-bowls" ||
            product.categoryName.toLowerCase().includes("fruit") ||
            product.name.toLowerCase().includes("fruit")
          );
        }
        if (activeFilterTab === "healthy-meals") {
          return product.categorySlug === "healthy-meals";
        }
        if (activeFilterTab === "special-bowls") {
          return (
            Boolean(product.featured) ||
            Boolean(product.popular) ||
            Boolean(product.customizable) ||
            product.categorySlug === "custom-fruit-bowls"
          );
        }
        return true;
      })();

      return (
        matchesQuickTab &&
        (active === "all" || product.categorySlug === active) &&
        (diet === "all" || product.diet === diet) &&
        matchesSearch &&
        !priceError &&
        (minimum === null || productPricing(product).finalPrice >= minimum) &&
        (maximum === null || productPricing(product).finalPrice <= maximum)
      );
    });

    if (sort === "price-ascending") return matches.sort((a, b) => productPricing(a).finalPrice - productPricing(b).finalPrice);
    if (sort === "price-descending") return matches.sort((a, b) => productPricing(b).finalPrice - productPricing(a).finalPrice);
    if (sort === "calories-ascending") return matches.sort((a, b) => a.calories - b.calories);
    if (sort === "protein-descending") return matches.sort((a, b) => b.protein - a.protein);
    if (sort === "name-ascending") return matches.sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "name-descending") return matches.sort((a, b) => b.name.localeCompare(a.name));
    return matches;
  }, [catalogue, active, diet, activeFilterTab, searchTokens, minPrice, maxPrice, priceError, sort]);

  const hasActiveFilters =
    activeFilterTab !== "all" ||
    active !== "all" ||
    query.trim() !== "" ||
    diet !== "all" ||
    minPrice !== "" ||
    maxPrice !== "" ||
    sort !== "recommended";

  const clearFilters = () => {
    setActiveFilterTab("all");
    setQuery("");
    setDiet("all");
    setMinPrice("");
    setMaxPrice("");
    setSort("recommended");
    selectCategory("all", false);
  };

  return (
    <article className="menu-page">
      <header className="menu-hero">
        <div className="container">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <ol>
              <li>
                <Link to="/">Home</Link>
              </li>
              <li aria-current="page">Menu</li>
            </ol>
          </nav>

          <span className="eyebrow">Handcrafted &amp; Fresh Daily</span>
          <h1 id="menu-page-title">Explore Our Fresh Menu</h1>
          <p className="page__lead">
            Fresh bowls, delicious salads and nourishing meals made for you.
          </p>

          {/* Prominent Menu Search Card */}
          <div className="menu-hero__search-card">
            <label htmlFor="menu-top-search" className="sr-only">
              Search fresh bowls, salads, meals, and ingredients
            </label>
            <div className="menu-hero__search-input-wrap">
              <svg className="menu-hero__search-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
                <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="2" />
                <path d="m20 20-3.5-3.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
              <input
                id="menu-top-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search fruits, salads, chicken, paneer, juices, ingredients…"
                aria-label="Search dishes and ingredients"
              />
              {query && (
                <button
                  type="button"
                  className="menu-hero__search-clear"
                  onClick={() => setQuery("")}
                  aria-label="Clear search query"
                >
                  <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
                    <path fillRule="evenodd" d="M10 8.586 15.657 2.93a1 1 0 0 1 1.414 1.414L11.414 10l5.657 5.657a1 1 0 0 1-1.414 1.414L10 11.414l-5.657 5.657a1 1 0 0 1-1.414-1.414L8.586 10 2.93 4.343A1 1 0 0 1 4.343 2.93L10 8.586Z" clipRule="evenodd" />
                  </svg>
                </button>
              )}
            </div>

            {/* Quick Keyword Suggestions */}
            <div className="menu-hero__suggestions" aria-label="Popular quick searches">
              <span className="menu-hero__suggestions-label">Popular:</span>
              {[
                { label: "Fruit Bowls", query: "Fruit Bowl" },
                { label: "Paneer Salad", query: "Paneer" },
                { label: "Grilled Chicken", query: "Chicken" },
                { label: "High Protein", query: "Protein" },
                { label: "Quinoa Meals", query: "Quinoa" },
                { label: "Juices", query: "Juice" },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  className={`menu-hero__chip ${query.toLowerCase() === item.query.toLowerCase() ? "is-active" : ""}`}
                  onClick={() => {
                    setQuery(item.query);
                    if (sectionRef.current) {
                      const top = sectionRef.current.getBoundingClientRect().top + window.scrollY - 130;
                      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
                    }
                  }}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <ul className="menu-hero__stats" aria-label="Menu overview">
            <li>
              <strong>{liveTotal}</strong>
              <span>fresh items</span>
            </li>
            <li>
              <strong>{categories.length}</strong>
              <span>categories</span>
            </li>
            <li>
              <strong>100%</strong>
              <span>prepared fresh to order</span>
            </li>
          </ul>
        </div>
      </header>

      {/* Visual Category Cards Grid */}
      <section
        ref={categoriesRef}
        className="menu-cat-section"
        aria-labelledby="menu-categories-heading"
      >
        <div className="container">
          <div className="menu-cat-header">
            <div>
              <span className="eyebrow">Browse by Category</span>
              <h2 id="menu-categories-heading">Eight Fresh Ways to Eat Better</h2>
              <p>Pick any category to browse our freshly prepared bowls, salads, meals, drinks and snacks.</p>
            </div>
            {active !== "all" && (
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => selectCategory("all")}
              >
                Show All Categories ({liveTotal})
              </button>
            )}
          </div>

          <ul className="menu-cat-grid" role="list">
            {categories.map((cat) => {
              const count = liveCounts[cat.slug] ?? 0;
              const isSelected = active === cat.slug;
              return (
                <li key={cat.slug}>
                  <button
                    type="button"
                    className={`menu-cat-card ${isSelected ? "is-active" : ""}`}
                    onClick={() => selectCategory(cat.slug)}
                    aria-pressed={isSelected}
                    aria-label={`Filter by ${cat.name}, ${count} items available`}
                  >
                    <div className="menu-cat-card__media">
                      <SmartImage
                        src={cat.image}
                        alt={cat.alt}
                        className="menu-cat-card__img"
                      />
                      {cat.badge && (
                        <span className="menu-cat-card__badge">{cat.badge}</span>
                      )}
                      <div className="menu-cat-card__diet">
                        <DietPill diet={cat.diet} />
                      </div>
                    </div>
                    <div className="menu-cat-card__body">
                      <div className="menu-cat-card__title-row">
                        <h3 className="menu-cat-card__title">{cat.name}</h3>
                        <span className="menu-cat-card__count">{count}</span>
                      </div>
                      <p className="menu-cat-card__desc">{cat.description}</p>
                      <div className="menu-cat-card__action">
                        {isSelected ? (
                          <>
                            <svg viewBox="0 0 20 20" width="14" height="14" fill="none" aria-hidden="true">
                              <path
                                d="m4.5 10.5 3.5 3.5 7.5-8"
                                stroke="currentColor"
                                strokeWidth="2.4"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                            <span>Currently Viewing</span>
                          </>
                        ) : (
                          <>
                            <span>View {count} Items</span>
                            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" aria-hidden="true">
                              <path
                                d="M5 12h14m-6-6 6 6-6 6"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </>
                        )}
                      </div>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* Sticky Category Navigation Bar */}
      <div className="menu-sticky">
        <div className="container menu-sticky__inner">
          <CategoryNav
            active={active}
            onChange={(slug) => selectCategory(slug)}
            counts={liveCounts}
            total={liveTotal}
          />
          <span className="menu-sticky__count" aria-live="polite">
            {status === "ready"
              ? `${visible.length} item${visible.length === 1 ? "" : "s"}`
              : "Loading menu…"}
          </span>
        </div>
      </div>

      <div className="container menu-body">
        {/* Feature 9 & 7: Personalized Recommendations based on Health Profile */}
        <PersonalizedRecommendations onOpenProduct={setSelected} />

        {/* Feature 5: Vegetarian & Non-Vegetarian Salads Showcase */}
        {(active === "all" || active === "fresh-salads") && (
          <SaladsSection onOpenProduct={setSelected} />
        )}

        <section ref={sectionRef} className="menu-section" aria-labelledby="menu-items-title">
          <div className="menu-section__head">
            <div className="menu-section__head-row">
              <div>
                <h2 id="menu-items-title">{activeCategory ? activeCategory.name : "All Menu Items"}</h2>
                <p>
                  {activeCategory
                    ? activeCategory.description
                    : "Fresh fruit bowls, customizable creations, crisp salads, balanced healthy meals, high-protein plates, pure cold-pressed juices and healthy add-ons."}
                </p>
              </div>
              {active !== "all" && (
                <button
                  type="button"
                  className="btn btn--ghost btn--sm menu-section__reset"
                  onClick={() => selectCategory("all")}
                >
                  View All Items
                </button>
              )}
            </div>
          </div>

          {/* Requirement 3: Clear, functional buttons: All, Veg, Non-Veg, Fruit Bowls, Healthy Meals, Special Bowls */}
          <div className="menu-category-tabs-bar" role="tablist" aria-label="Category and Dietary filters">
            {[
              { id: "all", label: "All", icon: "🥗" },
              { id: "veg", label: "Veg", icon: "🟢", isDiet: "veg" },
              { id: "non-veg", label: "Non-Veg", icon: "🔴", isDiet: "non-veg" },
              { id: "fruit-bowls", label: "Fruit Bowls", icon: "🍎" },
              { id: "healthy-meals", label: "Healthy Meals", icon: "🍱" },
              { id: "special-bowls", label: "Special Bowls", icon: "⭐" },
            ].map((tab) => {
              const isSelected = activeFilterTab === tab.id;
              const count = catalogue.filter((p) => {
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
                  className={`menu-tab-btn ${isSelected ? "is-active" : ""} ${tab.isDiet ? `menu-tab-btn--${tab.isDiet}` : ""}`}
                  onClick={() => {
                    setActiveFilterTab(tab.id as typeof activeFilterTab);
                    if (tab.id === "veg") setDiet("veg");
                    else if (tab.id === "non-veg") setDiet("non-veg");
                    else if (tab.id === "all") setDiet("all");
                  }}
                >
                  <span className="menu-tab-icon" aria-hidden="true">{tab.icon}</span>
                  <span className="menu-tab-label">{tab.label}</span>
                  <span className="menu-tab-count">({count})</span>
                </button>
              );
            })}
          </div>

          <div className="menu-filters" aria-label="Search and filter menu products">
            <div className="menu-filters__search">
              <label htmlFor="menu-product-search">Search products</label>
              <div className="menu-filters__search-row">
                <input
                  id="menu-product-search"
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search name, category, ingredients…"
                />
                {query && (
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => setQuery("")}
                  >
                    Clear search
                  </button>
                )}
              </div>
            </div>
            <label>
              Category
              <select value={active} onChange={(event) => selectCategory(event.target.value, false)}>
                <option value="all">All categories</option>
                {categories.map((category) => (
                  <option key={category.slug} value={category.slug}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Dietary
              <select value={diet} onChange={(event) => setDiet(event.target.value as typeof diet)}>
                <option value="all">All diets</option>
                <option value="veg">Vegetarian</option>
                <option value="non-veg">Non-vegetarian</option>
              </select>
            </label>
            <label>
              Minimum price (₹)
              <input
                type="number"
                min="0"
                step="1"
                value={minPrice}
                onChange={(event) => setMinPrice(event.target.value)}
                aria-invalid={Boolean(priceError)}
                aria-describedby={priceError ? "menu-price-error" : undefined}
              />
            </label>
            <label>
              Maximum price (₹)
              <input
                type="number"
                min="0"
                step="1"
                value={maxPrice}
                onChange={(event) => setMaxPrice(event.target.value)}
                aria-invalid={Boolean(priceError)}
                aria-describedby={priceError ? "menu-price-error" : undefined}
              />
            </label>
            <label>
              Sort by
              <select value={sort} onChange={(event) => setSort(event.target.value)}>
                <option value="recommended">Recommended</option>
                <option value="price-ascending">Price: Low to High</option>
                <option value="price-descending">Price: High to Low</option>
                <option value="calories-ascending">Calories: Lowest First</option>
                <option value="protein-descending">Protein: Highest First</option>
                <option value="name-ascending">Name: A–Z</option>
                <option value="name-descending">Name: Z–A</option>
              </select>
            </label>
            {hasActiveFilters && (
              <button
                type="button"
                className="btn btn--ghost btn--sm menu-filters__reset"
                onClick={clearFilters}
              >
                Clear filters
              </button>
            )}
          </div>

          {priceError && (
            <p id="menu-price-error" className="menu-filters__error" role="alert">
              {priceError}
            </p>
          )}

          {/* Active Search Banner */}
          {query.trim() && (
            <div className="search-active-banner" role="status" aria-live="polite">
              <div className="search-active-banner__info">
                <span>
                  Showing results for <strong>&ldquo;{query}&rdquo;</strong> &bull; {visible.length} {visible.length === 1 ? "item" : "items"} found
                </span>
                {active !== "all" && <span> in {activeCategory?.name}</span>}
              </div>
              <button
                type="button"
                className="btn btn--ghost btn--xs"
                onClick={() => setQuery("")}
              >
                Clear Search
              </button>
            </div>
          )}

          {status === "loading" && (
            <>
              <p className="sr-only" role="status">
                Loading the menu…
              </p>
              <ul className="menu-grid menu-skeleton" aria-hidden="true">
                {skeletons.map((_, index) => (
                  <li key={index} className="menu-skeleton__card">
                    <div className="menu-skeleton__media" />
                    <div className="menu-skeleton__lines">
                      <span className="menu-skeleton__line" />
                      <span className="menu-skeleton__line menu-skeleton__line--short" />
                      <span className="menu-skeleton__line menu-skeleton__line--mid" />
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          {status === "error" && (
            <div className="empty-state">
              <p>We couldn’t load the menu just now. Please try again.</p>
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={() => setReloadKey((key) => key + 1)}
              >
                Try again
              </button>
            </div>
          )}

          {status === "ready" && visible.length === 0 && (
            <div className="empty-state menu-empty-search">
              <div className="menu-empty-search__icon" aria-hidden="true">🥗</div>
              <h3>No matching healthy dishes found</h3>
              <p>
                We couldn’t find any items matching &ldquo;{query}&rdquo;
                {active !== "all" ? ` in ${activeCategory?.name}` : ""}.
                Try searching for ingredients like <em>papaya</em>, <em>chicken</em>, <em>avocado</em>, or <em>paneer</em>.
              </p>
              <div className="menu-empty-search__actions">
                <button type="button" className="btn btn--primary btn--sm" onClick={clearFilters}>
                  Reset All Filters
                </button>
                {active !== "all" && (
                  <button type="button" className="btn btn--ghost btn--sm" onClick={() => selectCategory("all")}>
                    Search All Categories
                  </button>
                )}
              </div>
              <div className="menu-empty-search__suggestions">
                <span>Try these popular favourites:</span>
                <div className="menu-hero__chips">
                  {["Fruit Bowls", "Paneer Salad", "Citrus Glow", "Chicken Quinoa", "Hydration Booster"].map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      className="chip"
                      onClick={() => {
                        setQuery(suggestion);
                        if (active !== "all") selectCategory("all", false);
                      }}
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {status === "ready" && visible.length > 0 && (
            <ul className="menu-grid" key={active}>
              {visible.map((product, index) => (
                <li
                  key={product.id}
                  style={{ "--i": Math.min(index, 9) } as CSSProperties}
                >
                  <MenuProductCard product={product} onOpen={setSelected} />
                </li>
              ))}
            </ul>
          )}
        </section>

        <p className="menu-note">
          All food items are prepared fresh to order in our Bengaluru central kitchen. Ingredients are washed with food-safe ozone wash, portioned with precision, and packed in eco-friendly biodegradable bowls.
        </p>
      </div>

      <ProductDetailsModal product={selected} onClose={closeModal} />
    </article>
  );
}
