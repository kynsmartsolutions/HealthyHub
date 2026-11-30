import type { CartLine } from "../context/CartContext";
import { formatINR } from "./format";
import { supabase } from "./supabase";
import { DEMO_HEALTHY_ORDERS } from "../data/connectedDemoData";

export type OrderStatus =
  | "placed"
  | "confirmed"
  | "preparing"
  | "ready_for_pickup"
  | "completed"
  | "cancelled";

export interface LiveOrderTracking {
  status: OrderStatus;
  dbStatus: string;
  updatedAt: string | null;
}

export interface OrderItemFeedback {
  rating: number; // 1 to 5
  comment: string;
  category: "food_quality" | "packaging" | "general";
  submittedAt: string;
}

export interface CustomerDetails {
  name: string;
  phone: string;
}

export interface PickupDetails {
  date: string;
  time: string;
  instructions?: string;
  estimatedPickup?: string;
}

export interface PaymentDetails {
  method: "cod" | "upi" | "card" | "netbanking" | "online";
  methodLabel: string;
  status: "pending" | "pending_cod" | "demo_verified" | "completed";
  transactionId: string;
  isDemoSimulation: boolean;
}

export interface OrderPricing {
  subtotal: number;
  subtotalLabel: string;
  taxes: number;
  taxesLabel: string;
  discount: number;
  discountLabel: string;
  promoCode?: string;
  total: number;
  totalLabel: string;
}

export interface HealthyOrder {
  id: string; // e.g. HH-829145
  createdAt: string; // ISO date string
  status: OrderStatus;
  customer: CustomerDetails;
  pickup: PickupDetails;
  payment: PaymentDetails;
  pricing: OrderPricing;
  items: CartLine[];
  feedback?: OrderItemFeedback;
}

const ORDERS_STORAGE_KEY = "healthyhub_orders";

/**
 * Retrieve all orders from localStorage
 */
