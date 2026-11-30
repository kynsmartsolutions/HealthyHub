import type {
  FoodType,
  OrderStatus,
  PortalInventoryItem,
  PortalNotification,
  PortalOrder,
  PortalOrderEvent,
  PortalPayout,
  PortalProduct,
  PortalCustomerSubscription,
  PortalProductCategory,
  PortalReview,
  PortalShop,
  PortalShopDocument,
  PortalShopOffer,
  PortalShopPayoutAccount,
  PortalSubscriptionDelivery,
  PortalSubscriptionPayment,
  PortalSubscriptionPlan,
  SubscriptionPlanProduct,
  ProductAvailabilitySchedule,
  ProductCategoryDetails,
  ProductIngredientRow,
  ProductSizeOption,
  ShopOwnerMetrics,
  StockHistoryEntry,
} from "../types/portal";

export const PRODUCT_CATEGORIES = [
  "Fruit Bowls",
  "Vegetarian Salads",
  "Non-Vegetarian Salads",
  "Healthy Meals",
  "Beverages",
  "Special Healthy Foods",
  "Fruit Salads",
  "Juices & Smoothies",
] as const;

export const ORDER_STATUS_FLOW: OrderStatus[] = [
  "placed",
  "accepted",
  "preparing",
  "ready_for_pickup",
  "completed",
];

export const ACTIVE_ORDER_STATUSES: OrderStatus[] = [
  "placed",
  "accepted",
  "preparing",
  "ready_for_pickup",
];

export const COMPLETED_ORDER_STATUSES: OrderStatus[] = ["completed"];
export const CANCELLED_ORDER_STATUSES: OrderStatus[] = ["cancelled", "rejected"];

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  placed: "Pending",
  accepted: "Accepted",
  preparing: "Preparing",
  ready_for_pickup: "Ready for Pickup",
  completed: "Completed",
  cancelled: "Cancelled",
  rejected: "Rejected",
};

export const ORDER_STATUS_TONE: Record<OrderStatus, string> = {
  placed: "warning",
  accepted: "info",
  preparing: "purple",
  ready_for_pickup: "blue",
  completed: "success",
  cancelled: "danger",
  rejected: "danger",
};

export function isActiveOrder(status: OrderStatus): boolean {
  return ACTIVE_ORDER_STATUSES.includes(status);
}

export function isCompletedOrder(status: OrderStatus): boolean {
  return COMPLETED_ORDER_STATUSES.includes(status);
}

export function isCancelledOrder(status: OrderStatus): boolean {
  return CANCELLED_ORDER_STATUSES.includes(status);
}

export function getCustomerMetrics(orders: PortalOrder[]) {
  const allCustomerKeys = new Set(
    orders
      .map((o) => (o.customerPhone || o.customerName || "").trim().toLowerCase())
      .filter(Boolean)
  );
  const completedCustomerKeys = new Set(
    orders
      .filter((o) => isCompletedOrder(o.orderStatus))
      .map((o) => (o.customerPhone || o.customerName || "").trim().toLowerCase())
      .filter(Boolean)
  );

  return {
    totalOrderingCustomers: allCustomerKeys.size,
    completedCustomers: completedCustomerKeys.size,
  };
}

