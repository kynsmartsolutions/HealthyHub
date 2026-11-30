import { categories, type Category } from "./categories";
import type { Product, ProductAvailability } from "./products";
import { isOfferActive, mapProduct } from "../lib/shopowner";
import { supabase } from "../lib/supabase";

const CATEGORY_SLUG_MAP: Record<string, string> = {
  "fruit bowls": "fresh-fruit-bowls",
  "fresh fruit & fruit bowls": "fresh-fruit-bowls",
  "fruit salads": "fresh-fruit-bowls",
  "vegetarian salads": "vegetarian-salads",
  "vegetarian food": "vegetarian-salads",
  "non-vegetarian salads": "non-vegetarian-salads",
  "non-vegetarian food": "non-vegetarian-salads",
  "healthy meals": "healthy-meals",
  "healthy food & meals": "healthy-meals",
  beverages: "fresh-juices-drinks",
  "fresh juice & beverages": "fresh-juices-drinks",
  "juices & smoothies": "fresh-juices-drinks",
  "protein food": "protein-rich-foods",
  "healthy snacks": "healthy-snacks-addons",
  "special healthy foods": "healthy-snacks-addons",
  "custom food & bowls": "custom-fruit-bowls",
};

function resolveCategory(category: string): Category {
  const key = category.trim().toLowerCase();
  const slug = CATEGORY_SLUG_MAP[key] || (key.includes("juice") ? "fresh-juices-drinks" : key.includes("fruit") ? "fresh-fruit-bowls" : key.includes("salad") && key.includes("non") ? "non-vegetarian-salads" : key.includes("salad") ? "vegetarian-salads" : "healthy-meals");
  return categories.find((entry) => entry.slug === slug) || categories[4];
}

export function toMenuProduct(
  row: Record<string, unknown>,
  options: { fallbackImage?: boolean; shopName?: string } = {},
): Product | null {
  const product = mapProduct(row);
  if (!product.name || !product.slug) return null;
  const offerActive = isOfferActive(product);
  const category = resolveCategory(product.category);
  const availability: ProductAvailability = !product.isAvailable || product.stockQuantity <= 0
    ? "sold-out"
    : product.stockQuantity <= product.lowStockThreshold
      ? "limited"
      : "available";
  const shortDescription = product.shortDescription || product.description || `${product.category} prepared fresh to order.`;
  const ingredients = (product.ingredients || []).length > 0
    ? product.ingredients || []
    : product.ingredientDetails.map((ingredient) => ingredient.name).filter(Boolean);

  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    category: category.name,
    categorySlug: category.slug,
    categoryName: category.name,
    shortDescription,
    description: product.detailedDescription || product.description || shortDescription,
    price: product.price,
    discountPercent: offerActive ? product.discountPercent : 0,
    offerLabel: offerActive ? product.offerLabel : undefined,
    image: product.imageUrl || (options.fallbackImage === false ? "" : category.image),
    alt: product.name,
    shopId: product.shopId,
    shopName: options.shopName,
    diet: product.diet,
    calories: product.calories ?? 0,
    protein: product.protein ?? 0,
    prepTime: product.prepTimeMinutes != null ? `${product.prepTimeMinutes} min` : "10 min",
    availability,
    servingSize: product.servingSize || (product.totalBowlWeight != null ? `${product.totalBowlWeight} g` : "1 portion"),
    ingredients,
    allergens: product.allergens || [],
    nutrition: {
      carbs: product.carbs,
      fat: product.fats,
      fiber: product.fiber,
      sugar: product.sugar,
    },
    popular: product.isBestSeller,
    featured: product.isFeatured,
    newArrival: product.isNewArrival,
    sourceCategory: product.category,
  };
}

async function loadRemoteProducts(): Promise<Product[]> {
  const { data, error } = await supabase
    .from("products")
    .select("*, shops!inner(name, status)")
    .eq("shops.status", "approved")
    .eq("is_deleted", false)
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message || "Could not load products");
  if (!data) return [];
  return data
    .map((row) => {
      const record = row as Record<string, unknown>;
      const shop = record.shops as { name?: string } | null;
      return toMenuProduct(record, { shopName: shop?.name });
    })
    .filter((product): product is Product => Boolean(product));
}

export function getMenuProducts(_categorySlug?: string): Product[] {
  return [];
}

export async function loadMenuProducts(): Promise<Product[]> {
  return loadRemoteProducts();
}
