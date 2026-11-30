import { toMenuProduct } from "../data/menu";
import type { Product } from "../data/products";
import type { PortalShop } from "../types/portal";
import { haversineKm, mapShop } from "./shopowner";
import { supabase } from "./supabase";
import { DEMO_CUSTOMER_SHOPS, DEMO_MENU_PRODUCTS } from "../data/connectedDemoData";

export interface CustomerShop extends PortalShop {
  image: string;
  tag: string;
  isOpen: boolean;
  readyTime: string;
  distanceKm: number | null;
}

export interface ShopCategory {
  id: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  sortOrder: number;
  isActive: boolean;
}

const CATEGORY_ALIASES: Record<string, string> = {
  "healthy food / meals": "healthy meals",
  "healthy food and meals": "healthy meals",
  "protein foods": "protein",
  "weight loss foods": "weight loss",
  "diabetic friendly foods": "diabetic friendly",
  "healthy snacks": "snacks",
  "juices & smoothies": "juices",
};

function normalizeCategory(value: string): string {
  const clean = value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  return CATEGORY_ALIASES[clean] || clean;
}

export function shopMatchesCategory(categoryName: string, foodCategories: string[]): boolean {
  const target = normalizeCategory(categoryName);
  if (!target) return false;
  return foodCategories.some((value) => {
    const current = normalizeCategory(value);
    return current === target || current.includes(target) || target.includes(current);
  });
}

export async function loadShopCategories(): Promise<ShopCategory[]> {
  try {
    const { data, error } = await supabase
      .from("shop_categories")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });
    if (error || !data) return [];
    return data.map((row) => ({
      id: row.id as string,
      name: row.name as string,
      slug: row.slug as string,
      description: (row.description as string) || undefined,
      imageUrl: (row.image_url as string) || undefined,
      sortOrder: Number(row.sort_order ?? 0),
      isActive: Boolean(row.is_active),
    }));
  } catch {
    return [];
  }
}

export function decorateCustomerShop(
  shop: PortalShop,
  coords?: { lat: number; lng: number } | null,
): CustomerShop {
  const prepTime = shop.estimatedPrepTimeMinutes || 25;
  return {
    ...shop,
    image: shop.coverImageUrl || shop.imageUrl || shop.logoUrl || "",
    tag: shop.foodCategories[0] || "Healthy Kitchen",
    isOpen:
      shop.status === "approved" &&
      !shop.temporarilyClosed &&
      shop.availabilityStatus === "open" &&
      shop.isAcceptingOrders,
    readyTime: `${prepTime}–${prepTime + 10} min`,
    distanceKm: coords
      ? haversineKm(coords.lat, coords.lng, shop.latitude, shop.longitude)
      : null,
  };
}

export async function loadApprovedShops(): Promise<CustomerShop[]> {
  try {
    const { data, error } = await supabase
      .from("shops")
      .select("*")
      .eq("status", "approved")
      .order("rating", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false });
    if (error || !data || data.length === 0) return DEMO_CUSTOMER_SHOPS;
    const loaded = data.map((row) => decorateCustomerShop(mapShop(row as Record<string, unknown>)));
    // Prepend or merge demo shops so they are always accessible
    const missingDemoShops = DEMO_CUSTOMER_SHOPS.filter((ds) => !loaded.some((l) => l.id === ds.id));
    return [...missingDemoShops, ...loaded];
  } catch {
    return DEMO_CUSTOMER_SHOPS;
  }
}

export async function loadApprovedShopBySlug(slug: string): Promise<CustomerShop | null> {
  const localMatch = DEMO_CUSTOMER_SHOPS.find((s) => s.slug === slug || s.id === slug);
  if (localMatch) return localMatch;

  try {
    const { data, error } = await supabase
      .from("shops")
      .select("*")
      .eq("status", "approved")
      .eq("slug", slug)
      .maybeSingle();
    if (error || !data) return null;
    return decorateCustomerShop(mapShop(data as Record<string, unknown>));
  } catch {
    return null;
  }
}

export async function loadShopProducts(
  shop: Pick<CustomerShop, "id" | "name">,
): Promise<Product[]> {
  const demoMatches = DEMO_MENU_PRODUCTS.filter((p) => p.shopId === shop.id);

  try {
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("shop_id", shop.id)
      .eq("is_deleted", false)
      .order("is_featured", { ascending: false })
      .order("created_at", { ascending: false });
    if (error || !data || data.length === 0) {
      return demoMatches.length > 0 ? demoMatches : [];
    }
    const mapped = data
      .map((row) =>
        toMenuProduct(row as Record<string, unknown>, {
          fallbackImage: false,
          shopName: shop.name,
        }),
      )
      .filter((product): product is Product => Boolean(product));
    return mapped.length > 0 ? mapped : demoMatches;
  } catch {
    return demoMatches;
  }
}
