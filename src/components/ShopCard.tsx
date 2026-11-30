import { Link } from "react-router-dom";
import type { CustomerShop } from "../lib/customerShops";
import { SmartImage } from "./SmartImage";

export function ShopCard({ shop }: { shop: CustomerShop }) {
  return (
    <article className="nearby-shop-card">
      <div className="nearby-shop-card__media">
        <SmartImage
          src={shop.image}
          alt={`${shop.name} kitchen`}
          className="nearby-shop-card__img"
        />
        <span className="nearby-shop-card__tag">{shop.tag}</span>
        <div className="nearby-shop-card__status-chip">
          <span className="shop-status-dot" aria-hidden="true" />
          <span>{shop.isOpen ? "Open Now" : "Closed"}</span>
        </div>
      </div>

      <div className="nearby-shop-card__body">
        <div className="nearby-shop-card__top">
          <h3 className="nearby-shop-card__title">{shop.name}</h3>
          {shop.rating != null && (
            <div className="nearby-shop-rating" title={`${shop.rating} stars rating`}>
              <span aria-hidden="true">★</span> {shop.rating.toFixed(1)}
            </div>
          )}
        </div>

        <p className="nearby-shop-card__locality">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z" />
            <circle cx="12" cy="10" r="3" />
          </svg>
          <span>{shop.address || shop.locality}</span>
        </p>

        <div className="nearby-shop-metrics">
          {shop.distanceKm != null && (
            <span className="nearby-shop-metric nearby-shop-metric--distance">
              <strong>{shop.distanceKm} km</strong> away
            </span>
          )}
          <span className="nearby-shop-metric">⏱ {shop.readyTime}</span>
          <span className="nearby-shop-metric">🕒 {shop.openingHours}</span>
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

        <div className="nearby-shop-card__actions">
          <Link
            to={`/shops/${shop.slug}`}
            className="btn btn--primary btn--sm btn--block"
          >
            Browse Kitchen Dishes
          </Link>
          <Link
            to="/menu"
            className="btn btn--ghost btn--sm"
            title="View complete HealthyHub menu"
          >
            View All Menu
          </Link>
        </div>
      </div>
    </article>
  );
}