export function mapShop(row: Record<string, unknown>): PortalShop {
  return {
    id: row.id as string,
    ownerId: row.owner_id as string,
    name: row.name as string,
    slug: row.slug as string,
    ownerName: (row.owner_name as string) || undefined,
    description: (row.description as string) || undefined,
    imageUrl: (row.image_url as string) || undefined,
    coverImageUrl: (row.cover_image_url as string) || undefined,
    logoUrl: (row.logo_url as string) || undefined,
    locality: row.locality as string,
    address: row.address as string,
    phone: row.phone as string,
    country: (row.country as string) || undefined,
    state: (row.state as string) || undefined,
    district: (row.district as string) || undefined,
    city: (row.city as string) || undefined,
    area: (row.area as string) || undefined,
    pincode: (row.pincode as string) || undefined,
    latitude: row.latitude != null ? Number(row.latitude) : undefined,
    longitude: row.longitude != null ? Number(row.longitude) : undefined,
    minOrderAmount: Number(row.min_order_amount ?? 0),
    openingHours: (row.opening_hours as string) || "7:00 AM – 10:00 PM",
    weeklySchedule: objectRecord(row.weekly_schedule),
    holidays: textArray(row.holidays),
    temporarilyClosed: Boolean(row.temporarily_closed),
    closureNote: (row.closure_note as string) || undefined,
    notificationPrefs: booleanRecord(row.notification_prefs),
    status: row.status as PortalShop["status"],
    availabilityStatus: (row.availability_status as PortalShop["availabilityStatus"]) || "closed",
    isAcceptingOrders: Boolean(row.is_accepting_orders),
    estimatedPrepTimeMinutes: Number(row.estimated_prep_time_minutes ?? 25),
    commissionRate: Number(row.commission_rate ?? 15),
    foodCategories: (row.food_categories as string[]) || [],
    rating: row.rating != null ? Number(row.rating) : undefined,
    isDemo: Boolean(row.is_demo),
    ownerEmail: (row.owner_email as string) || undefined,
    deliveryRadiusKm: row.delivery_radius_km != null ? Number(row.delivery_radius_km) : undefined,
    deliveryFee: row.delivery_fee != null ? Number(row.delivery_fee) : undefined,
    freeDeliveryThreshold: row.free_delivery_above != null ? Number(row.free_delivery_above) : undefined,
    fssaiNumber: (row.fssai_number as string) || undefined,
    gstNumber: (row.gst_number as string) || undefined,
    tradeLicenseNumber: (row.trade_license_number as string) || undefined,
    fssaiDocUrl: (row.fssai_doc_url as string) || undefined,
    gstDocUrl: (row.gst_doc_url as string) || undefined,
    tradeLicenseDocUrl: (row.trade_license_doc_url as string) || undefined,
    rejectionReason: (row.rejection_reason as string) || undefined,
    createdAt: row.created_at as string,
    updatedAt: (row.updated_at as string) || undefined,
  };
}

function textArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item).trim()).filter(Boolean);
}

function objectRecord(value: unknown): Record<string, { isOpen: boolean; from?: string; to?: string }> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const result: Record<string, { isOpen: boolean; from?: string; to?: string }> = {};
  Object.entries(value as Record<string, unknown>).forEach(([key, entry]) => {
    if (entry && typeof entry === "object") {
      const row = entry as Record<string, unknown>;
      result[key] = {
        isOpen: row.isOpen !== false,
        from: String(row.from ?? "").trim() || undefined,
        to: String(row.to ?? "").trim() || undefined,
      };
    }
  });
  return result;
}

function booleanRecord(value: unknown): Record<string, boolean> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([key, entry]) => [key, Boolean(entry)])
  );
}

function ingredientRows(value: unknown): ProductIngredientRow[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const entry = item as Record<string, unknown>;
      const name = String(entry.name ?? "").trim();
      if (!name) return null;
      const quantity = Number(entry.quantity ?? 0);
      return {
        name,
        quantity: Number.isFinite(quantity) ? quantity : 0,
        unit: String(entry.unit ?? "g").trim() || "g",
      };
    })
    .filter((item): item is ProductIngredientRow => Boolean(item));
}

function sizeOptions(value: unknown): ProductSizeOption[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const entry = item as Record<string, unknown>;
      const label = String(entry.label ?? "").trim();
      if (!label) return null;
      const price = Number(entry.price ?? 0);
      return {
        label,
        weight: String(entry.weight ?? "").trim(),
        price: Number.isFinite(price) ? price : 0,
      };
    })
    .filter((item): item is ProductSizeOption => Boolean(item));
}

function categoryDetails(value: unknown): ProductCategoryDetails {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return value as ProductCategoryDetails;
}

