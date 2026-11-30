import type { Product } from "./products";

export type BowlCategory =
  | "fruit"
  | "vegetarian-salad"
  | "non-vegetarian-salad"
  | "healthy-meal"
  | "special";

export const bowlBuilderConfig = {
  portionGrams: 50,
  sizes: {
    small: { name: "Small", capacityGrams: 250, basePrice: 79, image: "/images/menu/small-custom-bowl.jpg" },
    regular: { name: "Regular", capacityGrams: 400, basePrice: 119, image: "/images/menu/regular-custom-bowl.jpg" },
    large: { name: "Large", capacityGrams: 600, basePrice: 159, image: "/images/menu/large-custom-bowl.jpg" },
    premium: { name: "Premium", capacityGrams: 800, basePrice: 219, image: "/images/menu/premium-fruit-bowl.jpg" },
  },
  styles: [
    // Fruit bowls
    {
      id: "classic",
      name: "Classic Round Bowl",
      description: "A familiar round bowl for your everyday combination.",
      image: "/images/bowls/bowl-classic.png",
      fallbackImage: "/images/menu/classic-mixed-fruit-bowl.jpg",
      additionalPrice: 0,
      category: "fruit" as BowlCategory,
    },
    {
      id: "wooden",
      name: "Wooden Bowl",
      description: "A warm, natural-look serving style.",
      image: "/images/bowls/bowl-wooden.png",
      additionalPrice: 25,
      category: "fruit" as BowlCategory,
    },
    {
      id: "coconut",
      name: "Coconut Bowl",
      description: "A distinctive rounded bowl presentation.",
      image: "/images/bowls/bowl-coconut.png",
      additionalPrice: 35,
      category: "fruit" as BowlCategory,
    },
    {
      id: "transparent",
      name: "Glass Bowl",
      description: "A clear-sided style to show colourful layers.",
      image: "/images/bowls/bowl-transparent.png",
      additionalPrice: 10,
      category: "fruit" as BowlCategory,
    },
    {
      id: "star-shaped",
      name: "Star-Shaped Bowl",
      description: "A fun star-shaped bowl for fruit platters.",
      image: "/images/bowls/bowl-classic.png",
      additionalPrice: 40,
      category: "fruit" as BowlCategory,
    },
    {
      id: "heart-shaped",
      name: "Heart-Shaped Bowl",
      description: "Sweet heart-shaped bowl presentation.",
      image: "/images/bowls/bowl-classic.png",
      additionalPrice: 40,
      category: "fruit" as BowlCategory,
    },
    {
      id: "rectangle-fruit",
      name: "Rectangle Bowl",
      description: "Clean rectangular bowl for fruit combinations.",
      image: "/images/bowls/bowl-square.png",
      additionalPrice: 20,
      category: "fruit" as BowlCategory,
    },
    {
      id: "multi-section-fruit",
      name: "Multi-Section Bowl",
      description: "Compartment bowl to keep fruits separated.",
      image: "/images/bowls/bowl-square.png",
      additionalPrice: 30,
      category: "fruit" as BowlCategory,
    },
    // Vegetarian salad bowls
    {
      id: "round-salad",
      name: "Round Bowl",
      description: "Classic round bowl for fresh salads.",
      image: "/images/bowls/bowl-classic.png",
      additionalPrice: 0,
      category: "vegetarian-salad" as BowlCategory,
    },
    {
      id: "square-salad",
      name: "Square Bowl",
      description: "A clean, modern square serving style.",
      image: "/images/bowls/bowl-square.png",
      additionalPrice: 15,
      category: "vegetarian-salad" as BowlCategory,
    },
    {
      id: "bamboo-salad",
      name: "Bamboo Bowl",
      description: "Eco-friendly bamboo style bowl.",
      image: "/images/bowls/bowl-wooden.png",
      additionalPrice: 25,
      category: "vegetarian-salad" as BowlCategory,
    },
    {
      id: "deep-salad",
      name: "Deep Bowl",
      description: "A deeper bowl style for a layered serving.",
      image: "/images/bowls/bowl-premium.png",
      additionalPrice: 20,
      category: "vegetarian-salad" as BowlCategory,
    },
    {
      id: "oval-salad",
      name: "Oval Bowl",
      description: "Elegant oval bowl for salads.",
      image: "/images/bowls/bowl-classic.png",
      additionalPrice: 15,
      category: "vegetarian-salad" as BowlCategory,
    },
    {
      id: "leaf-shaped-salad",
      name: "Leaf-Shaped Bowl",
      description: "Nature-inspired leaf-shaped bowl.",
      image: "/images/bowls/bowl-classic.png",
      additionalPrice: 35,
      category: "vegetarian-salad" as BowlCategory,
    },
    {
      id: "sectional-salad",
      name: "Sectional Bowl",
      description: "Sectioned bowl for varied salad components.",
      image: "/images/bowls/bowl-square.png",
      additionalPrice: 25,
      category: "vegetarian-salad" as BowlCategory,
    },
    // Non-vegetarian salad bowls
    {
      id: "round-nonveg",
      name: "Round Bowl",
      description: "Classic round bowl for protein salads.",
      image: "/images/bowls/bowl-classic.png",
      additionalPrice: 0,
      category: "non-vegetarian-salad" as BowlCategory,
    },
    {
      id: "square-nonveg",
      name: "Square Bowl",
      description: "Clean square bowl for protein-rich salads.",
      image: "/images/bowls/bowl-square.png",
      additionalPrice: 15,
      category: "non-vegetarian-salad" as BowlCategory,
    },
    {
      id: "glass-nonveg",
      name: "Glass Bowl",
      description: "Showcase your protein salad in glass.",
      image: "/images/bowls/bowl-transparent.png",
      additionalPrice: 10,
      category: "non-vegetarian-salad" as BowlCategory,
    },
    {
      id: "wooden-nonveg",
      name: "Wooden Bowl",
      description: "Rustic wooden bowl for hearty salads.",
      image: "/images/bowls/bowl-wooden.png",
      additionalPrice: 25,
      category: "non-vegetarian-salad" as BowlCategory,
    },
    {
      id: "black-bowl",
      name: "Black Bowl",
      description: "Sleek black bowl for modern presentation.",
      image: "/images/bowls/bowl-premium.png",
      additionalPrice: 20,
      category: "non-vegetarian-salad" as BowlCategory,
    },
    {
      id: "leaf-bowl-nonveg",
      name: "Leaf Bowl",
      description: "Nature-inspired leaf bowl.",
      image: "/images/bowls/bowl-classic.png",
      additionalPrice: 30,
      category: "non-vegetarian-salad" as BowlCategory,
    },
    {
      id: "rectangle-nonveg",
      name: "Rectangle Bowl",
      description: "Spacious rectangular bowl.",
      image: "/images/bowls/bowl-square.png",
      additionalPrice: 20,
      category: "non-vegetarian-salad" as BowlCategory,
    },
    // Healthy meal bowls
    {
      id: "round-meal",
      name: "Round Bowl",
      description: "Perfect round bowl for balanced meals.",
      image: "/images/bowls/bowl-classic.png",
      additionalPrice: 0,
      category: "healthy-meal" as BowlCategory,
    },
    {
      id: "rectangle-meal",
      name: "Rectangle Bowl",
      description: "Great for portioned meal combinations.",
      image: "/images/bowls/bowl-square.png",
      additionalPrice: 20,
      category: "healthy-meal" as BowlCategory,
    },
    {
      id: "bento-box",
      name: "Bento Box",
      description: "Traditional bento box with compartments.",
      image: "/images/bowls/bowl-square.png",
      additionalPrice: 40,
      category: "healthy-meal" as BowlCategory,
    },
    {
      id: "clay-bowl",
      name: "Clay Bowl",
      description: "Traditional clay bowl for earthy appeal.",
      image: "/images/bowls/bowl-wooden.png",
      additionalPrice: 30,
      category: "healthy-meal" as BowlCategory,
    },
    {
      id: "tiffin-bowl",
      name: "Tiffin Bowl",
      description: "Classic Indian tiffin style bowl.",
      image: "/images/bowls/bowl-classic.png",
      additionalPrice: 25,
      category: "healthy-meal" as BowlCategory,
    },
    {
      id: "wooden-meal",
      name: "Wooden Bowl",
      description: "Warm wooden bowl for healthy meals.",
      image: "/images/bowls/bowl-wooden.png",
      additionalPrice: 25,
      category: "healthy-meal" as BowlCategory,
    },
    {
      id: "square-meal",
      name: "Square Bowl",
      description: "Modern square meal bowl.",
      image: "/images/bowls/bowl-square.png",
      additionalPrice: 15,
      category: "healthy-meal" as BowlCategory,
    },
    {
      id: "oval-meal",
      name: "Oval Bowl",
      description: "Elegant oval bowl for meals.",
      image: "/images/bowls/bowl-classic.png",
      additionalPrice: 15,
      category: "healthy-meal" as BowlCategory,
    },
    // Special bowls
    {
      id: "smoothie-bowl",
      name: "Smoothie Bowl",
      description: "Wide bowl perfect for smoothie bowls.",
      image: "/images/bowls/bowl-classic.png",
      additionalPrice: 10,
      category: "special" as BowlCategory,
    },
    {
      id: "yogurt-parfait",
      name: "Yogurt Parfait Bowl",
      description: "Tall bowl for layered parfaits.",
      image: "/images/bowls/bowl-premium.png",
      additionalPrice: 15,
      category: "special" as BowlCategory,
    },
    {
      id: "overnight-oats",
      name: "Overnight Oats Bowl",
      description: "Perfect bowl for soaked oats.",
      image: "/images/bowls/bowl-classic.png",
      additionalPrice: 10,
      category: "special" as BowlCategory,
    },
    {
      id: "chia-seed-bowl",
      name: "Chia Seed Bowl",
      description: "Ideal for chia pudding bowls.",
      image: "/images/bowls/bowl-classic.png",
      additionalPrice: 10,
      category: "special" as BowlCategory,
    },
    {
      id: "protein-bowl",
      name: "Protein Bowl",
      description: "Robust bowl for high-protein meals.",
      image: "/images/bowls/bowl-premium.png",
      additionalPrice: 20,
      category: "special" as BowlCategory,
    },
    {
      id: "customizable-bowl",
      name: "Customizable Bowl",
      description: "Versatile bowl for any combination.",
      image: "/images/bowls/bowl-classic.png",
      additionalPrice: 0,
      category: "special" as BowlCategory,
    },
    {
      id: "quinoa-bowl",
      name: "Quinoa Bowl",
      description: "Perfect for quinoa-based bowls.",
      image: "/images/bowls/bowl-premium.png",
      additionalPrice: 15,
      category: "special" as BowlCategory,
    },
  ],
  ingredientPrices: {
    apple: 18,
    banana: 14,
    mango: 24,
    watermelon: 12,
    pineapple: 18,
    papaya: 14,
    grapes: 22,
    orange: 16,
    pomegranate: 26,
    kiwi: 30,
    strawberry: 28,
    dragonFruit: 32,
    blueberry: 30,
    fig: 34,
    cucumber: 10,
    tomato: 12,
    carrot: 10,
    lettuce: 12,
    sweetCorn: 15,
    chickpeas: 18,
    sprouts: 16,
    paneer: 28,
    onion: 8,
    capsicum: 12,
    olives: 20,
    grilledChicken: 40,
    chickenBreast: 42,
    boiledEgg: 20,
    eggWhites: 24,
    almonds: 18,
    walnuts: 20,
    chiaSeeds: 12,
    pumpkinSeeds: 14,
    raisins: 12,
    yogurt: 18,
    honey: 10,
    saladDressing: 15,
    extraProtein: 35,
  },
} as const;

