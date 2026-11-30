import { useEffect, useRef } from "react";
import { categories } from "../data/categories";

interface Props {
  active: string;
  onChange: (slug: string) => void;
  counts: Record<string, number>;
  total: number;
}

export function CategoryNav({ active, onChange, counts, total }: Props) {
  const navRef = useRef<HTMLElement>(null);
  const activeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (activeBtnRef.current && navRef.current) {
      activeBtnRef.current.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  }, [active]);

  return (
    <nav ref={navRef} className="menu-nav" aria-label="Menu categories">
      <ul role="tablist">
        <li role="presentation">
          <button
            ref={active === "all" ? activeBtnRef : undefined}
            type="button"
            role="tab"
            aria-selected={active === "all"}
            aria-pressed={active === "all"}
            onClick={() => onChange("all")}
          >
            All Items
            <span aria-hidden="true">{total}</span>
          </button>
        </li>
        {categories.map((category) => {
          const isCurrent = active === category.slug;
          return (
            <li key={category.slug} role="presentation">
              <button
                ref={isCurrent ? activeBtnRef : undefined}
                type="button"
                role="tab"
                aria-selected={isCurrent}
                aria-pressed={isCurrent}
                onClick={() => onChange(category.slug)}
              >
                {category.name}
                <span aria-hidden="true">{counts[category.slug] ?? 0}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