function availabilitySchedule(value: unknown): ProductAvailabilitySchedule | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const entry = value as Record<string, unknown>;
  const days = textArray(entry.days);
  const from = String(entry.from ?? "").trim();
  const to = String(entry.to ?? "").trim();
  if (days.length === 0 && !from && !to) return undefined;
  return { days, from: from || undefined, to: to || undefined };
}

function foodTypeOf(row: Record<string, unknown>): FoodType {
  const value = String(row.food_type ?? "").trim() as FoodType;
  if (["vegetarian", "non-vegetarian", "vegan", "eggetarian"].includes(value)) return value;
  return row.diet === "non-veg" ? "non-vegetarian" : "vegetarian";
}

export function mapProduct(row: Record<string, unknown>): PortalProduct {
  return {
    id: row.id as string,
    shopId: row.shop_id as string,
    name: row.name as string,
    slug: row.slug as string,
    category: row.category as string,
    diet: row.diet as PortalProduct["diet"],
    foodType: foodTypeOf(row),
    sku: (row.sku as string) || undefined,
    price: Number(row.price),
    servingSize: (row.serving_size as string) || undefined,
    calories: row.calories != null ? Number(row.calories) : undefined,
    protein: row.protein != null ? Number(row.protein) : undefined,
    carbs: row.carbs != null ? Number(row.carbs) : undefined,
    fats: row.fats != null ? Number(row.fats) : undefined,
    fiber: row.fiber != null ? Number(row.fiber) : undefined,
    sugar: row.sugar != null ? Number(row.sugar) : undefined,
    stockQuantity: Number(row.stock_quantity ?? 0),
    stockUnit: (row.stock_unit as string) || "portion",
    dailyPrepLimit: row.daily_prep_limit != null ? Number(row.daily_prep_limit) : undefined,
    lowStockThreshold: Number(row.low_stock_threshold ?? 5),
    isAvailable: Boolean(row.is_available),
    discountPercent: Number(row.discount_percent ?? 0),
    offerLabel: (row.offer_label as string) || undefined,
    imageUrl: (row.image_url as string) || undefined,
    additionalImages: textArray(row.additional_images),
    description: (row.description as string) || undefined,
    shortDescription: (row.short_description as string) || undefined,
    detailedDescription: (row.detailed_description as string) || undefined,
    ingredients: textArray(row.ingredients),
    ingredientDetails: ingredientRows(row.ingredient_details),
    toppings: textArray(row.toppings),
    addons: textArray(row.addons),
    dressings: textArray(row.dressings),
    totalBowlWeight: row.total_bowl_weight != null ? Number(row.total_bowl_weight) : undefined,
    allergens: textArray(row.allergens),
    sizes: sizeOptions(row.sizes),
    prepTimeMinutes: row.prep_time_minutes != null ? Number(row.prep_time_minutes) : undefined,
    freshnessInfo: (row.freshness_info as string) || undefined,
    bestBefore: (row.best_before as string) || undefined,
    availabilitySchedule: availabilitySchedule(row.availability_schedule),
    packagingType: (row.packaging_type as string) || undefined,
    containerSize: (row.container_size as string) || undefined,
    packagingCharges: Number(row.packaging_charges ?? 0),
    storageInstructions: (row.storage_instructions as string) || undefined,
    shelfLife: (row.shelf_life as string) || undefined,
    dietaryTags: textArray(row.dietary_tags),
    isFeatured: Boolean(row.is_featured),
    isNewArrival: Boolean(row.is_new_arrival),
    isBestSeller: Boolean(row.is_best_seller),
    categoryDetails: categoryDetails(row.category_details),
    emergencyOutOfStock: Boolean(row.emergency_out_of_stock),
    emergencyReason: (row.emergency_reason as string) || undefined,
    emergencySetAt: (row.emergency_set_at as string) || undefined,
    isDeleted: Boolean(row.is_deleted),
    deletedAt: (row.deleted_at as string) || undefined,
    offerStartsAt: (row.offer_starts_at as string) || undefined,
    offerEndsAt: (row.offer_ends_at as string) || undefined,
    offerBannerUrl: (row.offer_banner_url as string) || undefined,
    createdAt: row.created_at as string,
    updatedAt: (row.updated_at as string) || undefined,
  };
}