export type BowlSizeId = keyof typeof bowlBuilderConfig.sizes;
export type BowlStyleId = (typeof bowlBuilderConfig.styles)[number]["id"];
export type IngredientId = keyof typeof bowlBuilderConfig.ingredientPrices;
export type FoodType = "fruit" | "vegetarian" | "non-vegetarian" | "custom" | "healthy-meal" | "special";
export type IngredientCategory = "fruit" | "vegetarian" | "non-vegetarian" | "topping" | "grain" | "protein";
export type IngredientTier = "everyday" | "seasonal" | "premium" | "topping";
export type IngredientAvailability = "available" | "limited" | "unavailable";

const ingredientDefinitions: {
  id: IngredientId;
  name: string;
  category: IngredientCategory;
  image: string;
  searchTerms?: string[];
  allergen?: string;
  allowedTypes?: FoodType[];
  tier?: IngredientTier;
  availability?: IngredientAvailability;
}[] = [
  // Fruits
  { id: "apple", name: "Apple", category: "fruit", image: "/images/ingredients/apple.png", tier: "everyday" },
  { id: "banana", name: "Banana", category: "fruit", image: "/images/ingredients/banana.png", tier: "everyday" },
  { id: "mango", name: "Mango", category: "fruit", image: "/images/ingredients/mango.png", tier: "seasonal", availability: "limited" },
  { id: "watermelon", name: "Watermelon", category: "fruit", image: "/images/ingredients/watermelon.png", tier: "seasonal" },
  { id: "pineapple", name: "Pineapple", category: "fruit", image: "/images/ingredients/pineapple.png", tier: "everyday" },
  { id: "papaya", name: "Papaya", category: "fruit", image: "/images/ingredients/papaya.png", tier: "seasonal" },
  { id: "grapes", name: "Grapes", category: "fruit", image: "/images/ingredients/grapes.png", tier: "seasonal" },
  { id: "orange", name: "Orange", category: "fruit", image: "/images/ingredients/orange.png", tier: "everyday" },
  { id: "pomegranate", name: "Pomegranate", category: "fruit", image: "/images/ingredients/pomegranate.png", tier: "seasonal" },
  { id: "kiwi", name: "Kiwi", category: "fruit", image: "/images/ingredients/kiwi.png", tier: "premium" },
  { id: "strawberry", name: "Strawberry", category: "fruit", image: "/images/ingredients/strawberry.png", tier: "premium" },
  { id: "dragonFruit", name: "Dragon Fruit", category: "fruit", image: "/images/ingredients/dragonFruit.png", searchTerms: ["dragon fruit"], tier: "premium" },
  { id: "blueberry", name: "Blueberry", category: "fruit", image: "/images/ingredients/blueberry.svg", searchTerms: ["blueberries", "berry"], tier: "premium" },
  { id: "fig", name: "Fig", category: "fruit", image: "/images/ingredients/fig.svg", searchTerms: ["figs", "seasonal fruit"], tier: "seasonal", availability: "unavailable" },
  // Vegetables/Greens
  { id: "cucumber", name: "Cucumber", category: "vegetarian", image: "/images/ingredients/cucumber.png" },
  { id: "tomato", name: "Tomato", category: "vegetarian", image: "/images/ingredients/tomato.png" },
  { id: "carrot", name: "Carrot", category: "vegetarian", image: "/images/ingredients/carrot.png" },
  { id: "lettuce", name: "Lettuce", category: "vegetarian", image: "/images/ingredients/lettuce.png" },
  { id: "sweetCorn", name: "Sweet Corn", category: "vegetarian", image: "/images/ingredients/sweetCorn.png" },
  { id: "onion", name: "Onion", category: "vegetarian", image: "/images/ingredients/onion.png" },
  { id: "capsicum", name: "Capsicum", category: "vegetarian", image: "/images/ingredients/capsicum.png" },
  { id: "olives", name: "Olives", category: "vegetarian", image: "/images/ingredients/olives.png" },
  // Beans/Greens/Legumes
  { id: "chickpeas", name: "Chickpeas", category: "vegetarian", image: "/images/ingredients/chickpeas.png" },
  { id: "sprouts", name: "Sprouts", category: "vegetarian", image: "/images/ingredients/sprouts.png" },
  { id: "paneer", name: "Paneer", category: "vegetarian", image: "/images/ingredients/paneer.png", allergen: "Dairy" },
  // Non-vegetarian
  { id: "grilledChicken", name: "Grilled Chicken", category: "non-vegetarian", image: "/images/ingredients/grilledChicken.png", searchTerms: ["chicken salad", "grilled chicken salad"] },
  { id: "chickenBreast", name: "Chicken Breast", category: "non-vegetarian", image: "/images/ingredients/chickenBreast.png", searchTerms: ["chicken"] },
  { id: "boiledEgg", name: "Boiled Egg", category: "non-vegetarian", image: "/images/ingredients/boiledEgg.png", searchTerms: ["egg", "eggs"] , allergen: "Egg" },
  { id: "eggWhites", name: "Egg Whites", category: "non-vegetarian", image: "/images/ingredients/eggWhites.png", searchTerms: ["egg", "eggs"], allergen: "Egg" },
  // Toppings and extras
  { id: "almonds", name: "Almonds", category: "topping", image: "/images/ingredients/almonds.png", allergen: "Tree nuts", allowedTypes: ["fruit", "vegetarian", "non-vegetarian", "custom", "healthy-meal", "special"] },
  { id: "walnuts", name: "Walnuts", category: "topping", image: "/images/ingredients/walnuts.png", allergen: "Tree nuts", allowedTypes: ["fruit", "vegetarian", "non-vegetarian", "custom", "healthy-meal", "special"] },
  { id: "chiaSeeds", name: "Chia Seeds", category: "topping", image: "/images/ingredients/chiaSeeds.png", allowedTypes: ["fruit", "vegetarian", "non-vegetarian", "custom", "healthy-meal", "special"] },
  { id: "pumpkinSeeds", name: "Pumpkin Seeds", category: "topping", image: "/images/ingredients/pumpkinSeeds.png", allowedTypes: ["fruit", "vegetarian", "non-vegetarian", "custom", "healthy-meal", "special"] },
  { id: "raisins", name: "Raisins", category: "topping", image: "/images/ingredients/raisins.png", allowedTypes: ["fruit", "vegetarian", "non-vegetarian", "custom", "healthy-meal", "special"] },
  { id: "yogurt", name: "Yogurt", category: "topping", image: "/images/ingredients/yogurt.png", allergen: "Dairy", allowedTypes: ["fruit", "vegetarian", "custom", "special"] },
  { id: "honey", name: "Honey", category: "topping", image: "/images/ingredients/honey.png", allowedTypes: ["fruit", "custom", "special"] },
  { id: "saladDressing", name: "Salad Dressing", category: "topping", image: "/images/ingredients/saladDressing.png", allowedTypes: ["vegetarian", "non-vegetarian", "healthy-meal"] },
  { id: "extraProtein", name: "Extra Protein", category: "topping", image: "/images/ingredients/extraProtein.png", allowedTypes: ["vegetarian", "non-vegetarian", "healthy-meal"] },
];

