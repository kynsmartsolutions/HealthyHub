import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import type { Product } from "../data/products";
import { formatINR } from "../lib/format";
import { availabilityLabel, availabilityNote, dietLabel, productPricing } from "../lib/product";
import { useCart } from "../context/CartContext";
import { useScrollLock, useToast } from "../context/ToastContext";
import { SmartImage } from "./SmartImage";
import { NutritionBadge } from "./NutritionBadge";
import { mealAddons } from "../data/addons";

interface Props {
  product: Product | null;
  onClose: () => void;
}

export function ProductDetailsModal({ product, onClose }: Props) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const [quantity, setQuantity] = useState(1);
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const { add, lastAddedId } = useCart();
  const { notify } = useToast();

  useScrollLock(Boolean(product));

  useEffect(() => {
    setQuantity(1);
    setSelectedAddonIds([]);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;

    const previouslyFocused = document.activeElement as HTMLElement | null;
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 40);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab") return;

      const focusable = panelRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable || focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus();
    };
  }, [product, onClose]);

  // Suitable add-ons for this product (veg gets veg add-ons, non-veg gets all)
  const availableAddonsForProduct = useMemo(() => {
    if (!product) return [];
    const isMealOrSalad =
      product.categorySlug === "healthy-meals" ||
      product.categorySlug === "signature-bowls" ||
      product.categorySlug.includes("salad");
    if (!isMealOrSalad) return [];

    return mealAddons.filter((addon) => {
      if (product.diet === "veg") return addon.diet === "veg";
      return true;
    });
  }, [product]);

  const selectedAddons = useMemo(() => {
    return availableAddonsForProduct.filter((a) => selectedAddonIds.includes(a.id));
  }, [availableAddonsForProduct, selectedAddonIds]);

  const addonsPriceTotal = useMemo(() => {
    return selectedAddons.reduce((sum, a) => sum + a.price, 0);
  }, [selectedAddons]);

  if (!product) return null;

  const pricing = productPricing(product);
  const unitPrice = pricing.finalPrice + addonsPriceTotal;
  const soldOut = product.availability === "sold-out";
  const justAdded = lastAddedId === (selectedAddonIds.length ? `${product.id}:${selectedAddonIds.sort().join(",")}` : product.id);

  const toggleAddon = (addonId: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(addonId) ? prev.filter((id) => id !== addonId) : [...prev, addonId],
    );
  };

  const handleAdd = () => {
    if (soldOut) return;
    const sortedAddonIds = [...selectedAddonIds].sort();
    const lineId = sortedAddonIds.length > 0 ? `${product.id}:${sortedAddonIds.join(",")}` : product.id;

    add({
      id: lineId,
      slug: product.slug,
      name: sortedAddonIds.length > 0 ? `${product.name} (with add-ons)` : product.name,
      price: unitPrice,
      image: product.image,
      alt: product.alt,
      shopId: product.shopId,
      shopName: product.shopName,
      productId: product.shopId ? product.id : undefined,
      diet: product.diet,
      addons: selectedAddons.length > 0 ? selectedAddons : undefined,
    }, quantity);

    notify(`${quantity} × ${product.name} added to your cart`);
  };

  return (
    <div className="product-modal">
      <button
        type="button"
        className="product-modal__backdrop"
        onClick={onClose}
        tabIndex={-1}
        aria-label="Close product details"
      />

      <div
        ref={panelRef}
        className="product-modal__panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-modal-title"
      >
        <button
          ref={closeRef}
          type="button"
          className="product-modal__close"
          onClick={onClose}
          aria-label="Close product details"
        >
          <svg viewBox="0 0 20 20" width="16" height="16" fill="none" aria-hidden="true">
            <path
              d="m5 5 10 10M15 5 5 15"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
          </svg>
        </button>

        <div className="product-modal__grid">
          <div className="product-modal__media">
            <SmartImage src={product.image} alt={product.alt} className="product-modal__img" eager />
          </div>

          <div className="product-modal__body">
            <div className="product-modal__chips">
              <span className={`chip chip--${product.diet === "veg" ? "veg" : "nonveg"}`}>
                <span
                  className={`diet-badge-indicator diet-badge-indicator--${product.diet === "veg" ? "veg" : "nonveg"}`}
                  aria-hidden="true"
                />
                {dietLabel(product.diet)}
              </span>
              <span className={`chip menu-status menu-status--${product.availability}`}>
                {availabilityLabel(product)}
              </span>
              {product.popular && <span className="chip chip--demo">Popular</span>}
              {product.shopName && <span className="chip">From {product.shopName}</span>}
            </div>

            <h2 id="product-modal-title" className="product-modal__title">
              {product.name}
            </h2>

            <div className="product-modal__price-row">
              <span className="product-modal__price">{formatINR(unitPrice)}</span>
              {pricing.hasDiscount && <s className="price-strike">{formatINR(pricing.originalPrice)}</s>}
              {pricing.hasDiscount && <span className="price-save-badge">{pricing.discountPercent}% off</span>}
              {addonsPriceTotal > 0 && (
                <span className="product-modal__price-base">
                  (Base {formatINR(pricing.finalPrice)} + Add-ons {formatINR(addonsPriceTotal)})
                </span>
              )}
              <span className="product-modal__price-note">Inclusive of all taxes</span>
            </div>

            <p className="product-modal__desc">{product.description}</p>

            {/* Feature 8: Full Nutrition Breakdown */}
            <NutritionBadge product={product} />

            {/* Feature 6: Meal Add-ons & Sides selector */}
            {availableAddonsForProduct.length > 0 && (
              <section className="product-modal__addons-section" aria-label="Available Add-ons">
                <div className="addons-section-header">
                  <h3>Customize with Sides &amp; Add-ons</h3>
                  <span>Updated instantly</span>
                </div>
                <div className="addons-grid-compact">
                  {availableAddonsForProduct.map((addon) => {
                    const isSelected = selectedAddonIds.includes(addon.id);
                    return (
                      <label
                        key={addon.id}
                        className={`addon-chip ${isSelected ? "is-selected" : ""}`}
                      >
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleAddon(addon.id)}
                        />
                        <div className="addon-chip__content">
                          <span className="addon-chip__name">{addon.name}</span>
                          <span className="addon-chip__meta">
                            +{formatINR(addon.price)} · +{addon.protein}g protein
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </section>
            )}

            {product.ingredients.length > 0 && (
              <section className="product-modal__section" aria-label="Ingredients">
                <h3>Ingredients</h3>
                <ul className="product-modal__ingredients">
                  {product.ingredients.map((ingredient) => (
                    <li key={ingredient}>{ingredient}</li>
                  ))}
                </ul>
              </section>
            )}

            <p className={`product-modal__availability product-modal__availability--${product.availability}`}>
              {availabilityNote(product)}
            </p>

            <div className="product-modal__actions">
              {!product.customizable && (
                <div className="product-modal__quantity" aria-label="Product quantity">
                  <span>Quantity</span>
                  <button
                    type="button"
                    onClick={() => setQuantity((current) => Math.max(1, current - 1))}
                    disabled={quantity <= 1 || soldOut}
                    aria-label="Decrease quantity"
                  >
                    −
                  </button>
                  <output aria-live="polite">{quantity}</output>
                  <button
                    type="button"
                    onClick={() => setQuantity((current) => Math.min(99, current + 1))}
                    disabled={quantity >= 99 || soldOut}
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>
              )}
              <button
                type="button"
                className={`btn btn--primary ${justAdded ? "is-added" : ""}`}
                onClick={handleAdd}
                disabled={soldOut}
              >
                {soldOut ? "Currently sold out" : justAdded ? "Added to cart" : `Add to Cart · ${formatINR(unitPrice * quantity)}`}
              </button>
              <Link
                to={`/category/${product.categorySlug}`}
                className="btn btn--ghost"
                onClick={onClose}
              >
                More {product.categoryName}
              </Link>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
