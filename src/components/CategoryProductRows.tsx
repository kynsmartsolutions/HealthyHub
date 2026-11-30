import { useEffect, useMemo, useRef, useState } from "react";
import type {
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import { Link } from "react-router-dom";
import type { Product } from "../data/products";
import { categories } from "../data/categories";
import { loadMenuProducts } from "../data/menu";
import { MenuProductCard } from "./MenuProductCard";
import { ProductDetailsModal } from "./ProductDetailsModal";

interface ProductRow {
  id: string;
  title: string;
  href: string;
  limit: number;
  items: Product[];
}

const CATEGORY_ROW_LIMITS: Record<string, number> = {
  "fresh-fruit-bowls": 3,
  "custom-fruit-bowls": 2,
  "vegetarian-salads": 2,
  "non-vegetarian-salads": 2,
  "healthy-meals": 2,
  "protein-rich-foods": 2,
  "fresh-juices-drinks": 2,
  "healthy-snacks-addons": 2,
};

function uniqueProducts(items: Product[]) {
  const seen = new Set<string>();
  return items.filter((product) => {
    if (seen.has(product.id)) return false;
    seen.add(product.id);
    return true;
  });
}

function buildRows(products: Product[]): ProductRow[] {
  const available = products.filter((product) => product.availability !== "sold-out");

  const rows: ProductRow[] = categories.map((category) => ({
    id: category.slug,
    title: category.name,
    href: `/menu?category=${category.slug}`,
    limit: CATEGORY_ROW_LIMITS[category.slug] ?? 2,
    items: uniqueProducts(
      available.filter((product) => product.categorySlug === category.slug),
    ),
  }));

  return rows.filter((row) => row.items.length > 0);
}

function ProductRowSection({
  row,
  onOpen,
}: {
  row: ProductRow;
  onOpen: (product: Product) => void;
}) {
  const trackRef = useRef<HTMLUListElement>(null);
  const dragRef = useRef({ pointerId: -1, startX: 0, startLeft: 0, moved: false });
  const suppressClickUntilRef = useRef(0);
  const [scrollState, setScrollState] = useState({ left: false, right: false });
  const shownItems = row.items.slice(0, row.limit);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;

    const update = () => {
      const maxScroll = track.scrollWidth - track.clientWidth;
      setScrollState({
        left: track.scrollLeft > 4,
        right: maxScroll - track.scrollLeft > 4,
      });
    };

    update();
    track.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);

    const observer =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(track);

    return () => {
      track.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      observer?.disconnect();
    };
  }, [row.items.length]);

  const scrollRow = (direction: -1 | 1) => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollBy({
      left: direction * Math.max(track.clientWidth * 0.82, 260),
      behavior: "smooth",
    });
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLUListElement>) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return;
    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startLeft: event.currentTarget.scrollLeft,
      moved: false,
    };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLUListElement>) => {
    const track = event.currentTarget;
    const drag = dragRef.current;
    if (drag.pointerId !== event.pointerId) return;

    const deltaX = event.clientX - drag.startX;
    if (!drag.moved) {
      if (Math.abs(deltaX) < 5) return;
      drag.moved = true;
      track.setPointerCapture(event.pointerId);
      track.classList.add("is-dragging");
    }

    event.preventDefault();
    track.scrollTo({ left: drag.startLeft - deltaX, behavior: "auto" });
  };

  const handlePointerEnd = (event: ReactPointerEvent<HTMLUListElement>) => {
    const track = event.currentTarget;
    const drag = dragRef.current;
    if (drag.pointerId !== event.pointerId) return;

    if (drag.moved) {
      suppressClickUntilRef.current = Date.now() + 300;
      track.classList.remove("is-dragging");
    }

    if (track.hasPointerCapture(event.pointerId)) {
      track.releasePointerCapture(event.pointerId);
    }
    drag.pointerId = -1;
  };

  const handleClickCapture = (event: ReactMouseEvent<HTMLUListElement>) => {
    if (Date.now() > suppressClickUntilRef.current) return;
    event.preventDefault();
    event.stopPropagation();
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLUListElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    scrollRow(event.key === "ArrowLeft" ? -1 : 1);
  };

  return (
    <section className="cat-row" aria-labelledby={`cat-row-${row.id}`}>
      <div className="cat-row__head">
        <div className="cat-row__title-wrap">
          <h3 id={`cat-row-${row.id}`} className="cat-row__title">
            {row.title}
          </h3>
          <span className="cat-row__count">
            {row.items.length} {row.items.length === 1 ? "item" : "items"}
          </span>
        </div>
        <Link to={row.href} className="link-arrow cat-row__link">
          View All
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

      <div className="cat-row__viewport">
        {scrollState.left && (
          <button
            type="button"
            className="cat-row__arrow cat-row__arrow--left"
            onClick={() => scrollRow(-1)}
            aria-label={`Scroll ${row.title} left`}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
              <path
                d="m15 6-6 6 6 6"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        )}

        <ul
          ref={trackRef}
          className="cat-row__track"
          aria-label={`${row.title} products`}
          tabIndex={0}
          onClickCapture={handleClickCapture}
          onDragStart={(event) => event.preventDefault()}
          onKeyDown={handleKeyDown}
          onPointerCancel={handlePointerEnd}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
        >
          {shownItems.map((product) => (
            <li key={product.id} className="cat-row__item">
              <MenuProductCard product={product} onOpen={onOpen} />
            </li>
          ))}
        </ul>

        {scrollState.right && (
          <button
            type="button"
            className="cat-row__arrow cat-row__arrow--right"
            onClick={() => scrollRow(1)}
            aria-label={`Scroll ${row.title} right`}
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
              <path
                d="m9 6 6 6-6 6"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        )}
      </div>
    </section>
  );
}

export function CategoryProductRows() {
  const [catalogue, setCatalogue] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Product | null>(null);

  useEffect(() => {
    let cancelled = false;

    loadMenuProducts()
      .then((items) => {
        if (!cancelled) setCatalogue(items);
      })
      .catch(() => {
        if (!cancelled) setCatalogue([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const rows = useMemo(() => buildRows(catalogue), [catalogue]);

  if (!loading && rows.length === 0) return null;

  return (
    <>
      <section
        className="section section--white cat-rows-section"
        aria-labelledby="cat-rows-heading"
        aria-busy={loading}
      >
        <div className="container">
          <div className="cat-rows-head">
            <div>
              <span className="eyebrow">Browse by category</span>
              <h2 id="cat-rows-heading">Every craving, one swipe away</h2>
              <p>
                Explore our freshest bowls, salads, meals, and juices in a category at a
                time. Swipe on mobile or use the arrows to browse.
              </p>
            </div>
            <Link to="/menu" className="btn btn--ghost btn--sm">
              View Full Menu
            </Link>
          </div>

          {loading ? (
            <div className="cat-rows__loading" aria-label="Loading product categories">
              <span />
              <span />
              <span />
            </div>
          ) : (
            <div className="cat-rows__list">
              {rows.map((row) => (
                <ProductRowSection key={row.id} row={row} onOpen={setSelected} />
              ))}
            </div>
          )}
        </div>
      </section>

      <ProductDetailsModal product={selected} onClose={() => setSelected(null)} />
    </>
  );
}
