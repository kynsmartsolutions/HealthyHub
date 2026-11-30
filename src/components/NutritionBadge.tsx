import type { Product } from "../data/products";
import { getMacroBreakdown } from "../lib/nutrition";

interface Props {
  product: Product;
  compact?: boolean;
}

export function NutritionBadge({ product, compact = false }: Props) {
  const macros = getMacroBreakdown(product);

  if (compact) {
    return (
      <div className="nutrition-badge nutrition-badge--compact" aria-label={`Nutrition: ${macros.calories} kcal, ${macros.protein}g protein, ${macros.carbs}g carbs, ${macros.fat}g fat`}>
        <div className="nutrition-badge__items">
          <span className="nutrition-badge__item nutrition-badge__item--cal">
            <strong>{macros.calories}</strong> <small>kcal</small>
          </span>
          <span className="nutrition-badge__item nutrition-badge__item--protein">
            <strong>{macros.protein}g</strong> <small>protein</small>
          </span>
          <span className="nutrition-badge__item nutrition-badge__item--carbs">
            <strong>{macros.carbs}g</strong> <small>carbs</small>
          </span>
          <span className="nutrition-badge__item nutrition-badge__item--fat">
            <strong>{macros.fat}g</strong> <small>fat</small>
          </span>
        </div>
        <div className="macro-bar" title={`Protein: ${macros.proteinPct}%, Carbs: ${macros.carbsPct}%, Fat: ${macros.fatPct}%`}>
          <span className="macro-bar__segment macro-bar__segment--protein" style={{ width: `${macros.proteinPct}%` }} />
          <span className="macro-bar__segment macro-bar__segment--carbs" style={{ width: `${macros.carbsPct}%` }} />
          <span className="macro-bar__segment macro-bar__segment--fat" style={{ width: `${macros.fatPct}%` }} />
        </div>
      </div>
    );
  }

  return (
    <div className="nutrition-breakdown" aria-label="Detailed Nutrition Information">
      <div className="nutrition-breakdown__header">
        <div>
          <span className="eyebrow">Nutritional Breakdown</span>
          <h4>Per Serving ({product.servingSize || "Standard portion"})</h4>
        </div>
        <div className="nutrition-breakdown__cals">
          <span className="nutrition-breakdown__cals-val">{macros.calories}</span>
          <span className="nutrition-breakdown__cals-label">kcal</span>
        </div>
      </div>

      <div className="macro-bar macro-bar--large" aria-hidden="true">
        <span className="macro-bar__segment macro-bar__segment--protein" style={{ width: `${macros.proteinPct}%` }} />
        <span className="macro-bar__segment macro-bar__segment--carbs" style={{ width: `${macros.carbsPct}%` }} />
        <span className="macro-bar__segment macro-bar__segment--fat" style={{ width: `${macros.fatPct}%` }} />
      </div>

      <div className="macro-legend" aria-hidden="true">
        <span><span className="macro-legend__dot macro-legend__dot--protein" /> Protein ({macros.proteinPct}%)</span>
        <span><span className="macro-legend__dot macro-legend__dot--carbs" /> Carbs ({macros.carbsPct}%)</span>
        <span><span className="macro-legend__dot macro-legend__dot--fat" /> Healthy Fats ({macros.fatPct}%)</span>
      </div>

      <ul className="nutrition-grid">
        <li>
          <span className="nutrition-grid__label">Protein</span>
          <strong className="nutrition-grid__val">{macros.protein} g</strong>
        </li>
        <li>
          <span className="nutrition-grid__label">Carbohydrates</span>
          <strong className="nutrition-grid__val">{macros.carbs} g</strong>
        </li>
        <li>
          <span className="nutrition-grid__label">Healthy Fats</span>
          <strong className="nutrition-grid__val">{macros.fat} g</strong>
        </li>
        <li>
          <span className="nutrition-grid__label">Dietary Fiber</span>
          <strong className="nutrition-grid__val">{macros.fiber} g</strong>
        </li>
        <li>
          <span className="nutrition-grid__label">Natural Sugars</span>
          <strong className="nutrition-grid__val">{macros.sugar} g</strong>
        </li>
        <li>
          <span className="nutrition-grid__label">Prep Time</span>
          <strong className="nutrition-grid__val">{product.prepTime}</strong>
        </li>
      </ul>

      <p className="nutrition-note">
        *Nutritional values are calculated estimates based on fresh standard portions. No added refined sugars or artificial preservatives.
      </p>
    </div>
  );
}

