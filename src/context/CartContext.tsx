import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { formatINR } from "../lib/format";
import { supabase } from "../lib/supabase";
import type { MealAddon } from "../data/addons";

export interface CustomBowlSelection {
  size: string;
  style: string;
  foodType: string;
  sizeId?: string;
  styleId?: string;
  foodTypeId?: string;
  totalGrams: number;
  ingredients: { id: string; name: string; portions: number; grams: number }[];
  toppings: { id: string; name: string; portions: number; grams: number }[];
  calories?: number;
  protein?: number;
}

export interface CartLine {
  id: string;
  slug: string;
  name: string;
  price: number;
  image: string;
  alt: string;
  qty: number;
  shopId?: string;
  shopName?: string;
  productId?: string;
  diet?: "veg" | "non-veg";
  customBowl?: CustomBowlSelection;
  addons?: MealAddon[];
}

interface CartValue {
  lines: CartLine[];
  count: number;
  subtotal: number;
  subtotalLabel: string;
  taxes: number;
  taxesLabel: string;
  discount: number;
  discountLabel: string;
  promoCode: string;
  applyPromo: (code: string) => Promise<{ success: boolean; message: string }>;
  removePromo: () => void;
  total: number;
  totalLabel: string;
  isOpen: boolean;
  isCheckoutOpen: boolean;
  openCheckout: () => void;
  closeCheckout: () => void;
  lastAddedId: string | null;
  add: (item: Omit<CartLine, "qty">, quantity?: number) => void;
  update: (id: string, item: Omit<CartLine, "qty">) => void;
  increment: (id: string) => void;
  decrement: (id: string) => void;
  remove: (id: string) => void;
  clear: () => void;
  open: () => void;
  close: () => void;
}

const STORAGE_KEY = "healthyhub_cart";

interface AppliedOffer {
  shopId: string;
  code: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minOrderAmount: number;
}

