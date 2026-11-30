import { useEffect, useState } from "react";
import {
  STATIC_CACHE_TTL_MS,
  cachedStaticQuery,
  invalidateStaticCache,
} from "../lib/adminOps";
import { loadShopCategories, type ShopCategory } from "../lib/customerShops";

const CACHE_KEY = "shop_categories";

let cachedCategories: ShopCategory[] | null = null;
let cachedAt = 0;
let inFlight: Promise<ShopCategory[]> | null = null;

export function invalidateShopCategoryCache() {
  cachedCategories = null;
  cachedAt = 0;
  invalidateStaticCache(CACHE_KEY);
}

export function loadShopCategoryCache(): Promise<ShopCategory[]> {
  if (cachedCategories && Date.now() - cachedAt < STATIC_CACHE_TTL_MS) {
    return Promise.resolve(cachedCategories);
  }
  if (inFlight) return inFlight;
  inFlight = cachedStaticQuery(CACHE_KEY, loadShopCategories)
    .then((items) => {
      cachedCategories = items;
      cachedAt = Date.now();
      return items;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

export function useShopCategories() {
  const [categories, setCategories] = useState<ShopCategory[]>(cachedCategories || []);
  const [loading, setLoading] = useState(!cachedCategories);

  useEffect(() => {
    let alive = true;
    if (cachedCategories) {
      setCategories(cachedCategories);
      setLoading(false);
      return;
    }
    loadShopCategoryCache().then((items) => {
      if (!alive) return;
      setCategories(items);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, []);

  return { categories, loading };
}
