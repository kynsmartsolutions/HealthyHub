import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import type { Product } from "../data/products";
import { useCustomerCatalog } from "../hooks/useCustomerCatalog";
import {
  bowlBuilderConfig,
  bowlStyles,
  calculateBowlNutrition,
  calculateBowlPrice,
  ingredientIdsForProduct,
  ingredientOptions,
  ingredientProfileConflict,
  isIngredientAllowed,
  isIngredientAvailable,
  recommendations,
  searchBuilderOptions,
  validateBowlSelection,
  type BowlProfileRules,
  type BowlSizeId,
  type BowlStyleId,
  type FoodType,
  type IngredientCategory,
  type IngredientId,
  type Recommendation,
} from "../data/bowlBuilder";
import { formatINR } from "../lib/format";
import { useCart, type CustomBowlSelection } from "../context/CartContext";
import { useHealthProfile } from "../context/HealthProfileContext";
import { useToast } from "../context/ToastContext";
import { SmartImage } from "../components/SmartImage";

const foodTypes: { id: FoodType; label: string }[] = [
  { id: "fruit", label: "Fruit Bowl" },
  { id: "vegetarian", label: "Vegetarian Salad Bowl" },
  { id: "non-vegetarian", label: "Non-Vegetarian Salad Bowl" },
  { id: "healthy-meal", label: "Healthy Meal Bowl" },
  { id: "special", label: "Special Bowl" },
  { id: "custom", label: "Custom Combination" },
];

const suggestions: Partial<Record<IngredientId, IngredientId[]>> = {
  mango: ["banana", "pineapple"],
  cucumber: ["tomato", "sweetCorn"],
  tomato: ["cucumber", "lettuce", "sweetCorn"],
  grilledChicken: ["lettuce", "cucumber", "tomato"],
  chickpeas: ["paneer", "sprouts"],
  sprouts: ["paneer", "chickpeas"],
  paneer: ["chickpeas", "sprouts"],
};

const previewImagePositions: Partial<Record<IngredientId, string>> = {
  apple: "center 82%",
  banana: "8% 94%",
  mango: "center 48%",
  watermelon: "center 52%",
  pineapple: "center 36%",
  papaya: "center 52%",
  grapes: "96% 4%",
  orange: "center 40%",
};

  const categoryTitles: Partial<Record<IngredientCategory, string>> = {
    fruit: "Fruits",
    vegetarian: "Vegetarian Salad Ingredients",
    "non-vegetarian": "Non-Vegetarian Salad Ingredients",
    topping: "Toppings and Add-ons",
    grain: "Grains",
    protein: "Proteins",
  };

type TierFilter = "all" | "everyday" | "seasonal" | "premium";

const tierFilters: { id: TierFilter; label: string }[] = [
  { id: "all", label: "All fruits" },
  { id: "everyday", label: "Everyday" },
  { id: "seasonal", label: "Seasonal" },
  { id: "premium", label: "Premium" },
];

const BOWL_DRAFT_KEY = "healthyhub_bowl_draft_v1";

interface BowlDraft {
  size: BowlSizeId | null;
  style: BowlStyleId | null;
  foodType: FoodType;
  quantities: Partial<Record<IngredientId, number>>;
}

