import type { Product } from "../data/products";
import type { HealthProfile } from "./nutrition";
import { supabase } from "./supabase";

export interface AiRecommendation {
  product: Product;
  reason: string;
}

export interface AiRecommendationsResult {
  picks: AiRecommendation[];
  summary: string | null;
}

interface CachedPick {
  productId: string;
  reason: string;
}

interface CachedEntry {
  at: number;
  summary: string | null;
  picks: CachedPick[];
}

const CACHE_KEY = "healthyhub_ai_recommendations_v1";
const CACHE_TTL_MS = 30 * 60 * 1000;

function hashKey(input: string): string {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

function readCache(key: string): CachedEntry | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const entries = JSON.parse(raw) as Record<string, CachedEntry>;
    const entry = entries[key];
    if (!entry || Date.now() - entry.at > CACHE_TTL_MS) return null;
    return entry;
  } catch {
    return null;
  }
}

function writeCache(key: string, entry: CachedEntry): void {
  if (typeof window === "undefined") return;
  try {
    const raw = window.sessionStorage.getItem(CACHE_KEY);
    const entries = raw ? (JSON.parse(raw) as Record<string, CachedEntry>) : {};
    entries[key] = entry;
    const keys = Object.keys(entries);
    if (keys.length > 8) {
      keys.sort((a, b) => entries[a].at - entries[b].at);
      delete entries[keys[0]];
    }
    window.sessionStorage.setItem(CACHE_KEY, JSON.stringify(entries));
  } catch {
    return;
  }
}

export async function fetchAiRecommendations(
  profile: HealthProfile,
  catalogue: Product[],
  excludeProductIds: string[] = [],
): Promise<AiRecommendationsResult> {
  const excluded = new Set(excludeProductIds);
  const available = catalogue.filter(
    (product) => product.availability !== "sold-out" && !excluded.has(product.id),
  );
  const productById = new Map(available.map((product) => [product.id, product]));

  if (available.length === 0) {
    return { picks: [], summary: null };
  }

  const candidates = available.map((product) => ({
    id: product.id,
    name: product.name,
    category: product.categoryName,
    diet: product.diet,
    calories: product.calories,
    protein: product.protein,
    description: product.shortDescription,
    ingredients: product.ingredients,
    allergens: product.allergens,
  }));

  const cacheKey = hashKey(
    JSON.stringify({ profile, ids: candidates.map((product) => product.id) }),
  );
  const cached = readCache(cacheKey);
  if (cached) {
    const picks = cached.picks.flatMap((pick) => {
      const product = productById.get(pick.productId);
      return product ? [{ product, reason: pick.reason }] : [];
    });
    if (picks.length > 0) {
      return { picks, summary: cached.summary };
    }
  }

  const { data, error } = await supabase.functions.invoke<{
    picks?: unknown;
    summary?: unknown;
  }>("ai-recommendations", {
    body: { profile, products: candidates },
  });

  if (error) {
    throw new Error(error.message || "AI recommendations are unavailable.");
  }

  const rawPicks = Array.isArray(data?.picks) ? data.picks : [];
  const seen = new Set<string>();
  const storedPicks: CachedPick[] = [];

  for (const raw of rawPicks) {
    if (!raw || typeof raw !== "object") continue;
    const pick = raw as Record<string, unknown>;
    const productId = typeof pick.productId === "string" ? pick.productId : "";
    const reason = typeof pick.reason === "string" ? pick.reason.trim().slice(0, 240) : "";
    if (!productById.has(productId) || !reason || seen.has(productId)) continue;
    seen.add(productId);
    storedPicks.push({ productId, reason });
  }

  if (storedPicks.length === 0) {
    throw new Error("AI recommendations did not return any matching products.");
  }

  const summary =
    typeof data?.summary === "string" ? data.summary.trim().slice(0, 240) || null : null;

  writeCache(cacheKey, { at: Date.now(), summary, picks: storedPicks });

  const picks = storedPicks.flatMap((pick) => {
    const product = productById.get(pick.productId);
    return product ? [{ product, reason: pick.reason }] : [];
  });

  return { picks, summary };
}