export const ingredientOptions = ingredientDefinitions.map((ingredient) => ({
  ...ingredient,
  assetImage:
    ingredient.id === "blueberry"
      ? "/images/ingredients/blueberry.svg"
      : ingredient.id === "fig"
        ? "/images/ingredients/fig.svg"
        : `/images/ingredients/${ingredient.id}.png`,
  price: bowlBuilderConfig.ingredientPrices[ingredient.id],
  unit: "50 g portion",
  tier: ingredient.tier ?? (ingredient.category === "fruit" ? "everyday" : "topping"),
  availability: ingredient.availability ?? "available",
  searchCategories:
    ingredient.category === "fruit"
      ? ["fruit", "fruits"]
      : ingredient.category === "vegetarian"
        ? ["vegetarian salad", "salads", "vegetables"]
        : ingredient.category === "non-vegetarian"
          ? ["non-vegetarian salad", "salads", "chicken", "eggs"]
          : ["topping", "toppings", "add-on", "add-ons"],
}));

export const bowlStyles = bowlBuilderConfig.styles;

export const recommendations = [
  { id: "tropical-fruit", name: "Tropical Fruit Bowl", type: "fruit", description: "Mango, pineapple and watermelon.", ingredients: ["mango", "pineapple", "watermelon"], price: 179, image: "/images/menu/tropical-fruit-bowl.jpg" },
  { id: "classic-fruit", name: "Classic Fruit Bowl", type: "fruit", description: "Apple, banana and grapes.", ingredients: ["apple", "banana", "grapes"], price: 159, image: "/images/menu/classic-mixed-fruit-bowl.jpg" },
  { id: "berry-fruit", name: "Berry Fruit Bowl", type: "fruit", description: "Strawberry, kiwi and grapes.", ingredients: ["strawberry", "kiwi", "grapes"], price: 189, image: "/images/menu/premium-fruit-bowl.jpg" },
  { id: "garden-salad", name: "Garden Salad", type: "vegetarian", description: "Cucumber, tomato, carrot and lettuce.", ingredients: ["cucumber", "tomato", "carrot", "lettuce"], price: 169, image: "/images/menu/garden-fresh-salad.jpg" },
  { id: "protein-salad", name: "Protein Salad", type: "vegetarian", description: "Chickpeas, sprouts and paneer.", ingredients: ["chickpeas", "sprouts", "paneer"], price: 199, image: "/images/menu/paneer-protein-bowl.jpg" },
  { id: "chicken-protein-salad", name: "Chicken Protein Salad", type: "non-vegetarian", description: "Grilled chicken, lettuce, cucumber and tomato.", ingredients: ["grilledChicken", "lettuce", "cucumber", "tomato"], price: 229, image: "/images/menu/chicken-protein-salad.jpg" },
  { id: "egg-protein-salad", name: "Egg Protein Salad", type: "non-vegetarian", description: "Boiled egg, lettuce, cucumber and tomato.", ingredients: ["boiledEgg", "lettuce", "cucumber", "tomato"], price: 189, image: "/images/menu/egg-protein-bowl.jpg" },
] as const;