export function getSavedOrders(): HealthyOrder[] {
  try {
    const raw = localStorage.getItem(ORDERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return DEMO_HEALTHY_ORDERS;
}

/**
 * Find order by order ID (case-insensitive, supports # prefix and digits)
 */
export function getOrderById(id: string): HealthyOrder | null {
  const raw = id.trim().replace(/^#/, "").toUpperCase();
  if (!raw) return null;
  const all = getSavedOrders();
  return (
    all.find((o) => {
      const target = o.id.toUpperCase();
      return (
        target === raw ||
        target === `HH-${raw}` ||
        target.replace(/^HH-/, "") === raw
      );
    }) ?? null
  );
}

/**
 * Find orders by customer mobile number
 */
export function getOrdersByPhone(phone: string): HealthyOrder[] {
  const clean = phone.replace(/\D/g, "");
  if (!clean) return [];
  const all = getSavedOrders();
  return all.filter((o) => o.customer.phone.replace(/\D/g, "").includes(clean));
}

/**
 * Save a new order locally and sync it to Supabase so the shop owner portal
 * receives it in real time.
 */
export async function saveOrder(order: HealthyOrder): Promise<{ dbOrderId?: string; error?: string }> {
  try {
    const existing = getSavedOrders();
    const updated = [order, ...existing.filter((o) => o.id !== order.id)];
    localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Local storage can fail in private browsing; still attempt the database sync.
  }

  try {
    const selectedShopId = order.items.find((item) => item.shopId)?.shopId;

    // Generic catalogue items are not tied to a shop. Route those orders to an
    // approved kitchen when one exists; real shop items always use their shop.
    let shopId = selectedShopId ?? null;
    if (!shopId) {
      const { data: approvedShop } = await supabase
        .from("shops")
        .select("id")
        .eq("status", "approved")
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      shopId = approvedShop?.id ?? null;
    }

    const payload: Record<string, unknown> = {
      order_number: order.id,
      shop_id: shopId,
      customer_name: order.customer.name,
      customer_phone: order.customer.phone,
      total_amount: order.pricing.total,
      items_total: order.pricing.subtotal,
      tax_amount: order.pricing.taxes,
      discount_amount: order.pricing.discount,
      gross_amount: order.pricing.total,
      promo_code: order.pricing.promoCode ?? null,
      payment_method: order.payment.method === "cod" ? "cod" : "online",
      payment_method_label: order.payment.methodLabel,
      payment_status: order.payment.status === "completed" ? "completed" : "pending",
      payment_reference: order.payment.transactionId,
      payment_is_demo: order.payment.isDemoSimulation,
      order_status: "placed",
      pickup_date: order.pickup.date,
      pickup_time: order.pickup.time,
      pickup_notes: order.pickup.instructions ?? null,
      estimated_pickup: order.pickup.estimatedPickup ?? null,
    };

    const itemsToInsert = order.items.map((item) => ({
      product_id: item.productId ?? null,
      product_name: item.name,
      price: item.price,
      quantity: item.qty || 1,
      subtotal: item.price * (item.qty || 1),
      diet: item.diet === "non-veg" ? "non-veg" : "veg",
      customization: {
        image: item.image,
        alt: item.alt,
        slug: item.slug,
        shopId: item.shopId,
        shopName: item.shopName,
        customBowl: item.customBowl ?? null,
        addons: item.addons ?? [],
      },
    }));

    const { data, error } = await supabase.rpc("create_public_order", {
      p_order: payload,
      p_items: itemsToInsert,
    });

    if (error || !data) {
      return { error: error?.message || "Could not create the order." };
    }

    return { dbOrderId: String(data) };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Could not create the order." };
  }
}

/**
 * Map the database order state onto the customer-facing timeline.
 */
export function mapDbOrderStatus(dbStatus: string): OrderStatus {
  const order = dbStatus.toLowerCase();

  if (order === "cancelled" || order === "rejected") return "cancelled";
  if (order === "completed") return "completed";
  if (order === "ready_for_pickup") return "ready_for_pickup";
  if (order === "accepted") return "confirmed";
  if (order === "preparing") return "preparing";
  return "placed";
}

/**
 * Fetch the latest status without exposing the full order record. The database
 * function requires both the order number and the phone used to place it.
 */
export async function getLiveOrderTracking(orderId: string, phone: string): Promise<LiveOrderTracking | null> {
  if (!orderId.trim() || !phone.replace(/\D/g, "")) return null;

  const { data, error } = await supabase.rpc("get_public_order_tracking", {
    p_order_number: orderId,
    p_phone: phone,
  });

  if (error || !data) return null;

  const row = Array.isArray(data) ? data[0] : data;
  if (!row?.order_status) return null;

  return {
    status: mapDbOrderStatus(row.order_status),
    dbStatus: row.order_status,
    updatedAt: row.order_updated_at ?? null,
  };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNumber(value: unknown, fallback = 0): number {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : fallback;
}

function asBoolean(value: unknown): boolean {
  return value === true || value === "true";
}

function mapPublicOrderDetails(payload: Record<string, unknown>): HealthyOrder {
  const orderNumber = asString(payload.order_number);
  const customer = asRecord(payload.customer);
  const pickup = asRecord(payload.pickup);
  const payment = asRecord(payload.payment);
  const pricing = asRecord(payload.pricing);
  const feedback = asRecord(payload.feedback);
  const paymentMethod = asString(payment.method) === "cod" ? "cod" : "online";
  const paymentStatus = asString(payment.status, "pending");
  const isDemoSimulation = asBoolean(payment.is_demo);

  const items = (Array.isArray(payload.items) ? payload.items : []).map((entry, index) => {
    const row = asRecord(entry);
    const customization = asRecord(row.customization);
    const name = asString(row.name, "Item");
    const addons = Array.isArray(customization.addons)
      ? (customization.addons as CartLine["addons"])
      : undefined;
    const customBowl =
      customization.customBowl && typeof customization.customBowl === "object"
        ? (customization.customBowl as CartLine["customBowl"])
        : undefined;

    return {
      id: asString(row.id, `item-${index}`),
      slug: asString(customization.slug, name.toLowerCase().replace(/[^a-z0-9]+/g, "-")),
      name,
      price: asNumber(row.price),
      image: asString(customization.image),
      alt: asString(customization.alt, name),
      qty: Math.max(1, asNumber(row.qty, 1)),
      diet: asString(row.diet) === "non-veg" ? "non-veg" : "veg",
      shopId: asString(customization.shopId) || undefined,
      shopName: asString(customization.shopName) || undefined,
      productId: asString(row.product_id) || undefined,
      customBowl,
      addons,
    } satisfies CartLine;
  });

  return {
    id: orderNumber,
    createdAt: asString(payload.created_at, new Date().toISOString()),
    status: mapDbOrderStatus(asString(payload.order_status, "placed")),
    customer: {
      name: asString(customer.name),
      phone: asString(customer.phone),
    },
    pickup: {
      date: asString(pickup.date, "Scheduled at checkout"),
      time: asString(pickup.time, "Scheduled by kitchen"),
      instructions: asString(pickup.instructions) || undefined,
      estimatedPickup: asString(pickup.estimated) || undefined,
    },
    payment: {
      method: paymentMethod,
      methodLabel: asString(
        payment.method_label,
        paymentMethod === "cod" ? "Cash on Pickup" : "Online payment",
      ),
      status:
        paymentStatus === "completed"
          ? "completed"
          : isDemoSimulation
            ? "demo_verified"
            : paymentMethod === "cod"
              ? "pending_cod"
              : "pending",
      transactionId: asString(payment.transaction_id, orderNumber),
      isDemoSimulation,
    },
    pricing: {
      subtotal: asNumber(pricing.subtotal),
      subtotalLabel: formatINR(asNumber(pricing.subtotal)),
      taxes: asNumber(pricing.taxes),
      taxesLabel: formatINR(asNumber(pricing.taxes)),
      discount: asNumber(pricing.discount),
      discountLabel: formatINR(asNumber(pricing.discount)),
      promoCode: asString(pricing.promo_code) || undefined,
      total: asNumber(pricing.total),
      totalLabel: formatINR(asNumber(pricing.total)),
    },
    items,
    feedback:
      feedback.rating != null
        ? {
            rating: asNumber(feedback.rating),
            comment: asString(feedback.comment),
            category: (asString(feedback.category, "general") as OrderItemFeedback["category"]),
            submittedAt: asString(feedback.submittedAt, new Date().toISOString()),
          }
        : undefined,
  };
}

/**
 * Load the complete order snapshot for a guest. The database requires the
 * order number and the phone used at checkout so it is safe to expose.
 */
export async function getPublicOrderDetails(
  orderId: string,
  phone: string,
): Promise<{ order: HealthyOrder | null; error?: string }> {
  if (!orderId.trim() || !phone.replace(/\D/g, "")) {
    return { order: null, error: "Enter the order number and mobile number." };
  }

  const { data, error } = await supabase.rpc("get_public_order_details", {
    p_order_number: orderId,
    p_phone: phone,
  });

  if (error) return { order: null, error: error.message };
  if (!data) return { order: null };

  const row = Array.isArray(data) ? data[0] : data;
  if (!row || typeof row !== "object") return { order: null };
  return { order: mapPublicOrderDetails(row as Record<string, unknown>) };
}

/**
 * Persist guest feedback against a completed order. The RPC resolves the shop
 * from the order so callers cannot submit feedback for another shop.
 */
export async function submitPublicOrderFeedback(
  orderId: string,
  phone: string,
  feedback: Pick<OrderItemFeedback, "rating" | "comment" | "category">,
): Promise<{ feedback?: OrderItemFeedback; error?: string }> {
  if (!orderId.trim() || !phone.replace(/\D/g, "")) {
    return { error: "Enter the order number and mobile number." };
  }

  const { data, error } = await supabase.rpc("submit_public_order_feedback", {
    p_order_number: orderId,
    p_phone: phone,
    p_rating: feedback.rating,
    p_comment: feedback.comment || null,
    p_category: feedback.category,
  });

  if (error) return { error: error.message };
  const row = asRecord(Array.isArray(data) ? data[0] : data);
  if (row.rating == null) return { error: "Could not save your feedback." };

  return {
    feedback: {
      rating: asNumber(row.rating),
      comment: asString(row.comment),
      category: asString(row.category, "general") as OrderItemFeedback["category"],
      submittedAt: asString(row.submittedAt, new Date().toISOString()),
    },
  };
}

/**
 * Update order status (useful for simulated demo progress)
 */
export function updateOrderStatus(orderId: string, status: OrderStatus): HealthyOrder | null {
  try {
    const all = getSavedOrders();
    let updatedOrder: HealthyOrder | null = null;
    const next = all.map((o) => {
      if (o.id === orderId) {
        updatedOrder = { ...o, status };
        return updatedOrder;
      }
      return o;
    });
    if (updatedOrder) {
      localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(next));
    }
    return updatedOrder;
  } catch {
    return null;
  }
}

/**
 * Save customer feedback for an order
 */
export function saveOrderFeedback(orderId: string, feedback: OrderItemFeedback): boolean {
  try {
    const all = getSavedOrders();
    let matched = false;
    const next = all.map((o) => {
      if (o.id === orderId) {
        matched = true;
        return { ...o, feedback };
      }
      return o;
    });
    if (matched) {
      localStorage.setItem(ORDERS_STORAGE_KEY, JSON.stringify(next));
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

/**
 * Order status timeline metadata for display
 */
export const orderStatusesMeta: {
  id: OrderStatus;
  step: number;
  label: string;
  description: string;
  badgeTone: string;
}[] = [
  {
    id: "placed",
    step: 1,
    label: "Order Placed",
    description: "Order received and queued at our kitchen hub.",
    badgeTone: "info",
  },
  {
    id: "confirmed",
    step: 2,
    label: "Confirmed",
    description: "Kitchen confirmed fresh ingredients availability.",
    badgeTone: "confirmed",
  },
  {
    id: "preparing",
    step: 3,
    label: "Preparing Fresh",
    description: "Chefs are hand-crafting, chopping and plating your order.",
    badgeTone: "preparing",
  },
  {
    id: "ready_for_pickup",
    step: 4,
    label: "Ready for Pickup",
    description: "Your order is packed and waiting at the kitchen counter.",
    badgeTone: "success",
  },
  {
    id: "completed",
    step: 5,
    label: "Picked Up",
    description: "Enjoy your fresh, wholesome meal!",
    badgeTone: "success",
  },
];
