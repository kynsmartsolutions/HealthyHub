import { useEffect, useState } from "react";
import { loadMenuProducts } from "../data/menu";
import type { Product } from "../data/products";

const CACHE_TTL_MS = 60_000;
let cachedProducts: Product[] | null = null;
let cachedAt = 0;
let inFlight: Promise<Product[]> | null = null;

function hasFreshCache(): boolean {
  return cachedProducts !== null && Date.now() - cachedAt < CACHE_TTL_MS;
}

export function invalidateCustomerCatalog() {
  cachedProducts = null;
  cachedAt = 0;
}

export async function loadCustomerCatalog(): Promise<Product[]> {
  if (hasFreshCache()) return cachedProducts as Product[];
  if (inFlight) return inFlight;
  inFlight = loadMenuProducts()
    .then((items) => {
      cachedProducts = items;
      cachedAt = Date.now();
      return items;
    })
    .finally(() => {
      inFlight = null;
    });
  return inFlight;
}

export function useCustomerCatalog() {
  const [products, setProducts] = useState<Product[]>(
    hasFreshCache() ? (cachedProducts as Product[]) : [],
  );
  const [loading, setLoading] = useState(!hasFreshCache());
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    if (hasFreshCache()) {
      setProducts(cachedProducts as Product[]);
      setLoading(false);
      return;
    }
    setLoading(true);
    loadCustomerCatalog()
      .then((items) => {
        if (!alive) return;
        setProducts(items);
        setLoading(false);
      })
      .catch(() => {
        if (!alive) return;
        setProducts([]);
        setError("Could not load the live catalogue");
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  return { products, loading, error };
}