export type Recommendation = (typeof recommendations)[number];

const allowedCategoryByType: Record<FoodType, IngredientCategory[]> = {
  fruit: ["fruit", "topping"],
  vegetarian: ["vegetarian", "topping"],
  "non-vegetarian": ["vegetarian", "non-vegetarian", "topping"],
  custom: ["fruit", "vegetarian", "non-vegetarian", "topping"],
  "healthy-meal": ["fruit", "vegetarian", "non-vegetarian", "topping"],
  special: ["fruit", "vegetarian", "non-vegetarian", "topping"],
};

export function isIngredientAllowed(id: IngredientId, type: FoodType): boolean {
  const ingredient = ingredientOptions.find((option) => option.id === id);
  return Boolean(
    ingredient &&
      allowedCategoryByType[type].includes(ingredient.category) &&
      (!ingredient.allowedTypes || ingredient.allowedTypes.includes(type)),
  );
}

export function isIngredientAvailable(id: IngredientId): boolean {
  const ingredient = ingredientOptions.find((option) => option.id === id);
  return Boolean(ingredient && ingredient.availability !== "unavailable");
}

export interface BowlProfileRules {
  allergens: string[];
  vegetarianOnly: boolean;
}

export function ingredientProfileConflict(
  id: IngredientId,
  rules: BowlProfileRules,
): string | null {
  const ingredient = ingredientOptions.find((option) => option.id === id);
  if (!ingredient) return null;
  if (rules.vegetarianOnly && ingredient.category === "non-vegetarian") {
    return "Not in your vegetarian preference";
  }
  if (ingredient.allergen) {
    const ingredientAllergen = ingredient.allergen.toLocaleLowerCase();
    const matched = rules.allergens.some((allergen) => {
      const value = allergen.toLocaleLowerCase().trim();
      return Boolean(value) && (ingredientAllergen.includes(value) || value.includes(ingredientAllergen));
    });
    if (matched) return `Contains ${ingredient.allergen}`;
  }
  return null;
}

