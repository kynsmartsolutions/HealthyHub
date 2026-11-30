import type {
  ShopVerificationStatus,
  ShopStaffRole,
  ShopStaff,
  StaffActivityLog,
  ShopCoupon,
  CouponUsage,
  ShopIngredient,
  ProductIngredientRecipe,
  InventoryLog,
  FoodSafetyItem,
  FoodSafetyChecklist,
  ShopRefund,
  ShopSettlement,
  ShopSupportTicket,
  SupportTicketMessage,
  ShopNotificationPreference,
  AdminUserRole,
  AdminUser,
  AdminAuditLog,
  PlatformSettings,
  AdminAnnouncement,
} from "./database";

export type {
  ShopVerificationStatus,
  ShopStaffRole,
  ShopStaff,
  StaffActivityLog,
  ShopCoupon,
  CouponUsage,
  ShopIngredient,
  ProductIngredientRecipe,
  InventoryLog,
  FoodSafetyItem,
  FoodSafetyChecklist,
  ShopRefund,
  ShopSettlement,
  ShopSupportTicket,
  SupportTicketMessage,
  ShopNotificationPreference,
  AdminUserRole,
  AdminUser,
  AdminAuditLog,
  PlatformSettings,
  AdminAnnouncement,
};

export type UserRole = "admin" | "shop_owner" | "customer" | "delivery_partner";
export type AdminRole =
  | "super_admin"
  | "operations_admin"
  | "finance_admin"
  | "support_admin"
  | "operations_manager"
  | "support_executive";

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone?: string;
  role: UserRole;
  adminRole?: AdminRole;
  adminPermissions?: Record<string, boolean | undefined>;
  avatarUrl?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  shopName?: string;
  shopCategory?: string;
  shopMobile?: string;
  shopDescription?: string;
  businessLicenseNumber?: string;
  fssaiLicenseNumber?: string;
  gstNumber?: string;
  documentStatus?: string;
  shopStatus?: string;
  assignedStoreId?: string;
  assignedRiderId?: string;
  isActive?: boolean;
  createdAt: string;
}

export type ShopStatus = "pending" | "approved" | "rejected" | "suspended";
export type ShopAvailability = "open" | "busy" | "closed";

