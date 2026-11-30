import type { AdminRole, PortalOrder, UserProfile } from "../types/portal";

export const STATIC_CACHE_TTL_MS = 15 * 60 * 1000;
const CACHE_PREFIX = "healthyhub_static_v1:";

const CACHE_PREFIX_KEY = `${CACHE_PREFIX}`;

type CacheEnvelope<T> = {
  expiresAt: number;
  value: T;
};

export interface AdminPermissions {
  role: AdminRole | null;
  isAdmin: boolean;
  isSuperAdmin: boolean;
  ordersRead: boolean;
  ordersUpdate: boolean;
  productsRead: boolean;
  productsUpdate: boolean;
  inventoryUpdate: boolean;
  shopsRead: boolean;
  shopsUpdate: boolean;
  customersRead: boolean;
  supportRead: boolean;
  supportManage: boolean;
  refundApprove: boolean;
  analyticsRead: boolean;
  notificationsSend: boolean;
  earningsRead: boolean;
  payoutRelease: boolean;
  commissionEdit: boolean;
  shopDelete: boolean;
  settingsEdit: boolean;
  refundLimit: number | null;
}

const OPERATIONS_PERMISSIONS = new Set([
  "orders_read",
  "orders_update",
  "products_read",
  "products_update",
  "inventory_update",
  "shops_read",
  "shops_update",
  "customers_read",
  "analytics_read",
  "support_read",
  "notifications_send",
  "earnings_read",
]);

const SUPPORT_PERMISSIONS = new Set([
  "orders_read",
  "customers_read",
  "support_read",
  "support_manage",
  "refund_approve",
  "notifications_read",
]);

function permissionEnabled(
  adminRole: AdminRole,
  overrides: Record<string, boolean | undefined>,
  permission: string
): boolean {
  if (adminRole === "super_admin") return true;
  if (permission in overrides) return overrides[permission] === true;
  return adminRole === "operations_manager"
    ? OPERATIONS_PERMISSIONS.has(permission)
    : SUPPORT_PERMISSIONS.has(permission);
}

export function getAdminPermissions(profile: UserProfile | null): AdminPermissions {
  const role = profile?.role === "admin" ? profile.adminRole || "super_admin" : null;
  const overrides = profile?.adminPermissions || {};
  const can = (permission: string) => (role ? permissionEnabled(role, overrides, permission) : false);

  return {
    role,
    isAdmin: role !== null,
    isSuperAdmin: role === "super_admin",
    ordersRead: can("orders_read"),
    ordersUpdate: can("orders_update"),
    productsRead: can("products_read"),
    productsUpdate: can("products_update"),
    inventoryUpdate: can("inventory_update"),
    shopsRead: can("shops_read"),
    shopsUpdate: can("shops_update"),
    customersRead: can("customers_read"),
    supportRead: can("support_read"),
    supportManage: can("support_manage"),
    refundApprove: can("refund_approve"),
    analyticsRead: can("analytics_read"),
    notificationsSend: can("notifications_send"),
    earningsRead: can("earnings_read"),
    payoutRelease: can("payout_release"),
    commissionEdit: can("commission_edit"),
    shopDelete: can("shop_delete"),
    settingsEdit: can("settings_edit"),
    refundLimit: role === "super_admin" ? null : role === "support_executive" ? 500 : 0,
  };
}

export function denyUnless(
  allowed: boolean,
  notify: (message: string, tone?: "warning") => void,
  message = "Your admin role does not allow this action."
): boolean {
  if (allowed) return false;
  notify(message, "warning");
  return true;
}

export async function withRetry<T>(
  operation: () => Promise<T>,
  attempts = 3,
  baseDelayMs = 300
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      if (attempt === attempts) break;
      await new Promise((resolve) => window.setTimeout(resolve, baseDelayMs * 2 ** (attempt - 1)));
    }
  }
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

