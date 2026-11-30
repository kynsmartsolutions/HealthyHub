import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  loadApprovedShops,
  loadShopCategories,
  shopMatchesCategory,
  type CustomerShop,
  type ShopCategory,
} from "../lib/customerShops";
import { SectionHeading } from "./SectionHeading";
import { SmartImage } from "./SmartImage";

export function CategorySection() {
  const [categories, setCategories] = useState<ShopCategory[]>([]);
  const [shops, setShops] = useState<CustomerShop[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    Promise.allSettled([loadShopCategories(), loadApprovedShops()])
      .then(([categoryResult, shopResult]) => {
        if (!alive) return;
        setCategories(categoryResult.status === "fulfilled" ? categoryResult.value : []);
        setShops(shopResult.status === "fulfilled" ? shopResult.value : []);
        setLoading(false);
      })
      .catch(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const visibleCategories = useMemo(
    () =>
      categories
        .map((category) => ({
          category,
          count: shops.filter((shop) => shopMatchesCategory(category.name, shop.foodCategories)).length,
        }))
        .filter((entry) => entry.count > 0),
    [categories, shops],
  );

  if (loading || visibleCategories.length === 0) return null;

  return (
    <section className="section section--white" id="categories" aria-labelledby="categories-title">
      <div className="container">
        <SectionHeading
          eyebrow="Explore shops by category"
          title="Find the kitchen that fits your goals"
          description="Browse verified shops by the food they actually prepare. Categories with no approved shops are hidden."
          action={
            <Link to="/shops" className="btn btn--ghost btn--sm">
              View all shops
            </Link>
          }
        />
        <h2 id="categories-title" className="sr-only">
          Shop categories
        </h2>

        <ul className="cat-grid">
          {visibleCategories.map(({ category, count }, i) => (
            <li
              key={category.id}
              className="cat-card reveal"
              style={{ ["--reveal-delay" as string]: `${(i % 4) * 70}ms` }}
            >
              <Link to={`/shops?category=${encodeURIComponent(category.slug)}`} className="cat-card__link">
                <div className="cat-card__media">
                  <SmartImage
                    src={category.imageUrl || ""}
                    alt={`${category.name} shops`}
                    className="cat-card__img"
                  />
                  <span className="cat-card__badge">
                    {count} shop{count === 1 ? "" : "s"}
                  </span>
                </div>
                <div className="cat-card__body">
                  <div className="cat-card__title-row">
                    <h3>{category.name}</h3>
                    <span className="cat-card__arrow" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="17" height="17" fill="none">
                        <path
                          d="M7 17 17 7m0 0H8.5M17 7v8.5"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                  </div>
                  <p>{category.description || "Browse verified shops in this category."}</p>
                  <div className="cat-card__meta">
                    <span className="cat-card__cta">Browse shops</span>
                  </div>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