export function isOfferActive(
  product: Pick<PortalProduct, "discountPercent" | "offerStartsAt" | "offerEndsAt" | "isDeleted">,
  at: Date = new Date()
): boolean {
  if (product.isDeleted || product.discountPercent <= 0) return false;
  const now = at.getTime();
  if (product.offerStartsAt && new Date(product.offerStartsAt).getTime() > now) return false;
  if (product.offerEndsAt && new Date(product.offerEndsAt).getTime() < now) return false;
  return true;
}

export function mapOrderEvent(row: Record<string, unknown>): PortalOrderEvent {
  return {
    id: row.id as string,
    orderId: row.order_id as string,
    shopId: (row.shop_id as string) || undefined,
    status: row.status as OrderStatus,
    note: (row.note as string) || undefined,
    actorRole: (row.actor_role as string) || "system",
    createdAt: row.created_at as string,
  };
}

export function mapOrder(row: Record<string, unknown>): PortalOrder {
  const items = (row.order_items as Record<string, unknown>[]) || [];
  const events = (row.order_events as Record<string, unknown>[]) || [];
  const shopRow = row.shops as Record<string, unknown> | undefined;

  return {
    id: row.id as string,
    orderNumber: row.order_number as string,
    shopId: (row.shop_id as string) || "",
    shopName: (shopRow?.name as string) || undefined,
    shopAddress: (shopRow?.address as string) || undefined,
    shopLatitude: shopRow?.latitude != null ? Number(shopRow.latitude) : undefined,
    shopLongitude: shopRow?.longitude != null ? Number(shopRow.longitude) : undefined,
    customerName: row.customer_name as string,
    customerPhone: row.customer_phone as string,
    pickupDate: (row.pickup_date as string) || undefined,
    pickupTime: (row.pickup_time as string) || undefined,
    pickupNotes: (row.pickup_notes as string) || undefined,
    estimatedPickup: (row.estimated_pickup as string) || undefined,
    totalAmount: Number(row.total_amount),
    itemsTotal: row.items_total != null ? Number(row.items_total) : undefined,
    taxAmount: row.tax_amount != null ? Number(row.tax_amount) : undefined,
    discountAmount: row.discount_amount != null ? Number(row.discount_amount) : undefined,
    grossAmount: row.gross_amount != null ? Number(row.gross_amount) : undefined,
    ledgerPostedAt: (row.ledger_posted_at as string) || undefined,
    paymentMethod: (row.payment_method as PortalOrder["paymentMethod"]) || "cod",
    paymentStatus: (row.payment_status as PortalOrder["paymentStatus"]) || "pending",
    orderStatus: row.order_status as OrderStatus,
    estimatedPrepTimeMinutes:
      row.estimated_prep_time_minutes != null ? Number(row.estimated_prep_time_minutes) : undefined,
    rejectionReason: (row.rejection_reason as string) || undefined,
    cancellationReason: (row.cancellation_reason as string) || undefined,
    cancelledBy: (row.cancelled_by as string) || undefined,
    commissionAmount: Number(row.commission_amount ?? 0),
    netAmount: Number(row.net_amount ?? row.total_amount ?? 0),
    payoutId: (row.payout_id as string) || undefined,
    acceptedAt: (row.accepted_at as string) || undefined,
    preparingAt: (row.preparing_at as string) || undefined,
    readyAt: (row.ready_at as string) || undefined,
    completedAt: (row.completed_at as string) || undefined,
    cancelledAt: (row.cancelled_at as string) || undefined,
    createdAt: row.created_at as string,
    updatedAt: (row.updated_at as string) || undefined,
    items: items.map((it) => ({
      id: it.id as string,
      orderId: it.order_id as string,
      productId: (it.product_id as string) || "",
      productName: it.product_name as string,
      price: Number(it.price),
      quantity: Number(it.quantity),
      subtotal: Number(it.subtotal),
      diet: (it.diet as "veg" | "non-veg") || "veg",
      notes: (it.notes as string) || undefined,
    })),
    events: events.map(mapOrderEvent),
  };
}

