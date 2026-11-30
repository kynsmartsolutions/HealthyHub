import type { Product } from "../data/products";
import { formatINR } from "../lib/format";
import { dietShortLabel, productPricing } from "../lib/product";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { SmartImage } from "./SmartImage";
import { NutritionBadge } from "./NutritionBadge";

interface Props {
  product: Product;
  onOpen: (product: Product) => void;
}

export function MenuProductCard({ product, onOpen }: Props) {
  const { add, lastAddedId } = useCart();
  const { notify } = useToast();

  const soldOut = product.availability === "sold-out";
  const justAdded = lastAddedId === product.id;
  const pricing = productPricing(product);

  const flag = soldOut
    ? { text: "Sold out", tone: "out" }
    : product.availability === "limited"
      ? { text: "Limited", tone: "limited" }
      : product.popular
        ? { text: "Popular", tone: "popular" }
        : null;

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

  const isVeg = product.diet === "veg";

  const handleCardClick = () => onOpen(product);

  return (
    <article
      className={`menu-card card-clickable ${soldOut ? "is-sold-out" : ""}`}
      onClick={handleCardClick}
    >
      <div className="menu-card__media">
        <button
          type="button"
          className="menu-card__open"
          onClick={(event) => {
            event.stopPropagation();
            onOpen(product);
          }}
          aria-label={`View details for ${product.name}`}
        >
          <SmartImage src={product.image} alt={product.alt} className="menu-card__img" />
        </button>
        <span
          className={`chip chip--${isVeg ? "veg" : "nonveg"} menu-card__diet`}
          title={isVeg ? "Vegetarian product" : "Non-Vegetarian product"}
        >
          <span
            className={`diet-badge-indicator diet-badge-indicator--${isVeg ? "veg" : "nonveg"}`}
            aria-hidden="true"
          />
          {dietShortLabel(product.diet)}
        </span>
        {flag && (
          <span className={`menu-card__flag menu-card__flag--${flag.tone}`}>{flag.text}</span>
        )}
      </div>

      <div className="menu-card__body">
        <span className="menu-card__category">{product.categoryName}</span>
        <h3 className="menu-card__name">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onOpen(product);
            }}
          >
            {product.name}
          </button>
        </h3>
        <p className="menu-card__desc">{product.description}</p>

        {/* Feature 8: Calories & Nutrition macro badge */}
        <NutritionBadge product={product} compact />

        <div className="menu-card__foot">
          <div className="menu-card__price">
            <span className="menu-card__price-value">{formatINR(pricing.finalPrice)}</span>
            {pricing.hasDiscount && <s className="price-strike">{formatINR(pricing.originalPrice)}</s>}
            {pricing.hasDiscount && <span className="price-save-badge">{pricing.discountPercent}% off</span>}
            <span className="menu-card__price-note">incl. taxes</span>
          </div>
          <div className="menu-card__actions">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={(event) => {
                event.stopPropagation();
                onOpen(product);
              }}
              aria-label={`View details for ${product.name}`}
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
              disabled={soldOut}
              aria-label={
                soldOut
                  ? `${product.name} is sold out`
                  : justAdded
                    ? `${product.name} added to cart`
                    : `Add ${product.name} to cart`
              }
            >
                {soldOut ? (
                  "Sold out"
                ) : justAdded ? (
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
                    Added
                  </>
                ) : (
                  "Add to Cart"
                )}
              </button>
          </div>
        </div>
      </div>
    </article>
  );
}
