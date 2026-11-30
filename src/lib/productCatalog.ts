import type {
  FoodType,
  PortalProduct,
  ProductAvailabilitySchedule,
  ProductCategoryDetails,
  ProductIngredientRow,
  ProductSizeOption,
} from "../types/portal";

export interface ReferenceNutrition {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugar: number;
}

export interface IngredientReference {
  name: string;
  aliases?: string[];
  nutrition: ReferenceNutrition;
}

export interface NutritionCalculation {
  totals: ReferenceNutrition | null;
  matched: number;
  unknown: string[];
  usedRows: number;
}

export type CategoryFieldType = "text" | "number" | "textarea" | "select";

export interface CategoryField {
  key: string;
  label: string;
  type: CategoryFieldType;
  placeholder?: string;
  help?: string;
  options?: string[];
  suffix?: string;
}

export const FOOD_TYPE_OPTIONS: { value: FoodType; label: string }[] = [
  { value: "vegetarian", label: "Vegetarian" },
  { value: "non-vegetarian", label: "Non-Vegetarian" },
  { value: "vegan", label: "Vegan" },
  { value: "eggetarian", label: "Eggetarian" },
];

export const DIETARY_TAGS = [
  "High Protein",
  "Low Calorie",
  "Low Sugar",
  "High Fiber",
  "Weight Gain",
  "Weight Loss",
  "Muscle Building",
  "Healthy Eating",
  "Gluten Free",
  "Dairy Free",
] as const;

export const STOCK_UNITS = ["portion", "bowl", "plate", "glass", "bottle", "piece", "pack"] as const;

export const PACKAGING_TYPES = [
  "Kraft bowl",
  "Biodegradable container",
  "Glass jar",
  "Paper box",
  "Sealed cup",
  "Reusable bottle",
] as const;

export const SIZE_LABELS = ["Small", "Medium", "Large", "Regular", "Family"] as const;

export const WEEK_DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export const SUGAR_LEVELS = ["No added sugar", "Low", "Medium", "Regular"] as const;

export const EMPTY_INGREDIENT_ROW: ProductIngredientRow = { name: "", quantity: 0, unit: "g" };

export const DEFAULT_SIZE_OPTIONS: ProductSizeOption[] = [
  { label: "Small", weight: "", price: 0 },
  { label: "Medium", weight: "", price: 0 },
  { label: "Large", weight: "", price: 0 },
];

/*
 * Reference nutrition values are per 100 g edible portion, compiled from
 * standard food composition references (USDA FoodData Central and IFCT).
 * They are a starting point for recipe calculations, not laboratory results.
 */