export function mapNotification(row: Record<string, unknown>): PortalNotification {
  return {
    id: row.id as string,
    userId: (row.user_id as string) || undefined,
    shopId: (row.shop_id as string) || undefined,
    orderId: (row.order_id as string) || undefined,
    type: (row.type as PortalNotification["type"]) || "system",
    title: row.title as string,
    message: (row.message as string) || undefined,
    audience: (row.audience as string) || "shop_owner",
    isRead: Boolean(row.is_read),
    createdAt: row.created_at as string,
  };
}

export function mapPayout(row: Record<string, unknown>): PortalPayout {
  return {
    id: row.id as string,
    shopId: row.shop_id as string,
    periodStart: row.period_start as string,
    periodEnd: row.period_end as string,
    grossAmount: Number(row.gross_amount ?? 0),
    commissionAmount: Number(row.commission_amount ?? 0),
    netAmount: Number(row.net_amount ?? 0),
    status: (row.status as PortalPayout["status"]) || "pending",
    reference: (row.reference as string) || undefined,
    paidAt: (row.paid_at as string) || undefined,
    createdAt: row.created_at as string,
  };
}

function planProducts(value: unknown): SubscriptionPlanProduct[] {
  if (!Array.isArray(value)) return [];
  const rows: SubscriptionPlanProduct[] = [];
  value.forEach((item) => {
    if (!item || typeof item !== "object") return;
    const entry = item as Record<string, unknown>;
    const name = String(entry.name ?? "").trim();
    if (!name) return;
    rows.push({
      productId: (entry.product_id as string) || (entry.productId as string) || undefined,
      name,
      quantity: entry.quantity != null ? Number(entry.quantity) : undefined,
      category: (entry.category as string) || undefined,
    });
  });
  return rows;
}

export function mapPayoutAccount(row: Record<string, unknown>): PortalShopPayoutAccount {
  return {
    shopId: row.shop_id as string,
    accountHolderName: (row.account_holder_name as string) || undefined,
    bankName: (row.bank_name as string) || undefined,
    accountNumber: (row.account_number as string) || undefined,
    ifscCode: (row.ifsc_code as string) || undefined,
    upiId: (row.upi_id as string) || undefined,
    updatedAt: (row.updated_at as string) || new Date().toISOString(),
    createdAt: (row.created_at as string) || new Date().toISOString(),
  };
}

export function mapProductCategory(row: Record<string, unknown>): PortalProductCategory {
  return {
    id: row.id as string,
    shopId: row.shop_id as string,
    name: row.name as string,
    slug: row.slug as string,
    description: (row.description as string) || undefined,
    imageUrl: (row.image_url as string) || undefined,
    sortOrder: Number(row.sort_order ?? 0),
    isActive: row.is_active !== false,
    createdAt: (row.created_at as string) || new Date().toISOString(),
    updatedAt: (row.updated_at as string) || undefined,
  };
}

export function mapSubscriptionPlan(row: Record<string, unknown>): PortalSubscriptionPlan {
  return {
    id: row.id as string,
    shopId: row.shop_id as string,
    name: row.name as string,
    description: (row.description as string) || undefined,
    price: Number(row.price ?? 0),
    billingCycle: (row.billing_cycle as PortalSubscriptionPlan["billingCycle"]) || "monthly",
    durationDays: Number(row.duration_days ?? 30),
    deliveriesPerDay: Number(row.deliveries_per_day ?? 1),
    dailyQuantity: Number(row.daily_quantity ?? 1),
    totalDeliveries: row.total_deliveries != null ? Number(row.total_deliveries) : undefined,
    products: planProducts(row.products),
    meals: planProducts(row.meals),
    customizationOptions: textArray(row.customization_options),
    benefits: textArray(row.benefits),
    discountPercent: Number(row.discount_percent ?? 0),
    maxSubscribers: row.max_subscribers != null ? Number(row.max_subscribers) : undefined,
    imageUrl: (row.image_url as string) || undefined,
    isActive: row.is_active !== false,
    createdAt: (row.created_at as string) || new Date().toISOString(),
    updatedAt: (row.updated_at as string) || undefined,
  };
}

