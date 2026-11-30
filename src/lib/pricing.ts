export interface PriceBreakdown {
  originalPrice: number;
  discountPercent: number;
  finalPrice: number;
  savings: number;
  hasDiscount: boolean;
}

export function clampPrice(value: number | string): number {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return Math.max(0, numeric);
}

export function clampDiscountPercent(value: number | string): number {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric)) return 0;
  return Math.min(100, Math.max(0, numeric));
}

export function discountedPrice(originalPrice: number, discountPercent: number): number {
  const price = clampPrice(originalPrice);
  const percent = clampDiscountPercent(discountPercent);
  if (percent <= 0) return price;
  return Math.max(0, Math.round((price * (100 - percent)) / 100));
}

export function priceBreakdown(originalPrice: number | string, discountPercent: number | string): PriceBreakdown {
  const price = clampPrice(originalPrice);
  const percent = clampDiscountPercent(discountPercent);
  const finalPrice = discountedPrice(price, percent);
  return {
    originalPrice: price,
    discountPercent: percent,
    finalPrice,
    savings: Math.max(0, Math.round(price - finalPrice)),
    hasDiscount: percent > 0 && finalPrice < price,
  };
}