export const INGREDIENT_REFERENCES: IngredientReference[] = [
  { name: "Apple", aliases: ["apple"], nutrition: { calories: 52, protein: 0.3, carbs: 13.8, fat: 0.2, fiber: 2.4, sugar: 10.4 } },
  { name: "Banana", aliases: ["banana"], nutrition: { calories: 89, protein: 1.1, carbs: 22.8, fat: 0.3, fiber: 2.6, sugar: 12.2 } },
  { name: "Mango", aliases: ["mango"], nutrition: { calories: 60, protein: 0.8, carbs: 15, fat: 0.4, fiber: 1.6, sugar: 13.7 } },
  { name: "Papaya", aliases: ["papaya", "papita"], nutrition: { calories: 43, protein: 0.5, carbs: 10.8, fat: 0.3, fiber: 1.7, sugar: 7.8 } },
  { name: "Pineapple", aliases: ["pineapple", "ananas"], nutrition: { calories: 50, protein: 0.5, carbs: 13.1, fat: 0.1, fiber: 1.4, sugar: 9.9 } },
  { name: "Pomegranate", aliases: ["pomegranate", "anar"], nutrition: { calories: 83, protein: 1.7, carbs: 18.7, fat: 1.2, fiber: 4, sugar: 13.7 } },
  { name: "Watermelon", aliases: ["watermelon", "melon"], nutrition: { calories: 30, protein: 0.6, carbs: 7.6, fat: 0.2, fiber: 0.4, sugar: 6.2 } },
  { name: "Cantaloupe", aliases: ["cantaloupe", "muskmelon", "honeydew"], nutrition: { calories: 34, protein: 0.8, carbs: 8.2, fat: 0.2, fiber: 0.9, sugar: 7.9 } },
  { name: "Strawberry", aliases: ["strawberry", "strawberries"], nutrition: { calories: 32, protein: 0.7, carbs: 7.7, fat: 0.3, fiber: 2, sugar: 4.9 } },
  { name: "Blueberry", aliases: ["blueberry", "blueberries"], nutrition: { calories: 57, protein: 0.7, carbs: 14.5, fat: 0.3, fiber: 2.4, sugar: 10 } },
  { name: "Grapes", aliases: ["grape", "grapes", "black grapes", "green grapes"], nutrition: { calories: 69, protein: 0.7, carbs: 18.1, fat: 0.2, fiber: 0.9, sugar: 15.5 } },
  { name: "Orange", aliases: ["orange"], nutrition: { calories: 47, protein: 0.9, carbs: 11.8, fat: 0.1, fiber: 2.4, sugar: 9.4 } },
  { name: "Kiwi", aliases: ["kiwi", "kiwifruit"], nutrition: { calories: 61, protein: 1.1, carbs: 14.7, fat: 0.5, fiber: 3, sugar: 9 } },
  { name: "Avocado", aliases: ["avocado"], nutrition: { calories: 160, protein: 2, carbs: 8.5, fat: 14.7, fiber: 6.7, sugar: 0.7 } },
  { name: "Guava", aliases: ["guava", "amrood"], nutrition: { calories: 68, protein: 2.6, carbs: 14.3, fat: 1, fiber: 5.4, sugar: 8.9 } },
  { name: "Pear", aliases: ["pear"], nutrition: { calories: 57, protein: 0.4, carbs: 15.2, fat: 0.1, fiber: 3.1, sugar: 9.8 } },
  { name: "Peach", aliases: ["peach"], nutrition: { calories: 39, protein: 0.9, carbs: 9.5, fat: 0.3, fiber: 1.5, sugar: 8.4 } },
  { name: "Dragon fruit", aliases: ["dragon fruit", "pitaya"], nutrition: { calories: 60, protein: 1.2, carbs: 13, fat: 0.4, fiber: 3, sugar: 8 } },
  { name: "Dates", aliases: ["date", "dates", "khajur"], nutrition: { calories: 282, protein: 2.5, carbs: 75, fat: 0.4, fiber: 8, sugar: 63 } },
  { name: "Fig", aliases: ["fig", "figs", "anjeer"], nutrition: { calories: 74, protein: 0.8, carbs: 19.2, fat: 0.3, fiber: 2.9, sugar: 16.3 } },
  { name: "Coconut", aliases: ["coconut", "nariyal"], nutrition: { calories: 354, protein: 3.3, carbs: 15.2, fat: 33.5, fiber: 9, sugar: 6.2 } },
  { name: "Spinach", aliases: ["spinach", "palak"], nutrition: { calories: 23, protein: 2.9, carbs: 3.6, fat: 0.4, fiber: 2.2, sugar: 0.4 } },
  { name: "Lettuce", aliases: ["lettuce", "salad greens", "mixed greens", "romaine"], nutrition: { calories: 15, protein: 1.4, carbs: 2.9, fat: 0.2, fiber: 1.3, sugar: 0.8 } },
  { name: "Kale", aliases: ["kale"], nutrition: { calories: 35, protein: 2.9, carbs: 4.4, fat: 1.5, fiber: 4.1, sugar: 0.8 } },
  { name: "Cucumber", aliases: ["cucumber", "kheera"], nutrition: { calories: 15, protein: 0.7, carbs: 3.6, fat: 0.1, fiber: 0.5, sugar: 1.7 } },
  { name: "Tomato", aliases: ["tomato", "cherry tomato", "tomatoes"], nutrition: { calories: 18, protein: 0.9, carbs: 3.9, fat: 0.2, fiber: 1.2, sugar: 2.6 } },
  { name: "Carrot", aliases: ["carrot", "gajar"], nutrition: { calories: 41, protein: 0.9, carbs: 9.6, fat: 0.2, fiber: 2.8, sugar: 4.7 } },
  { name: "Beetroot", aliases: ["beetroot", "beet"], nutrition: { calories: 43, protein: 1.6, carbs: 9.6, fat: 0.2, fiber: 2.8, sugar: 6.8 } },
  { name: "Bell pepper", aliases: ["bell pepper", "capsicum", "red pepper", "yellow pepper", "green pepper"], nutrition: { calories: 31, protein: 1, carbs: 6, fat: 0.3, fiber: 2.1, sugar: 4.2 } },
  { name: "Broccoli", aliases: ["broccoli"], nutrition: { calories: 34, protein: 2.8, carbs: 6.6, fat: 0.4, fiber: 2.6, sugar: 1.7 } },
  { name: "Cabbage", aliases: ["cabbage", "patta gobi"], nutrition: { calories: 25, protein: 1.3, carbs: 5.8, fat: 0.1, fiber: 2.5, sugar: 3.2 } },
  { name: "Cauliflower", aliases: ["cauliflower", "gobi"], nutrition: { calories: 25, protein: 1.9, carbs: 5, fat: 0.3, fiber: 2, sugar: 1.9 } },
  { name: "Zucchini", aliases: ["zucchini", "courgette"], nutrition: { calories: 17, protein: 1.2, carbs: 3.1, fat: 0.3, fiber: 1, sugar: 2.5 } },
  { name: "Pumpkin", aliases: ["pumpkin", "kaddu"], nutrition: { calories: 26, protein: 1, carbs: 6.5, fat: 0.1, fiber: 0.5, sugar: 2.8 } },
  { name: "Sweet potato", aliases: ["sweet potato", "shakarkandi"], nutrition: { calories: 86, protein: 1.6, carbs: 20.1, fat: 0.1, fiber: 3, sugar: 4.2 } },
  { name: "Potato", aliases: ["potato", "aloo"], nutrition: { calories: 77, protein: 2, carbs: 17, fat: 0.1, fiber: 2.2, sugar: 0.8 } },
  { name: "Sweet corn", aliases: ["sweet corn", "corn", "bhutta"], nutrition: { calories: 96, protein: 3.4, carbs: 21, fat: 1.5, fiber: 2.4, sugar: 4.5 } },
  { name: "Green peas", aliases: ["green peas", "peas", "matar"], nutrition: { calories: 81, protein: 5.4, carbs: 14.5, fat: 0.4, fiber: 5.1, sugar: 5.7 } },
  { name: "Mushroom", aliases: ["mushroom", "mushrooms"], nutrition: { calories: 22, protein: 3.1, carbs: 3.3, fat: 0.3, fiber: 1, sugar: 2 } },
  { name: "Onion", aliases: ["onion", "pyaz"], nutrition: { calories: 40, protein: 1.1, carbs: 9.3, fat: 0.1, fiber: 1.7, sugar: 4.2 } },
  { name: "Sprouts", aliases: ["sprouts", "moong sprouts", "mixed sprouts"], nutrition: { calories: 30, protein: 3, carbs: 5.9, fat: 0.2, fiber: 1.8, sugar: 4.1 } },
  { name: "Chicken breast", aliases: ["chicken breast", "grilled chicken", "chicken"], nutrition: { calories: 165, protein: 31, carbs: 0, fat: 3.6, fiber: 0, sugar: 0 } },
  { name: "Chicken thigh", aliases: ["chicken thigh"], nutrition: { calories: 209, protein: 26, carbs: 0, fat: 10.9, fiber: 0, sugar: 0 } },
  { name: "Egg", aliases: ["egg", "eggs", "boiled egg", "whole egg"], nutrition: { calories: 155, protein: 13, carbs: 1.1, fat: 10.6, fiber: 0, sugar: 1.1 } },
  { name: "Egg white", aliases: ["egg white", "egg whites"], nutrition: { calories: 52, protein: 10.9, carbs: 0.7, fat: 0.2, fiber: 0, sugar: 0.7 } },
  { name: "Paneer", aliases: ["paneer", "cottage cheese"], nutrition: { calories: 265, protein: 18.3, carbs: 0.6, fat: 20.8, fiber: 0, sugar: 0.6 } },
  { name: "Tofu", aliases: ["tofu", "firm tofu"], nutrition: { calories: 144, protein: 15.8, carbs: 2.8, fat: 8.7, fiber: 2.3, sugar: 0.6 } },
  { name: "Tempeh", aliases: ["tempeh"], nutrition: { calories: 192, protein: 20.3, carbs: 7.6, fat: 10.8, fiber: 0, sugar: 0 } },
  { name: "Chickpeas", aliases: ["chickpea", "chickpeas", "chana", "garbanzo"], nutrition: { calories: 164, protein: 8.9, carbs: 27.4, fat: 2.6, fiber: 7.6, sugar: 4.8 } },
  { name: "Black beans", aliases: ["black beans", "black bean"], nutrition: { calories: 132, protein: 8.9, carbs: 23.7, fat: 0.5, fiber: 8.7, sugar: 0.3 } },
  { name: "Kidney beans", aliases: ["kidney beans", "rajma"], nutrition: { calories: 127, protein: 8.7, carbs: 22.8, fat: 0.5, fiber: 6.4, sugar: 0.3 } },
  { name: "Lentils", aliases: ["lentils", "lentil", "dal", "daal"], nutrition: { calories: 116, protein: 9, carbs: 20, fat: 0.4, fiber: 7.9, sugar: 1.8 } },
  { name: "Quinoa", aliases: ["quinoa"], nutrition: { calories: 120, protein: 4.4, carbs: 21.3, fat: 1.9, fiber: 2.8, sugar: 0.9 } },
  { name: "Brown rice", aliases: ["brown rice"], nutrition: { calories: 123, protein: 2.7, carbs: 25.6, fat: 1, fiber: 1.6, sugar: 0.4 } },
  { name: "White rice", aliases: ["white rice", "rice", "basmati rice"], nutrition: { calories: 130, protein: 2.7, carbs: 28.2, fat: 0.3, fiber: 0.4, sugar: 0.1 } },
  { name: "Oats", aliases: ["oats", "oatmeal", "rolled oats"], nutrition: { calories: 71, protein: 2.5, carbs: 12, fat: 1.5, fiber: 1.7, sugar: 0.3 } },
  { name: "Greek yogurt", aliases: ["greek yogurt", "greek yoghurt"], nutrition: { calories: 59, protein: 10, carbs: 3.6, fat: 0.4, fiber: 0, sugar: 3.2 } },
  { name: "Yogurt", aliases: ["yogurt", "yoghurt", "curd", "dahi"], nutrition: { calories: 61, protein: 3.5, carbs: 4.7, fat: 3.3, fiber: 0, sugar: 4.7 } },
  { name: "Milk", aliases: ["milk", "whole milk", "toned milk"], nutrition: { calories: 61, protein: 3.2, carbs: 4.8, fat: 3.3, fiber: 0, sugar: 5.1 } },
  { name: "Almond milk", aliases: ["almond milk"], nutrition: { calories: 15, protein: 0.6, carbs: 0.6, fat: 1.2, fiber: 0, sugar: 0.5 } },
  { name: "Soy milk", aliases: ["soy milk", "soymilk"], nutrition: { calories: 54, protein: 3.3, carbs: 6.3, fat: 1.8, fiber: 0.6, sugar: 2.5 } },
  { name: "Almonds", aliases: ["almond", "almonds", "badam"], nutrition: { calories: 579, protein: 21.2, carbs: 21.6, fat: 49.9, fiber: 12.5, sugar: 4.4 } },
  { name: "Walnuts", aliases: ["walnut", "walnuts", "akhrot"], nutrition: { calories: 654, protein: 15.2, carbs: 13.7, fat: 65.2, fiber: 6.7, sugar: 2.6 } },
  { name: "Cashews", aliases: ["cashew", "cashews", "kaju"], nutrition: { calories: 553, protein: 18.2, carbs: 30.2, fat: 43.9, fiber: 3.3, sugar: 5.9 } },
  { name: "Chia seeds", aliases: ["chia", "chia seeds"], nutrition: { calories: 486, protein: 16.5, carbs: 42.1, fat: 30.7, fiber: 34.4, sugar: 0 } },
  { name: "Flax seeds", aliases: ["flax", "flax seeds", "alsi"], nutrition: { calories: 534, protein: 18.3, carbs: 28.9, fat: 42.2, fiber: 27.3, sugar: 1.6 } },
  { name: "Pumpkin seeds", aliases: ["pumpkin seeds", "pepita"], nutrition: { calories: 559, protein: 30.2, carbs: 10.7, fat: 49, fiber: 6, sugar: 1.4 } },
  { name: "Sunflower seeds", aliases: ["sunflower seeds", "sunflower"], nutrition: { calories: 584, protein: 20.8, carbs: 20, fat: 51.5, fiber: 8.6, sugar: 2.6 } },
  { name: "Peanut butter", aliases: ["peanut butter"], nutrition: { calories: 588, protein: 25, carbs: 20, fat: 50, fiber: 6, sugar: 9 } },
  { name: "Olive oil", aliases: ["olive oil", "extra virgin olive oil"], nutrition: { calories: 884, protein: 0, carbs: 0, fat: 100, fiber: 0, sugar: 0 } },
  { name: "Tahini", aliases: ["tahini", "sesame paste"], nutrition: { calories: 595, protein: 17, carbs: 21, fat: 53, fiber: 9, sugar: 0.5 } },
  { name: "Hummus", aliases: ["hummus", "houmous"], nutrition: { calories: 166, protein: 7.9, carbs: 14.3, fat: 9.6, fiber: 6, sugar: 0.3 } },
  { name: "Pesto", aliases: ["pesto", "basil pesto"], nutrition: { calories: 458, protein: 4, carbs: 6, fat: 47, fiber: 1, sugar: 1 } },
  { name: "Mayonnaise", aliases: ["mayonnaise", "mayo"], nutrition: { calories: 680, protein: 1, carbs: 0.6, fat: 75, fiber: 0, sugar: 0.6 } },
  { name: "Ranch dressing", aliases: ["ranch", "ranch dressing"], nutrition: { calories: 430, protein: 1.3, carbs: 5.8, fat: 44, fiber: 0.1, sugar: 4 } },
  { name: "Vinaigrette", aliases: ["vinaigrette", "salad dressing", "dressing"], nutrition: { calories: 290, protein: 0.5, carbs: 6, fat: 29, fiber: 0, sugar: 5 } },
  { name: "Cheddar cheese", aliases: ["cheddar", "cheddar cheese"], nutrition: { calories: 402, protein: 24.9, carbs: 1.3, fat: 33.1, fiber: 0, sugar: 0.5 } },
  { name: "Feta cheese", aliases: ["feta", "feta cheese"], nutrition: { calories: 264, protein: 14.2, carbs: 4.1, fat: 21.3, fiber: 0, sugar: 4.1 } },
  { name: "Mozzarella", aliases: ["mozzarella", "mozzarella cheese"], nutrition: { calories: 280, protein: 27.5, carbs: 3.1, fat: 17, fiber: 0, sugar: 1.2 } },
  { name: "Salmon", aliases: ["salmon"], nutrition: { calories: 208, protein: 20.4, carbs: 0, fat: 13.4, fiber: 0, sugar: 0 } },
  { name: "Tuna", aliases: ["tuna", "canned tuna"], nutrition: { calories: 132, protein: 28, carbs: 0, fat: 1, fiber: 0, sugar: 0 } },
  { name: "Shrimp", aliases: ["shrimp", "prawn", "prawns"], nutrition: { calories: 99, protein: 24, carbs: 0.2, fat: 0.3, fiber: 0, sugar: 0 } },
  { name: "Turkey", aliases: ["turkey", "turkey breast"], nutrition: { calories: 135, protein: 30, carbs: 0, fat: 1, fiber: 0, sugar: 0 } },
  { name: "Lemon juice", aliases: ["lemon", "lemon juice", "nimbu"], nutrition: { calories: 22, protein: 0.4, carbs: 6.9, fat: 0.2, fiber: 0.3, sugar: 2.5 } },
  { name: "Lime juice", aliases: ["lime", "lime juice"], nutrition: { calories: 30, protein: 0.7, carbs: 10.5, fat: 0.2, fiber: 2.8, sugar: 1.7 } },
  { name: "Mint", aliases: ["mint", "pudina", "mint leaves"], nutrition: { calories: 70, protein: 3.8, carbs: 14.9, fat: 0.9, fiber: 8, sugar: 0 } },
  { name: "Coriander", aliases: ["coriander", "cilantro", "dhania"], nutrition: { calories: 23, protein: 2.1, carbs: 3.7, fat: 0.5, fiber: 2.8, sugar: 0.9 } },
  { name: "Basil", aliases: ["basil", "tulsi"], nutrition: { calories: 23, protein: 3.2, carbs: 2.7, fat: 0.6, fiber: 1.6, sugar: 0.3 } },
  { name: "Ginger", aliases: ["ginger", "adrak"], nutrition: { calories: 80, protein: 1.8, carbs: 17.8, fat: 0.8, fiber: 2, sugar: 1.7 } },
  { name: "Garlic", aliases: ["garlic", "lehsun"], nutrition: { calories: 149, protein: 6.4, carbs: 33.1, fat: 0.5, fiber: 2.1, sugar: 1 } },
  { name: "Moringa", aliases: ["moringa", "drumstick leaves", "moringa leaves"], nutrition: { calories: 64, protein: 9.4, carbs: 8.3, fat: 1.4, fiber: 2, sugar: 0 } },
  { name: "Honey", aliases: ["honey", "shahad"], nutrition: { calories: 304, protein: 0.3, carbs: 82.4, fat: 0, fiber: 0.2, sugar: 82.1 } },
  { name: "Sugar", aliases: ["sugar", "white sugar"], nutrition: { calories: 387, protein: 0, carbs: 100, fat: 0, fiber: 0, sugar: 100 } },
  { name: "Jaggery", aliases: ["jaggery", "gur"], nutrition: { calories: 383, protein: 0.4, carbs: 98, fat: 0.1, fiber: 0, sugar: 97 } },
  { name: "Maple syrup", aliases: ["maple syrup"], nutrition: { calories: 260, protein: 0, carbs: 67, fat: 0.1, fiber: 0, sugar: 60 } },
  { name: "Agave syrup", aliases: ["agave", "agave syrup"], nutrition: { calories: 310, protein: 0, carbs: 76, fat: 0.5, fiber: 0.2, sugar: 68 } },
  { name: "Stevia", aliases: ["stevia"], nutrition: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0 } },
];