export interface BowlValidationInput {
  size: BowlSizeId | null;
  style: BowlStyleId | null;
  foodType: FoodType;
  quantities: Partial<Record<IngredientId, number>>;
  profileRules?: BowlProfileRules;
}

export interface BowlValidationResult {
  valid: boolean;
  errors: string[];
  totalGrams: number;
  price: ReturnType<typeof calculateBowlPrice>;
}

export function validateBowlSelection(input: BowlValidationInput): BowlValidationResult {
  const { size, style, foodType, quantities, profileRules } = input;
  const errors: string[] = [];
  const chosenSize = size ? bowlBuilderConfig.sizes[size] : null;

  if (!chosenSize) errors.push("Choose a bowl size before adding your custom bowl.");
  if (!style) errors.push("Choose a bowl style before adding your custom bowl.");

  const selected = (Object.entries(quantities) as [IngredientId, number][]).filter(
    ([id, quantity]) => quantity > 0 && ingredientOptions.some((option) => option.id === id),
  );
  let totalGrams = 0;

  selected.forEach(([id, quantity]) => {
    const ingredient = ingredientOptions.find((option) => option.id === id);
    if (!ingredient) return;
    if (!Number.isInteger(quantity) || quantity > 99) {
      errors.push(`${ingredient.name} must be between 1 and 99 portions.`);
      return;
    }
    totalGrams += quantity * bowlBuilderConfig.portionGrams;
    if (ingredient.availability === "unavailable") {
      errors.push(`${ingredient.name} is currently unavailable. Remove it to continue.`);
    }
    if (!isIngredientAllowed(id, foodType)) {
      errors.push(`${ingredient.name} is not available for this food type.`);
    }
    if (profileRules) {
      const conflict = ingredientProfileConflict(id, profileRules);
      if (conflict) errors.push(`${ingredient.name}: ${conflict}.`);
    }
  });

  const selectedFood = selected.filter(([id]) => {
    const ingredient = ingredientOptions.find((option) => option.id === id);
    return ingredient && ingredient.category !== "topping";
  });
  if (selectedFood.length === 0) {
    errors.push("Add at least one fruit or salad ingredient to your bowl.");
  }
  if (chosenSize && totalGrams > chosenSize.capacityGrams) {
    errors.push(
      `Your selection is ${totalGrams} g, above the ${chosenSize.capacityGrams} g limit. Reduce or remove ingredients.`,
    );
  }

  const uniqueErrors = [...new Set(errors)];
  return {
    valid: uniqueErrors.length === 0,
    errors: uniqueErrors,
    totalGrams,
    price: calculateBowlPrice(size, style, quantities),
  };
}

