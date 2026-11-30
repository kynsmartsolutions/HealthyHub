import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import type { Product } from "../data/products";
import { mealAddons, type MealAddon } from "../data/addons";
import { useCustomerCatalog } from "../hooks/useCustomerCatalog";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { formatINR } from "../lib/format";
import { dietShortLabel } from "../lib/product";
import { SmartImage } from "../components/SmartImage";
import { NutritionBadge } from "../components/NutritionBadge";
import { ProductDetailsModal } from "../components/ProductDetailsModal";

export function HealthyMealsPage() {
  const { add, lastAddedId } = useCart();
  const { notify } = useToast();
  const { products } = useCustomerCatalog();

  const [dietFilter, setDietFilter] = useState<"all" | "veg" | "non-veg">("all");
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Map of mealId -> array of selected addonIds
  const [selectedAddonsByMeal, setSelectedAddonsByMeal] = useState<Record<string, string[]>>({});

  // Filter products that belong to Healthy Meals & Bowls
  const healthyMeals = useMemo(() => {
    return products.filter(
      (p) =>
        p.categorySlug === "healthy-meals" ||
        p.categorySlug === "signature-bowls" ||
        p.categorySlug === "warm-grain-bowls",
    );
  }, [products]);

  const filteredMeals = useMemo(() => {
    if (dietFilter === "all") return healthyMeals;
    return healthyMeals.filter((p) => p.diet === dietFilter);
  }, [healthyMeals, dietFilter]);

  const toggleAddon = (mealId: string, addonId: string) => {
    setSelectedAddonsByMeal((prev) => {
      const current = prev[mealId] || [];
      const updated = current.includes(addonId)
        ? current.filter((id) => id !== addonId)
        : [...current, addonId];
      return { ...prev, [mealId]: updated };
    });
  };

  const handleAddMealToCart = (meal: Product) => {
    const chosenAddonIds = selectedAddonsByMeal[meal.id] || [];
    const chosenAddons = chosenAddonIds
      .map((id) => mealAddons.find((a) => a.id === id))
      .filter((a): a is MealAddon => a !== undefined);

    const addonsTotalPrice = chosenAddons.reduce((sum, a) => sum + a.price, 0);
    const finalPrice = meal.price + addonsTotalPrice;

    // Create a distinct line item signature
    const lineId = chosenAddons.length > 0
      ? `${meal.id}:${chosenAddonIds.sort().join(",")}`
      : meal.id;

    add({
      id: lineId,
      slug: meal.slug,
      name: meal.name,
      price: finalPrice,
      image: meal.image,
      alt: meal.alt,
      shopId: meal.shopId,
      shopName: meal.shopName,
      productId: meal.shopId ? meal.id : undefined,
      diet: meal.diet,
      addons: chosenAddons.length > 0 ? chosenAddons : undefined,
    }, 1);

    const addonSummary = chosenAddons.length > 0
      ? ` with ${chosenAddons.length} add-on${chosenAddons.length === 1 ? "" : "s"}`
      : "";

    notify(`${meal.name}${addonSummary} added to your cart (${formatINR(finalPrice)})`);
  };

  const closeModal = useCallback(() => setSelectedProduct(null), []);

  return (
    <article className="meals-page">
      <header className="meals-hero">
        <div className="container">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <ol>
              <li>
                <Link to="/">Home</Link>
              </li>
              <li>
                <Link to="/menu">Menu</Link>
              </li>
              <li aria-current="page">Healthy Meals</li>
            </ol>
          </nav>

          <span className="eyebrow">Chef Prepared · Clean Nutrition</span>
          <h1>Nourishing Healthy Meals &amp; Add-ons</h1>
          <p className="page__lead">
            Macro-balanced warm grain bowls, high-protein plates, and clean meals designed for steady energy, muscle recovery, and healthy weight management. Customize with extra proteins, healthy fats, and crisp sides.
          </p>

          <ul className="meals-hero__stats" aria-label="Healthy Meals Overview">
            <li>
              <strong>{healthyMeals.length}</strong>
              <span>Curated balanced plates</span>
            </li>
            <li>
              <strong>Up to 48g</strong>
              <span>Protein per serving</span>
            </li>
            <li>
              <strong>Zero</strong>
              <span>Refined sugars &amp; chemicals</span>
            </li>
            <li>
              <strong>100%</strong>
              <span>Freshly prepared to order</span>
            </li>
          </ul>
        </div>
      </header>

      <div className="container">
        {/* Diet Filter Tabs */}
        <div className="meals-filter-bar">
          <div className="meals-tabs" role="tablist" aria-label="Meals dietary filter">
            <button
              type="button"
              role="tab"
              aria-selected={dietFilter === "all"}
              className={`meals-tab ${dietFilter === "all" ? "is-active" : ""}`}
              onClick={() => setDietFilter("all")}
            >
              All Meals ({healthyMeals.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={dietFilter === "veg"}
              className={`meals-tab meals-tab--veg ${dietFilter === "veg" ? "is-active" : ""}`}
              onClick={() => setDietFilter("veg")}
            >
              Vegetarian
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={dietFilter === "non-veg"}
              className={`meals-tab meals-tab--nonveg ${dietFilter === "non-veg" ? "is-active" : ""}`}
              onClick={() => setDietFilter("non-veg")}
            >
              Non-Vegetarian
            </button>
          </div>
        </div>
      </div>

      <div className="container menu-body">
        <div className="meals-grid-wrap">
          <ul className="meals-interactive-grid">
            {filteredMeals.map((meal) => {
              const chosenAddonIds = selectedAddonsByMeal[meal.id] || [];
              const chosenAddons = chosenAddonIds
                .map((id) => mealAddons.find((a) => a.id === id))
                .filter((a): a is MealAddon => a !== undefined);

              const addonsPrice = chosenAddons.reduce((sum, a) => sum + a.price, 0);
              const addonsCalories = chosenAddons.reduce((sum, a) => sum + a.calories, 0);
              const addonsProtein = chosenAddons.reduce((sum, a) => sum + a.protein, 0);

              const currentPrice = meal.price + addonsPrice;
              const currentCalories = meal.calories + addonsCalories;
              const currentProtein = meal.protein + addonsProtein;

              const isVeg = meal.diet === "veg";
              const justAdded = lastAddedId?.startsWith(meal.id);

              return (
                <li key={meal.id} className="meal-card">
                  <div className="meal-card__media">
                    <button
                      type="button"
                      className="meal-card__img-btn"
                      onClick={() => setSelectedProduct(meal)}
                      aria-label={`View full details for ${meal.name}`}
                    >
                      <SmartImage src={meal.image} alt={meal.alt} className="meal-card__img" />
                    </button>
                    <span className={`chip chip--${isVeg ? "veg" : "nonveg"} meal-card__diet`}>
                      <span className={`diet-badge-indicator diet-badge-indicator--${isVeg ? "veg" : "nonveg"}`} aria-hidden="true" />
                      {dietShortLabel(meal.diet)}
                    </span>
                    {meal.protein >= 30 && (
                      <span className="chip chip--demo meal-card__badge">High Protein</span>
                    )}
                  </div>

                  <div className="meal-card__body">
                    <span className="meal-card__category">{meal.categoryName}</span>
                    <h3 className="meal-card__name">
                      <button type="button" onClick={() => setSelectedProduct(meal)}>
                        {meal.name}
                      </button>
                    </h3>
                    <p className="meal-card__desc">{meal.description}</p>

                    {/* Feature 8: Nutrition badge */}
                    <NutritionBadge product={meal} compact />

                    {/* Feature 6: Interactive Add-ons Selector */}
                    <div className="meal-addons-box">
                      <div className="meal-addons-box__head">
                        <span className="eyebrow">Customize with Add-ons</span>
                        <small>Price updates instantly</small>
                      </div>

                      <div className="meal-addons-box__items">
                        {mealAddons
                          .filter((addon) => (isVeg ? addon.diet === "veg" : true))
                          .map((addon) => {
                            const isChecked = chosenAddonIds.includes(addon.id);
                            return (
                              <label
                                key={addon.id}
                                className={`meal-addon-pill ${isChecked ? "is-active" : ""}`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleAddon(meal.id, addon.id)}
                                />
                                <span className="meal-addon-pill__name">{addon.name}</span>
                                <span className="meal-addon-pill__price">+{formatINR(addon.price)}</span>
                              </label>
                            );
                          })}
                      </div>

                      {chosenAddons.length > 0 && (
                        <div className="meal-addons-box__summary">
                          <span>
                            {chosenAddons.length} add-on{chosenAddons.length === 1 ? "" : "s"} selected (+{formatINR(addonsPrice)} · Total: {currentCalories} kcal, {currentProtein}g protein)
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Price & Add to Cart Footer */}
                    <div className="meal-card__foot">
                      <div className="meal-card__price-box">
                        <span className="meal-card__price-val">{formatINR(currentPrice)}</span>
                        {addonsPrice > 0 ? (
                          <span className="meal-card__price-base">
                            Base {formatINR(meal.price)} + {formatINR(addonsPrice)}
                          </span>
                        ) : (
                          <span className="meal-card__price-note">incl. taxes</span>
                        )}
                      </div>

                      <div className="meal-card__actions">
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => setSelectedProduct(meal)}
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          className={`btn btn--primary btn--sm ${justAdded ? "is-added" : ""}`}
                          onClick={() => handleAddMealToCart(meal)}
                          aria-label={`Add ${meal.name} with selected add-ons to cart`}
                        >
                          {justAdded ? "Added ✓" : "Add to Cart"}
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <ProductDetailsModal product={selectedProduct} onClose={closeModal} />
    </article>
  );
}

