import { useMemo, useState } from "react";
import type { Product } from "../data/products";
import { useCustomerCatalog } from "../hooks/useCustomerCatalog";
import { MenuProductCard } from "./MenuProductCard";

interface Props {
  onOpenProduct: (product: Product) => void;
}

export function SaladsSection({ onOpenProduct }: Props) {
  const [activeTab, setActiveTab] = useState<"all" | "veg" | "non-veg">("all");
  const { products } = useCustomerCatalog();

  const vegSalads = useMemo(
    () => products.filter((p) => p.categorySlug === "vegetarian-salads"),
    [products],
  );
  const nonVegSalads = useMemo(
    () => products.filter((p) => p.categorySlug === "non-vegetarian-salads"),
    [products],
  );

  if (vegSalads.length + nonVegSalads.length === 0) return null;

  return (
    <section className="salads-showcase" aria-labelledby="salads-showcase-title">
      <div className="salads-showcase__head">
        <div>
          <span className="eyebrow">Fresh &amp; Crisp Daily</span>
          <h2 id="salads-showcase-title">Vegetarian &amp; Non-Vegetarian Salads</h2>
          <p className="salads-showcase__lead">
            Farm-fresh greens, high-protein paneer, chickpeas, hard-boiled eggs, and char-grilled chicken tossed to order with cold-pressed dressings.
          </p>
        </div>

        <div className="salads-tabs" role="tablist" aria-label="Salad dietary filter">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "all"}
            className={`salads-tab ${activeTab === "all" ? "is-active" : ""}`}
            onClick={() => setActiveTab("all")}
          >
            All Salads ({vegSalads.length + nonVegSalads.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "veg"}
            className={`salads-tab salads-tab--veg ${activeTab === "veg" ? "is-active" : ""}`}
            onClick={() => setActiveTab("veg")}
          >
            <span className="diet-badge-indicator diet-badge-indicator--veg" aria-hidden="true" />
            Vegetarian Salads ({vegSalads.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "non-veg"}
            className={`salads-tab salads-tab--nonveg ${activeTab === "non-veg" ? "is-active" : ""}`}
            onClick={() => setActiveTab("non-veg")}
          >
            <span className="diet-badge-indicator diet-badge-indicator--nonveg" aria-hidden="true" />
            Non-Vegetarian Salads ({nonVegSalads.length})
          </button>
        </div>
      </div>

      {/* VEGETARIAN SALADS SECTION */}
      {(activeTab === "all" || activeTab === "veg") && (
        <div className="salads-group" aria-labelledby="veg-salads-title">
          <div className="salads-group__header salads-group__header--veg">
            <div className="salads-group__title-box">
              <span className="diet-badge-indicator diet-badge-indicator--veg" aria-hidden="true" />
              <h3 id="veg-salads-title">Vegetarian Salads</h3>
            </div>
            <p>
              Rich in dietary fiber, plant proteins, and fresh hydration. Featuring low-fat paneer, sprouted moong, Mediterranean chickpeas, and sweet corn.
            </p>
          </div>

          <ul className="menu-grid salads-grid">
            {vegSalads.map((salad) => (
              <li key={salad.id}>
                <MenuProductCard product={salad} onOpen={onOpenProduct} />
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* NON-VEGETARIAN SALADS SECTION */}
      {(activeTab === "all" || activeTab === "non-veg") && (
        <div className="salads-group" aria-labelledby="nonveg-salads-title">
          <div className="salads-group__header salads-group__header--nonveg">
            <div className="salads-group__title-box">
              <span className="diet-badge-indicator diet-badge-indicator--nonveg" aria-hidden="true" />
              <h3 id="nonveg-salads-title">Non-Vegetarian Salads</h3>
            </div>
            <p>
              Packed with clean, lean proteins to fuel recovery and satiety. Featuring char-grilled chicken breast, farm-fresh boiled eggs, and nutrient-rich greens.
            </p>
          </div>

          <ul className="menu-grid salads-grid">
            {nonVegSalads.map((salad) => (
              <li key={salad.id}>
                <MenuProductCard product={salad} onOpen={onOpenProduct} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

