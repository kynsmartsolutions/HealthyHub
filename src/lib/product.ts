import type { Product } from "../data/products";
import { priceBreakdown, type PriceBreakdown } from "./pricing";

export function productPricing(product: Product): PriceBreakdown {
  return priceBreakdown(product.price, product.discountPercent ?? 0);
}

export function dietLabel(diet: Product["diet"]): string {
  return diet === "veg" ? "Vegetarian" : "Non-Vegetarian";
}

export function dietShortLabel(diet: Product["diet"]): string {
  return diet === "veg" ? "Veg" : "Non-Veg";
}

export function availabilityLabel(product: Product): string {
  if (product.availability === "sold-out") return "Sold out";
  if (product.availability === "limited") return "Limited";
  return "Available";
}

export function availabilityNote(product: Product): string {
  if (product.availability === "sold-out") {
    return "Currently sold out. Check back soon or choose another item from the menu.";
  }
  if (product.availability === "limited") {
    return "Limited batch — availability can change through the day.";
  }
  return "Available to order today.";
}
