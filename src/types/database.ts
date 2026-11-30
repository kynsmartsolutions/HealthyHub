export type ShopVerificationStatus =
  | "Draft"
  | "Submitted"
  | "Under Review"
  | "Approved"
  | "Rejected"
  | "Resubmission Required"
  | "Suspended";

export type ShopStaffRole = "Manager" | "Kitchen Staff" | "Order Manager";

export interface ShopStaff {
  id: string;
  shopId: string;
  userId?: string;
  fullName: string;
  email: string;
  phone?: string;
  role: ShopStaffRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StaffActivityLog {
  id: string;
  shopId: string;
  staffId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface ShopCoupon {
  id: string;
  shopId: string;
  code: string;
  discountType: "percentage" | "fixed";
  discountValue: number;
  minOrderAmount: number;
  maxDiscountAmount?: number;
  scope: "shop" | "product" | "subscription" | "first_order";
  applicableProductIds: string[];
  usageLimit?: number;
  usedCount: number;
  startAt: string;
  endAt?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CouponUsage {
  id: string;
  couponId: string;
  orderId?: string;
  customerId?: string;
  customerPhone?: string;
  discountApplied: number;
  usedAt: string;
}

export interface ShopIngredient {
  id: string;
  shopId: string;
  name: string;
  category: string;
  unit: string;
  currentStock: number;
  reorderThreshold: number;
  costPerUnit: number;
  expiryDate?: string;
  lastRecountAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProductIngredientRecipe {
  id: string;
  shopId: string;
  productId: string;
  variantKey: string;
  ingredientId: string;
  quantityRequired: number;
  createdAt: string;
}

export interface InventoryLog {
  id: string;
  shopId: string;
  ingredientId?: string;
  changeType: "adjustment" | "restock" | "usage" | "wastage" | "recount" | "order_deduction";
  quantityDelta: number;
  previousStock?: number;
  newStock?: number;
  reason?: string;
  referenceOrderId?: string;
  performedBy?: string;
  createdAt: string;
}

export interface FoodSafetyItem {
  id: string;
  label: string;
  passed: boolean;
  note?: string;
}

export interface FoodSafetyChecklist {
  id: string;
  shopId: string;
  checklistDate: string;
  shift: "morning" | "evening";
  items: FoodSafetyItem[];
  verifiedBy?: string;
  notes?: string;
  createdAt: string;
}

export interface ShopRefund {
  id: string;
  shopId: string;
  orderId?: string;
  customerName?: string;
  customerPhone?: string;
  amount: number;
  reason: string;
  status: "pending" | "processing" | "completed" | "rejected";
  transactionRef?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ShopSettlement {
  id: string;
  shopId: string;
  settlementNumber: string;
  periodStart: string;
  periodEnd: string;
  grossSales: number;
  discounts: number;
  refunds: number;
  commission: number;
  taxes: number;
  netPayable: number;
  status: "pending" | "processing" | "settled" | "held";
  payoutAccountId?: string;
  utrReference?: string;
  settledAt?: string;
  createdAt: string;
}

export interface ShopSupportTicket {
  id: string;
  shopId: string;
  ticketNumber: string;
  subject: string;
  category: "payment" | "technical" | "business" | "quality" | "general";
  priority: "low" | "medium" | "high" | "urgent";
  status: "open" | "in_progress" | "resolved" | "closed";
  createdAt: string;
  updatedAt: string;
}

export interface SupportTicketMessage {
  id: string;
  ticketId: string;
  senderId?: string;
  senderName?: string;
  senderRole: "shop_owner" | "admin";
  message: string;
  attachments: string[];
  createdAt: string;
}

export interface ShopNotificationPreference {
  shopId: string;
  emailOrders: boolean;
  smsOrders: boolean;
  soundAlerts: boolean;
  lowStockAlerts: boolean;
  expiryAlerts: boolean;
  settlementAlerts: boolean;
  updatedAt: string;
}

export type AdminUserRole =
  | "super_admin"
  | "operations_admin"
  | "finance_admin"
  | "support_admin";

export interface AdminUser {
  userId: string;
  fullName: string;
  email: string;
  adminRole: AdminUserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAuditLog {
  id: string;
  adminId?: string;
  adminName?: string;
  actionType: string;
  targetTable: string;
  targetId?: string;
  shopId?: string;
  previousState?: Record<string, unknown>;
  newState?: Record<string, unknown>;
  notes?: string;
  createdAt: string;
}

export interface PlatformSettings {
  id: string;
  defaultCommissionPercent: number;
  taxGstPercent: number;
  settlementCycleDays: number;
  minPayoutThreshold: number;
  maintenanceMode: boolean;
  updatedBy?: string;
  updatedAt: string;
}

export interface AdminAnnouncement {
  id: string;
  title: string;
  message: string;
  audience: "all_shops" | "approved_shops" | "customers" | "delivery" | "all";
  priority: "info" | "warning" | "urgent";
  createdBy?: string;
  createdAt: string;
}

export * from "./delivery";