export function mapCustomerSubscription(row: Record<string, unknown>): PortalCustomerSubscription {
  return {
    id: row.id as string,
    subscriptionNumber: row.subscription_number as string,
    shopId: row.shop_id as string,
    planId: row.plan_id as string,
    customerId: (row.customer_id as string) || undefined,
    customerName: row.customer_name as string,
    customerPhone: row.customer_phone as string,
    planName: row.plan_name as string,
    planPrice: Number(row.plan_price ?? 0),
    quantity: Number(row.quantity ?? 1),
    startDate: row.start_date as string,
    endDate: row.end_date as string,
    status: (row.status as PortalCustomerSubscription["status"]) || "active",
    paymentStatus: (row.payment_status as PortalCustomerSubscription["paymentStatus"]) || "pending",
    remainingDeliveries: Number(row.remaining_deliveries ?? 0),
    nextDeliveryDate: (row.next_delivery_date as string) || undefined,
    customization: (row.customization as Record<string, unknown>) || {},
    pausedAt: (row.paused_at as string) || undefined,
    cancelledAt: (row.cancelled_at as string) || undefined,
    cancellationReason: (row.cancellation_reason as string) || undefined,
    createdAt: (row.created_at as string) || new Date().toISOString(),
    updatedAt: (row.updated_at as string) || undefined,
  };
}

export function mapSubscriptionPayment(row: Record<string, unknown>): PortalSubscriptionPayment {
  return {
    id: row.id as string,
    subscriptionId: row.subscription_id as string,
    shopId: row.shop_id as string,
    customerId: (row.customer_id as string) || undefined,
    amount: Number(row.amount ?? 0),
    status: (row.status as PortalSubscriptionPayment["status"]) || "pending",
    paymentMethod: (row.payment_method as string) || "pending",
    reference: (row.reference as string) || undefined,
    paidAt: (row.paid_at as string) || undefined,
    createdAt: (row.created_at as string) || new Date().toISOString(),
    updatedAt: (row.updated_at as string) || undefined,
  };
}

export function mapSubscriptionDelivery(row: Record<string, unknown>): PortalSubscriptionDelivery {
  return {
    id: row.id as string,
    subscriptionId: row.subscription_id as string,
    shopId: row.shop_id as string,
    customerId: (row.customer_id as string) || undefined,
    scheduledDate: row.scheduled_date as string,
    deliverySequence: Number(row.delivery_sequence ?? 1),
    items: planProducts(row.items),
    status: (row.status as PortalSubscriptionDelivery["status"]) || "scheduled",
    preparedAt: (row.prepared_at as string) || undefined,
    readyAt: (row.ready_at as string) || undefined,
    notes: (row.notes as string) || undefined,
    createdAt: (row.created_at as string) || new Date().toISOString(),
    updatedAt: (row.updated_at as string) || undefined,
  };
}

export function mapShopOffer(row: Record<string, unknown>): PortalShopOffer {
  return {
    id: row.id as string,
    shopId: row.shop_id as string,
    title: row.title as string,
    description: (row.description as string) || undefined,
    code: (row.code as string) || undefined,
    discountType: (row.discount_type as PortalShopOffer["discountType"]) || "percentage",
    discountValue: Number(row.discount_value ?? 0),
    minOrderAmount: Number(row.min_order_amount ?? 0),
    appliesTo: (row.applies_to as PortalShopOffer["appliesTo"]) || "all",
    productIds: Array.isArray(row.product_ids) ? (row.product_ids as string[]) : [],
    startsAt: (row.starts_at as string) || undefined,
    endsAt: (row.ends_at as string) || undefined,
    usageLimit: row.usage_limit != null ? Number(row.usage_limit) : undefined,
    usedCount: Number(row.used_count ?? 0),
    isActive: row.is_active !== false,
    createdAt: (row.created_at as string) || new Date().toISOString(),
    updatedAt: (row.updated_at as string) || undefined,
  };
}