export function calculateBowlPrice(
  size: BowlSizeId | null,
  style: BowlStyleId | null,
  quantities: Partial<Record<IngredientId, number>>,
): { basePrice: number; ingredientCharges: number; toppingCharges: number; total: number } {
  const basePrice =
    (size ? bowlBuilderConfig.sizes[size].basePrice : 0) +
    (style ? bowlStyles.find((option) => option.id === style)?.additionalPrice ?? 0 : 0);
  const ingredientCharges = ingredientOptions.reduce(
    (sum, ingredient) =>
      sum +
      (ingredient.category !== "topping" ? ingredient.price * (quantities[ingredient.id] ?? 0) : 0),
    0,
  );
  const toppingCharges = ingredientOptions.reduce(
    (sum, ingredient) =>
      sum +
      (ingredient.category === "topping" ? ingredient.price * (quantities[ingredient.id] ?? 0) : 0),
    0,
  );
  return {
    basePrice,
    ingredientCharges,
    toppingCharges,
    total: basePrice + ingredientCharges + toppingCharges,
  };
}

export function searchBuilderOptions(query: string, catalog: Product[] = []) {
  const term = query.trim().toLocaleLowerCase();
  if (!term) return { ingredients: [], products: [] };
  const ingredients = ingredientOptions.filter((option) =>
    [option.name, ...option.searchCategories, ...(option.searchTerms ?? [])].some((value) =>
      value.toLocaleLowerCase().includes(term),
    ),
  );
  const productHits = catalog.filter((product) =>
    [product.name, product.categoryName, product.category, product.description, ...product.ingredients]
      .some((value) => value.toLocaleLowerCase().includes(term)),
  );
  return { ingredients, products: productHits };
}