const DESCRIPTOR_PATTERN =
  /\b(fresh|freshly|raw|cooked|boiled|grilled|roasted|steamed|sauteed|sautéed|chopped|sliced|diced|grated|shredded|organic|ripe|plain|low fat|low-fat|non fat|non-fat|mixed|unsweetened|sweetened|natural|homemade|house|extra|virgin|whole|seedless|boneless|skinless)\b/g;

export function normalizeIngredientName(value: string): string {
  return value
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(DESCRIPTOR_PATTERN, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const REFERENCE_INDEX = (() => {
  const index = new Map<string, IngredientReference>();
  INGREDIENT_REFERENCES.forEach((reference) => {
    const names = [reference.name, ...(reference.aliases || [])];
    names.forEach((name) => {
      const key = normalizeIngredientName(name);
      if (key) index.set(key, reference);
    });
  });
  return index;
})();

export const INGREDIENT_SUGGESTIONS = Array.from(
  new Set(INGREDIENT_REFERENCES.flatMap((reference) => [reference.name, ...(reference.aliases || [])]))
).sort((a, b) => a.localeCompare(b));

export function findIngredientReference(name: string): IngredientReference | null {
  const normalized = normalizeIngredientName(name);
  if (!normalized) return null;

  const exact = REFERENCE_INDEX.get(normalized);
  if (exact) return exact;

  let best: { reference: IngredientReference; length: number } | null = null;
  REFERENCE_INDEX.forEach((reference, key) => {
    if (key.length < 3) return;
    if (normalized.includes(key) && (!best || key.length > best.length)) {
      best = { reference, length: key.length };
    }
  });
  return best ? (best as { reference: IngredientReference; length: number }).reference : null;
}

function round(value: number, decimals = 1): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

export function calculateNutritionFromIngredients(rows: ProductIngredientRow[]): NutritionCalculation {
  const usable = rows.filter((row) => row.name.trim() && row.quantity > 0);
  if (usable.length === 0) {
    return { totals: null, matched: 0, unknown: [], usedRows: 0 };
  }

  const totals: ReferenceNutrition = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0 };
  const unknown: string[] = [];
  let matched = 0;

  usable.forEach((row) => {
    const unit = (row.unit || "g").toLowerCase();
    const reference = findIngredientReference(row.name);
    if (!reference || unit !== "g") {
      unknown.push(row.name);
      return;
    }
    const factor = row.quantity / 100;
    matched += 1;
    totals.calories += reference.nutrition.calories * factor;
    totals.protein += reference.nutrition.protein * factor;
    totals.carbs += reference.nutrition.carbs * factor;
    totals.fat += reference.nutrition.fat * factor;
    totals.fiber += reference.nutrition.fiber * factor;
    totals.sugar += reference.nutrition.sugar * factor;
  });

  if (unknown.length > 0 || matched === 0) {
    return { totals: null, matched, unknown, usedRows: usable.length };
  }

  return {
    totals: {
      calories: Math.round(totals.calories),
      protein: round(totals.protein),
      carbs: round(totals.carbs),
      fat: round(totals.fat),
      fiber: round(totals.fiber),
      sugar: round(totals.sugar),
    },
    matched,
    unknown,
    usedRows: usable.length,
  };
}

const CATEGORY_FIELDS: { match: string[]; fields: CategoryField[] }[] = [
  {
    match: ["fruit bowl"],
    fields: [
      { key: "fruit_combinations", label: "Fruit combinations", type: "textarea", placeholder: "Mango, dragon fruit, kiwi, pomegranate" },
      { key: "bowl_weight", label: "Bowl weight (g)", type: "number", placeholder: "350" },
      { key: "toppings", label: "Toppings", type: "text", placeholder: "Chia seeds, coconut flakes" },
      { key: "addons", label: "Add-ons", type: "text", placeholder: "Peanut butter, granola" },
    ],
  },
  {
    match: ["fruit salad"],
    fields: [
      { key: "fruit_combinations", label: "Fruit combinations", type: "textarea", placeholder: "Apple, orange, grapes, mint" },
      { key: "serving_size", label: "Serving size", type: "text", placeholder: "300 g" },
      { key: "dressing", label: "Dressing", type: "text", placeholder: "Lime and mint dressing" },
    ],
  },
  {
    match: ["vegetarian salad", "veg salad"],
    fields: [
      { key: "vegetable_ingredients", label: "Vegetable ingredients", type: "textarea", placeholder: "Spinach, cucumber, bell pepper, cherry tomato" },
      { key: "dressing", label: "Dressing", type: "text", placeholder: "Tahini lemon dressing" },
      { key: "protein_sources", label: "Protein sources", type: "text", placeholder: "Paneer, chickpeas, tofu" },
    ],
  },
  {
    match: ["non-vegetarian salad", "non veg salad", "nonveg salad"],
    fields: [
      { key: "protein_type", label: "Chicken / egg / other protein", type: "text", placeholder: "Grilled chicken breast" },
      { key: "protein_quantity", label: "Protein quantity (g)", type: "number", placeholder: "120" },
      { key: "cooked_weight", label: "Cooked weight (g)", type: "number", placeholder: "380" },
      { key: "dressing", label: "Dressing", type: "text", placeholder: "Greek yogurt herb dressing" },
    ],
  },
  {
    match: ["healthy meal"],
    fields: [
      { key: "meal_type", label: "Meal type", type: "select", options: ["Breakfast", "Lunch", "Dinner", "Snack", "Meal prep"] },
      { key: "serving_size", label: "Serving size", type: "text", placeholder: "450 g" },
      { key: "ingredients_summary", label: "Meal ingredients", type: "textarea", placeholder: "Quinoa, grilled vegetables, paneer, seeds" },
    ],
  },
  {
    match: ["juice", "smoothie", "beverage", "drink"],
    fields: [
      { key: "main_ingredients", label: "Main ingredients", type: "textarea", placeholder: "Orange, carrot, ginger, lime" },
      { key: "volume_ml", label: "Volume (ml)", type: "number", placeholder: "300" },
      { key: "sugar_level", label: "Sugar level", type: "select", options: [...SUGAR_LEVELS] },
      { key: "sweeteners", label: "Sweeteners", type: "text", placeholder: "Honey, dates, stevia" },
    ],
  },
];

export function categoryFieldConfig(category: string): CategoryField[] {
  const normalized = category.toLowerCase();
  const config = CATEGORY_FIELDS.find((entry) => entry.match.some((match) => normalized.includes(match)));
  return config ? config.fields : [];
}

export function emptyCategoryDetails(): ProductCategoryDetails {
  return {};
}

export function parseCsv(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export function parseScheduleDays(value: string): string[] {
  return parseCsv(value).filter((day) => (WEEK_DAYS as readonly string[]).includes(day));
}

export function describeSchedule(schedule?: ProductAvailabilitySchedule): string {
  if (!schedule || (!schedule.days.length && !schedule.from && !schedule.to)) return "Every day";
  const days = schedule.days.length ? schedule.days.join(", ") : "Every day";
  if (schedule.from && schedule.to) return `${days} · ${schedule.from}–${schedule.to}`;
  if (schedule.from) return `${days} · from ${schedule.from}`;
  if (schedule.to) return `${days} · until ${schedule.to}`;
  return days;
}

export function productStatusLabel(
  product: Pick<PortalProduct, "isAvailable" | "stockQuantity" | "lowStockThreshold"> & { isDeleted?: boolean }
): string {
  if (product.isDeleted) return "Archived";
  if (!product.isAvailable) return "Sold out";
  if (product.stockQuantity <= 0) return "Out of stock";
  if (product.stockQuantity <= (product.lowStockThreshold ?? 0)) return "Low stock";
  return "Available";
}

export function portalProductToRow(product: PortalProduct): Record<string, unknown> {
  return {
    shop_id: product.shopId,
    name: product.name,
    slug: product.slug,
    category: product.category,
    diet: product.diet,
    food_type: product.foodType,
    sku: product.sku || null,
    price: product.price,
    discount_percent: product.discountPercent,
    offer_label: product.offerLabel || null,
    serving_size: product.servingSize || null,
    calories: product.calories ?? null,
    protein: product.protein ?? null,
    carbs: product.carbs ?? null,
    fats: product.fats ?? null,
    fiber: product.fiber ?? null,
    sugar: product.sugar ?? null,
    stock_quantity: product.stockQuantity,
    stock_unit: product.stockUnit,
    daily_prep_limit: product.dailyPrepLimit ?? null,
    low_stock_threshold: product.lowStockThreshold,
    is_available: product.isAvailable,
    image_url: product.imageUrl || null,
    additional_images: product.additionalImages,
    description: product.description || null,
    short_description: product.shortDescription || null,
    detailed_description: product.detailedDescription || null,
    ingredients: product.ingredients || [],
    ingredient_details: product.ingredientDetails,
    toppings: product.toppings,
    addons: product.addons,
    dressings: product.dressings,
    total_bowl_weight: product.totalBowlWeight ?? null,
    allergens: product.allergens,
    sizes: product.sizes,
    prep_time_minutes: product.prepTimeMinutes ?? null,
    freshness_info: product.freshnessInfo || null,
    best_before: product.bestBefore || null,
    availability_schedule: product.availabilitySchedule || {},
    packaging_type: product.packagingType || null,
    container_size: product.containerSize || null,
    packaging_charges: product.packagingCharges,
    storage_instructions: product.storageInstructions || null,
    shelf_life: product.shelfLife || null,
    dietary_tags: product.dietaryTags,
    is_featured: product.isFeatured,
    is_new_arrival: product.isNewArrival,
    is_best_seller: product.isBestSeller,
    category_details: product.categoryDetails,
    offer_starts_at: product.offerStartsAt || null,
    offer_ends_at: product.offerEndsAt || null,
    offer_banner_url: product.offerBannerUrl || null,
    updated_at: new Date().toISOString(),
  };
}