export function mapShopDocument(row: Record<string, unknown>): PortalShopDocument {
  return {
    id: row.id as string,
    shopId: row.shop_id as string,
    docType: row.doc_type as string,
    fileUrl: row.file_url as string,
    fileName: (row.file_name as string) || undefined,
    status: (row.status as PortalShopDocument["status"]) || "pending",
    rejectionReason: (row.rejection_reason as string) || undefined,
    uploadedAt: row.uploaded_at as string,
    verifiedAt: (row.verified_at as string) || undefined,
  };
}

export function mapReview(row: Record<string, unknown>): PortalReview {
  return {
    id: row.id as string,
    orderId: (row.order_id as string) || undefined,
    shopId: row.shop_id as string,
    customerName: (row.customer_name as string) || "Healthy Customer",
    rating: Number(row.rating ?? 5),
    comment: (row.comment as string) || undefined,
    category: (row.category as string) || "general",
    foodItemName: (row.food_item_name as string) || undefined,
    imageUrl: (row.image_url as string) || undefined,
    ownerReply: (row.owner_reply as string) || undefined,
    repliedAt: (row.replied_at as string) || undefined,
    isAddressed: Boolean(row.is_addressed),
    isReported: Boolean(row.is_reported),
    reportedReason: (row.reported_reason as string) || undefined,
    createdAt: (row.created_at as string) || new Date().toISOString(),
  };
}

export function mapInventoryItem(row: Record<string, unknown>): PortalInventoryItem {
  return {
    id: row.id as string,
    shopId: row.shop_id as string,
    ingredientName: row.ingredient_name as string,
    category: (row.category as string) || "Produce",
    currentStock: Number(row.current_stock ?? 0),
    unit: (row.unit as string) || "kg",
    reorderLevel: Number(row.reorder_level ?? 5),
    costPerUnit: Number(row.cost_per_unit ?? 0),
    status: (row.status as PortalInventoryItem["status"]) || "in_stock",
    updatedAt: (row.updated_at as string) || new Date().toISOString(),
  };
}

export function mapStockHistory(row: Record<string, unknown>): StockHistoryEntry {
  return {
    id: row.id as string,
    shopId: row.shop_id as string,
    productId: (row.product_id as string) || undefined,
    inventoryId: (row.inventory_id as string) || undefined,
    changeType: (row.change_type as string) || "adjustment",
    quantityDelta: Number(row.quantity_delta ?? 0),
    previousStock: row.previous_stock != null ? Number(row.previous_stock) : undefined,
    newStock: row.new_stock != null ? Number(row.new_stock) : undefined,
    reason: (row.reason as string) || undefined,
    createdAt: (row.created_at as string) || new Date().toISOString(),
  };
}

export function startOfDay(date = new Date()): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function startOfWeek(date = new Date()): Date {
  const d = startOfDay(date);
  const day = d.getDay() || 7;
  d.setDate(d.getDate() - day + 1);
  return d;
}

export function startOfMonth(date = new Date()): Date {
  const d = startOfDay(date);
  d.setDate(1);
  return d;
}