export function ingredientIdsForProduct(productIngredients: string[]): IngredientId[] {
  const ids = new Set<IngredientId>();
  productIngredients.forEach((productIngredient) => {
    const value = productIngredient.toLocaleLowerCase();
    const matched = ingredientOptions
      .filter((option) => value.includes(option.name.toLocaleLowerCase()))
      .sort((a, b) => {
        const aPrefix = value.startsWith(a.name.toLocaleLowerCase()) ? 1 : 0;
        const bPrefix = value.startsWith(b.name.toLocaleLowerCase()) ? 1 : 0;
        return bPrefix - aPrefix || b.name.length - a.name.length;
      })[0];
    if (matched) ids.add(matched.id);
  });
  return [...ids];
}

/* ==========================================================================
   Verified Ingredient Nutrition Data per 50 g Portion
   Sources: USDA FoodData Central (FDC) and ICMR-NIN Indian Food Composition Tables (IFCT)
   ========================================================================== */

export interface IngredientNutrition {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  source: string;
}

export const ingredientNutritionPerPortion: Record<IngredientId, IngredientNutrition> = {
  apple: { calories: 26, protein: 0.1, carbs: 7.0, fat: 0.1, fiber: 1.2, sugar: 5.2, source: "USDA FDC #171688" },
  banana: { calories: 45, protein: 0.5, carbs: 11.5, fat: 0.2, fiber: 1.3, sugar: 6.1, source: "USDA FDC #173944" },
  mango: { calories: 30, protein: 0.4, carbs: 7.5, fat: 0.2, fiber: 0.8, sugar: 6.9, source: "USDA FDC #169910" },
  watermelon: { calories: 15, protein: 0.3, carbs: 3.8, fat: 0.1, fiber: 0.2, sugar: 3.1, source: "USDA FDC #167765" },
  pineapple: { calories: 25, protein: 0.3, carbs: 6.6, fat: 0.1, fiber: 0.7, sugar: 4.9, source: "USDA FDC #169124" },
  papaya: { calories: 22, protein: 0.3, carbs: 5.5, fat: 0.1, fiber: 0.9, sugar: 3.9, source: "IFCT / ICMR-NIN & USDA #170001" },
  grapes: { calories: 35, protein: 0.4, carbs: 9.1, fat: 0.1, fiber: 0.5, sugar: 7.7, source: "USDA FDC #174682" },
  orange: { calories: 24, protein: 0.5, carbs: 5.9, fat: 0.1, fiber: 1.2, sugar: 4.7, source: "USDA FDC #169097" },
  pomegranate: { calories: 42, protein: 0.8, carbs: 9.4, fat: 0.6, fiber: 2.0, sugar: 6.8, source: "IFCT & USDA #169134" },
  kiwi: { calories: 31, protein: 0.6, carbs: 7.3, fat: 0.3, fiber: 1.5, sugar: 4.5, source: "USDA FDC #168153" },
  strawberry: { calories: 16, protein: 0.3, carbs: 3.8, fat: 0.2, fiber: 1.0, sugar: 2.4, source: "USDA FDC #167762" },
  dragonFruit: { calories: 30, protein: 0.6, carbs: 6.0, fat: 0.3, fiber: 1.5, sugar: 4.0, source: "IFCT & USDA #167763" },
  blueberry: { calories: 29, protein: 0.4, carbs: 7.3, fat: 0.2, fiber: 1.2, sugar: 5.0, source: "USDA FDC #171711" },
  fig: { calories: 37, protein: 0.4, carbs: 9.6, fat: 0.2, fiber: 1.5, sugar: 8.1, source: "USDA FDC #173021" },
  cucumber: { calories: 8, protein: 0.3, carbs: 1.8, fat: 0.1, fiber: 0.3, sugar: 0.9, source: "USDA FDC #169225" },
  tomato: { calories: 9, protein: 0.5, carbs: 2.0, fat: 0.1, fiber: 0.6, sugar: 1.3, source: "USDA FDC #170457" },
  carrot: { calories: 21, protein: 0.5, carbs: 4.8, fat: 0.1, fiber: 1.4, sugar: 2.4, source: "USDA FDC #170393" },
  lettuce: { calories: 7, protein: 0.6, carbs: 1.5, fat: 0.1, fiber: 0.6, sugar: 0.6, source: "USDA FDC #169248" },
  sweetCorn: { calories: 43, protein: 1.6, carbs: 9.5, fat: 0.7, fiber: 1.2, sugar: 3.1, source: "USDA FDC #169998" },
  chickpeas: { calories: 82, protein: 4.5, carbs: 13.7, fat: 1.3, fiber: 3.8, sugar: 2.4, source: "IFCT / ICMR-NIN & USDA #173757" },
  sprouts: { calories: 15, protein: 1.5, carbs: 3.0, fat: 0.1, fiber: 0.9, sugar: 2.0, source: "IFCT / ICMR-NIN" },
  paneer: { calories: 148, protein: 9.2, carbs: 1.8, fat: 11.5, fiber: 0.0, sugar: 1.2, source: "IFCT / ICMR-NIN" },
  onion: { calories: 20, protein: 0.6, carbs: 4.7, fat: 0.1, fiber: 0.9, sugar: 2.1, source: "USDA FDC #170000" },
  capsicum: { calories: 10, protein: 0.4, carbs: 2.3, fat: 0.1, fiber: 0.9, sugar: 1.2, source: "USDA FDC #170108" },
  olives: { calories: 58, protein: 0.4, carbs: 3.2, fat: 5.4, fiber: 1.6, sugar: 0.0, source: "USDA FDC #169094" },
  grilledChicken: { calories: 83, protein: 15.5, carbs: 0.0, fat: 1.8, fiber: 0.0, sugar: 0.0, source: "USDA FDC #171477" },
  chickenBreast: { calories: 83, protein: 15.5, carbs: 0.0, fat: 1.8, fiber: 0.0, sugar: 0.0, source: "USDA FDC #171477" },
  boiledEgg: { calories: 74, protein: 6.3, carbs: 0.6, fat: 5.3, fiber: 0.0, sugar: 0.6, source: "USDA FDC #173424" },
  eggWhites: { calories: 26, protein: 5.5, carbs: 0.4, fat: 0.1, fiber: 0.0, sugar: 0.4, source: "USDA FDC #172183" },
  almonds: { calories: 289, protein: 10.6, carbs: 10.8, fat: 24.9, fiber: 6.1, sugar: 2.2, source: "USDA FDC #170567" },
  walnuts: { calories: 327, protein: 7.6, carbs: 6.8, fat: 32.6, fiber: 3.4, sugar: 1.3, source: "USDA FDC #170187" },
  chiaSeeds: { calories: 243, protein: 8.3, carbs: 21.1, fat: 15.4, fiber: 17.2, sugar: 0.0, source: "USDA FDC #170554" },
  pumpkinSeeds: { calories: 287, protein: 15.1, carbs: 7.4, fat: 24.5, fiber: 3.2, sugar: 0.7, source: "USDA FDC #170556" },
  raisins: { calories: 149, protein: 1.5, carbs: 39.6, fat: 0.2, fiber: 2.0, sugar: 29.6, source: "USDA FDC #168165" },
  yogurt: { calories: 31, protein: 2.6, carbs: 3.5, fat: 0.8, fiber: 0.0, sugar: 3.5, source: "IFCT / ICMR-NIN & USDA #171284" },
  honey: { calories: 152, protein: 0.2, carbs: 41.2, fat: 0.0, fiber: 0.1, sugar: 41.1, source: "USDA FDC #169640" },
  saladDressing: { calories: 75, protein: 0.2, carbs: 1.8, fat: 7.8, fiber: 0.1, sugar: 1.1, source: "USDA FDC #171288" },
  extraProtein: { calories: 83, protein: 15.5, carbs: 0.5, fat: 2.0, fiber: 0.0, sugar: 0.2, source: "USDA FDC #171477" },
};

export interface CalculatedBowlNutrition {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
  totalPortions: number;
}

export function calculateBowlNutrition(
  quantities: Partial<Record<IngredientId, number>>,
): CalculatedBowlNutrition {
  let calories = 0;
  let protein = 0;
  let carbs = 0;
  let fat = 0;
  let fiber = 0;
  let sugar = 0;
  let totalPortions = 0;

  (Object.entries(quantities) as [IngredientId, number][]).forEach(([id, qty]) => {
    if (!qty || qty <= 0) return;
    const nut = ingredientNutritionPerPortion[id];
    if (nut) {
      calories += nut.calories * qty;
      protein += nut.protein * qty;
      carbs += nut.carbs * qty;
      fat += nut.fat * qty;
      fiber += nut.fiber * qty;
      sugar += nut.sugar * qty;
      totalPortions += qty;
    }
  });

  return {
    calories: Math.round(calories),
    protein: Number(protein.toFixed(1)),
    carbs: Number(carbs.toFixed(1)),
    fat: Number(fat.toFixed(1)),
    fiber: Number(fiber.toFixed(1)),
    sugar: Number(sugar.toFixed(1)),
    totalPortions,
  };
}