export function readStaticCache<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(`${CACHE_PREFIX_KEY}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEnvelope<T>;
    if (!parsed || typeof parsed.expiresAt !== "number" || parsed.expiresAt < Date.now()) {
      window.localStorage.removeItem(`${CACHE_PREFIX_KEY}${key}`);
      return null;
    }
    return parsed.value;
  } catch {
    return null;
  }
}

export function writeStaticCache<T>(key: string, value: T): void {
  try {
    const envelope: CacheEnvelope<T> = { expiresAt: Date.now() + STATIC_CACHE_TTL_MS, value };
    window.localStorage.setItem(`${CACHE_PREFIX_KEY}${key}`, JSON.stringify(envelope));
  } catch {
    return;
  }
}

export function invalidateStaticCache(key: string): void {
  try {
    window.localStorage.removeItem(`${CACHE_PREFIX_KEY}${key}`);
  } catch {
    return;
  }
}

export async function cachedStaticQuery<T>(
  key: string,
  loader: () => Promise<T>
): Promise<T> {
  const cached = readStaticCache<T>(key);
  if (cached !== null) return cached;

  try {
    const value = await withRetry(loader, 3, 250);
    writeStaticCache(key, value);
    return value;
  } catch (error) {
    const stale = window.localStorage.getItem(`${CACHE_PREFIX_KEY}${key}`);
    if (stale) {
      try {
        return (JSON.parse(stale) as CacheEnvelope<T>).value;
      } catch {
        throw error;
      }
    }
    throw error;
  }
}

export function distanceInKm(
  lat1?: number | null,
  lng1?: number | null,
  lat2?: number | null,
  lng2?: number | null
): number | null {
  if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return null;
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * earthRadiusKm * Math.asin(Math.sqrt(a)) * 100) / 100;
}

export function zoneWarningForDistance(distanceKm: number | null, limitKm = 5): string | null {
  if (distanceKm == null || distanceKm <= limitKm) return null;
  return "Outside 5KM Kitchen Zone";
}

function triggerDownload(filename: string, content: string, type: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function ledgerRow(order: PortalOrder) {
  return {
    orderNumber: order.orderNumber,
    orderId: order.id,
    shopId: order.shopId,
    shopName: order.shopName || "HealthyHub",
    itemsTotal: order.itemsTotal ?? order.totalAmount,
    taxAmount: order.taxAmount ?? 0,
    discountAmount: order.discountAmount ?? 0,
    grossAmount: order.grossAmount ?? order.totalAmount,
    platformCommission: order.commissionAmount ?? 0,
    shopNetPayout: order.netAmount ?? 0,
    platformMargin: (order.grossAmount ?? order.totalAmount) - (order.netAmount ?? 0),
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    orderStatus: order.orderStatus,
    createdAt: order.createdAt,
  };
}

export function exportLedgerCsv(orders: PortalOrder[]): string {
  const rows = orders.map(ledgerRow);
  const headers = [
    "Order",
    "Order ID",
    "Shop ID",
    "Kitchen",
    "Items Total",
    "Tax",
    "Discount",
    "Gross",
    "Platform Commission",
    "Shop Net Payout",
    "Platform Margin",
    "Payment Method",
    "Payment Status",
    "Order Status",
    "Created At",
  ];
  const values = rows.map((row) => [
    row.orderNumber,
    row.orderId,
    row.shopId,
    row.shopName,
    row.itemsTotal,
    row.taxAmount,
    row.discountAmount,
    row.grossAmount,
    row.platformCommission,
    row.shopNetPayout,
    row.platformMargin,
    row.paymentMethod,
    row.paymentStatus,
    row.orderStatus,
    row.createdAt,
  ]);
  return [headers, ...values]
    .map((row) => row.map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");
}

export function exportLedgerJson(orders: PortalOrder[]): string {
  return JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      currency: "INR",
      rows: orders.map(ledgerRow),
    },
    null,
    2
  );
}

export function downloadLedgerCsv(orders: PortalOrder[]): void {
  triggerDownload(
    `healthyhub-ledger-${new Date().toISOString().slice(0, 10)}.csv`,
    exportLedgerCsv(orders),
    "text/csv;charset=utf-8;"
  );
}

export function downloadLedgerJson(orders: PortalOrder[]): void {
  triggerDownload(
    `healthyhub-ledger-${new Date().toISOString().slice(0, 10)}.json`,
    exportLedgerJson(orders),
    "application/json;charset=utf-8;"
  );
}

export function stockAdjustmentReference(productId: string): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `admin-stock:${productId}:${random}`;
}