export function computeMetrics(
  orders: PortalOrder[],
  payouts: PortalPayout[],
  reviews?: PortalReview[],
  shopRating?: number
): ShopOwnerMetrics {
  const now = new Date();
  const today = startOfDay(now).getTime();
  const week = startOfWeek(now).getTime();
  const month = startOfMonth(now).getTime();

  const completed = orders.filter((o) => isCompletedOrder(o.orderStatus));
  const completedToday = completed.filter((o) => new Date(o.completedAt || o.updatedAt || o.createdAt).getTime() >= today);
  const completedWeek = completed.filter((o) => new Date(o.completedAt || o.updatedAt || o.createdAt).getTime() >= week);
  const completedMonth = completed.filter((o) => new Date(o.completedAt || o.updatedAt || o.createdAt).getTime() >= month);

  const sum = (rows: PortalOrder[]) => rows.reduce((acc, o) => acc + o.totalAmount, 0);
  const sumNet = (rows: PortalOrder[]) => rows.reduce((acc, o) => acc + o.netAmount, 0);

  const totalRev = sum(completed);
  const commissionDeducted = completed.reduce((acc, o) => acc + o.commissionAmount, 0);
  const netEarnings = sumNet(completed);

  const unpaid = completed.filter((o) => !o.payoutId);
  const pendingSettlement = sumNet(unpaid);
  const completedPayouts = payouts
    .filter((p) => p.status === "completed")
    .reduce((acc, p) => acc + p.netAmount, 0);

  const cancelledOrders = orders.filter((o) => isCancelledOrder(o.orderStatus)).length;
  const aov = completed.length > 0 ? Math.round(totalRev / completed.length) : 0;

  const validReviews = reviews || [];
  const avgRating = validReviews.length > 0
    ? Number((validReviews.reduce((acc, r) => acc + r.rating, 0) / validReviews.length).toFixed(1))
    : (shopRating ?? 0);

  return {
    todaySales: sum(completedToday),
    weekSales: sum(completedWeek),
    monthSales: sum(completedMonth),
    totalRevenue: totalRev,
    completedOrders: completed.length,
    totalOrders: orders.length,
    pendingOrders: orders.filter((o) => o.orderStatus === "placed").length,
    activeOrders: orders.filter((o) => isActiveOrder(o.orderStatus)).length,
    cancelledOrders,
    averageOrderValue: aov,
    commissionDeducted,
    netEarnings,
    pendingSettlement,
    completedPayouts,
    averageRating: avgRating,
    totalReviews: validReviews.length,
  };
}

export function dailySeries(orders: PortalOrder[], days = 14): { label: string; value: number }[] {
  const points: { label: string; value: number }[] = [];
  const now = startOfDay();
  for (let i = days - 1; i >= 0; i -= 1) {
    const day = new Date(now);
    day.setDate(day.getDate() - i);
    const next = new Date(day);
    next.setDate(next.getDate() + 1);
    const value = orders
      .filter((o) => {
        if (!isCompletedOrder(o.orderStatus)) return false;
        const ts = new Date(o.completedAt || o.updatedAt || o.createdAt).getTime();
        return ts >= day.getTime() && ts < next.getTime();
      })
      .reduce((acc, o) => acc + o.totalAmount, 0);
    points.push({
      label: day.toLocaleDateString("en-IN", { day: "2-digit", month: "short" }),
      value,
    });
  }
  return points;
}

export { discountedPrice, priceBreakdown, clampPrice, clampDiscountPercent } from "./pricing";

export function haversineKm(
  lat1?: number | null,
  lon1?: number | null,
  lat2?: number | null,
  lon2?: number | null
): number | null {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export function etaMinutes(distanceKm: number | null, speedKmh = 22): number | null {
  if (distanceKm == null) return null;
  return Math.max(1, Math.round((distanceKm / speedKmh) * 60));
}

export function relativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  const days = Math.floor(hrs / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export function formatDateTime(iso?: string): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatTime(iso?: string): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });
}

export function downloadCsv(filename: string, rows: (string | number | null | undefined)[][]): void {
  const csv = rows
    .map((row) =>
      row
        .map((cell) => {
          const value = cell == null ? "" : String(cell);
          return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
        })
        .join(",")
    )
    .join("\r\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

let audioContext: AudioContext | null = null;

export function playNewOrderAlert(): void {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    audioContext = audioContext || new Ctx();
    const ctx = audioContext;
    if (ctx.state === "suspended") void ctx.resume();
    const now = ctx.currentTime;
    [0, 0.22, 0.44].forEach((offset, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = index === 2 ? 1046.5 : 880;
      gain.gain.setValueAtTime(0.0001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.2, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.2);
    });
  } catch {
    // Audio alerts are best-effort and must never break order handling
  }
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "")
    .slice(0, 60);
}