export interface PortalShop {
  id: string;
  ownerId: string;
  name: string;
  slug: string;
  ownerName?: string;
  description?: string;
  imageUrl?: string;
  coverImageUrl?: string;
  logoUrl?: string;
  locality: string;
  address: string;
  phone: string;
  country?: string;
  state?: string;
  district?: string;
  city?: string;
  area?: string;
  pincode?: string;
  latitude?: number;
  longitude?: number;
  minOrderAmount: number;
  openingHours: string;
  weeklySchedule: Record<string, { isOpen: boolean; from?: string; to?: string }>;
  holidays: string[];
  temporarilyClosed: boolean;
  closureNote?: string;
  notificationPrefs: Record<string, boolean>;
  status: ShopStatus;
  availabilityStatus: ShopAvailability;
  isAcceptingOrders: boolean;
  estimatedPrepTimeMinutes: number;
  commissionRate: number;
  foodCategories: string[];
  rating?: number;
  isDemo?: boolean;
  ownerEmail?: string;
  verificationStatus?: ShopVerificationStatus;
  storefrontUrls?: string[];
  deliveryRadiusKm?: number;
  deliveryFee?: number;
  freeDeliveryThreshold?: number;
  prepTimeMins?: number;
  fssaiNumber?: string;
  gstNumber?: string;
  tradeLicenseNumber?: string;
  fssaiDocUrl?: string;
  gstDocUrl?: string;
  tradeLicenseDocUrl?: string;
  rejectionReason?: string;
  commissionPercent?: number;
  verificationNotes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  suspendedReason?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface PortalShopDocument {
  id: string;
  shopId: string;
  docType: string;
  fileUrl: string;
  fileName?: string;
  status: "pending" | "approved" | "rejected";
  rejectionReason?: string;
  uploadedAt: string;
  verifiedAt?: string;
}

export type DietType = "veg" | "non-veg";
export type FoodType = "vegetarian" | "non-vegetarian" | "vegan" | "eggetarian";

export interface ProductIngredientRow {
  name: string;
  quantity: number;
  unit: string;
}

export interface ProductSizeOption {
  label: string;
  weight: string;
  price: number;
}

export interface ProductAvailabilitySchedule {
  days: string[];
  from?: string;
  to?: string;
}

export type ProductCategoryDetails = Record<string, string | number | string[] | undefined>;

export interface PortalProduct {
  id: string;
  shopId: string;
  name: string;
  slug: string;
  category: string;
  diet: DietType;
  foodType: FoodType;
  sku?: string;
  price: number;
  servingSize?: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fats?: number;
  fiber?: number;
  sugar?: number;
  stockQuantity: number;
  stockUnit: string;
  dailyPrepLimit?: number;
  lowStockThreshold: number;
  isAvailable: boolean;
  discountPercent: number;
  offerLabel?: string;
  imageUrl?: string;
  additionalImages: string[];
  description?: string;
  shortDescription?: string;
  detailedDescription?: string;
  ingredients?: string[];
  ingredientDetails: ProductIngredientRow[];
  toppings: string[];
  addons: string[];
  dressings: string[];
  totalBowlWeight?: number;
  allergens: string[];
  sizes: ProductSizeOption[];
  prepTimeMinutes?: number;
  freshnessInfo?: string;
  bestBefore?: string;
  availabilitySchedule?: ProductAvailabilitySchedule;
  packagingType?: string;
  containerSize?: string;
  packagingCharges: number;
  storageInstructions?: string;
  shelfLife?: string;
  dietaryTags: string[];
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  categoryDetails: ProductCategoryDetails;
  emergencyOutOfStock: boolean;
  emergencyReason?: string;
  emergencySetAt?: string;
  isVeg?: boolean;
  isArchived?: boolean;
  dailyPrepCount?: number;
  shelfLifeHours?: number;
  galleryUrls?: string[];
  offerPrice?: number;
  isDeleted: boolean;
  deletedAt?: string;
  offerStartsAt?: string;
  offerEndsAt?: string;
  offerBannerUrl?: string;
  createdAt: string;
  updatedAt?: string;
}

export type OrderStatus =
  | "placed"
  | "accepted"
  | "preparing"
  | "ready_for_pickup"
  | "completed"
  | "cancelled"
  | "rejected";

export interface PortalOrderItem {
  id: string;
  orderId: string;
  productId: string;
  productName: string;
  price: number;
  quantity: number;
  subtotal: number;
  diet: DietType;
  notes?: string;
}

export interface PortalOrder {
  id: string;
  orderNumber: string;
  shopId: string;
  shopName?: string;
  shopAddress?: string;
  shopLatitude?: number;
  shopLongitude?: number;
  customerName: string;
  customerPhone: string;
  pickupDate?: string;
  pickupTime?: string;
  pickupNotes?: string;
  estimatedPickup?: string;
  totalAmount: number;
  itemsTotal?: number;
  taxAmount?: number;
  discountAmount?: number;
  grossAmount?: number;
  ledgerPostedAt?: string;
  paymentMethod: "cod" | "online" | "upi";
  paymentStatus: "pending" | "completed" | "failed";
  orderStatus: OrderStatus;
  estimatedPrepTimeMinutes?: number;
  rejectionReason?: string;
  cancellationReason?: string;
  cancelledBy?: string;
  inventoryDeducted?: boolean;
  orderStatusHistory?: { from_status?: string; to_status?: string; status?: string; reason?: string; timestamp?: string; by_user?: string }[];
  commissionAmount: number;
  netAmount: number;
  payoutId?: string;
  acceptedAt?: string;
  preparingAt?: string;
  readyAt?: string;
  completedAt?: string;
  cancelledAt?: string;
  items?: PortalOrderItem[];
  events?: PortalOrderEvent[];
  createdAt: string;
  updatedAt?: string;
}


export interface PortalOrderEvent {
  id: string;
  orderId: string;
  shopId?: string;
  status: OrderStatus;
  note?: string;
  actorRole: string;
  createdAt: string;
}

export type NotificationType =
  | "new_order"
  | "order_cancelled"
  | "payment_received"
  | "order_status"
  | "announcement"
  | "system";

export interface PortalNotification {
  id: string;
  userId?: string;
  shopId?: string;
  orderId?: string;
  type: NotificationType;
  title: string;
  message?: string;
  audience: string;
  isRead: boolean;
  createdAt: string;
}

export type SubscriptionCycle = "daily" | "weekly" | "monthly" | "custom";
export type SubscriptionStatus = "active" | "paused" | "cancelled" | "expired" | "pending";
export type SubscriptionPaymentStatus = "pending" | "paid" | "failed" | "refunded";
export type SubscriptionDeliveryStatus =
  | "scheduled"
  | "preparing"
  | "ready_for_pickup"
  | "completed"
  | "skipped"
  | "cancelled";

export interface PortalShopPayoutAccount {
  shopId: string;
  accountHolderName?: string;
  bankName?: string;
  accountNumber?: string;
  ifscCode?: string;
  upiId?: string;
  updatedAt: string;
  createdAt: string;
}

export interface PortalProductCategory {
  id: string;
  shopId: string;
  name: string;
  slug: string;
  description?: string;
  imageUrl?: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface SubscriptionPlanProduct {
  productId?: string;
  name: string;
  quantity?: number;
  category?: string;
}

export interface PortalSubscriptionPlan {
  id: string;
  shopId: string;
  name: string;
  description?: string;
  price: number;
  billingCycle: SubscriptionCycle;
  durationDays: number;
  deliveriesPerDay: number;
  dailyQuantity: number;
  totalDeliveries?: number;
  products: SubscriptionPlanProduct[];
  meals: SubscriptionPlanProduct[];
  customizationOptions: string[];
  benefits: string[];
  discountPercent: number;
  maxSubscribers?: number;
  imageUrl?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface PortalCustomerSubscription {
  id: string;
  subscriptionNumber: string;
  shopId: string;
  planId: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  planName: string;
  planPrice: number;
  quantity: number;
  startDate: string;
  endDate: string;
  status: SubscriptionStatus;
  paymentStatus: SubscriptionPaymentStatus;
  remainingDeliveries: number;
  nextDeliveryDate?: string;
  customization: Record<string, unknown>;
  pausedAt?: string;
  cancelledAt?: string;
  cancellationReason?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface PortalSubscriptionPayment {
  id: string;
  subscriptionId: string;
  shopId: string;
  customerId?: string;
  amount: number;
  status: SubscriptionPaymentStatus;
  paymentMethod: string;
  reference?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface PortalSubscriptionDelivery {
  id: string;
  subscriptionId: string;
  shopId: string;
  customerId?: string;
  scheduledDate: string;
  deliverySequence: number;
  items: SubscriptionPlanProduct[];
  status: SubscriptionDeliveryStatus;
  preparedAt?: string;
  readyAt?: string;
  completedAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface PortalShopOffer {
  id: string;
  shopId: string;
  title: string;
  description?: string;
  code?: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minOrderAmount: number;
  appliesTo: "all" | "products" | "subscription" | "first_order";
  productIds: string[];
  startsAt?: string;
  endsAt?: string;
  usageLimit?: number;
  usedCount: number;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export type PayoutStatus = "pending" | "processing" | "completed" | "failed";

export interface PortalPayout {
  id: string;
  shopId: string;
  periodStart: string;
  periodEnd: string;
  grossAmount: number;
  commissionAmount: number;
  netAmount: number;
  status: PayoutStatus;
  reference?: string;
  paidAt?: string;
  createdAt: string;
}

export interface ShopOwnerMetrics {
  todaySales: number;
  weekSales: number;
  monthSales: number;
  totalRevenue: number;
  completedOrders: number;
  totalOrders: number;
  pendingOrders: number;
  activeOrders: number;
  cancelledOrders: number;
  averageOrderValue: number;
  commissionDeducted: number;
  netEarnings: number;
  pendingSettlement: number;
  completedPayouts: number;
  averageRating: number;
  totalReviews: number;
}

export interface PortalReview {
  id: string;
  orderId?: string;
  shopId: string;
  customerName: string;
  rating: number; // 1 to 5
  comment?: string;
  category: "food_quality" | "packaging" | "general" | string;
  foodItemName?: string;
  imageUrl?: string;
  ownerReply?: string;
  repliedAt?: string;
  isAddressed: boolean;
  isReported: boolean;
  reportedReason?: string;
  createdAt: string;
}

export interface PortalInventoryItem {
  id: string;
  shopId: string;
  ingredientName: string;
  category: string;
  currentStock: number;
  unit: string;
  reorderLevel: number;
  costPerUnit: number;
  status: "in_stock" | "low_stock" | "out_of_stock";
  updatedAt: string;
}

export interface StockHistoryEntry {
  id: string;
  shopId: string;
  productId?: string;
  inventoryId?: string;
  changeType: string;
  quantityDelta: number;
  previousStock?: number;
  newStock?: number;
  reason?: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  userId: string;
  userRole: string;
  action: string;
  entity: string;
  entityId?: string;
  details?: Record<string, unknown> | string;
  createdAt: string;
}

export interface ComplaintEntry {
  id: string;
  orderId?: string;
  customerName: string;
  customerPhone: string;
  issueType: "shop_delay" | "wrong_items" | "hygiene" | "other";
  description: string;
  status: "open" | "investigating" | "resolved";
  resolution?: string;
  createdAt: string;
}


export * from "./delivery";