function readBowlDraft(): BowlDraft | null {
  try {
    const raw = sessionStorage.getItem(BOWL_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<BowlDraft>;
    const size =
      parsed.size && Object.prototype.hasOwnProperty.call(bowlBuilderConfig.sizes, parsed.size)
        ? parsed.size
        : null;
    const style = parsed.style && bowlStyles.some((option) => option.id === parsed.style)
      ? parsed.style
      : null;
    const foodType = foodTypes.some((option) => option.id === parsed.foodType)
      ? parsed.foodType!
      : "fruit";
    const quantities: Partial<Record<IngredientId, number>> = {};
    if (parsed.quantities && typeof parsed.quantities === "object") {
      (Object.entries(parsed.quantities) as [IngredientId, number][]).forEach(([id, quantity]) => {
        if (
          ingredientOptions.some((option) => option.id === id) &&
          Number.isInteger(quantity) &&
          quantity > 0
        ) {
          quantities[id] = Math.min(99, quantity);
        }
      });
    }
    return { size, style, foodType, quantities };
  } catch {
    return null;
  }
}

function writeBowlDraft(draft: BowlDraft) {
  try {
    sessionStorage.setItem(BOWL_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // ignore storage failures
  }
}

function clearBowlDraft() {
  try {
    sessionStorage.removeItem(BOWL_DRAFT_KEY);
  } catch {
    // ignore storage failures
  }
}

function sizeIdFromSelection(sizeId?: string, sizeName?: string): BowlSizeId | null {
  if (sizeId && Object.prototype.hasOwnProperty.call(bowlBuilderConfig.sizes, sizeId)) {
    return sizeId as BowlSizeId;
  }
  const match = (
    Object.entries(bowlBuilderConfig.sizes) as [BowlSizeId, (typeof bowlBuilderConfig.sizes)[BowlSizeId]][]
  ).find(([, option]) => option.name === sizeName);
  return match?.[0] ?? null;
}

function styleIdFromSelection(styleId?: string, styleName?: string): BowlStyleId | null {
  if (styleId && bowlStyles.some((option) => option.id === styleId)) {
    return styleId as BowlStyleId;
  }
  return bowlStyles.find((option) => option.name === styleName)?.id ?? null;
}

function foodTypeFromSelection(foodTypeId?: string, foodTypeLabel?: string): FoodType {
  if (foodTypeId && foodTypes.some((option) => option.id === foodTypeId)) {
    return foodTypeId as FoodType;
  }
  if (foodTypeLabel) {
    const match = foodTypes.find((option) => option.label === foodTypeLabel);
    if (match) return match.id;
    const lower = foodTypeLabel.toLowerCase();
    if (lower.includes("fruit")) return "fruit";
    if (lower.includes("non")) return "non-vegetarian";
    if (lower.includes("vegetarian")) return "vegetarian";
    if (lower.includes("meal")) return "healthy-meal";
    if (lower.includes("special")) return "special";
    if (lower.includes("custom")) return "custom";
  }
  return "fruit";
}

function quantitiesFromSelection(selection: CustomBowlSelection): Partial<Record<IngredientId, number>> {
  const quantities: Partial<Record<IngredientId, number>> = {};
  [...selection.ingredients, ...selection.toppings].forEach((item) => {
    const option =
      ingredientOptions.find((ingredient) => ingredient.id === item.id) ??
      ingredientOptions.find(
        (ingredient) => ingredient.name.toLocaleLowerCase() === item.name.toLocaleLowerCase(),
      );
    if (option && item.portions > 0) {
      quantities[option.id] = Math.min(99, item.portions);
    }
  });
  return quantities;
}

function calculateSizeForPortions(portionCount: number): BowlSizeId {
  const neededGrams = portionCount * bowlBuilderConfig.portionGrams;
  return (
    (Object.entries(bowlBuilderConfig.sizes) as [BowlSizeId, (typeof bowlBuilderConfig.sizes)[BowlSizeId]][])
      .find(([, option]) => option.capacityGrams >= neededGrams)?.[0] ?? "premium"
  );
}

function getPieceCoords(
  ingredientId: string,
  pieceIndex: number,
  totalIngredients: number,
  ingredientIndex: number,
) {
  let hash = 0;
  for (let i = 0; i < ingredientId.length; i++) {
    hash = (hash * 31 + ingredientId.charCodeAt(i)) & 0xffffffff;
  }
  const sectorAngle = (2 * Math.PI * ingredientIndex) / Math.max(1, totalIngredients);
  const angleJitter = (((Math.abs(hash * (pieceIndex + 3)) % 100) / 100) - 0.5) * 0.45;
  const angle = sectorAngle + angleJitter;
  const distRatio = 0.12 + (((Math.abs(hash * 19 + pieceIndex * 37)) % 100) / 100) * 0.3;
  const x = 50 + Math.cos(angle) * distRatio * 42;
  const y = 48 + Math.sin(angle) * distRatio * 32;
  const rot = ((Math.abs(hash + pieceIndex * 43)) % 24) - 12;
  const scale = 0.94 + ((Math.abs(hash + pieceIndex * 19)) % 13) / 100;
  return {
    x: Math.max(16, Math.min(84, x)),
    y: Math.max(18, Math.min(80, y)),
    rot,
    scale,
  };
}

type BuilderIngredient = (typeof ingredientOptions)[number];

function BowlPreview({
  style,
  size,
  ingredients,
  quantities,
  compact = false,
  onRemoveIngredient,
}: {
  style: BowlStyleId | null;
  size: BowlSizeId | null;
  ingredients: BuilderIngredient[];
  quantities: Partial<Record<IngredientId, number>>;
  compact?: boolean;
  onRemoveIngredient?: (id: IngredientId) => void;
}) {
  const currentStyle = bowlStyles.find((option) => option.id === style) ?? bowlStyles[0];
  const styleName = style ? currentStyle.name : "Classic Round Bowl";
  const chosenSize = size ? bowlBuilderConfig.sizes[size] : null;
  const sizeName = chosenSize ? chosenSize.name : "Regular";
  const capacityGrams = chosenSize
    ? chosenSize.capacityGrams
    : bowlBuilderConfig.sizes.regular.capacityGrams;
  const totalPortions = ingredients.reduce(
    (sum, item) => sum + (quantities[item.id] ?? 0),
    0,
  );
  const totalGrams = totalPortions * bowlBuilderConfig.portionGrams;
  const fillPercent = Math.min(100, Math.round((totalGrams / capacityGrams) * 100));

  const description = ingredients.length
    ? ingredients
        .map((ing) => `${ing.name} × ${quantities[ing.id] ?? 0} (${(quantities[ing.id] ?? 0) * bowlBuilderConfig.portionGrams} g)`)
        .join(", ")
    : "No ingredients selected";

  return (
    <div
      className={`bowl-preview ${compact ? "bowl-preview--compact" : ""}`}
      data-style={currentStyle.id}
      data-size={size ?? "regular"}
      role="region"
      aria-label={`${styleName}, ${sizeName} bowl preview with ${description}`}
    >
      {!compact && (
        <div className="bowl-preview__header">
          <div className="bowl-preview__title-wrap">
            <span className="bowl-preview__badge">{styleName}</span>
            <span className="bowl-preview__size-badge">
              {chosenSize ? chosenSize.name : "Select size"}
            </span>
          </div>
          <div
            className="bowl-preview__capacity-gauge"
            title={`${totalGrams} g of ${capacityGrams} g capacity`}
          >
            <span className="bowl-preview__capacity-text">
              {totalGrams} g / {capacityGrams} g ({fillPercent}%)
            </span>
            <div className="bowl-preview__progress-track" aria-hidden="true">
              <div
                className={`bowl-preview__progress-bar ${
                  fillPercent >= 100 ? "is-full" : fillPercent >= 80 ? "is-near" : ""
                }`}
                style={{ width: `${fillPercent}%` }}
              />
            </div>
          </div>
        </div>
      )}

      <div className="bowl-preview__stage">
        <div
          className="bowl-preview__vessel-wrap"
          data-size={size ?? "regular"}
        >
          <img
            src={currentStyle.image}
            alt={currentStyle.name}
            className="bowl-preview__vessel-img"
            draggable={false}
          />

          <div
            className="bowl-preview__basin"
            data-style={currentStyle.id}
          >
            {ingredients.length === 0 ? (
              <div className="bowl-preview__empty">
                <strong>Build your fruit bowl</strong>
                <span>Choose a serving size, then add fruit to see your combination take shape.</span>
              </div>
            ) : (
              ingredients.flatMap((ingredient, ingredientIndex) => {
                const quantity = quantities[ingredient.id] ?? 0;
                if (quantity <= 0) return [];
                const { x, y, rot, scale } = getPieceCoords(
                  ingredient.id,
                  ingredientIndex,
                  ingredients.length,
                  ingredientIndex,
                );
                const pieceWidth = Math.min(54, 34 + quantity * 4);
                const isDrizzle =
                  ingredient.id === "honey" ||
                  ingredient.id === "saladDressing" ||
                  ingredient.id === "yogurt";
                return (
                  <div
                    key={ingredient.id}
                    className={`bowl-preview__photo-piece ${isDrizzle ? "bowl-preview__photo-piece--drizzle" : ""}`}
                    style={{
                      left: `${x}%`,
                      top: `${y}%`,
                      width: `${pieceWidth}%`,
                      transform: `translate(-50%, -50%) rotate(${rot}deg) scale(${scale})`,
                      zIndex: 20 + ingredientIndex,
                    }}
                  >
                    <img
                      src={ingredient.image}
                      alt=""
                      className="bowl-preview__photo"
                      style={{ objectPosition: previewImagePositions[ingredient.id] ?? "center" }}
                      draggable={false}
                    />
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {!compact && ingredients.length > 0 && (
        <div className="bowl-preview__tags-section">
          <span className="bowl-preview__tags-title">Inside your bowl:</span>
          <ul className="bowl-preview__tags-list">
            {ingredients.map((ing) => {
              const qty = quantities[ing.id] ?? 0;
              return (
                <li key={ing.id}>
                  <button
                    type="button"
                    className="bowl-preview__tag"
                    onClick={() => onRemoveIngredient?.(ing.id)}
                    title={`Remove 1 portion of ${ing.name}`}
                    aria-label={`Remove one portion of ${ing.name} from preview`}
                  >
                    <img
                      src={ing.image}
                      alt=""
                      className="bowl-preview__tag-img"
                    />
                    <span className="bowl-preview__tag-name">
                      {ing.name} × {qty}
                    </span>
                    <span className="bowl-preview__tag-remove" aria-hidden="true">
                      ✕
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {!compact && (
        <div className="bowl-preview__footer-note" aria-hidden="true">
          Ingredient photography updates with your selection. Portions and final plating may vary.
        </div>
      )}
    </div>
  );
}

export function FruitBowlBuilderPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const editParam = searchParams.get("edit");
  const productParam = searchParams.get("product");
  const { add, update, lines, open } = useCart();
  const { profile } = useHealthProfile();
  const { notify } = useToast();
  const { products } = useCustomerCatalog();
  const [initialDraft] = useState(readBowlDraft);
  const editLine = useMemo(
    () => (editParam ? lines.find((line) => line.id === editParam && line.customBowl) : undefined),
    [editParam, lines],
  );
  const initialSelection = editLine?.customBowl;
  const initialSize = initialSelection
    ? sizeIdFromSelection(initialSelection.sizeId, initialSelection.size)
    : initialDraft?.size ?? null;
  const initialStyle = initialSelection
    ? styleIdFromSelection(initialSelection.styleId, initialSelection.style) ?? "classic"
    : initialDraft?.style ?? "classic";
  const initialFoodType = initialSelection
    ? foodTypeFromSelection(initialSelection.foodTypeId, initialSelection.foodType)
    : initialDraft?.foodType ?? "fruit";
  const initialQuantities = initialSelection
    ? quantitiesFromSelection(initialSelection)
    : initialDraft?.quantities ?? {};

  const [size, setSize] = useState<BowlSizeId | null>(initialSize);
  const [style, setStyle] = useState<BowlStyleId | null>(initialStyle);
  const [foodType, setFoodType] = useState<FoodType>(initialFoodType);
  const [quantities, setQuantities] = useState<Partial<Record<IngredientId, number>>>(initialQuantities);
  const [editingId, setEditingId] = useState<string | null>(editLine?.id ?? null);
  const [search, setSearch] = useState("");
  const [recommendationName, setRecommendationName] = useState(editLine ? "Your saved custom bowl" : "");
  const [validationMessage, setValidationMessage] = useState("");
  const [limitMessage, setLimitMessage] = useState("");
  const [tierFilter, setTierFilter] = useState<TierFilter>("all");
  const profileRules = useMemo<BowlProfileRules | undefined>(
    () =>
      profile
        ? {
            allergens: profile.allergens,
            vegetarianOnly: profile.dietaryPreference === "veg",
          }
        : undefined,
    [profile],
  );
  const profileHasRules = Boolean(
    profile && (profile.allergens.length > 0 || profile.dietaryPreference === "veg"),
  );
  const [respectProfile, setRespectProfile] = useState(profileHasRules);
  const activeProfileRules = respectProfile ? profileRules : undefined;
  const [draftRestored, setDraftRestored] = useState(
    Boolean(
      initialDraft &&
        !editParam &&
        !productParam &&
        (initialDraft.size || initialDraft.style || Object.keys(initialDraft.quantities).length > 0),
    ),
  );

  const selectedIngredients = useMemo(
    () => ingredientOptions.filter((option) => (quantities[option.id] ?? 0) > 0),
    [quantities],
  );
  const selectedFood = selectedIngredients.filter((option) => option.category !== "topping");
  const selectedToppings = selectedIngredients.filter((option) => option.category === "topping");
  const totalPortions = selectedIngredients.reduce(
    (sum, ingredient) => sum + (quantities[ingredient.id] ?? 0),
    0,
  );
  const totalGrams = totalPortions * bowlBuilderConfig.portionGrams;
  const selectedSize = size ? bowlBuilderConfig.sizes[size] : null;
  const selectedStyle = bowlStyles.find((option) => option.id === style);
  const exceedsCapacity = Boolean(selectedSize && totalGrams > selectedSize.capacityGrams);
  const limitReached = Boolean(selectedSize && totalGrams >= selectedSize.capacityGrams);
  const price = calculateBowlPrice(size, style, quantities);
  const bowlNutrition = useMemo(() => calculateBowlNutrition(quantities), [quantities]);
  const searchResults = useMemo(() => searchBuilderOptions(search, products), [search, products]);

  const visibleCategories: IngredientCategory[] =
    foodType === "fruit"
      ? ["fruit", "topping"]
      : foodType === "vegetarian"
        ? ["vegetarian", "topping"]
        : foodType === "non-vegetarian"
          ? ["vegetarian", "non-vegetarian", "topping"]
          : ["fruit", "vegetarian", "non-vegetarian", "topping"];
  const visibleIngredients = ingredientOptions.filter(
    (option) => visibleCategories.includes(option.category) && isIngredientAllowed(option.id, foodType),
  );
  const visibleRecommendations = recommendations;

  const changeFoodType = (nextType: FoodType) => {
    const removed = selectedIngredients.filter(
      (ingredient) => !isIngredientAllowed(ingredient.id, nextType),
    );
    setQuantities((current) => {
      const next = { ...current };
      removed.forEach((ingredient) => delete next[ingredient.id]);
      return next;
    });
    setFoodType(nextType);
    setRecommendationName("");
    setValidationMessage("");
    setLimitMessage("");
    if (removed.length > 0) {
      setValidationMessage(
        `Switched to ${foodTypes.find((option) => option.id === nextType)?.label}. Removed incompatible selections: ${removed.map((ingredient) => ingredient.name).join(", ")}.`,
      );
    }
  };

  const changeQuantity = (id: IngredientId, change: number) => {
    const option = ingredientOptions.find((ingredient) => ingredient.id === id);
    if (!option) return;
    if (change > 0 && option.availability === "unavailable") {
      setValidationMessage(`${option.name} is currently unavailable. Choose another ingredient.`);
      return;
    }
    if (change > 0 && activeProfileRules) {
      const conflict = ingredientProfileConflict(id, activeProfileRules);
      if (conflict) {
        setValidationMessage(
          `${option.name}: ${conflict}. Turn off “Match my saved profile” or choose another ingredient.`,
        );
        return;
      }
    }
    if (change > 0 && size === null) {
      setValidationMessage("Choose a bowl size before selecting ingredients.");
      return;
    }
    const currentQuantity = quantities[id] ?? 0;
    const nextQuantity = Math.max(0, Math.min(99, currentQuantity + change));
    const nextGrams = (totalPortions - currentQuantity + nextQuantity) * bowlBuilderConfig.portionGrams;
    if (change > 0 && selectedSize && nextGrams > selectedSize.capacityGrams) {
      setLimitMessage(`Serving limit reached. ${selectedSize.name} allows up to ${selectedSize.capacityGrams} g.`);
      return;
    }
    setQuantities((current) => {
      const next = { ...current };
      if (nextQuantity === 0) delete next[id];
      else next[id] = nextQuantity;
      return next;
    });
    setLimitMessage("");
    setValidationMessage("");
    setRecommendationName("");
  };

  const selectIngredient = (id: IngredientId) => {
    const option = ingredientOptions.find((ingredient) => ingredient.id === id);
    if (!option) return;
    if (option.availability === "unavailable") {
      setValidationMessage(`${option.name} is currently unavailable. Choose another ingredient.`);
      return;
    }
    if (activeProfileRules) {
      const conflict = ingredientProfileConflict(id, activeProfileRules);
      if (conflict) {
        setValidationMessage(
          `${option.name}: ${conflict}. Turn off “Match my saved profile” or choose another ingredient.`,
        );
        return;
      }
    }
    if (size === null) {
      setValidationMessage("Choose a bowl size before selecting ingredients.");
      return;
    }
    let nextType: FoodType =
      option.category === "fruit"
        ? foodType === "custom" || foodType === "special" || foodType === "healthy-meal" ? foodType : "fruit"
        : option.category === "non-vegetarian"
          ? "non-vegetarian"
          : option.category === "vegetarian"
            ? (foodType === "non-vegetarian" ? "non-vegetarian" : (foodType === "special" || foodType === "healthy-meal" ? foodType : "vegetarian"))
            : (foodType === "special" || foodType === "healthy-meal" ? foodType : foodType);
    if (option.category === "topping" && !isIngredientAllowed(id, nextType)) {
      nextType = option.allowedTypes?.[0] ?? "fruit";
    }
    const incompatible = selectedIngredients.filter(
      (ingredient) => !isIngredientAllowed(ingredient.id, nextType),
    );
    const nextQuantities = { ...quantities };
    incompatible.forEach((ingredient) => delete nextQuantities[ingredient.id]);
    if ((nextQuantities[id] ?? 0) >= 99) {
      setValidationMessage("A maximum of 99 portions per ingredient is allowed.");
      return;
    }
    const sizeToUse = size;
    const selectedAfterSwitch = Object.values(nextQuantities).reduce(
      (sum, quantity) => sum + (quantity ?? 0),
      0,
    );
    if (
      (selectedAfterSwitch + 1) * bowlBuilderConfig.portionGrams >
      bowlBuilderConfig.sizes[sizeToUse].capacityGrams
    ) {
      setLimitMessage(
        `Serving limit reached. ${bowlBuilderConfig.sizes[sizeToUse].name} allows up to ${bowlBuilderConfig.sizes[sizeToUse].capacityGrams} g.`,
      );
      return;
    }
    if (nextType !== foodType) setFoodType(nextType);
    nextQuantities[id] = (nextQuantities[id] ?? 0) + 1;
    setQuantities(nextQuantities);
    setValidationMessage(
      incompatible.length > 0
        ? `Changed food type. Removed incompatible selections: ${incompatible.map((ingredient) => ingredient.name).join(", ")}.`
        : "",
    );
    setLimitMessage("");
    setRecommendationName("");
    setSearch("");
  };

  const selectCombination = (
    ids: readonly string[],
    nextType: FoodType,
    name: string,
    keepToppings = true,
  ) => {
    const nextQuantities: Partial<Record<IngredientId, number>> = {};
    const skipped: string[] = [];
    ids.forEach((rawId) => {
      const option = ingredientOptions.find((ingredient) => ingredient.id === rawId);
      if (!option) return;
      const profileConflict = activeProfileRules
        ? ingredientProfileConflict(option.id, activeProfileRules)
        : null;
      if (
        isIngredientAllowed(option.id, nextType) &&
        isIngredientAvailable(option.id) &&
        !profileConflict
      ) {
        nextQuantities[option.id] = 1;
      } else {
        skipped.push(option.name);
      }
    });
    const keptToppings = (keepToppings ? selectedToppings : [])
      .filter((topping) => {
        const profileConflict = activeProfileRules
          ? ingredientProfileConflict(topping.id, activeProfileRules)
          : null;
        return (
          isIngredientAllowed(topping.id, nextType) &&
          isIngredientAvailable(topping.id) &&
          !profileConflict
        );
      })
      .reduce<Partial<Record<IngredientId, number>>>((result, topping) => {
        result[topping.id] = quantities[topping.id] ?? 0;
        return result;
      }, {});
    const combinedQuantities = { ...keptToppings, ...nextQuantities };
    const neededGrams = Object.values(combinedQuantities).reduce(
      (sum, quantity) => sum + (quantity ?? 0) * bowlBuilderConfig.portionGrams,
      0,
    );
    const availableSize = calculateSizeForPortions(Object.keys(combinedQuantities).length);
    const currentCapacity = size ? bowlBuilderConfig.sizes[size].capacityGrams : 0;
    setSize(size && currentCapacity >= neededGrams ? size : availableSize);
    setStyle((current) => current ?? "classic");
    setFoodType(nextType);
    setQuantities(combinedQuantities);
    setRecommendationName(name);
    setSearch("");
    setValidationMessage(
      skipped.length > 0
        ? `Not added: ${skipped.join(", ")}. These ingredients are unavailable, outside this food type, or conflict with your saved profile.`
        : "",
    );
    setLimitMessage("");
  };

  const selectRecommendation = (combination: Recommendation) => {
    selectCombination(combination.ingredients, combination.type, combination.name);
  };

  const selectProduct = (product: Product) => {
    const nextType: FoodType = product.categorySlug.includes("fruit")
      ? "fruit"
      : product.diet === "non-veg"
        ? "non-vegetarian"
        : "vegetarian";
    const ids = ingredientIdsForProduct(product.ingredients).filter((id) => {
      const profileConflict = activeProfileRules
        ? ingredientProfileConflict(id, activeProfileRules)
        : null;
      return isIngredientAllowed(id, nextType) && isIngredientAvailable(id) && !profileConflict;
    });
    if (ids.length === 0) {
      setValidationMessage(`No supported builder ingredients were found for ${product.name}.`);
      return;
    }
    selectCombination(ids, nextType, product.name, false);
  };

  const resetBowl = () => {
    setSize(null);
    setStyle("classic");
    setFoodType("fruit");
    setQuantities({});
    setEditingId(null);
    setRecommendationName("");
    setSearch("");
    setTierFilter("all");
    setValidationMessage("");
    setLimitMessage("");
    setDraftRestored(false);
    clearBowlDraft();
    if (editParam || productParam) setSearchParams({}, { replace: true });
  };

  const addCustomBowl = () => {
    const validation = validateBowlSelection({
      size,
      style,
      foodType,
      quantities,
      profileRules: activeProfileRules,
    });
    if (!validation.valid) {
      setValidationMessage(validation.errors[0]);
      setLimitMessage("");
      return;
    }
    if (!size || !style) return;

    const chosenSize = bowlBuilderConfig.sizes[size];
    const chosenStyle = bowlStyles.find((option) => option.id === style);
    if (!chosenStyle) {
      setValidationMessage("Choose a valid bowl style before adding your custom bowl.");
      return;
    }

    const ingredients = selectedFood.map((ingredient) => ({
      id: ingredient.id,
      name: ingredient.name,
      portions: quantities[ingredient.id] ?? 0,
      grams: (quantities[ingredient.id] ?? 0) * bowlBuilderConfig.portionGrams,
    }));
    const toppings = selectedToppings.map((topping) => ({
      id: topping.id,
      name: topping.name,
      portions: quantities[topping.id] ?? 0,
      grams: (quantities[topping.id] ?? 0) * bowlBuilderConfig.portionGrams,
    }));
    const configuration: CustomBowlSelection = {
      size: chosenSize.name,
      style: chosenStyle.name,
      foodType: foodTypes.find((option) => option.id === foodType)?.label ?? foodType,
      sizeId: size,
      styleId: style,
      foodTypeId: foodType,
      totalGrams: validation.totalGrams,
      ingredients,
      toppings,
      calories: bowlNutrition.calories,
      protein: bowlNutrition.protein,
    };
    const signature = [
      size,
      style,
      foodType,
      ingredients.map((ingredient) => `${ingredient.id}:${ingredient.portions}`).join(","),
      toppings.map((topping) => `${topping.id}:${topping.portions}`).join(","),
    ].join("|");
    const cartItem = {
      id: `custom-bowl:${signature}`,
      slug: "custom-fruit-bowl",
      name: `${chosenSize.name} Custom Bowl`,
      price: validation.price.total,
      image: chosenStyle.image,
      alt: `${chosenStyle.name}, illustrative image`,
      customBowl: configuration,
    };

    if (editingId && lines.some((line) => line.id === editingId)) {
      update(editingId, cartItem);
      setEditingId(null);
      setSearchParams({}, { replace: true });
      notify(`${chosenSize.name} custom bowl updated in your cart`);
      open();
    } else {
      add(cartItem, 1);
      notify(`${chosenSize.name} custom bowl added to your cart`);
    }
    setValidationMessage("");
  };

  const appliedPrefill = useRef<string | null>(null);

  useEffect(() => {
    const prefillKey = editParam
      ? `edit:${editParam}`
      : productParam
        ? `product:${productParam}`
        : "";
    if (!prefillKey || appliedPrefill.current === prefillKey) return;
    if (productParam && products.length === 0) return;
    appliedPrefill.current = prefillKey;

    if (editParam) {
      const line = lines.find((item) => item.id === editParam && item.customBowl);
      if (!line?.customBowl) {
        setValidationMessage("That saved custom bowl is no longer in your cart.");
        return;
      }
      setSize(sizeIdFromSelection(line.customBowl.sizeId, line.customBowl.size));
      setStyle(styleIdFromSelection(line.customBowl.styleId, line.customBowl.style));
      setFoodType(foodTypeFromSelection(line.customBowl.foodTypeId, line.customBowl.foodType));
      setQuantities(quantitiesFromSelection(line.customBowl));
      setEditingId(line.id);
      setRecommendationName("Your saved custom bowl");
      setDraftRestored(false);
      setValidationMessage("Editing your saved custom bowl. Update it when you are ready.");
      return;
    }

    const product = products.find((item) => item.slug === productParam);
    if (!product) {
      setValidationMessage("That menu item could not be found. Start a fresh bowl below.");
      return;
    }
    const nextType: FoodType = product.categorySlug.includes("fruit")
      ? "fruit"
      : product.diet === "non-veg"
        ? "non-vegetarian"
        : "vegetarian";
    const matchedIds = ingredientIdsForProduct(product.ingredients);
    const usableIds = matchedIds.filter((id) => {
      const profileConflict = activeProfileRules
        ? ingredientProfileConflict(id, activeProfileRules)
        : null;
      return isIngredientAllowed(id, nextType) && isIngredientAvailable(id) && !profileConflict;
    });
    if (usableIds.length === 0) {
      setValidationMessage(`No supported builder ingredients were found for ${product.name}.`);
      return;
    }
    setSize(calculateSizeForPortions(usableIds.length));
    setStyle("classic");
    setFoodType(nextType);
    setQuantities(
      usableIds.reduce<Partial<Record<IngredientId, number>>>((result, id) => {
        result[id] = 1;
        return result;
      }, {}),
    );
    setEditingId(null);
    setRecommendationName(`${product.name} ingredients`);
    setDraftRestored(false);
    setLimitMessage("");
    setValidationMessage(
      usableIds.length < matchedIds.length
        ? `Prefilled ${product.name}. Ingredients unavailable or conflicting with your saved profile were skipped.`
        : `Prefilled the ingredients from ${product.name}. Adjust portions, then choose your size and bowl style.`,
    );
  }, [editParam, productParam, lines, activeProfileRules, products]);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (!size && !style && Object.keys(quantities).length === 0) {
        clearBowlDraft();
        return;
      }
      writeBowlDraft({ size, style, foodType, quantities });
    }, 200);
    return () => window.clearTimeout(timeout);
  }, [size, style, foodType, quantities]);

  const selectedIds = new Set(selectedIngredients.map((ingredient) => ingredient.id));
  const suggestedIds = Array.from(
    new Set(selectedFood.flatMap((ingredient) => suggestions[ingredient.id] ?? [])),
  ).filter((id) => {
    if (selectedIds.has(id) || !isIngredientAllowed(id, foodType) || !isIngredientAvailable(id)) {
      return false;
    }
    const profileConflict = activeProfileRules
      ? ingredientProfileConflict(id, activeProfileRules)
      : null;
    return !profileConflict && ingredientOptions.some((ingredient) => ingredient.id === id);
  });
  const suggestedGrams = totalGrams + bowlBuilderConfig.portionGrams;
  const suggestionsFit = Boolean(selectedSize && suggestedGrams <= selectedSize.capacityGrams);
  const selectedProfileConflict = activeProfileRules
    ? selectedIngredients.find((ingredient) =>
        ingredientProfileConflict(ingredient.id, activeProfileRules),
      )
    : undefined;

  return (
    <article className="bowl-builder">
      <header className="menu-hero bowl-builder__hero">
        <div className="container">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <ol>
              <li><Link to="/">Home</Link></li>
              <li><Link to="/menu">Menu</Link></li>
              <li aria-current="page">Build Your Own Fruit Bowl</li>
            </ol>
          </nav>
          <span className="eyebrow">Made your way</span>
          <h1>Build Your Own Fruit Bowl</h1>
          <p className="page__lead">
            Choose your favourite fresh fruits, customize your bowl and create a combination you love.
          </p>
          <div className="bowl-builder__search">
            <label htmlFor="builder-search">Find ingredients or menu ideas</label>
            <div className="bowl-builder__search-field">
              <input
                id="builder-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search fruits, salads, vegetables, chicken, eggs..."
                autoComplete="off"
              />
              {search && (
                <button type="button" className="btn btn--ghost btn--sm" onClick={() => setSearch("")}>
                  Clear search
                </button>
              )}
            </div>
            {search.trim() && (
              <div className="bowl-builder__search-results" aria-live="polite">
                {searchResults.ingredients.length === 0 && searchResults.products.length === 0 ? (
                  <p>No matching ingredients or menu items. Try another search.</p>
                ) : (
                  <>
                    {searchResults.ingredients.length > 0 && (
                      <section aria-label="Matching ingredients">
                        <h2>Ingredients</h2>
                        <ul>
                          {searchResults.ingredients.map((ingredient) => {
                            const unavailable = !isIngredientAvailable(ingredient.id);
                            const profileConflict = activeProfileRules
                              ? ingredientProfileConflict(ingredient.id, activeProfileRules)
                              : null;
                            return (
                              <li key={ingredient.id}>
                                <SmartImage src={ingredient.image} alt="" className="bowl-search-result__image" />
                                <span>
                                  {ingredient.name}{" "}
                                  <small>
                                    {formatINR(ingredient.price)} / 50 g
                                    {unavailable ? " · Unavailable" : ""}
                                    {profileConflict ? ` · ${profileConflict}` : ""}
                                  </small>
                                </span>
                                <button
                                  type="button"
                                  className="btn btn--ghost btn--sm"
                                  onClick={() => selectIngredient(ingredient.id)}
                                  disabled={unavailable || Boolean(profileConflict)}
                                >
                                  {unavailable
                                    ? "Unavailable"
                                    : quantities[ingredient.id]
                                      ? "Add another"
                                      : "Add"}
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      </section>
                    )}
                    {searchResults.products.length > 0 && (
                      <section aria-label="Matching menu items">
                        <h2>Menu items</h2>
                        <ul>
                          {searchResults.products.slice(0, 5).map((product) => (
                            <li key={product.id}>
                              <SmartImage src={product.image} alt="" className="bowl-search-result__image" />
                              <span>{product.name} <small>{product.categoryName}</small></span>
                              <button
                                type="button"
                                className="btn btn--ghost btn--sm"
                                onClick={() => selectProduct(product)}
                              >
                                Use combination
                              </button>
                            </li>
                          ))}
                        </ul>
                      </section>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="container bowl-builder__layout">
        <div className="bowl-builder__main">
          {draftRestored && (
            <div className="bowl-builder__resume" role="status">
              <span>We restored your saved bowl from this browser session.</span>
              <button type="button" className="btn btn--ghost btn--sm" onClick={resetBowl}>
                Start fresh
              </button>
            </div>
          )}
          <section className="bowl-builder__section" aria-labelledby="bowl-size-title">
            <div className="bowl-builder__section-heading">
              <span className="eyebrow">Step 1</span>
              <h2 id="bowl-size-title">Choose your serving size</h2>
              <p>Each portion is 50 g. Choose a capacity to get started.</p>
            </div>
            <div className="bowl-builder__sizes">
              {(Object.entries(bowlBuilderConfig.sizes) as [BowlSizeId, (typeof bowlBuilderConfig.sizes)[BowlSizeId]][]).map(
                ([id, option]) => (
                  <button
                    type="button"
                    key={id}
                    className={`bowl-size-card ${size === id ? "is-selected" : ""}`}
                    onClick={() => {
                      setSize(id);
                      setValidationMessage("");
                      setLimitMessage(
                        totalGrams > option.capacityGrams
                          ? `Your current selection is ${totalGrams} g. ${option.name} allows ${option.capacityGrams} g; reduce ingredients to continue.`
                          : "",
                      );
                    }}
                    aria-pressed={size === id}
                  >
                    <span className="bowl-size-card__content">
                      <strong>{option.name}</strong>
                      <span>Up to {option.capacityGrams} g</span>
                      <b>{formatINR(option.basePrice)} base</b>
                    </span>
                  </button>
                ),
              )}
            </div>
            <details className="bowl-builder__style-options">
              <summary>
                Bowl presentation <span>Optional · {selectedStyle?.name ?? "Classic Round Bowl"}</span>
              </summary>
              <ul className="bowl-style-grid">
                {bowlStyles
                  .filter((option: any) => {
                    if (foodType === "fruit") return option.category === "fruit" || !option.category;
                    if (foodType === "vegetarian") return option.category === "vegetarian-salad" || !option.category || option.category === "fruit";
                    if (foodType === "non-vegetarian") return option.category === "non-vegetarian-salad" || !option.category || option.category === "fruit" || option.category === "vegetarian-salad";
                    if (foodType === "healthy-meal") return option.category === "healthy-meal" || !option.category || option.category === "non-vegetarian-salad" || option.category === "vegetarian-salad" || option.category === "fruit";
                    if (foodType === "special") return option.category === "special" || !option.category;
                    return true;
                  })
                  .map((option) => (
                  <li key={option.id}>
                    <button
                      type="button"
                      className={`bowl-style-card ${style === option.id ? "is-selected" : ""}`}
                      onClick={() => {
                        setStyle(option.id);
                        setValidationMessage("");
                      }}
                      aria-pressed={style === option.id}
                    >
                      <div className="bowl-style-card__media">
                        <img
                          src={option.image}
                          alt=""
                          className="bowl-style-card__img"
                          loading="lazy"
                        />
                        <span className="bowl-style-card__indicator" aria-hidden="true">
                          {style === option.id ? "✓" : ""}
                        </span>
                      </div>
                      <span className="bowl-style-card__body">
                        <strong>{option.name}</strong>
                        <small>{option.additionalPrice === 0 ? "Included" : `+${formatINR(option.additionalPrice)}`}</small>
                      </span>
                    </button>
                  </li>
                  ))}
              </ul>
            </details>
          </section>

          <section className="bowl-builder__section" aria-labelledby="food-type-title">
            <div className="bowl-builder__section-heading">
              <span className="eyebrow">Step 2</span>
              <h2 id="food-type-title">Choose your ingredients</h2>
              <p>Build a fruit combination with individual portions, or choose a ready-made starting point below.</p>
            </div>
            <div className="bowl-builder__type-tabs" role="group" aria-label="Food type">
              {foodTypes.map((option) => (
                <button
                  type="button"
                  key={option.id}
                  className={foodType === option.id ? "is-active" : ""}
                  onClick={() => changeFoodType(option.id)}
                  aria-pressed={foodType === option.id}
                >
                  {option.label}
                </button>
              ))}
            </div>
            {recommendationName && (
              <p className="bowl-builder__recommendation-note">
                Using “{recommendationName}” as a starting point. Change quantities or add and remove ingredients below.
              </p>
            )}
            <div className="bowl-builder__filters">
              {visibleCategories.includes("fruit") && (
                <div className="bowl-builder__filter-group" role="group" aria-label="Filter fruits by collection">
                  <span className="bowl-builder__filter-label">Fruit collection</span>
                  {tierFilters.map((option) => (
                    <button
                      type="button"
                      key={option.id}
                      className={`bowl-builder__filter-chip ${tierFilter === option.id ? "is-active" : ""}`}
                      onClick={() => setTierFilter(option.id)}
                      aria-pressed={tierFilter === option.id}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              )}
              {profileHasRules && (
                <label className="bowl-builder__profile-toggle">
                  <input
                    type="checkbox"
                    checked={respectProfile}
                    onChange={(event) => setRespectProfile(event.target.checked)}
                  />
                  <span>
                    Match my saved profile
                    {profile?.allergens.length ? ` · avoid ${profile.allergens.join(", ")}` : ""}
                    {profile?.dietaryPreference === "veg" ? " · vegetarian" : ""}
                  </span>
                </label>
              )}
            </div>
            {validationMessage && (
              <p className="bowl-builder__error" role="alert">{validationMessage}</p>
            )}
            <div className="bowl-ingredient-groups">
              {visibleCategories.map((category) => {
                const options = visibleIngredients.filter(
                  (ingredient) =>
                    ingredient.category === category &&
                    (category !== "fruit" ||
                      tierFilter === "all" ||
                      ingredient.tier === tierFilter),
                );
                if (options.length === 0) return null;
                return (
                  <section key={category} aria-labelledby={`ingredients-${category}`}>
                    <div className="bowl-builder__section-heading">
                      <h3 id={`ingredients-${category}`}>{categoryTitles[category]}</h3>
                    </div>
                    <ul className="bowl-fruit-grid">
                      {options.map((ingredient) => {
                        const quantity = quantities[ingredient.id] ?? 0;
                        const unavailable = !isIngredientAvailable(ingredient.id);
                        const profileConflict = activeProfileRules
                          ? ingredientProfileConflict(ingredient.id, activeProfileRules)
                          : null;
                        const addDisabled =
                          !size ||
                          unavailable ||
                          Boolean(profileConflict) ||
                          Boolean(
                            selectedSize &&
                              totalGrams + bowlBuilderConfig.portionGrams > selectedSize.capacityGrams,
                          );
                        return (
                          <li
                            key={ingredient.id}
                            className={`bowl-fruit-card ${quantity > 0 ? "is-selected" : ""} ${unavailable ? "is-unavailable" : ""} ${profileConflict ? "is-profile-blocked" : ""}`}
                          >
                            <SmartImage src={ingredient.image} alt={`${ingredient.name} ingredient`} className="bowl-fruit-card__image" />
                            <div className="bowl-fruit-card__body">
                              <div>
                                <h3>{ingredient.name}</h3>
                                <p>{formatINR(ingredient.price)} / 50 g</p>
                                <div className="bowl-ingredient__badges">
                                  {ingredient.tier === "premium" && (
                                    <small className="bowl-ingredient__tag bowl-ingredient__tag--premium">Premium</small>
                                  )}
                                  {ingredient.tier === "seasonal" && (
                                    <small className="bowl-ingredient__tag bowl-ingredient__tag--seasonal">Seasonal</small>
                                  )}
                                  {ingredient.availability === "limited" && (
                                    <small className="bowl-ingredient__tag bowl-ingredient__tag--limited">Limited stock</small>
                                  )}
                                  {unavailable && (
                                    <small className="bowl-ingredient__tag bowl-ingredient__tag--unavailable">Unavailable</small>
                                  )}
                                  {ingredient.allergen && (
                                    <small className="bowl-ingredient__allergen">Contains {ingredient.allergen}</small>
                                  )}
                                  {profileConflict && (
                                    <small className="bowl-ingredient__tag bowl-ingredient__tag--conflict">{profileConflict}</small>
                                  )}
                                </div>
                              </div>
                              {quantity === 0 ? (
                                <button
                                  type="button"
                                  className="btn btn--ghost btn--sm"
                                  onClick={() => changeQuantity(ingredient.id, 1)}
                                  disabled={addDisabled}
                                  aria-label={`Add ${ingredient.name}`}
                                >
                                  {unavailable ? "Unavailable" : profileConflict ? "Not in profile" : "Add"}
                                </button>
                              ) : (
                                <div className="bowl-builder__quantity" role="group" aria-label={`${ingredient.name} quantity`}>
                                  <button type="button" onClick={() => changeQuantity(ingredient.id, -1)} aria-label={`Remove one ${ingredient.name}`}>−</button>
                                  <span>{quantity} · {quantity * bowlBuilderConfig.portionGrams} g</span>
                                  <button
                                    type="button"
                                    onClick={() => changeQuantity(ingredient.id, 1)}
                                    disabled={addDisabled}
                                    aria-label={`Add one ${ingredient.name}`}
                                  >
                                    +
                                  </button>
                                </div>
                              )}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
            </div>
            {limitReached && !exceedsCapacity && (
              <p className="bowl-builder__notice" role="status">
                Serving limit reached. Remove or reduce an ingredient before adding another portion.
              </p>
            )}
            {exceedsCapacity && selectedSize && (
              <p className="bowl-builder__error" role="alert">
                Your selection is {totalGrams} g, above the {selectedSize.capacityGrams} g limit. Reduce or remove ingredients.
              </p>
            )}
          </section>

          {suggestedIds.length > 0 && (
            <section className="bowl-builder__section" aria-labelledby="suggestions-title">
              <div className="bowl-builder__section-heading">
                <span className="eyebrow">Optional ideas</span>
                <h2 id="suggestions-title">Suggested with your selection</h2>
                <p>Suggestions are optional and are only added when you choose Add.</p>
              </div>
              <ul className="bowl-suggestion-list">
                {suggestedIds.map((id) => {
                  const ingredient = ingredientOptions.find((option) => option.id === id);
                  if (!ingredient) return null;
                  return (
                    <li key={id}>
                      <SmartImage src={ingredient.image} alt="" className="bowl-suggestion-list__image" />
                      <span>{ingredient.name} · {formatINR(ingredient.price)} / 50 g</span>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => changeQuantity(id, 1)}
                        disabled={!suggestionsFit}
                      >
                        Add
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section className="bowl-builder__section" aria-labelledby="recommendations-title">
            <div className="bowl-builder__section-heading">
              <span className="eyebrow">Sample ideas · not confirmed menu items</span>
              <h2 id="recommendations-title">Recommended Combinations for You</h2>
              <p>Choose a starting point, then customize its ingredients and portions.</p>
            </div>
            <ul className="bowl-recommendation-grid">
              {visibleRecommendations.map((combination) => (
                <li key={combination.id} className="bowl-recommendation-card">
                  <SmartImage src={combination.image} alt={`${combination.name} sample`} className="bowl-recommendation-card__image" />
                  <div className="bowl-recommendation-card__body">
                    <h3>{combination.name}</h3>
                    <p>{combination.description}</p>
                    <p className="bowl-recommendation-card__included">
                      {combination.ingredients
                        .map((id) => ingredientOptions.find((option) => option.id === id)?.name)
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                    <strong>Sample price {formatINR(combination.price)}</strong>
                    <button type="button" className="btn btn--ghost btn--sm" onClick={() => selectRecommendation(combination)}>
                      Customize this combination
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <p className="bowl-builder__image-note">
            The live preview uses local food photography to reflect your selected ingredients and portion sizes. Every bowl is prepared fresh to order.
          </p>
        </div>

        <aside className="bowl-summary" aria-labelledby="bowl-summary-title">
          <div className="bowl-summary__image-wrap">
            <BowlPreview
              style={style}
              size={size}
              ingredients={selectedIngredients}
              quantities={quantities}
              onRemoveIngredient={(id) => changeQuantity(id, -1)}
            />
          </div>
          <div className="bowl-summary__body">
            <span className="eyebrow">{editingId ? "Editing saved bowl" : "Your combination"}</span>
            <h2 id="bowl-summary-title">Bowl summary</h2>
            <dl className="bowl-summary__facts">
              <div><dt>Bowl style</dt><dd>{selectedStyle?.name ?? "Choose a style"}</dd></div>
              <div><dt>Food type</dt><dd>{foodTypes.find((option) => option.id === foodType)?.label}</dd></div>
              <div><dt>Size</dt><dd>{selectedSize?.name ?? "Choose a size"}</dd></div>
              <div><dt>Selected portions</dt><dd>{totalPortions} · {totalGrams} g</dd></div>
            </dl>
            <div className="bowl-summary__selection">
              <h3>Fruits and salad ingredients</h3>
              {selectedFood.length > 0 ? (
                <ul>
                  {selectedFood.map((ingredient) => {
                    const quantity = quantities[ingredient.id] ?? 0;
                    return (
                      <li key={ingredient.id}>
                        <span>{ingredient.name} × {quantity}</span>
                        <small>{quantity * bowlBuilderConfig.portionGrams} g · {formatINR(ingredient.price * quantity)}</small>
                      </li>
                    );
                  })}
                </ul>
              ) : <p>No ingredients selected yet.</p>}
            </div>
            <div className="bowl-summary__selection">
              <h3>Toppings and add-ons</h3>
              {selectedToppings.length > 0 ? (
                <ul>{selectedToppings.map((topping) => (
                  <li key={topping.id}>
                    <span>{topping.name} × {quantities[topping.id]}</span>
                    <small>{(quantities[topping.id] ?? 0) * bowlBuilderConfig.portionGrams} g · {formatINR(topping.price * (quantities[topping.id] ?? 0))}</small>
                  </li>
                ))}</ul>
              ) : <p>No toppings selected.</p>}
            </div>

            {/* Real-Time Calculated Bowl Nutrition (USDA & IFCT Verified) */}
            <div className="bowl-summary__nutrition">
              <div className="bowl-summary__nutrition-head">
                <span className="eyebrow">Nutrition Breakdown</span>
                <h3>Calculated Nutrition</h3>
              </div>
              {totalPortions > 0 ? (
                <>
                  <div className="bowl-summary__nutrition-grid">
                    <div className="bowl-nutri-stat">
                      <strong>{bowlNutrition.calories}</strong>
                      <span>kcal</span>
                    </div>
                    <div className="bowl-nutri-stat">
                      <strong>{bowlNutrition.protein}g</strong>
                      <span>Protein</span>
                    </div>
                    <div className="bowl-nutri-stat">
                      <strong>{bowlNutrition.carbs}g</strong>
                      <span>Carbs</span>
                    </div>
                    <div className="bowl-nutri-stat">
                      <strong>{bowlNutrition.fat}g</strong>
                      <span>Fat</span>
                    </div>
                    <div className="bowl-nutri-stat">
                      <strong>{bowlNutrition.fiber}g</strong>
                      <span>Fibre</span>
                    </div>
                  </div>
                  <p className="bowl-nutri-note">
                    Calculated from USDA FoodData Central &amp; IFCT food composition per 50g portion. Updates in real time as quantities change.
                  </p>
                </>
              ) : (
                <p className="bowl-nutri-empty">
                  Add ingredients above to view live calorie, protein, carbohydrate, fat, and fiber totals.
                </p>
              )}
            </div>

            <dl className="bowl-summary__price">
              <div><dt>Base and bowl style</dt><dd>{formatINR(price.basePrice)}</dd></div>
              <div><dt>Ingredient charges</dt><dd>{formatINR(price.ingredientCharges)}</dd></div>
              <div><dt>Topping charges</dt><dd>{formatINR(price.toppingCharges)}</dd></div>
              <div className="bowl-summary__total"><dt>Total Price</dt><dd>{formatINR(price.total)}</dd></div>
            </dl>
            {selectedProfileConflict && (
              <p className="bowl-builder__notice" role="status">
                {selectedProfileConflict.name} conflicts with your saved profile. Remove it or turn off
                “Match my saved profile” before adding this bowl.
              </p>
            )}
            {validationMessage && <p className="bowl-builder__error" role="alert">{validationMessage}</p>}
            {limitMessage && <p className="bowl-builder__notice" role="status">{limitMessage}</p>}
            <button type="button" className="btn btn--primary btn--block" onClick={addCustomBowl}>
              {editingId ? "Update Bowl in Cart" : "Add Custom Bowl to Cart"}
            </button>
            <button type="button" className="btn btn--ghost btn--block" onClick={resetBowl}>Reset Bowl</button>
            <p className="bowl-summary__sample">All bowl styles and fresh ingredients are portioned accurately by weight and prepared fresh in our Bengaluru kitchen.</p>
          </div>
        </aside>
      </div>

      <div className="bowl-mobile-bar" aria-label="Bowl summary">
        <div className="bowl-mobile-bar__info">
          <span>
            Total <strong>{formatINR(price.total)}</strong>
          </span>
          <small>
            {selectedSize?.name ?? "Choose size"} · {totalPortions} portions · {totalGrams} g
          </small>
          {validationMessage && (
            <span className="bowl-mobile-bar__error" role="alert">
              {validationMessage}
            </span>
          )}
        </div>
        <button
          type="button"
          className="btn btn--primary btn--sm"
          onClick={addCustomBowl}
        >
          {editingId ? "Update" : "Add bowl"}
        </button>
      </div>
    </article>
  );
}