const CartContext = createContext<CartValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  const [isOpen, setIsOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [lastAddedId, setLastAddedId] = useState<string | null>(null);
  const [promoCode, setPromoCode] = useState<string>("");
  const [appliedOffer, setAppliedOffer] = useState<AppliedOffer | null>(null);
  const [platformSettings, setPlatformSettings] = useState({
    gstRate: 5,
  });
  const cartShopId = useMemo(() => lines.find((line) => line.shopId)?.shopId ?? null, [lines]);
  const subtotal = useMemo(
    () => lines.reduce((sum, line) => sum + line.qty * line.price, 0),
    [lines],
  );

  // Sync cart to localStorage whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      // ignore
    }
  }, [lines]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const { data } = await supabase
        .from("app_settings")
        .select("settings")
        .eq("id", "main")
        .maybeSingle();
      if (cancelled || !data?.settings) return;
      const values = data.settings as Record<string, unknown>;
      setPlatformSettings({
        gstRate: values.gstRate != null ? Number(values.gstRate) : 5,
      });
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!appliedOffer) return;
    if (appliedOffer.shopId !== cartShopId || subtotal < appliedOffer.minOrderAmount) {
      setAppliedOffer(null);
      setPromoCode("");
    }
  }, [appliedOffer, cartShopId, subtotal]);

  const add = useCallback((item: Omit<CartLine, "qty">, quantity = 1) => {
    const addedQuantity = Math.max(1, Math.floor(quantity));
    setLines((prev) => {
      const existing = prev.find((l) => l.id === item.id);
      if (existing) {
        return prev.map((l) =>
          l.id === item.id ? { ...l, qty: l.qty + addedQuantity } : l,
        );
      }
      return [...prev, { ...item, qty: addedQuantity }];
    });
    setLastAddedId(item.id);
    window.setTimeout(() => setLastAddedId((cur) => (cur === item.id ? null : cur)), 1400);
  }, []);

  const update = useCallback((id: string, item: Omit<CartLine, "qty">) => {
    setLines((prev) => {
      const existing = prev.find((line) => line.id === id);
      if (!existing) return prev;

      if (item.id === id) {
        return prev.map((line) => (line.id === id ? { ...line, ...item, qty: line.qty } : line));
      }

      const duplicate = prev.find((line) => line.id === item.id);
      if (duplicate) {
        return prev
          .filter((line) => line.id !== id)
          .map((line) =>
            line.id === item.id ? { ...line, qty: line.qty + existing.qty } : line,
          );
      }

      return prev.map((line) => (line.id === id ? { ...item, qty: line.qty } : line));
    });
    setLastAddedId(item.id);
    window.setTimeout(() => setLastAddedId((cur) => (cur === item.id ? null : cur)), 1400);
  }, []);

  const increment = useCallback((id: string) => {
    setLines((prev) => prev.map((l) => (l.id === id ? { ...l, qty: l.qty + 1 } : l)));
  }, []);

  const decrement = useCallback((id: string) => {
    setLines((prev) =>
      prev
        .map((l) => (l.id === id ? { ...l, qty: l.qty - 1 } : l))
        .filter((l) => l.qty > 0),
    );
  }, []);

  const remove = useCallback((id: string) => {
    setLines((prev) => prev.filter((l) => l.id !== id));
  }, []);

  const clear = useCallback(() => {
    setLines([]);
    setPromoCode("");
    setAppliedOffer(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  const applyPromo = useCallback(async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return { success: false, message: "Enter a promo code." };
    if (!cartShopId) return { success: false, message: "Add items from an approved kitchen first." };
    if (!/^[A-Z0-9_-]{2,40}$/.test(clean)) {
      return { success: false, message: "Enter a valid promo code." };
    }

    const { data: validation, error } = await supabase.rpc("validate_shop_offer", {
      p_shop_id: cartShopId,
      p_code: clean,
      p_cart_amount: subtotal,
      p_customer_phone: null,
      p_product_ids: lines.map((line) => line.productId).filter((id): id is string => Boolean(id)),
    });

    if (error || !validation || typeof validation !== "object") {
      return { success: false, message: "That promo code is not available for this kitchen." };
    }

    const result = validation as { valid?: boolean; message?: string; discount_type?: string; discount_value?: number | string; min_order_amount?: number | string };
    if (!result.valid) {
      return { success: false, message: result.message || "That promo code is not available for this kitchen." };
    }

    const minimum = Number(result.min_order_amount ?? 0);
    const discountType = result.discount_type === "fixed" ? "fixed" : "percentage";
    const discountValue = Number(result.discount_value ?? 0);
    setAppliedOffer({
      shopId: cartShopId,
      code: clean,
      discountType,
      discountValue,
      minOrderAmount: minimum,
    });
    setPromoCode(clean);
    const discountLabel =
      discountType === "fixed" ? formatINR(discountValue) : `${discountValue}%`;
    return { success: true, message: `Code ${clean} applied: ${discountLabel} off.` };
  }, [cartShopId, lines, subtotal]);

  const removePromo = useCallback(() => {
    setPromoCode("");
    setAppliedOffer(null);
  }, []);

  const openCheckout = useCallback(() => {
    setIsOpen(false);
    setIsCheckoutOpen(true);
  }, []);

  const closeCheckout = useCallback(() => {
    setIsCheckoutOpen(false);
  }, []);

  const value = useMemo<CartValue>(() => {
    const count = lines.reduce((sum, l) => sum + l.qty, 0);

    const discount = appliedOffer
      ? appliedOffer.discountType === "fixed"
        ? Math.min(subtotal, Math.round(appliedOffer.discountValue))
        : Math.round(subtotal * Math.min(100, Math.max(0, appliedOffer.discountValue)) / 100)
      : 0;
    const taxableSubtotal = Math.max(0, subtotal - discount);
    const taxes = Math.round(taxableSubtotal * platformSettings.gstRate / 100);
    const total = Math.max(0, subtotal + taxes - discount);

    return {
      lines,
      count,
      subtotal,
      subtotalLabel: formatINR(subtotal),
      taxes,
      taxesLabel: formatINR(taxes),
      discount,
      discountLabel: formatINR(discount),
      promoCode,
      applyPromo,
      removePromo,
      total,
      totalLabel: formatINR(total),
      isOpen,
      isCheckoutOpen,
      openCheckout,
      closeCheckout,
      lastAddedId,
      add,
      update,
      increment,
      decrement,
      remove,
      clear,
      open: () => setIsOpen(true),
      close: () => setIsOpen(false),
    };
  }, [
    lines,
    isOpen,
    isCheckoutOpen,
    openCheckout,
    closeCheckout,
    lastAddedId,
    promoCode,
    appliedOffer,
    cartShopId,
    subtotal,
    platformSettings,
    add,
    update,
    increment,
    decrement,
    remove,
    clear,
    applyPromo,
    removePromo,
  ]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}

