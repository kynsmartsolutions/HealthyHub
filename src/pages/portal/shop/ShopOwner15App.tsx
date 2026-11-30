import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useToast } from "../../../context/ToastContext";
import { formatINR } from "../../../lib/format";
import {
  ORDER_STATUS_LABELS,
  getCustomerMetrics,
  isActiveOrder,
  isCancelledOrder,
  isCompletedOrder,
} from "../../../lib/shopowner";
import { WEEK_DAYS } from "../../../lib/productCatalog";
import { BUCKETS, shopSupabase as supabase, uploadImage } from "../../../lib/supabase";
import { signOutPortal } from "../../../lib/portalAuth";
import type { ShopOwnerData } from "../../../hooks/useShopOwnerData";
import type {
  OrderStatus,
  PortalNotification,
  PortalOrder,
  PortalProduct,
  PortalReview,
  PortalShop,
  ShopAvailability,
  UserProfile,
} from "../../../types/portal";
import { MapLocationPicker } from "../../../components/maps/MapLocationPicker";
import {
  APPROVED_SHOP_ANNOUNCEMENT_AUDIENCES,
  PlatformAnnouncementBanner,
  SHOP_ANNOUNCEMENT_AUDIENCES,
} from "../../../components/PlatformAnnouncementBanner";
import { Icon } from "./ui";
import type { IconName } from "./ui";
import { ProductsView } from "./ProductsView";
import { CategoriesView, SubscriptionsView } from "./SubscriptionsView";
import { StaffView } from "./StaffView";
import { RefundsView } from "./RefundsView";
import { FoodSafetyView } from "./FoodSafetyView";
import { SupportTicketsView } from "./SupportTicketsView";
import { SettlementsView } from "./SettlementsView";
import { CouponsOffersView } from "./CouponsOffersView";
import { InventoryRecipesView } from "./InventoryRecipesView";
import { ShopOnboarding } from "./Onboarding";
import { DEMO_SHOPS, setActiveDemoShop } from "../../../data/connectedDemoData";

type ScreenId =
  | "dashboard"
  | "order-details"
  | "order-status"
  | "analytics"
  | "earnings"
  | "profile"
  | "notifications"
  | "onboarding";

type NavView =
  | "overview"
  | "products"
  | "categories"
  | "inventory"
  | "offers"
  | "subscriptions"
  | "delivery"
  | "reviews"
  | "customers"
  | "reports"
  | "settlements"
  | "refunds"
  | "staff"
  | "safety"
  | "support";
type ProfilePanel = "personal" | "business" | "bank" | "onboarding" | "notifications" | "security";
type AnalyticsTab = "overview" | "orders" | "customers";
type EarningsTab = "daily" | "weekly" | "monthly";
type NotificationTab = "all" | "orders" | "payments" | "system";
type NavBadge = "all" | "new" | "preparing" | "ready" | "completed" | "cancelled" | "activeSubscriptions" | "pausedSubscriptions" | "upcomingSubscriptions" | "delivery";

type NavItem = {
  label: string;
  icon: IconName;
  route: string;
  params?: Record<string, string>;
  badge?: NavBadge;
  match?: (primary: string, params: URLSearchParams, parts: string[]) => boolean;
};

type NavGroup = {
  id: string;
  label: string;
  icon: IconName;
  items: NavItem[];
};

const NAV_STORAGE_KEY = "healthyhub.shop-owner.nav-collapsed";

function isOrderFilter(primary: string, params: URLSearchParams, parts: string[], filter: string): boolean {
  if (primary !== "orders") return false;
  if (parts[1]) return filter === "all";
  return (params.get("filter") || "all") === filter;
}

function isSubscriptionLink(primary: string, params: URLSearchParams, tab: string, filter?: string): boolean {
  if (primary !== "subscriptions") return false;
  if ((params.get("tab") || "overview") !== tab) return false;
  return filter ? params.get("filter") === filter : true;
}

function isOfferLink(primary: string, params: URLSearchParams, tab?: string): boolean {
  if (primary !== "offers") return false;
  const current = params.get("tab") || "";
  return tab ? current === tab : !["coupons", "product_offers", "special_offers"].includes(current);
}

function isDeliveryLink(primary: string, params: URLSearchParams, view: string): boolean {
  return primary === "delivery" && (params.get("view") || "overview") === view;
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: "overview",
    label: "Overview",
    icon: "dashboard",
    items: [{ label: "Dashboard", icon: "dashboard", route: "dashboard", match: (primary) => primary === "dashboard" || primary === "overview" || primary === "" }],
  },
  {
    id: "orders",
    label: "Orders Management",
    icon: "orders",
    items: [
      { label: "All Orders", icon: "orders", route: "orders", params: { filter: "all" }, badge: "all", match: (primary, params, parts) => isOrderFilter(primary, params, parts, "all") },
      { label: "New Orders", icon: "bell", route: "orders", params: { filter: "new" }, badge: "new", match: (primary, params, parts) => isOrderFilter(primary, params, parts, "new") },
      { label: "Preparing Orders", icon: "kitchen", route: "orders", params: { filter: "preparing" }, badge: "preparing", match: (primary, params, parts) => isOrderFilter(primary, params, parts, "preparing") },
      { label: "Ready for Pickup", icon: "check", route: "orders", params: { filter: "ready_for_pickup" }, badge: "ready", match: (primary, params, parts) => isOrderFilter(primary, params, parts, "ready_for_pickup") },
      { label: "Completed Orders", icon: "check", route: "orders", params: { filter: "completed" }, badge: "completed", match: (primary, params, parts) => isOrderFilter(primary, params, parts, "completed") },
      { label: "Cancelled Orders", icon: "close", route: "orders", params: { filter: "cancelled" }, badge: "cancelled", match: (primary, params, parts) => isOrderFilter(primary, params, parts, "cancelled") },
      { label: "Refunds", icon: "refresh", route: "refunds", match: (primary) => primary === "refunds" },
    ],
  },
  {
    id: "products",
    label: "Products & Inventory",
    icon: "box",
    items: [
      { label: "Products", icon: "menu", route: "products", match: (primary) => primary === "products" },
      { label: "Categories", icon: "box", route: "categories", match: (primary) => primary === "categories" },
      { label: "Inventory", icon: "box", route: "inventory", match: (primary) => primary === "inventory" },
    ],
  },
  {
    id: "subscriptions",
    label: "Subscriptions Management",
    icon: "document",
    items: [
      { label: "Subscription Plans", icon: "document", route: "subscriptions", params: { tab: "plans" }, match: (primary, params) => isSubscriptionLink(primary, params, "plans") },
      { label: "Customer Subscriptions", icon: "users", route: "subscriptions", params: { tab: "subscribers" }, badge: "activeSubscriptions", match: (primary, params) => isSubscriptionLink(primary, params, "subscribers") && !["active", "paused", "ended"].includes(params.get("filter") || "") },
      { label: "Active Subscriptions", icon: "check", route: "subscriptions", params: { tab: "subscribers", filter: "active" }, badge: "activeSubscriptions", match: (primary, params) => isSubscriptionLink(primary, params, "subscribers", "active") },
      { label: "Paused Subscriptions", icon: "availability", route: "subscriptions", params: { tab: "subscribers", filter: "paused" }, badge: "pausedSubscriptions", match: (primary, params) => isSubscriptionLink(primary, params, "subscribers", "paused") },
      { label: "Upcoming Subscriptions", icon: "clock", route: "subscriptions", params: { tab: "pickups", filter: "upcoming" }, badge: "upcomingSubscriptions", match: (primary, params) => isSubscriptionLink(primary, params, "pickups", "upcoming") },
      { label: "Subscription History", icon: "document", route: "subscriptions", params: { tab: "subscribers", filter: "ended" }, match: (primary, params) => isSubscriptionLink(primary, params, "subscribers", "ended") },
      { label: "Subscription Revenue", icon: "wallet", route: "subscriptions", params: { tab: "payments" }, match: (primary, params) => isSubscriptionLink(primary, params, "payments") },
    ],
  },
  {
    id: "delivery",
    label: "Delivery Management",
    icon: "delivery",
    items: [
      { label: "Delivery Overview", icon: "delivery", route: "delivery", params: { view: "overview" }, badge: "delivery", match: (primary, params) => isDeliveryLink(primary, params, "overview") },
      { label: "Delivery Assignments", icon: "rider", route: "delivery", params: { view: "assignments" }, match: (primary, params) => isDeliveryLink(primary, params, "assignments") },
      { label: "Pickup & Delivery Tracking", icon: "location", route: "delivery", params: { view: "tracking" }, match: (primary, params) => isDeliveryLink(primary, params, "tracking") },
      { label: "Delivery Settings", icon: "store", route: "settings", params: { tab: "business" }, match: (primary, params) => primary === "settings" && params.get("tab") === "business" },
    ],
  },
  {
    id: "marketing",
    label: "Marketing & Promotions",
    icon: "megaphone",
    items: [
      { label: "Offers & Discounts", icon: "megaphone", route: "offers", match: (primary, params) => isOfferLink(primary, params) },
      { label: "Promo & Coupon Codes", icon: "document", route: "offers", params: { tab: "coupons" }, match: (primary, params) => isOfferLink(primary, params, "coupons") },
      { label: "Product Flash Discounts", icon: "trend", route: "offers", params: { tab: "product_offers" }, match: (primary, params) => isOfferLink(primary, params, "product_offers") },
      { label: "Special Offers", icon: "star", route: "offers", params: { tab: "special_offers" }, match: (primary, params) => isOfferLink(primary, params, "special_offers") },
    ],
  },
  {
    id: "customers",
    label: "Customer Management",
    icon: "users",
    items: [
      { label: "Customers", icon: "profile", route: "customers", match: (primary) => primary === "customers" },
      { label: "Reviews", icon: "star", route: "reviews", match: (primary) => primary === "reviews" },
      { label: "Support Tickets", icon: "bell", route: "support", match: (primary) => primary === "support" },
    ],
  },
  {
    id: "finance",
    label: "Finance & Reports",
    icon: "wallet",
    items: [
      { label: "Settlements & Payouts", icon: "wallet", route: "settlements", match: (primary) => primary === "settlements" },
      { label: "Reports", icon: "document", route: "reports", match: (primary) => primary === "reports" },
      { label: "Analytics", icon: "analytics", route: "analytics", match: (primary) => primary === "analytics" },
    ],
  },
  {
    id: "staff",
    label: "Staff & Compliance",
    icon: "shield",
    items: [
      { label: "Staff & RBAC", icon: "users", route: "staff", match: (primary) => primary === "staff" },
      { label: "Food Safety", icon: "check", route: "food-safety", match: (primary) => primary === "food-safety" || primary === "safety" },
    ],
  },
  {
    id: "settings",
    label: "Settings",
    icon: "store",
    items: [{ label: "Shop Settings", icon: "store", route: "settings", match: (primary, params) => (primary === "settings" || primary === "profile") && params.get("tab") !== "business" }],
  },
];

function readCollapsedNavGroups(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(NAV_STORAGE_KEY) || "[]") as unknown;
    return Array.isArray(parsed) ? parsed.filter((entry): entry is string => typeof entry === "string") : [];
  } catch {
    return [];
  }
}

const PROFILE_ITEMS: { id: ProfilePanel; label: string; icon: IconName; hint: string }[] = [
  { id: "personal", label: "Personal Information", icon: "profile", hint: "Name and contact details" },
  { id: "business", label: "Business Information", icon: "store", hint: "Shop details and timings" },
  { id: "bank", label: "Bank Details", icon: "wallet", hint: "Settlement account" },
  { id: "onboarding", label: "Verification & Onboarding", icon: "document", hint: "FSSAI, GST & license docs" },
  { id: "notifications", label: "Notification Settings", icon: "bell", hint: "Alerts and reminders" },
  { id: "security", label: "Security", icon: "shield", hint: "Password and access" },
];

const SCREEN_TITLES: Record<Exclude<ScreenId, "dashboard">, string> = {
  "order-details": "Order Details",
  "order-status": "Order Status Updates",
  analytics: "Sales & Analytics",
  earnings: "Earnings Dashboard",
  profile: "Profile & Settings",
  notifications: "Notifications",
  onboarding: "Shop Verification & Onboarding",
};

function startOfToday() {
  const value = new Date();
  value.setHours(0, 0, 0, 0);
  return value;
}

function startOfWeek() {
  const value = startOfToday();
  const day = value.getDay() || 7;
  value.setDate(value.getDate() - day + 1);
  return value;
}

function startOfMonth() {
  const value = startOfToday();
  value.setDate(1);
  return value;
}

function formatTime(value?: string) {
  if (!value) return "—";
  return new Date(value).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

function formatDate(value?: string) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function timeAgo(value?: string) {
  if (!value) return "just now";
  const diff = Date.now() - new Date(value).getTime();
  const minutes = Math.max(0, Math.floor(diff / 60000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  return `${Math.floor(hours / 24)} d ago`;
}

function initials(value: string) {
  return value
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function escapeHtml(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (char) => {
    switch (char) {
      case "&": return "&amp;";
      case "<": return "&lt;";
      case ">": return "&gt;";
      case '"': return "&quot;";
      default: return "&#39;";
    }
  });
}

function openPrintWindow(title: string, body: string): boolean {
  const win = window.open("", "_blank", "width=820,height=900");
  if (!win) return false;
  win.document.write(`<!doctype html><html><head><meta charset="utf-8" /><title>${escapeHtml(title)}</title><style>
    *{box-sizing:border-box}body{font-family:Segoe UI,Arial,sans-serif;color:#0f172a;margin:0;padding:32px}
    h1{font-size:22px;margin:0 0 4px}h2{font-size:16px;margin:24px 0 8px}p{margin:4px 0;color:#475569;font-size:13px}
    table{width:100%;border-collapse:collapse;margin-top:12px;font-size:13px}th,td{text-align:left;padding:8px;border-bottom:1px solid #e2e8f0}
    th{background:#f8fafc;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#64748b}
    .right{text-align:right}.total{font-weight:700}.muted{color:#94a3b8;font-size:11px}
    .head{display:flex;justify-content:space-between;gap:24px;border-bottom:2px solid #16a34a;padding-bottom:16px}
    .badge{display:inline-block;padding:3px 10px;border-radius:999px;background:#dcfce7;color:#166534;font-size:11px;font-weight:600}
    @media print{body{padding:0}}
  </style></head><body>${body}</body></html>`);
  win.document.close();
  win.focus();
  win.print();
  return true;
}

function printOrderInvoice(order: PortalOrder, shop: PortalShop): boolean {
  const items = order.items || [];
  const rows = items.map((item) => `<tr><td>${escapeHtml(item.productName)}</td><td class="right">${item.quantity}</td><td class="right">${formatINR(item.price)}</td><td class="right">${formatINR(item.subtotal)}</td></tr>`).join("");
  const subtotal = items.reduce((sum, item) => sum + item.subtotal, 0);
  const gstRate = 5;
  const gstAmount = Math.round((subtotal * gstRate) / (100 + gstRate));
  const taxableAmount = subtotal - gstAmount;
  const cgst = (gstAmount / 2).toFixed(2);
  const sgst = (gstAmount / 2).toFixed(2);

  return openPrintWindow(`Tax Invoice - ${order.orderNumber}`, `
    <div class="head">
      <div>
        <h1>${escapeHtml(shop.name)}</h1>
        <p>${escapeHtml(shop.address)}</p>
        <p>${escapeHtml(shop.locality)}${shop.pincode ? ` · ${escapeHtml(shop.pincode)}` : ""}</p>
        <p>Phone: ${escapeHtml(shop.phone)}</p>
        ${shop.gstNumber ? `<p><strong>GSTIN:</strong> ${escapeHtml(shop.gstNumber)}</p>` : ""}
        ${shop.fssaiNumber ? `<p><strong>FSSAI Lic. No:</strong> ${escapeHtml(shop.fssaiNumber)}</p>` : ""}
      </div>
      <div class="right">
        <span class="badge">TAX INVOICE</span>
        <h1>#${escapeHtml(order.orderNumber.replace(/^HH-?/i, ""))}</h1>
        <p>Date: ${formatDate(order.createdAt)} ${formatTime(order.createdAt)}</p>
        <p>Status: ${escapeHtml(ORDER_STATUS_LABELS[order.orderStatus])}</p>
      </div>
    </div>
    <h2>Customer & Pickup Details</h2>
    <p><strong>Customer:</strong> ${escapeHtml(order.customerName)} · ${escapeHtml(order.customerPhone)}</p>
    <p><strong>Pickup Slot:</strong> ${escapeHtml(order.pickupDate || "Today")} · ${escapeHtml(order.pickupTime || "Standard")}</p>
    <p class="muted"><strong>Fulfillment:</strong> Counter Pickup / Dine-in / Takeaway (No Rider Delivery)</p>
    <table>
      <thead>
        <tr><th>Item Description</th><th class="right">Qty</th><th class="right">Unit Price</th><th class="right">Total</th></tr>
      </thead>
      <tbody>${rows || `<tr><td colspan="4" class="muted">No item lines</td></tr>`}</tbody>
    </table>
    <table>
      <tbody>
        <tr><td>Taxable Value</td><td class="right">${formatINR(taxableAmount)}</td></tr>
        <tr><td>CGST (2.5%)</td><td class="right">${formatINR(Number(cgst))}</td></tr>
        <tr><td>SGST (2.5%)</td><td class="right">${formatINR(Number(sgst))}</td></tr>
        <tr><td>Item total (incl. taxes)</td><td class="right">${formatINR(subtotal)}</td></tr>
        <tr class="total"><td>Total Amount Paid</td><td class="right">${formatINR(order.totalAmount)}</td></tr>
      </tbody>
    </table>
    <p style="margin-top:20px"><strong>Payment Mode:</strong> ${escapeHtml(order.paymentMethod.toUpperCase())} · <strong>Payment Status:</strong> ${escapeHtml(order.paymentStatus)}</p>
    <p class="muted" style="margin-top:24px;border-top:1px dashed #cbd5e1;padding-top:12px;">This is a computer-generated Tax Invoice issued under GST Rules. HealthyHub Partner Platform.</p>
  `);
}

function csvEscape(value: unknown): string {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function downloadCsv(filename: string, rows: (string | number)[][]): void {
  const csv = rows.map((row) => row.map(csvEscape).join(",")).join("\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function statusTone(status: OrderStatus) {
  if (status === "placed") return "amber";
  if (status === "accepted") return "blue";
  if (status === "preparing") return "violet";
  if (status === "ready_for_pickup") return "teal";
  if (isCompletedOrder(status)) return "green";
  return "red";
}

function computeProfile(shop: PortalShop): UserProfile {
  return {
    id: shop.ownerId,
    email: shop.ownerEmail || "owner@healthyhub.in",
    fullName: shop.ownerName || "Shop Owner",
    phone: shop.phone,
    role: "shop_owner",
    address: shop.address,
    city: shop.city,
    state: shop.state,
    pincode: shop.pincode,
    shopName: shop.name,
    createdAt: new Date().toISOString(),
  };
}

export function ShopOwner15App({ data }: { data: ShopOwnerData }) {
  const shop = data.shop as PortalShop;
  const profile = useMemo(() => computeProfile(shop), [shop]);
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  // Scroll to top upon route change
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [location.pathname]);

  // Derive active screen and navView directly from URL
  const cleanPath = location.pathname.replace(/^\/shop-owner\/?/, "").toLowerCase();
  const pathParts = cleanPath.split("/").filter(Boolean);
  const primaryRoute = pathParts[0] || "dashboard";

  let screen: ScreenId = "dashboard";
  let navView: NavView = "overview";
  let urlOrderId: string | null = null;

  if (!primaryRoute || primaryRoute === "dashboard" || primaryRoute === "overview") {
    screen = "dashboard";
    navView = "overview";
  } else if (primaryRoute === "orders" && pathParts[1]) {
    screen = "order-details";
    urlOrderId = pathParts[1];
  } else if (primaryRoute === "orders" || primaryRoute === "order-status") {
    screen = "order-status";
  } else if (primaryRoute === "products") {
    screen = "dashboard";
    navView = "products";
  } else if (primaryRoute === "categories") {
    screen = "dashboard";
    navView = "categories";
  } else if (primaryRoute === "inventory") {
    screen = "dashboard";
    navView = "inventory";
  } else if (primaryRoute === "offers") {
    screen = "dashboard";
    navView = "offers";
  } else if (primaryRoute === "subscriptions") {
    screen = "dashboard";
    navView = "subscriptions";
  } else if (primaryRoute === "delivery") {
    screen = "dashboard";
    navView = "delivery";
  } else if (primaryRoute === "reviews") {
    screen = "dashboard";
    navView = "reviews";
  } else if (primaryRoute === "customers") {
    screen = "dashboard";
    navView = "customers";
  } else if (primaryRoute === "reports") {
    screen = "dashboard";
    navView = "reports";
  } else if (primaryRoute === "analytics") {
    screen = "analytics";
  } else if (primaryRoute === "earnings") {
    screen = "earnings";
  } else if (primaryRoute === "settlements") {
    screen = "dashboard";
    navView = "settlements";
  } else if (primaryRoute === "refunds") {
    screen = "dashboard";
    navView = "refunds";
  } else if (primaryRoute === "staff") {
    screen = "dashboard";
    navView = "staff";
  } else if (primaryRoute === "food-safety" || primaryRoute === "safety") {
    screen = "dashboard";
    navView = "safety";
  } else if (primaryRoute === "support") {
    screen = "dashboard";
    navView = "support";
  } else if (primaryRoute === "settings" || primaryRoute === "profile") {
    screen = "profile";
  } else if (primaryRoute === "notifications") {
    screen = "notifications";
  } else if (primaryRoute === "onboarding") {
    screen = "onboarding";
  } else {
    screen = "dashboard";
    navView = "overview";
  }

  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [toastPrompt, setToastPrompt] = useState("");
  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false);
  const [collapsedNavGroups, setCollapsedNavGroups] = useState<string[]>(readCollapsedNavGroups);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(NAV_STORAGE_KEY, JSON.stringify(collapsedNavGroups));
    } catch {
      return;
    }
  }, [collapsedNavGroups]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setNotifPopoverOpen(false);
      }
    }
    if (notifPopoverOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [notifPopoverOpen]);

  const orders = data.orders;
  const selectedOrder = (urlOrderId ? orders.find((order) => order.id === urlOrderId) : null) || orders.find((order) => order.id === selectedOrderId) || orders[0] || null;
  const firstName = profile.fullName.split(" ")[0];
  const today = startOfToday();
  const week = startOfWeek();
  const month = startOfMonth();

  const todayOrders = useMemo(
    () => orders.filter((order) => new Date(order.createdAt).getTime() >= today.getTime()),
    [orders, today]
  );
  const deliveredToday = useMemo(
    () =>
      orders.filter(
        (order) =>
          isCompletedOrder(order.orderStatus) &&
          new Date(order.completedAt || order.updatedAt || order.createdAt).getTime() >= today.getTime()
      ),
    [orders, today]
  );
  const activeOrders = useMemo(() => orders.filter((order) => isActiveOrder(order.orderStatus)), [orders]);
  const pendingOrders = useMemo(() => orders.filter((order) => order.orderStatus === "placed"), [orders]);
  const earningsToday = deliveredToday.reduce((sum, order) => sum + order.netAmount, 0);
  const weekEarnings = useMemo(
    () =>
      orders
        .filter(
          (order) =>
            isCompletedOrder(order.orderStatus) &&
            new Date(order.completedAt || order.updatedAt || order.createdAt).getTime() >= week.getTime()
        )
        .reduce((sum, order) => sum + order.netAmount, 0),
    [orders, week]
  );
  const monthEarnings = useMemo(
    () =>
      orders
        .filter(
          (order) =>
            isCompletedOrder(order.orderStatus) &&
            new Date(order.completedAt || order.updatedAt || order.createdAt).getTime() >= month.getTime()
        )
        .reduce((sum, order) => sum + order.netAmount, 0),
    [orders, month]
  );
  const commissionMonth = useMemo(
    () =>
      orders
        .filter(
          (order) =>
            isCompletedOrder(order.orderStatus) &&
            new Date(order.completedAt || order.updatedAt || order.createdAt).getTime() >= month.getTime()
        )
        .reduce((sum, order) => sum + order.commissionAmount, 0),
    [orders, month]
  );
  const unreadCount = data.notifications.filter((item) => !item.isRead).length;

  const searchResults = useMemo(() => {
    const value = search.trim().toLowerCase();
    if (!value) return { orders: [] as PortalOrder[], products: [] as PortalProduct[] };
    return {
      orders: orders
        .filter(
          (order) =>
            order.orderNumber.toLowerCase().includes(value) ||
            order.customerName.toLowerCase().includes(value) ||
            order.customerPhone.includes(value)
        )
        .slice(0, 4),
      products: data.products.filter((product) => product.name.toLowerCase().includes(value)).slice(0, 3),
    };
  }, [data.products, orders, search]);

  useEffect(() => {
    if (!selectedOrderId && orders.length > 0) setSelectedOrderId(orders[0].id);
  }, [orders, selectedOrderId]);

  useEffect(() => {
    if (!toastPrompt) return;
    notify(toastPrompt, "success");
    setToastPrompt("");
  }, [notify, toastPrompt]);

  const refresh = () => data.reload({ silent: true });

  const updateOrder = async (order: PortalOrder, patch: Record<string, unknown>, message: string) => {
    setBusy(true);
    const { error } = await supabase
      .from("orders")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", order.id)
      .eq("shop_id", shop.id);
    setBusy(false);
    if (error) {
      notify(error.message, "info");
      return false;
    }
    data.setOrders((prev) =>
      prev.map((item) => (item.id === order.id ? ({ ...item, ...patch } as PortalOrder) : item))
    );
    notify(message, "success");
    void data.reload({ silent: true });
    return true;
  };

  const changeOrderStatus = async (order: PortalOrder, status: OrderStatus, reason?: string) => {
    setBusy(true);
    try {
      const { data: rpcRes, error } = await supabase.rpc("transition_order_status", {
        p_order_id: order.id,
        p_new_status: status,
        p_reason: reason || null,
      });
      if (!error && rpcRes && (rpcRes as { success?: boolean }).success) {
        data.setOrders((prev) =>
          prev.map((item) => (item.id === order.id ? { ...item, orderStatus: status } : item))
        );
        notify(`Order #${order.orderNumber.replace(/^HH-?/i, "")} marked ${ORDER_STATUS_LABELS[status]}`, "success");
        void data.reload({ silent: true });
        setBusy(false);
        return true;
      }
    } catch {
      // Fallback
    }
    setBusy(false);
    const patch: Record<string, unknown> = { order_status: status };
    if (status === "accepted") patch.accepted_at = new Date().toISOString();
    if (status === "preparing") patch.preparing_at = new Date().toISOString();
    if (status === "ready_for_pickup") patch.ready_at = new Date().toISOString();
    if (status === "completed") patch.completed_at = new Date().toISOString();
    return updateOrder(order, patch, `Order #${order.orderNumber.replace(/^HH-?/i, "")} marked ${ORDER_STATUS_LABELS[status]}`);
  };

  const closeOrder = async (order: PortalOrder, status: "rejected" | "cancelled", reason: string) => {
    const trimmed = reason.trim();
    if (!trimmed) {
      notify("Add a reason before closing this order.", "info");
      return false;
    }
    setBusy(true);
    try {
      const { data: rpcRes, error } = await supabase.rpc("transition_order_status", {
        p_order_id: order.id,
        p_new_status: status,
        p_reason: trimmed,
      });
      if (!error && rpcRes && (rpcRes as { success?: boolean }).success) {
        data.setOrders((prev) =>
          prev.map((item) =>
            item.id === order.id
              ? {
                  ...item,
                  orderStatus: status,
                  rejectionReason: status === "rejected" ? trimmed : item.rejectionReason,
                  cancellationReason: status === "cancelled" ? trimmed : item.cancellationReason,
                }
              : item
          )
        );
        notify(`Order #${order.orderNumber.replace(/^HH-?/i, "")} ${status === "rejected" ? "rejected" : "cancelled"}`, "success");
        void data.reload({ silent: true });
        setBusy(false);
        return true;
      }
    } catch {
      // Fallback
    }
    setBusy(false);
    const patch: Record<string, unknown> =
      status === "rejected"
        ? { order_status: status, rejection_reason: trimmed }
        : { order_status: status, cancellation_reason: trimmed, cancelled_by: "shop" };
    return updateOrder(
      order,
      patch,
      `Order #${order.orderNumber.replace(/^HH-?/i, "")} ${status === "rejected" ? "rejected" : "cancelled"}`
    );
  };

  const updateShopStatus = async (status: ShopAvailability) => {
    if (status === "open" && shop.status !== "approved") {
      notify("Your shop is awaiting Admin verification. It cannot go online until approved.", "warning");
      return;
    }
    const { error } = await supabase
      .from("shops")
      .update({
        availability_status: status,
        is_accepting_orders: status === "open",
        temporarily_closed: status === "open" ? false : shop.temporarilyClosed,
        updated_at: new Date().toISOString(),
      })
      .eq("id", shop.id);
    if (error) {
      notify(error.message, "info");
      return;
    }
    data.setShop((prev) =>
      prev
        ? {
            ...prev,
            availabilityStatus: status,
            isAcceptingOrders: status === "open",
            temporarilyClosed: status === "open" ? false : prev.temporarilyClosed,
          }
        : prev,
    );
    notify(status === "open" ? "Shop is online and accepting orders." : "Shop is now offline.", "success");
  };

  const markNotification = async (item: PortalNotification) => {
    if (item.isRead) return;
    const { error } = await supabase.from("notifications").update({ is_read: true }).eq("id", item.id);
    if (error) return notify(error.message, "info");
    data.setNotifications((prev) => prev.map((entry) => (entry.id === item.id ? { ...entry, isRead: true } : entry)));
  };

  const markAllNotifications = async () => {
    const ids = data.notifications.filter((item) => !item.isRead).map((item) => item.id);
    if (!ids.length) return;
    const { error } = await supabase.from("notifications").update({ is_read: true }).in("id", ids);
    if (error) return notify(error.message, "info");
    data.setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })));
    notify("All notifications marked as read.", "success");
  };

  const openOrder = (order: PortalOrder) => {
    setSelectedOrderId(order.id);
    setSidebarOpen(false);
    navigate(`/shop-owner/orders/${order.id}`);
  };

  const openOrders = () => {
    setSidebarOpen(false);
    navigate("/shop-owner/orders");
  };


  const openView = (view: NavView | "orders" | "analytics" | "settings") => {
    setSidebarOpen(false);
    if (view === "overview") return navigate("/shop-owner/dashboard");
    if (view === "orders") return navigate("/shop-owner/orders");
    if (view === "analytics") return navigate("/shop-owner/analytics");
    if (view === "settings") return navigate("/shop-owner/settings");
    if (view === "safety") return navigate("/shop-owner/food-safety");
    navigate(`/shop-owner/${view}`);
  };

  const goBack = () => {
    if (screen === "order-details") {
      navigate("/shop-owner/orders");
    } else {
      navigate("/shop-owner/dashboard");
    }
  };

  const title = screen === "dashboard" ? null : SCREEN_TITLES[screen];
  const isShopOnline = shop.availabilityStatus === "open" && !shop.temporarilyClosed;

  const navBadgeCounts: Record<NavBadge, number> = {
    all: orders.length,
    new: orders.filter((order) => order.orderStatus === "placed" || order.orderStatus === "accepted").length,
    preparing: orders.filter((order) => order.orderStatus === "preparing").length,
    ready: orders.filter((order) => order.orderStatus === "ready_for_pickup").length,
    completed: orders.filter((order) => isCompletedOrder(order.orderStatus)).length,
    cancelled: orders.filter((order) => isCancelledOrder(order.orderStatus)).length,
    activeSubscriptions: data.subscriptions.filter((subscription) => subscription.status === "active").length,
    pausedSubscriptions: data.subscriptions.filter((subscription) => subscription.status === "paused").length,
    upcomingSubscriptions: data.subscriptionDeliveries.filter(
      (delivery) => delivery.status === "scheduled" && delivery.scheduledDate >= new Date().toISOString().slice(0, 10)
    ).length,
    delivery: orders.filter((order) => order.orderStatus === "ready_for_pickup").length,
  };

  const isNavItemActive = (item: NavItem) =>
    item.match
      ? item.match(primaryRoute, searchParams, pathParts)
      : primaryRoute === item.route && Object.entries(item.params || {}).every(([key, value]) => searchParams.get(key) === value);

  const navigateToNavItem = (item: NavItem) => {
    setSidebarOpen(false);
    const query = new URLSearchParams(item.params || {});
    const suffix = query.toString() ? `?${query.toString()}` : "";
    navigate(`/shop-owner/${item.route}${suffix}`);
  };

  const toggleNavGroup = (groupId: string) => {
    setCollapsedNavGroups((prev) => (prev.includes(groupId) ? prev.filter((id) => id !== groupId) : [...prev, groupId]));
  };

  return (
    <div className="shopx-app">
      {sidebarOpen && <button type="button" className="shopx-scrim" onClick={() => setSidebarOpen(false)} aria-label="Close menu" />}
      <aside className={`shopx-sidebar ${sidebarOpen ? "is-open" : ""}`}>
        <div className="shopx-sidebar__brand">
          <span className="shopx-logo">H</span>
          <div>
            <strong>HealthyHub</strong>
            <small>Shop Partner</small>
          </div>
          <button type="button" className="shopx-icon-btn shopx-sidebar__close" onClick={() => setSidebarOpen(false)}>
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="shopx-shopcard">
          <span className="shopx-shopcard__avatar">
            {shop.logoUrl || (shop as unknown as { logo_url?: string })?.logo_url || shop.imageUrl || (shop as unknown as { image_url?: string })?.image_url ? (
              <img src={shop.logoUrl || (shop as unknown as { logo_url?: string })?.logo_url || shop.imageUrl || (shop as unknown as { image_url?: string })?.image_url} alt="" />
            ) : (
              initials(shop.name)
            )}
          </span>
          <div>
            <strong>{shop.name}</strong>
            <span>{shop.locality}</span>
          </div>
          <i className={`shopx-dot shopx-dot--${isShopOnline ? "online" : "offline"}`} />
        </div>

        <nav className="shopx-nav" aria-label="Shop navigation">
          {NAV_GROUPS.map((group) => {
            const hasActiveItem = group.items.some(isNavItemActive);
            const expanded = hasActiveItem || !collapsedNavGroups.includes(group.id);
            return (
              <section className={`shopx-navgroup ${expanded ? "is-expanded" : ""}`} key={group.id}>
                <button
                  type="button"
                  className={`shopx-navgroup__toggle ${hasActiveItem ? "has-active" : ""}`}
                  aria-expanded={expanded}
                  onClick={() => toggleNavGroup(group.id)}
                >
                  <Icon name={group.icon} size={17} />
                  <span>{group.label}</span>
                  <Icon name="chevron" size={13} />
                </button>
                {expanded && (
                  <div className="shopx-navgroup__items">
                    {group.items.map((item) => {
                      const active = isNavItemActive(item);
                      const badge = item.badge ? navBadgeCounts[item.badge] : 0;
                      return (
                        <button
                          type="button"
                          key={`${item.route}-${item.label}`}
                          className={`shopx-nav__item shopx-nav__item--nested ${active ? "is-active" : ""}`}
                          aria-current={active ? "page" : undefined}
                          onClick={() => navigateToNavItem(item)}
                        >
                          <Icon name={item.icon} size={16} />
                          <span>{item.label}</span>
                          {badge > 0 && <b>{badge > 99 ? "99+" : badge}</b>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </nav>

        <div className="shopx-sidebar__bottom">
          <div className="shopx-statusbox">
            <span>Shop Status</span>
            <strong className={isShopOnline ? "is-online" : "is-offline"}>
              <i /> {isShopOnline ? "Online" : shop.temporarilyClosed ? "Temporarily closed" : "Offline"}
            </strong>
            <label className="shopx-switch">
              <input
                type="checkbox"
                checked={isShopOnline}
                onChange={(event) => void updateShopStatus(event.target.checked ? "open" : "closed")}
              />
              <span />
            </label>
          </div>
        </div>
      </aside>

      <div className="shopx-main">
        <header className="shopx-topbar">
          <button type="button" className="shopx-icon-btn shopx-menu-btn" onClick={() => setSidebarOpen(true)} aria-label="Open menu">
            <Icon name="menu" size={20} />
          </button>
          <div className="shopx-search">
            <Icon name="search" size={17} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search orders, customers or products"
              aria-label="Search orders, customers or products"
            />
            {search && (
              <button type="button" className="shopx-search__clear" onClick={() => setSearch("")} aria-label="Clear search">
                <Icon name="close" size={14} />
              </button>
            )}
            {search && (
              <div className="shopx-search__results">
                {searchResults.orders.length === 0 && searchResults.products.length === 0 && (
                  <p>No matches for “{search}”.</p>
                )}
                {searchResults.orders.map((order) => (
                  <button
                    type="button"
                    key={order.id}
                    onClick={() => {
                      openOrder(order);
                      setSearch("");
                    }}
                  >
                    <Icon name="orders" size={16} />
                    <span>
                      <strong>#{order.orderNumber.replace(/^HH-?/i, "")}</strong>
                      <small>{order.customerName}</small>
                    </span>
                  </button>
                ))}
                {searchResults.products.map((product) => (
                  <button
                    type="button"
                    key={product.id}
                    onClick={() => {
                      openView("products");
                      setSearch("");
                    }}
                  >
                    <Icon name="menu" size={16} />
                    <span>
                      <strong>{product.name}</strong>
                      <small>{formatINR(product.price)}</small>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="shopx-topbar__right">
            <button type="button" className="shopx-icon-btn" onClick={refresh} aria-label="Refresh data">
              <Icon name="refresh" size={18} />
            </button>

            <div style={{ position: "relative" }} ref={popoverRef}>
              <button
                type="button"
                className={`shopx-icon-btn shopx-bell ${notifPopoverOpen ? "is-active" : ""}`}
                onClick={() => setNotifPopoverOpen((prev) => !prev)}
                aria-label="Notifications"
                aria-expanded={notifPopoverOpen}
              >
                <Icon name="bell" size={18} />
                {unreadCount > 0 && <b>{unreadCount > 9 ? "9+" : unreadCount}</b>}
              </button>

              {notifPopoverOpen && (
                <div className="shopx-notif-popover" role="dialog" aria-label="Recent notifications">
                  <div className="shopx-notif-popover__head">
                    <strong>Notifications ({data.notifications.length})</strong>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        className="shopx-notif-popover__markall"
                        onClick={() => void markAllNotifications()}
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="shopx-notif-popover__list">
                    {data.notifications.length === 0 ? (
                      <div className="shopx-notif-popover__empty">No notifications yet</div>
                    ) : (
                      data.notifications.slice(0, 6).map((item) => (
                        <button
                          type="button"
                          key={item.id}
                          className={`shopx-notif-popover__item ${item.isRead ? "" : "is-unread"}`}
                          onClick={() => {
                            void markNotification(item);
                            setNotifPopoverOpen(false);
                            if (item.orderId) {
                              navigate(`/shop-owner/orders/${item.orderId}`);
                            } else {
                              navigate("/shop-owner/notifications");
                            }
                          }}
                        >
                          <span className="shopx-notif-popover__item-icon">
                            <Icon name={item.type.includes("order") ? "orders" : item.type.includes("payment") ? "wallet" : "bell"} size={16} />
                          </span>
                          <div className="shopx-notif-popover__item-text">
                            <strong>{item.title}</strong>
                            <p>{item.message}</p>
                            <small>{timeAgo(item.createdAt)}</small>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                  <div className="shopx-notif-popover__foot">
                    <button
                      type="button"
                      onClick={() => {
                        setNotifPopoverOpen(false);
                        navigate("/shop-owner/notifications");
                      }}
                    >
                      View all notifications &rarr;
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Demo Kitchen Store Switcher */}
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <select
                value={shop.id}
                onChange={(e) => {
                  setActiveDemoShop(e.target.value);
                  window.location.reload();
                }}
                title="Switch Active Store"
                style={{
                  padding: "6px 10px",
                  borderRadius: "8px",
                  border: "1px solid #10b981",
                  background: "#ecfdf5",
                  color: "#064e3b",
                  fontWeight: 700,
                  fontSize: "12px",
                  cursor: "pointer",
                }}
              >
                {DEMO_SHOPS.map((s) => (
                  <option key={s.id} value={s.id}>
                    🏪 {s.name} ({s.locality})
                  </option>
                ))}
              </select>
            </div>

            <button type="button" className="shopx-userbtn" onClick={() => navigate("/shop-owner/settings")}>
              <span>{initials(profile.fullName)}</span>
              <div>
                <strong>{profile.fullName}</strong>
                <small>Shop Owner</small>
              </div>
              <Icon name="chevron" size={14} />
            </button>

            <button
              type="button"
              className="shopx-icon-btn"
              onClick={async () => {
                await signOutPortal("shop");
                navigate("/shop-owner/login", { replace: true });
              }}
              title="Log out of Shop Owner Portal"
              aria-label="Logout"
              style={{ color: "#ef4444" }}
            >
              <Icon name="logout" size={18} />
            </button>
          </div>
        </header>

        <main className="shopx-content">
          {data.error && (
            <div className="shopx-alert shopx-alert--error shopx-alert--page">
              <Icon name="alert" size={17} />
              <span>{data.error}</span>
              <button type="button" onClick={refresh}>Retry</button>
            </div>
          )}

          {title && (
            <div className="shopx-pagehead">
              <div>
                <button type="button" className="shopx-back" onClick={goBack}>
                  <Icon name="chevron" size={15} /> Back
                </button>
                <h1>{title}</h1>
              </div>
              <div className="shopx-pagehead__right">
                <span className="shopx-sync"><i /> {data.refreshing ? "Syncing" : "Live data"}</span>
                <button type="button" className="shopx-icon-btn" onClick={refresh} aria-label="Refresh">
                  <Icon name="refresh" size={17} />
                </button>
              </div>
            </div>
          )}

          {screen === "dashboard" && navView === "overview" && (
            <DashboardScreen
              shop={shop}
              firstName={firstName}
              data={data}
              todayOrders={todayOrders}
              deliveredToday={deliveredToday}
              activeOrders={activeOrders}
              pendingOrders={pendingOrders}
              earningsToday={earningsToday}
              onOpenOrder={openOrder}
              onOpenOrders={openOrders}
              onOpenView={openView}
            />
          )}

          {screen === "dashboard" && navView === "products" && (
            <ProductsView data={data} shop={shop} notify={notify} />
          )}
          {screen === "dashboard" && navView === "categories" && (
            <CategoriesView data={data} shop={shop} notify={notify} />
          )}
          {screen === "dashboard" && navView === "inventory" && (
            <InventoryRecipesView data={data} shop={shop} products={data.products} />
          )}
          {screen === "dashboard" && navView === "offers" && (
            <CouponsOffersView shop={shop} products={data.products} data={data} notify={notify} initialTab={searchParams.get("tab") || undefined} />
          )}
          {screen === "dashboard" && navView === "subscriptions" && (
            <SubscriptionsView
              data={data}
              shop={shop}
              notify={notify}
              initialTab={searchParams.get("tab") || undefined}
              initialSubFilter={searchParams.get("filter") || undefined}
            />
          )}
          {screen === "dashboard" && navView === "delivery" && (
            <DeliveryManagementView shop={shop} orders={orders} view={searchParams.get("view") || "overview"} onOpenView={(view) => navigate(`/shop-owner/delivery?view=${view}`)} />
          )}
          {screen === "dashboard" && navView === "reviews" && (
            <ReviewsView data={data} shop={shop} notify={notify} />
          )}
          {screen === "dashboard" && navView === "customers" && (
            <CustomersView orders={orders} subscriptions={data.subscriptions} />
          )}
          {screen === "dashboard" && navView === "reports" && (
            <ReportsView orders={orders} products={data.products} shop={shop} notify={notify} />
          )}
          {screen === "dashboard" && navView === "settlements" && (
            <SettlementsView shop={shop} orders={orders} payoutAccount={data.payoutAccount} />
          )}
          {screen === "dashboard" && navView === "staff" && (
            <StaffView shop={shop} />
          )}
          {screen === "dashboard" && navView === "refunds" && (
            <RefundsView shop={shop} orders={orders} />
          )}
          {screen === "dashboard" && navView === "safety" && (
            <FoodSafetyView shop={shop} products={data.products} inventory={data.inventory} />
          )}
          {screen === "dashboard" && navView === "support" && (
            <SupportTicketsView shop={shop} />
          )}

          {screen === "order-status" && (
            <OrderStatusScreen
              orders={orders}
              query={search}
              initialFilter={searchParams.get("filter") || "all"}
              onFilterChange={(filter) => navigate(`/shop-owner/orders?filter=${filter}`, { replace: true })}
              onOpenOrder={openOrder}
              onQuickStatus={changeOrderStatus}
              busy={busy}
            />
          )}

          {screen === "order-details" && (
            <OrderDetailsScreen
              order={selectedOrder}
              shop={shop}
              busy={busy}
              onOpenOrders={openOrders}
              onStatus={changeOrderStatus}
              onClose={closeOrder}
              notify={notify}
            />
          )}

          {screen === "analytics" && (
            <SalesAnalyticsScreen orders={orders} products={data.products} onOpenOrder={openOrder} />
          )}

          {screen === "earnings" && (
            <EarningsScreen
              shop={shop}
              orders={orders}
              payouts={data.payouts}
              today={earningsToday}
              week={weekEarnings}
              month={monthEarnings}
              commission={commissionMonth}
              notify={notify}
            />
          )}

          {screen === "profile" && (
            <ProfileSettingsScreen
              shop={shop}
              profile={profile}
              data={data}
              notify={notify}
            />
          )}

          {screen === "notifications" && (
            <NotificationsScreen
              notifications={data.notifications}
              onRead={markNotification}
              onReadAll={markAllNotifications}
              onOpenOrder={(orderId) => {
                const order = orders.find((entry) => entry.id === orderId);
                if (order) openOrder(order);
              }}
            />
          )}

          {screen === "onboarding" && (
            <ShopOnboarding
              ownerId={profile.id}
              data={data}
              onBack={() => navigate("/shop-owner/dashboard")}
            />
          )}
        </main>
      </div>

      <nav className="shopx-bottomnav" aria-label="Quick navigation">
        <button type="button" className={primaryRoute === "dashboard" || primaryRoute === "" ? "is-active" : ""} onClick={() => navigate("/shop-owner/dashboard")}>
          <Icon name="dashboard" size={20} /><span>Home</span>
        </button>
        <button type="button" className={primaryRoute === "orders" ? "is-active" : ""} onClick={() => navigate("/shop-owner/orders")}>
          <Icon name="orders" size={20} /><span>Orders</span>
          {pendingOrders.length > 0 && <b>{pendingOrders.length}</b>}
        </button>
        <button type="button" className={primaryRoute === "products" ? "is-active" : ""} onClick={() => navigate("/shop-owner/products")}>
          <Icon name="menu" size={20} /><span>Menu</span>
        </button>
        <button type="button" className={primaryRoute === "subscriptions" ? "is-active" : ""} onClick={() => navigate("/shop-owner/subscriptions")}>
          <Icon name="document" size={20} /><span>Subscriptions</span>
          {data.subscriptions.filter((sub) => sub.status === "active").length > 0 && <b>{data.subscriptions.filter((sub) => sub.status === "active").length}</b>}
        </button>
        <button type="button" className={primaryRoute === "settings" || primaryRoute === "profile" ? "is-active" : ""} onClick={() => navigate("/shop-owner/settings")}>
          <Icon name="profile" size={20} /><span>Profile</span>
        </button>
      </nav>
    </div>
  );
}

type DeliveryAssignmentRow = {
  id: string;
  order_id: string;
  delivery_boy_id: string | null;
  status: string;
  assigned_at: string | null;
  accepted_at: string | null;
  reached_pickup_at: string | null;
  picked_up_at: string | null;
  delivered_at: string | null;
  failure_reason: string | null;
  delivery_otp: string | null;
  orders?: {
    order_number: string;
    customer_name: string;
    customer_phone: string;
    total_amount: number | string;
    delivery_address: string | null;
    order_status: string;
    created_at: string;
  } | null;
};

const DELIVERY_STATUS_LABELS: Record<string, string> = {
  assigned: "Assigned",
  accepted: "Accepted",
  reached_pickup: "Reached pickup",
  picked_up: "Picked up",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  failed: "Failed",
};

function DeliveryManagementView({
  shop,
  orders,
  view,
  onOpenView,
}: {
  shop: PortalShop;
  orders: PortalOrder[];
  view: string;
  onOpenView: (view: string) => void;
}) {
  const [assignments, setAssignments] = useState<DeliveryAssignmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      const { data, error: loadError } = await supabase
        .from("delivery_assignments")
        .select("id,order_id,delivery_boy_id,status,assigned_at,accepted_at,reached_pickup_at,picked_up_at,delivered_at,failure_reason,delivery_otp,orders(order_number,customer_name,customer_phone,total_amount,delivery_address,order_status,created_at)")
        .eq("shop_id", shop.id)
        .order("assigned_at", { ascending: false })
        .limit(200);
      if (!active) return;
      if (loadError) {
        setError(loadError.message);
        setAssignments([]);
      } else {
        setError("");
        setAssignments((data || []) as unknown as DeliveryAssignmentRow[]);
      }
      setLoading(false);
    };
    void load();
    const channel = supabase
      .channel(`shop-delivery-${shop.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "delivery_assignments", filter: `shop_id=eq.${shop.id}` }, () => void load())
      .subscribe();
    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [shop.id]);

  const selected = useMemo(
    () => assignments.find((assignment) => assignment.id === selectedId) || assignments[0] || null,
    [assignments, selectedId]
  );
  const statusCount = (status: string) => assignments.filter((assignment) => assignment.status === status).length;
  const activeCount = assignments.filter((assignment) => !["delivered", "failed"].includes(assignment.status)).length;

  const orderFor = (assignment: DeliveryAssignmentRow) =>
    assignment.orders || orders.find((order) => order.id === assignment.order_id) || null;

  const renderRows = (rows: DeliveryAssignmentRow[]) => (
    <div className="shopx-table-wrap">
      <table className="shopx-table">
        <thead><tr><th>Order</th><th>Customer</th><th>Rider</th><th>Status</th><th>Assigned</th><th /></tr></thead>
        <tbody>
          {rows.map((assignment) => {
            const order = orderFor(assignment);
            const orderNumber = assignment.orders?.order_number || (order && "orderNumber" in order ? order.orderNumber : assignment.order_id.slice(0, 8));
            const customerName = assignment.orders?.customer_name || (order && "customerName" in order ? order.customerName : "Customer");
            return (
              <tr key={assignment.id}>
                <td><strong>#{String(orderNumber).replace(/^HH-?/i, "")}</strong><small>{formatINR(Number(assignment.orders?.total_amount || (order && "totalAmount" in order ? order.totalAmount : 0)))}</small></td>
                <td><strong>{customerName}</strong><small>{assignment.orders?.customer_phone || ""}</small></td>
                <td>{assignment.delivery_boy_id ? assignment.delivery_boy_id.slice(0, 8) : "Unassigned"}</td>
                <td><span className={`shopx-pill shopx-pill--${assignment.status === "delivered" ? "green" : assignment.status === "failed" ? "red" : "blue"}`}>{DELIVERY_STATUS_LABELS[assignment.status] || assignment.status}</span></td>
                <td><small>{formatDate(assignment.assigned_at || undefined)} · {formatTime(assignment.assigned_at || undefined)}</small></td>
                <td><button type="button" className="shopx-minibtn" onClick={() => { setSelectedId(assignment.id); onOpenView("tracking"); }}>Track</button></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <div>
      <div className="shopx-card__head">
        <div><h2>Delivery Management</h2><p>Live assignment and pickup tracking for this kitchen.</p></div>
      </div>
      <div className="shopx-tabs">
        <button type="button" className={view === "overview" ? "is-active" : ""} onClick={() => onOpenView("overview")}>Overview</button>
        <button type="button" className={view === "assignments" ? "is-active" : ""} onClick={() => onOpenView("assignments")}>Assignments</button>
        <button type="button" className={view === "tracking" ? "is-active" : ""} onClick={() => onOpenView("tracking")}>Tracking</button>
      </div>
      {error && <div className="shopx-alert shopx-alert--error">{error}</div>}
      {loading ? (
        <div className="shopx-card"><EmptyState icon="delivery" title="Loading deliveries" text="Syncing live delivery assignments." /></div>
      ) : assignments.length === 0 ? (
        <div className="shopx-card"><EmptyState icon="delivery" title="No delivery assignments yet" text="Assignments created by the delivery team will appear here with live pickup and delivery progress." /></div>
      ) : view === "assignments" ? (
        <div className="shopx-card">{renderRows(assignments)}</div>
      ) : view === "tracking" && selected ? (
        <div className="shopx-trackgrid">
          <div className="shopx-card">
            <div className="shopx-card__head"><div><h2>Pickup & Delivery Tracking</h2><p>{DELIVERY_STATUS_LABELS[selected.status] || selected.status}</p></div></div>
            <div className="shopx-delivery__picker">
              {assignments.slice(0, 12).map((assignment) => (
                <button
                  type="button"
                  key={assignment.id}
                  className={selected.id === assignment.id ? "is-active" : ""}
                  onClick={() => setSelectedId(assignment.id)}
                >
                  #{String(assignment.orders?.order_number || assignment.order_id).replace(/^HH-?/i, "")}
                </button>
              ))}
            </div>
            <div className="shopx-timeline">
              {[
                { label: "Assigned to rider", value: selected.assigned_at },
                { label: "Accepted by rider", value: selected.accepted_at },
                { label: "Reached pickup", value: selected.reached_pickup_at },
                { label: "Picked up", value: selected.picked_up_at },
                { label: "Delivered", value: selected.delivered_at },
              ].map((step) => (
                <div className={step.value ? "is-done" : ""} key={step.label}>
                  <span>{step.value ? <Icon name="check" size={12} /> : null}</span>
                  <div><strong>{step.label}</strong><small>{step.value ? `${formatDate(step.value)} · ${formatTime(step.value)}` : "Pending"}</small></div>
                </div>
              ))}
            </div>
            {selected.failure_reason && <div className="shopx-note"><strong>Delivery issue</strong><p>{selected.failure_reason}</p></div>}
            {selected.delivery_otp && <div className="shopx-note"><strong>Delivery OTP</strong><p>{selected.delivery_otp}</p></div>}
          </div>
          <div className="shopx-card">
            <div className="shopx-card__head"><div><h2>Assignment Details</h2><p>Order and rider information</p></div></div>
            {(() => {
              const order = orderFor(selected);
              return (
                <div className="shopx-detailstack">
                  <div><span>Order</span><strong>#{String(selected.orders?.order_number || (order && "orderNumber" in order ? order.orderNumber : selected.order_id)).replace(/^HH-?/i, "")}</strong></div>
                  <div><span>Customer</span><strong>{selected.orders?.customer_name || (order && "customerName" in order ? order.customerName : "—")}</strong></div>
                  <div><span>Phone</span><strong>{selected.orders?.customer_phone || (order && "customerPhone" in order ? order.customerPhone : "—")}</strong></div>
                  <div><span>Rider ID</span><strong>{selected.delivery_boy_id ? selected.delivery_boy_id.slice(0, 8) : "Unassigned"}</strong></div>
                  <div><span>Status</span><strong>{DELIVERY_STATUS_LABELS[selected.status] || selected.status}</strong></div>
                  <div><span>Address</span><strong>{selected.orders?.delivery_address || (order && "pickupNotes" in order ? order.pickupNotes : "—") || "—"}</strong></div>
                </div>
              );
            })()}
          </div>
        </div>
      ) : (
        <div className="shopx-deliverygrid">
          <div className="shopx-kpis">
            <article className="shopx-kpi shopx-kpi--blue"><span className="shopx-kpi__icon"><Icon name="delivery" size={21} /></span><div><span>Active deliveries</span><strong>{activeCount}</strong><small>Not completed or failed</small></div></article>
            <article className="shopx-kpi shopx-kpi--green"><span className="shopx-kpi__icon"><Icon name="check" size={21} /></span><div><span>Delivered</span><strong>{statusCount("delivered")}</strong><small>Completed by riders</small></div></article>
            <article className="shopx-kpi shopx-kpi--amber"><span className="shopx-kpi__icon"><Icon name="clock" size={21} /></span><div><span>At pickup</span><strong>{statusCount("reached_pickup")}</strong><small>Rider reached kitchen</small></div></article>
            <article className="shopx-kpi shopx-kpi--red"><span className="shopx-kpi__icon"><Icon name="alert" size={21} /></span><div><span>Failed</span><strong>{statusCount("failed")}</strong><small>Needs attention</small></div></article>
          </div>
          <div className="shopx-card">
            <div className="shopx-card__head"><div><h2>Latest assignments</h2><p>Open tracking from any row.</p></div></div>
            {renderRows(assignments.slice(0, 8))}
          </div>
        </div>
      )}
    </div>
  );
}

function DashboardScreen({
  shop,
  firstName,
  data,
  todayOrders,
  deliveredToday,
  activeOrders,
  pendingOrders,
  earningsToday,
  onOpenOrder,
  onOpenOrders,
  onOpenView,
}: {
  shop: PortalShop;
  firstName: string;
  data: ShopOwnerData;
  todayOrders: PortalOrder[];
  deliveredToday: PortalOrder[];
  activeOrders: PortalOrder[];
  pendingOrders: PortalOrder[];
  earningsToday: number;
  onOpenOrder: (order: PortalOrder) => void;
  onOpenOrders: () => void;
  onOpenView: (view: NavView | "orders" | "analytics" | "settings") => void;
}) {
  const announcementAudiences = shop.status === "approved" ? APPROVED_SHOP_ANNOUNCEMENT_AUDIENCES : SHOP_ANNOUNCEMENT_AUDIENCES;
  const recentOrders = [...data.orders].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 5);
  const preparing = data.orders.filter((order) => order.orderStatus === "preparing").length;
  const ready = data.orders.filter((order) => order.orderStatus === "ready_for_pickup").length;
  const lowStock = data.inventory.filter((item) => item.currentStock <= item.reorderLevel);
  const customerMetrics = useMemo(() => getCustomerMetrics(data.orders), [data.orders]);
  const activeSubscribers = data.subscriptions.filter((sub) => sub.status === "active").length;
  const subscriptionRevenue = data.subscriptionPayments
    .filter((payment) => payment.status === "paid")
    .reduce((sum, payment) => sum + payment.amount, 0);
  const todayKey = new Date().toISOString().slice(0, 10);
  const subscriptionDeliveriesToday = data.subscriptionDeliveries.filter(
    (delivery) => delivery.scheduledDate === todayKey && !["cancelled", "skipped"].includes(delivery.status)
  ).length;
  const rating = data.reviews.length
    ? Number((data.reviews.reduce((sum, review) => sum + review.rating, 0) / data.reviews.length).toFixed(1))
    : (shop.rating ?? 0);
  const topItems = useMemo(() => {
    const map = new Map<string, { name: string; quantity: number; revenue: number; image?: string }>();
    data.orders.forEach((order) => {
      order.items?.forEach((item) => {
        const product = data.products.find((entry) => entry.id === item.productId);
        const entry = map.get(item.productName) || { name: item.productName, quantity: 0, revenue: 0, image: product?.imageUrl };
        entry.quantity += item.quantity;
        entry.revenue += item.subtotal;
        map.set(item.productName, entry);
      });
    });
    return Array.from(map.values()).sort((a, b) => b.quantity - a.quantity).slice(0, 4);
  }, [data.orders, data.products]);

  return (
    <div className="shopx-dashboard">
      <div className="shopx-dashboard__head">
        <div>
          <span className="shopx-eyebrow">Dashboard</span>
          <h1>Good morning, {firstName}!</h1>
          <p>Here’s what’s happening with {shop.name} today.</p>
        </div>
        <div className="shopx-dashboard__date">
          <Icon name="clock" size={16} />
          {new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}
          <span className="shopx-pill shopx-pill--amber">
            <Icon name="star" size={12} /> {rating > 0 ? rating.toFixed(1) : "New"}
            {data.reviews.length > 0 ? ` · ${data.reviews.length}` : ""}
          </span>
          <span className="shopx-sync"><i /> Live</span>
        </div>
      </div>

      <PlatformAnnouncementBanner audiences={announcementAudiences} compact />

      {shop.status === "pending" && (
        <div style={{ background: "#fef3c7", border: "1px solid #fde68a", borderRadius: 12, padding: "1rem 1.25rem", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap" }}>
          <div>
            <strong style={{ color: "#92400e", display: "block", fontSize: "0.95rem" }}>⏳ Registration Status: Pending Verification</strong>
            <p style={{ margin: "0.2rem 0 0", color: "#b45309", fontSize: "0.85rem" }}>
              Your kitchen details and submitted verification documents (FSSAI / GST / Trade License) are under review by the HealthyHub Admin team. Your shop will automatically activate for customer orders upon approval.
            </p>
          </div>
          <button type="button" className="so-btn so-btn--ghost" style={{ whiteSpace: "nowrap" }} onClick={() => onOpenView("settings")}>
            View Documents
          </button>
        </div>
      )}

      {shop.status === "rejected" && (
        <div style={{ background: "#fee2e2", border: "1px solid #fecaca", borderRadius: 12, padding: "1rem 1.25rem", display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap" }}>
          <div>
            <strong style={{ color: "#991b1b", display: "block", fontSize: "0.95rem" }}>❌ Verification Rejected</strong>
            <p style={{ margin: "0.2rem 0 0", color: "#b91c1c", fontSize: "0.85rem" }}>
              Rejection reason: {shop.rejectionReason || "Please verify that your FSSAI/GST details match your registration."}
            </p>
          </div>
          <button type="button" className="so-btn so-btn--primary" style={{ whiteSpace: "nowrap" }} onClick={() => onOpenView("settings")}>
            Re-upload Documents
          </button>
        </div>
      )}

      <section className="shopx-kpis">
        <KpiCard icon="orders" label="Today’s Orders" value={String(todayOrders.length)} hint={`${activeOrders.length} active now`} tone="green" />
        <KpiCard icon="check" label="Ready for Pickup" value={String(ready)} hint={`${preparing} preparing`} tone="blue" />
        <KpiCard icon="check" label="Completed Today" value={String(deliveredToday.length)} hint={`${pendingOrders.length} awaiting action`} tone="violet" />
        <KpiCard icon="earnings" label="Today’s Earnings" value={formatINR(earningsToday)} hint="Net of commission" tone="amber" />
      </section>

      <section className="shopx-kpis shopx-kpis--small">
        <KpiCard icon="profile" label="Total Ordering Customers" value={String(customerMetrics.totalOrderingCustomers)} hint={`${customerMetrics.completedCustomers} completed order customers`} tone="green" />
        <KpiCard icon="document" label="Active Subscribers" value={String(activeSubscribers)} hint={`${subscriptionDeliveriesToday} deliveries today`} tone="blue" />
        <KpiCard icon="wallet" label="Subscription Revenue" value={formatINR(subscriptionRevenue)} hint="Paid so far" tone="violet" />
        <KpiCard icon="refresh" label="Repeat Customers" value={String(Array.from(new Set(data.orders.map((o) => o.customerPhone || o.customerName).filter(Boolean))).filter((phone) => data.orders.filter((o) => (o.customerPhone || o.customerName) === phone).length > 1).length)} hint="2+ orders placed" tone="amber" />
      </section>

      <section className="shopx-statusrow">
        <button type="button" className="shopx-statusmini" onClick={onOpenOrders}>
          <span className="shopx-statusmini__dot shopx-statusmini--amber" />
          <div><strong>{pendingOrders.length}</strong><span>New Orders</span></div>
          <Icon name="chevron" size={14} />
        </button>
        <button type="button" className="shopx-statusmini" onClick={onOpenOrders}>
          <span className="shopx-statusmini__dot shopx-statusmini--violet" />
          <div><strong>{preparing}</strong><span>Preparing</span></div>
          <Icon name="chevron" size={14} />
        </button>
        <button type="button" className="shopx-statusmini" onClick={onOpenOrders}>
          <span className="shopx-statusmini__dot shopx-statusmini--teal" />
          <div><strong>{ready}</strong><span>Ready for Pickup</span></div>
          <Icon name="chevron" size={14} />
        </button>
      </section>

      <div className="shopx-grid shopx-grid--dashboard">
        <section className="shopx-card shopx-recent">
          <div className="shopx-card__head">
            <div><h2>Recent Orders</h2><p>Latest orders from your customers</p></div>
            <button type="button" className="shopx-linkbtn" onClick={onOpenOrders}>View all <Icon name="chevron" size={13} /></button>
          </div>
          {recentOrders.length === 0 ? (
            <EmptyState icon="orders" title="No orders yet" text="New orders will appear here as soon as customers start ordering." />
          ) : (
            <div className="shopx-table-wrap">
              <table className="shopx-table">
                <thead><tr><th>Order</th><th>Customer</th><th>Amount</th><th>Status</th><th /></tr></thead>
                <tbody>
                  {recentOrders.map((order) => (
                    <tr key={order.id}>
                      <td><button type="button" className="shopx-orderlink" onClick={() => onOpenOrder(order)}>#{order.orderNumber.replace(/^HH-?/i, "")}</button><small>{formatTime(order.createdAt)}</small></td>
                      <td><strong>{order.customerName}</strong><small>{order.items?.length || 0} items</small></td>
                      <td><strong>{formatINR(order.totalAmount)}</strong><small>{order.paymentMethod.toUpperCase()}</small></td>
                      <td><StatusPill status={order.orderStatus} /></td>
                      <td>
                        <button type="button" className="shopx-rowarrow" onClick={() => onOpenOrder(order)}><Icon name="chevron" size={15} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="shopx-sidecol">
          <section className="shopx-promo">
            <div>
              <span className="shopx-promo__eyebrow">Subscriptions</span>
              <h3>Grow repeat orders</h3>
              <p>Create recurring meal plans your customers can rely on.</p>
              <button type="button" className="shopx-btn shopx-btn--white" onClick={() => onOpenView("subscriptions")}>
                Manage Subscriptions <Icon name="chevron" size={14} />
              </button>
            </div>
            <img src="/images/promo-build-bowl.jpg" alt="Healthy bowl" />
          </section>

          <section className="shopx-card shopx-quick">
            <div className="shopx-card__head"><div><h2>Quick Actions</h2></div></div>
            <div className="shopx-quick__grid">
              <button type="button" onClick={onOpenOrders}><span><Icon name="orders" size={19} /></span><strong>View Orders</strong><small>Manage queue</small></button>
              <button type="button" onClick={() => onOpenView("products")}><span><Icon name="menu" size={19} /></span><strong>Products</strong><small>Update menu</small></button>
              <button type="button" onClick={() => onOpenView("analytics")}><span><Icon name="analytics" size={19} /></span><strong>Analytics</strong><small>Track sales</small></button>
              <button type="button" onClick={() => onOpenView("offers")}><span><Icon name="megaphone" size={19} /></span><strong>Offers</strong><small>Create deals</small></button>
              <button type="button" onClick={() => onOpenView("subscriptions")}><span><Icon name="document" size={19} /></span><strong>Subscriptions</strong><small>Recurring plans</small></button>
            </div>
          </section>
        </aside>
      </div>

      <div className="shopx-grid shopx-grid--three">
        <section className="shopx-card">
          <div className="shopx-card__head"><div><h2>Top Selling Items</h2><p>Most ordered dishes</p></div><button type="button" className="shopx-linkbtn" onClick={() => onOpenView("products")}>Menu</button></div>
          {topItems.length === 0 ? (
            <EmptyState icon="menu" title="No sales data yet" text="Your best performers will appear here after a few orders." compact />
          ) : (
            <div className="shopx-topitems">
              {topItems.map((item, index) => (
                <div key={item.name} className="shopx-topitem">
                  <span className="shopx-topitem__rank">{index + 1}</span>
                  {item.image ? <img src={item.image} alt="" /> : <span className="shopx-topitem__fallback"><Icon name="menu" size={16} /></span>}
                  <div><strong>{item.name}</strong><small>{item.quantity} sold</small></div>
                  <b>{formatINR(item.revenue)}</b>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="shopx-card">
          <div className="shopx-card__head"><div><h2>Inventory Alerts</h2><p>Items running low</p></div><button type="button" className="shopx-linkbtn" onClick={() => onOpenView("inventory")}>Restock</button></div>
          {lowStock.length === 0 ? (
            <div className="shopx-stockok"><span><Icon name="check" size={18} /></span><div><strong>Stock looks healthy</strong><small>No ingredients below reorder level.</small></div></div>
          ) : (
            <div className="shopx-stocklist">
              {lowStock.slice(0, 4).map((item) => (
                <div key={item.id}><div><strong>{item.ingredientName}</strong><small>{item.currentStock} {item.unit} left</small></div><span>{item.reorderLevel} {item.unit} min</span></div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function KpiCard({ icon, label, value, hint, tone }: { icon: IconName; label: string; value: string; hint: string; tone: string }) {
  return (
    <article className={`shopx-kpi shopx-kpi--${tone}`}>
      <span className="shopx-kpi__icon"><Icon name={icon} size={21} /></span>
      <div><span>{label}</span><strong>{value}</strong><small>{hint}</small></div>
    </article>
  );
}

function StatusPill({ status }: { status: OrderStatus }) {
  return <span className={`shopx-pill shopx-pill--${statusTone(status)}`}>{ORDER_STATUS_LABELS[status]}</span>;
}

function EmptyState({ icon, title, text, compact = false }: { icon: IconName; title: string; text: string; compact?: boolean }) {
  return (
    <div className={`shopx-empty ${compact ? "shopx-empty--compact" : ""}`}>
      <span><Icon name={icon} size={compact ? 20 : 26} /></span>
      <div><strong>{title}</strong><p>{text}</p></div>
    </div>
  );
}

function CustomersView({ orders, subscriptions }: { orders: PortalOrder[]; subscriptions: ShopOwnerData["subscriptions"] }) {
  const [range, setRange] = useState<"30" | "90" | "365" | "all">("30");
  const customerMetrics = useMemo(() => getCustomerMetrics(orders), [orders]);
  const rangeStart = useMemo(() => {
    if (range === "all") return 0;
    const start = startOfToday();
    start.setDate(start.getDate() - Number(range));
    return start.getTime();
  }, [range]);

  const customers = useMemo(() => {
    const allByPhone = new Map<string, { firstOrderAt: number }>();
    orders.forEach((order) => {
      const key = (order.customerPhone || order.customerName || "Customer").trim();
      const existing = allByPhone.get(key);
      const when = new Date(order.createdAt).getTime();
      if (!existing || when < existing.firstOrderAt) allByPhone.set(key, { firstOrderAt: when });
    });

    const map = new Map<string, {
      name: string;
      phone: string;
      orders: number;
      completedOrders: number;
      spend: number;
      lastOrderAt: string;
      isNew: boolean;
      planName?: string;
      subscriptionStatus?: string;
    }>();

    orders.forEach((order) => {
      const when = new Date(order.createdAt).getTime();
      if (range !== "all" && when < rangeStart) return;
      const key = (order.customerPhone || order.customerName || "Customer").trim();
      const first = allByPhone.get(key)?.firstOrderAt ?? when;
      const existing = map.get(key);
      const entry = existing || {
        name: order.customerName,
        phone: order.customerPhone,
        orders: 0,
        completedOrders: 0,
        spend: 0,
        lastOrderAt: order.createdAt,
        isNew: range === "all" ? true : first >= rangeStart,
        planName: undefined as string | undefined,
        subscriptionStatus: undefined as string | undefined,
      };
      entry.orders += 1;
      if (isCompletedOrder(order.orderStatus)) {
        entry.completedOrders += 1;
        entry.spend += order.totalAmount;
      }
      const existingTs = new Date(entry.lastOrderAt).getTime();
      if (when > existingTs) {
        entry.lastOrderAt = order.createdAt;
        entry.name = order.customerName;
      }
      if (range !== "all" && first < rangeStart) entry.isNew = false;
      map.set(key, entry);
    });

    subscriptions.forEach((sub) => {
      const entry = map.get(sub.customerPhone.trim());
      if (!entry) return;
      if (["active", "paused"].includes(sub.status)) {
        entry.planName = sub.planName;
        entry.subscriptionStatus = sub.status;
      }
    });

    return Array.from(map.values()).sort((a, b) => new Date(b.lastOrderAt).getTime() - new Date(a.lastOrderAt).getTime());
  }, [orders, range, rangeStart, subscriptions]);

  const newCustomers = customers.filter((customer) => customer.isNew).length;
  const repeatCustomers = customers.filter((customer) => customer.orders > 1).length;
  const activeSubscribers = subscriptions.filter((sub) => sub.status === "active").length;

  return (
    <div>
      <div className="shopx-sectionhead">
        <div><span className="shopx-eyebrow">Directory</span><h1>Shop Customers</h1><p>Customer accounts, ordering records and linked subscriptions.</p></div>
        <select value={range} onChange={(event) => setRange(event.target.value as typeof range)}>
          <option value="30">Last 30 days</option>
          <option value="90">Last 90 days</option>
          <option value="365">Last 12 months</option>
          <option value="all">All time</option>
        </select>
      </div>
      <div className="shopx-kpis shopx-kpis--small">
        <KpiCard icon="profile" label="Total Ordering Customers" value={String(customerMetrics.totalOrderingCustomers)} hint={`${customerMetrics.completedCustomers} completed order customers`} tone="green" />
        <KpiCard icon="plus" label="New Customers" value={String(newCustomers)} hint="First order in period" tone="blue" />
        <KpiCard icon="refresh" label="Repeat Customers" value={String(repeatCustomers)} hint="2+ completed orders" tone="violet" />
        <KpiCard icon="document" label="Active Subscribers" value={String(activeSubscribers)} hint="Recurring meal plans" tone="amber" />
      </div>
      {customers.length === 0 ? (
        <div className="shopx-card"><EmptyState icon="profile" title="No customers in this period" text="Customers appear after their first completed order from your shop." /></div>
      ) : (
        <div className="shopx-card">
          <div className="shopx-table-wrap">
            <table className="shopx-table">
              <thead><tr><th>Customer</th><th>Contact</th><th>Completed orders</th><th>Total spent</th><th>Last completed</th><th>Segment</th><th>Subscription</th></tr></thead>
              <tbody>{customers.map((customer) => (
                <tr key={customer.phone || customer.name}>
                  <td><strong>{customer.name}</strong><small>{customer.phone}</small></td>
                  <td><a href={`tel:${customer.phone}`}>{customer.phone}</a></td>
                  <td>{customer.orders}</td>
                  <td><strong>{formatINR(customer.spend)}</strong></td>
                  <td>{formatDate(customer.lastOrderAt)}<small>{formatTime(customer.lastOrderAt)}</small></td>
                  <td>
                    <span className={`shopx-pill shopx-pill--${customer.isNew ? "green" : customer.orders > 1 ? "blue" : "grey"}`}>
                      {customer.isNew ? "New" : customer.orders > 1 ? "Repeat" : "One-time"}
                    </span>
                  </td>
                  <td>
                    {customer.planName ? (
                      <span className={`shopx-pill shopx-pill--${customer.subscriptionStatus === "active" ? "green" : "amber"}`}>{customer.planName}</span>
                    ) : (
                      <span className="shopx-muted">None</span>
                    )}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
          <p className="shopx-tablefoot">{customers.length} unique customers · {newCustomers} new · {repeatCustomers} repeat · {formatINR(customers.reduce((sum, customer) => sum + customer.spend, 0))} completed-order spend.</p>
        </div>
      )}
    </div>
  );
}

function OrderStatusScreen({
  orders,
  query,
  initialFilter,
  onFilterChange,
  onOpenOrder,
  onQuickStatus,
  busy,
}: {
  orders: PortalOrder[];
  query: string;
  initialFilter: string;
  onFilterChange: (filter: string) => void;
  onOpenOrder: (order: PortalOrder) => void;
  onQuickStatus: (order: PortalOrder, status: OrderStatus) => Promise<boolean>;
  busy: boolean;
}) {
  const [filter, setFilter] = useState(initialFilter);
  useEffect(() => setFilter(initialFilter), [initialFilter]);
  const options: { id: string; label: string }[] = [
    { id: "all", label: "All Orders" },
    { id: "new", label: "New Orders" },
    { id: "preparing", label: "Preparing" },
    { id: "ready_for_pickup", label: "Ready for Pickup" },
    { id: "completed", label: "Completed" },
    { id: "cancelled", label: "Cancelled" },
  ];

  const visible = orders.filter((order) => {
    const q = query.trim().toLowerCase();
    const matchesQuery =
      !q ||
      order.orderNumber.toLowerCase().includes(q) ||
      order.customerName.toLowerCase().includes(q) ||
      order.customerPhone.includes(q);
    if (!matchesQuery) return false;
    if (filter === "all") return true;
    if (filter === "new") return order.orderStatus === "placed" || order.orderStatus === "accepted";
    if (filter === "preparing") return order.orderStatus === "preparing";
    if (filter === "ready_for_pickup") return order.orderStatus === "ready_for_pickup";
    if (filter === "completed") return isCompletedOrder(order.orderStatus);
    if (filter === "cancelled") return isCancelledOrder(order.orderStatus);
    return order.orderStatus === filter;
  });

  return (
    <div>
      <div className="shopx-tabs">
        {options.map((opt) => {
          const count =
            opt.id === "all"
              ? orders.length
              : opt.id === "new"
              ? orders.filter((o) => o.orderStatus === "placed" || o.orderStatus === "accepted").length
              : opt.id === "preparing"
              ? orders.filter((o) => o.orderStatus === "preparing").length
              : opt.id === "ready_for_pickup"
              ? orders.filter((o) => o.orderStatus === "ready_for_pickup").length
              : opt.id === "completed"
              ? orders.filter((o) => isCompletedOrder(o.orderStatus)).length
              : opt.id === "cancelled"
              ? orders.filter((o) => isCancelledOrder(o.orderStatus)).length
              : orders.filter((o) => o.orderStatus === opt.id).length;
          return (
            <button
              type="button"
              key={opt.id}
              className={filter === opt.id ? "is-active" : ""}
              onClick={() => {
                setFilter(opt.id);
                onFilterChange(opt.id);
              }}
            >
              {opt.label}
              <span>{count}</span>
            </button>
          );
        })}
      </div>
      {visible.length === 0 ? (
        <div className="shopx-card"><EmptyState icon="orders" title="No orders in this view" text="Orders will appear here as customers place them." /></div>
      ) : (
        <div className="shopx-orderlist">
          {visible.map((order) => (
            <article className="shopx-ordercard" key={order.id}>
              <button type="button" className="shopx-ordercard__main" onClick={() => onOpenOrder(order)}>
                <span className="shopx-ordercard__icon"><Icon name="orders" size={20} /></span>
                <div className="shopx-ordercard__id"><strong>#{order.orderNumber.replace(/^HH-?/i, "")}</strong><small>{formatTime(order.createdAt)} · {timeAgo(order.createdAt)}</small></div>
                <div><strong>{order.customerName}</strong><small>{order.items?.length || 0} items</small></div>
                <div><strong>{formatINR(order.totalAmount)}</strong><small>{order.paymentMethod.toUpperCase()}</small></div>
                <StatusPill status={order.orderStatus} />
              </button>
              <div className="shopx-ordercard__actions" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                {(order.orderStatus === "placed" || order.orderStatus === "accepted") && (
                  <button
                    type="button"
                    className="shopx-btn"
                    style={{ background: "#059669", color: "#ffffff", fontWeight: 700, padding: "8px 16px", borderRadius: "8px", border: "none", fontSize: "13px", cursor: "pointer", whiteSpace: "nowrap" }}
                    disabled={busy}
                    onClick={() => void onQuickStatus(order, "preparing")}
                  >
                    Accept &amp; Pack
                  </button>
                )}
                {order.orderStatus === "preparing" && (
                  <button
                    type="button"
                    className="shopx-btn"
                    style={{ background: "#10b981", color: "#ffffff", fontWeight: 700, padding: "8px 16px", borderRadius: "8px", border: "none", fontSize: "13px", cursor: "pointer", whiteSpace: "nowrap" }}
                    disabled={busy}
                    onClick={() => void onQuickStatus(order, "ready_for_pickup")}
                  >
                    Handover to Rider
                  </button>
                )}
                {order.orderStatus === "ready_for_pickup" && (
                  <span className="shopx-pill shopx-pill--teal" style={{ fontWeight: 600 }}>
                    Ready for Pickup
                  </span>
                )}
                {isCompletedOrder(order.orderStatus) && (
                  <span className="shopx-pill shopx-pill--green" style={{ fontWeight: 600 }}>
                    ✓ Delivered
                  </span>
                )}
                <button type="button" className="shopx-rowarrow" onClick={() => onOpenOrder(order)}><Icon name="chevron" size={15} /></button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

function OrderDetailsScreen({
  order,
  shop,
  busy,
  onOpenOrders,
  onStatus,
  onClose,
  notify,
}: {
  order: PortalOrder | null;
  shop: PortalShop;
  busy: boolean;
  onOpenOrders: () => void;
  onStatus: (order: PortalOrder, status: OrderStatus) => Promise<boolean>;
  onClose: (order: PortalOrder, status: "rejected" | "cancelled", reason: string) => Promise<boolean>;
  notify: (message: string, tone?: "success" | "info" | "warning" | "error") => void;
}) {
  const [closeMode, setCloseMode] = useState<"rejected" | "cancelled" | null>(null);
  const [closeReason, setCloseReason] = useState("");
  if (!order) {
    return <div className="shopx-card"><EmptyState icon="orders" title="Select an order" text="Choose an order from your queue to see its details." /><button type="button" className="shopx-btn shopx-btn--primary" onClick={onOpenOrders}>View Orders</button></div>;
  }

  const items = order.items || [];
  const steps: { label: string; value?: string; done: boolean }[] = [
    { label: "Order placed", value: order.createdAt, done: true },
    { label: "Accepted", value: order.acceptedAt, done: Boolean(order.acceptedAt) },
    { label: "Preparing", value: order.preparingAt, done: Boolean(order.preparingAt) },
    { label: "Ready for pickup", value: order.readyAt, done: Boolean(order.readyAt) },
    { label: "Completed", value: order.completedAt, done: isCompletedOrder(order.orderStatus) },
  ];

  return (
    <div className="shopx-orderdetail">
      <div className="shopx-orderdetail__head">
        <div>
          <span className="shopx-eyebrow">Order</span>
          <h2>#{order.orderNumber.replace(/^HH-?/i, "")}</h2>
          <p>{formatDate(order.createdAt)} at {formatTime(order.createdAt)} · {order.items?.length || 0} items</p>
        </div>
        <div className="shopx-orderdetail__headright"><StatusPill status={order.orderStatus} /><strong>{formatINR(order.totalAmount)}</strong></div>
      </div>

      <div className="shopx-orderdetail__actions">
        {order.orderStatus === "placed" && <button type="button" className="shopx-btn shopx-btn--primary" disabled={busy} onClick={() => void onStatus(order, "accepted")}><Icon name="check" size={16} /> Accept Order</button>}
        {order.orderStatus === "accepted" && <button type="button" className="shopx-btn shopx-btn--primary" disabled={busy} onClick={() => void onStatus(order, "preparing")}>Start Preparing</button>}
        {order.orderStatus === "preparing" && <button type="button" className="shopx-btn shopx-btn--primary" disabled={busy} onClick={() => void onStatus(order, "ready_for_pickup")}>Mark Ready for Pickup</button>}
        <button type="button" className="shopx-btn shopx-btn--ghost" onClick={() => { if (!printOrderInvoice(order, shop)) notify("Allow pop-ups to print the invoice.", "info"); }}><Icon name="document" size={16} /> Invoice</button>
        {order.orderStatus === "placed" && <button type="button" className="shopx-btn shopx-btn--danger-soft" disabled={busy} onClick={() => { setCloseMode("rejected"); setCloseReason(""); }}><Icon name="close" size={16} /> Reject Order</button>}
        {["placed", "accepted", "preparing"].includes(order.orderStatus) && <button type="button" className="shopx-btn shopx-btn--danger-soft" disabled={busy} onClick={() => { setCloseMode("cancelled"); setCloseReason(""); }}><Icon name="close" size={16} /> Cancel Order</button>}
      </div>

      <div className="shopx-orderdetail__grid">
        <div className="shopx-orderdetail__main">
          <section className="shopx-card">
            <div className="shopx-card__head"><div><h2>Order Items</h2><p>Items prepared by your kitchen</p></div></div>
            {items.length === 0 ? (
              <EmptyState icon="menu" title="Items unavailable" text="This order has no item lines attached." compact />
            ) : (
              <div className="shopx-items">
                {items.map((item) => (
                  <div className="shopx-item" key={item.id}>
                    <span className={`shopx-diet shopx-diet--${item.diet === "veg" ? "veg" : "nonveg"}`} />
                    <div><strong>{item.quantity} × {item.productName}</strong><small>{formatINR(item.price)} each{item.notes ? ` · ${item.notes}` : ""}</small></div>
                    <b>{formatINR(item.subtotal)}</b>
                  </div>
                ))}
              </div>
            )}
            <div className="shopx-totals">
              <div><span>Item total</span><strong>{formatINR(items.reduce((sum, item) => sum + item.subtotal, 0))}</strong></div>
              <div className="shopx-totals__grand"><span>Total</span><strong>{formatINR(order.totalAmount)}</strong></div>
              <small>Payment: {order.paymentMethod.toUpperCase()} · {order.paymentStatus}</small>
            </div>
          </section>

          <section className="shopx-card">
            <div className="shopx-card__head"><div><h2>Customer & Pickup</h2><p>Who is collecting this order</p></div></div>
            <div className="shopx-customerbox">
              <span className="shopx-avatar shopx-avatar--lg">{initials(order.customerName)}</span>
              <div><strong>{order.customerName}</strong><small>{order.customerPhone}</small></div>
              <a className="shopx-btn shopx-btn--ghost shopx-btn--sm" href={`tel:${order.customerPhone}`}><Icon name="phone" size={14} /> Call</a>
            </div>
            <div className="shopx-address"><Icon name="clock" size={18} /><div><strong>{order.pickupDate || "Today"}</strong><small>{order.pickupTime || "As soon as ready"}</small></div></div>
            {order.pickupNotes && <div className="shopx-note"><strong>Pickup note</strong><p>{order.pickupNotes}</p></div>}
            {(Boolean((order as unknown as Record<string, unknown>).deliveryPartnerName) || Boolean((order as unknown as Record<string, unknown>).delivery_status)) && (
              <div style={{ marginTop: "12px", padding: "10px 12px", background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: "8px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <div>
                  <strong style={{ fontSize: "12px", color: "#065f46", display: "block" }}>
                    Assigned Fleet Rider: {String((order as unknown as Record<string, unknown>).deliveryPartnerName || "HealthyHub Courier")}
                  </strong>
                  <small style={{ fontSize: "11px", color: "#047857" }}>
                    Status: {String((order as unknown as Record<string, unknown>).delivery_status || "assigned").replace(/_/g, " ").toUpperCase()}
                  </small>
                </div>
                <span className="shopx-badge shopx-badge--success" style={{ fontSize: "10px" }}>Rider Active</span>
              </div>
            )}
          </section>

          <section className="shopx-card">
            <div className="shopx-card__head"><div><h2>Order Timeline</h2><p>Live progress from kitchen to pickup</p></div></div>
            <div className="shopx-timeline">
              {steps.map((step) => (
                <div className={step.done ? "is-done" : ""} key={step.label}>
                  <span>{step.done ? <Icon name="check" size={12} /> : null}</span>
                  <div><strong>{step.label}</strong><small>{step.value ? formatTime(step.value) : "Pending"}</small></div>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="shopx-orderdetail__side">
          <section className="shopx-card shopx-summarycard">
            <div className="shopx-card__head"><div><h2>Payment Summary</h2></div></div>
            <div><span>Order total</span><strong>{formatINR(order.totalAmount)}</strong></div>
            <div><span>Platform commission</span><strong>-{formatINR(order.commissionAmount)}</strong></div>
            <div className="is-total"><span>Your earnings</span><strong>{formatINR(order.netAmount)}</strong></div>
            <small>Commission is calculated from your current shop rate.</small>
          </section>
        </aside>
      </div>

      {closeMode && (
        <div className="shopx-modal-layer">
          <form
            className="shopx-modal shopx-modal--sm"
            onSubmit={async (event) => {
              event.preventDefault();
              const done = await onClose(order, closeMode, closeReason);
              if (done) {
                setCloseMode(null);
                setCloseReason("");
              }
            }}
          >
            <div className="shopx-modal__head">
              <div>
                <h2>{closeMode === "rejected" ? "Reject this order?" : "Cancel this order?"}</h2>
                <p>Order #{order.orderNumber.replace(/^HH-?/i, "")} will be closed and any reserved stock restored.</p>
              </div>
              <button type="button" className="shopx-icon-btn" onClick={() => setCloseMode(null)} aria-label="Close"><Icon name="close" size={18} /></button>
            </div>
            <label>{closeMode === "rejected" ? "Rejection reason" : "Cancellation reason"}<textarea rows={3} required value={closeReason} onChange={(event) => setCloseReason(event.target.value)} placeholder={closeMode === "rejected" ? "Item unavailable / kitchen at capacity..." : "Customer requested cancellation..."} /></label>
            <div className="shopx-modal__actions">
              <button type="button" className="shopx-btn shopx-btn--ghost" onClick={() => setCloseMode(null)}>Keep order</button>
              <button type="submit" className="shopx-btn shopx-btn--danger" disabled={busy}>{busy ? "Saving..." : closeMode === "rejected" ? "Reject order" : "Cancel order"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function SalesAnalyticsScreen({
  orders,
  products,
  onOpenOrder,
}: {
  orders: PortalOrder[];
  products: PortalProduct[];
  onOpenOrder: (order: PortalOrder) => void;
}) {
  const [tab, setTab] = useState<AnalyticsTab>("overview");
  const [range, setRange] = useState<"7d" | "30d" | "all">("7d");
  const now = new Date();

  const filtered = useMemo(() => {
    const start = range === "7d" ? new Date(now.getTime() - 6 * 86400000) : range === "30d" ? new Date(now.getTime() - 29 * 86400000) : new Date(0);
    start.setHours(0, 0, 0, 0);
    return orders.filter((order) => new Date(order.completedAt || order.updatedAt || order.createdAt).getTime() >= start.getTime());
  }, [now, orders, range]);

  const completed = filtered.filter((order) => isCompletedOrder(order.orderStatus));
  const cancelled = filtered.filter((order) => isCancelledOrder(order.orderStatus));
  const revenue = completed.reduce((sum, order) => sum + order.totalAmount, 0);
  const net = completed.reduce((sum, order) => sum + order.netAmount, 0);
  const aov = completed.length ? Math.round(revenue / completed.length) : 0;
  const customerMetrics = useMemo(() => getCustomerMetrics(filtered), [filtered]);
  const customers = useMemo(() => {
    const map = new Map<string, { name: string; phone: string; orders: number; spent: number; last?: string }>();
    filtered.forEach((order) => {
      const entry = map.get(order.customerPhone) || { name: order.customerName, phone: order.customerPhone, orders: 0, spent: 0 };
      entry.orders += 1;
      entry.spent += order.totalAmount;
      if (!entry.last || new Date(order.createdAt) > new Date(entry.last)) entry.last = order.createdAt;
      map.set(order.customerPhone, entry);
    });
    return Array.from(map.values()).sort((a, b) => b.spent - a.spent);
  }, [filtered]);
  const repeatCustomers = customers.filter((entry) => entry.orders > 1).length;
  const chart = useMemo(() => {
    const days = range === "30d" ? 15 : 7;
    return Array.from({ length: days }).map((_, index) => {
      const date = new Date(now.getTime() - (days - index - 1) * 86400000);
      const key = date.toDateString();
      const total = completed
        .filter((order) => new Date(order.completedAt || order.updatedAt || order.createdAt).toDateString() === key)
        .reduce((sum, order) => sum + order.totalAmount, 0);
      return { label: date.toLocaleDateString("en-IN", { weekday: "short" }), value: total };
    });
  }, [completed, now, range]);
  const max = Math.max(1, ...chart.map((entry) => entry.value));
  const topItems = useMemo(() => {
    const map = new Map<string, { name: string; quantity: number; revenue: number; image?: string }>();
    completed.forEach((order) => order.items?.forEach((item) => {
      const image = products.find((product) => product.id === item.productId)?.imageUrl;
      const entry = map.get(item.productName) || { name: item.productName, quantity: 0, revenue: 0, image };
      entry.quantity += item.quantity;
      entry.revenue += item.subtotal;
      map.set(item.productName, entry);
    }));
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue).slice(0, 5);
  }, [completed, products]);

  return (
    <div>
      <div className="shopx-sectionhead">
        <div><span className="shopx-eyebrow">Business</span><h1>Sales & Analytics</h1><p>Understand your revenue, orders and customers.</p></div>
        <div className="shopx-segmented">{(['7d','30d','all'] as const).map((value) => <button type="button" key={value} className={range === value ? "is-active" : ""} onClick={() => setRange(value)}>{value === "7d" ? "Last 7 days" : value === "30d" ? "Last 30 days" : "All time"}</button>)}</div>
      </div>
      <div className="shopx-tabs">
        {(['overview','orders','customers'] as AnalyticsTab[]).map((value) => <button type="button" className={tab === value ? "is-active" : ""} key={value} onClick={() => setTab(value)}>{value === "overview" ? "Sales Overview" : value === "orders" ? "Orders" : "Customers"}<span>{value === "overview" ? "" : value === "orders" ? filtered.length : customers.length}</span></button>)}
      </div>

      {tab === "overview" && (
        <>
          <section className="shopx-kpis">
            <KpiCard icon="earnings" label="Total Sales" value={formatINR(revenue)} hint={`${completed.length} completed orders`} tone="green" />
            <KpiCard icon="analytics" label="Average Order" value={formatINR(aov)} hint="Per completed order" tone="blue" />
            <KpiCard icon="profile" label="Total Ordering Customers" value={String(customerMetrics.totalOrderingCustomers)} hint={`${customerMetrics.completedCustomers} completed order customers`} tone="violet" />
            <KpiCard icon="trend" label="Net Earnings" value={formatINR(net)} hint={`${formatINR(revenue - net)} commission`} tone="amber" />
          </section>
          <div className="shopx-grid shopx-grid--analytics">
            <section className="shopx-card">
              <div className="shopx-card__head"><div><h2>Sales Trend</h2><p>Completed order revenue</p></div><span className="shopx-countpill">{formatINR(revenue)}</span></div>
              <div className="shopx-barchart">
                {chart.map((entry, index) => <div key={`${entry.label}-${index}`}><span style={{ height: `${Math.max(4, (entry.value / max) * 100)}%` }} title={formatINR(entry.value)} /><small>{entry.label}</small></div>)}
              </div>
            </section>
            <section className="shopx-card">
              <div className="shopx-card__head"><div><h2>Order Outcomes</h2><p>Pickup completion quality</p></div></div>
              <div className="shopx-donutrow">
                <div><strong>{completed.length}</strong><span>Completed</span></div>
                <div><strong>{cancelled.length}</strong><span>Cancelled</span></div>
                <div><strong>{filtered.length - completed.length - cancelled.length}</strong><span>In progress</span></div>
              </div>
              <div className="shopx-meter"><span style={{ width: `${filtered.length ? (completed.length / filtered.length) * 100 : 0}%` }} /></div>
              <p className="shopx-tablefoot">{filtered.length ? Math.round((completed.length / filtered.length) * 100) : 0}% of orders in this period were completed.</p>
            </section>
          </div>
          <section className="shopx-card">
            <div className="shopx-card__head"><div><h2>Top Selling Items</h2><p>By revenue in this period</p></div></div>
            {topItems.length === 0 ? <EmptyState icon="menu" title="No sales in this period" text="Sales will appear here once orders are completed." compact /> : <div className="shopx-topitems">{topItems.map((item, index) => <div className="shopx-topitem" key={item.name}><span className="shopx-topitem__rank">{index + 1}</span>{item.image ? <img src={item.image} alt="" /> : <span className="shopx-topitem__fallback"><Icon name="menu" size={16} /></span>}<div><strong>{item.name}</strong><small>{item.quantity} sold</small></div><b>{formatINR(item.revenue)}</b></div>)}</div>}
          </section>
        </>
      )}

      {tab === "orders" && (
        <div className="shopx-card">
          {filtered.length === 0 ? <EmptyState icon="orders" title="No orders in this period" text="Try a longer date range to see your order history." /> : <div className="shopx-table-wrap"><table className="shopx-table"><thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Status</th><th>Total</th><th /></tr></thead><tbody>{filtered.map((order) => <tr key={order.id}><td><strong>#{order.orderNumber.replace(/^HH-?/i,"")}</strong></td><td>{order.customerName}</td><td>{formatDate(order.createdAt)}<small>{formatTime(order.createdAt)}</small></td><td><StatusPill status={order.orderStatus} /></td><td><strong>{formatINR(order.totalAmount)}</strong></td><td><button type="button" className="shopx-rowarrow" onClick={() => onOpenOrder(order)}><Icon name="chevron" size={15} /></button></td></tr>)}</tbody></table></div>}
        </div>
      )}

      {tab === "customers" && (
        <div className="shopx-card">
          <div className="shopx-card__head"><div><h2>Customer Directory</h2><p>{customers.length} total customers · {repeatCustomers} repeat customers</p></div></div>
          {customers.length === 0 ? <EmptyState icon="profile" title="No customers yet" text="Customer insights will appear after your first order." /> : <div className="shopx-table-wrap"><table className="shopx-table"><thead><tr><th>Customer</th><th>Orders</th><th>Spent</th><th>Last order</th><th /></tr></thead><tbody>{customers.map((entry) => <tr key={entry.phone}><td><strong>{entry.name}</strong><small>{entry.phone}</small></td><td>{entry.orders}</td><td><strong>{formatINR(entry.spent)}</strong></td><td>{entry.last ? formatDate(entry.last) : "—"}</td><td><a className="shopx-minibtn" href={`tel:${entry.phone}`}>Call</a></td></tr>)}</tbody></table></div>}
        </div>
      )}
    </div>
  );
}

function EarningsScreen({
  shop,
  orders,
  payouts,
  today,
  week,
  month,
  commission,
  notify,
}: {
  shop: PortalShop;
  orders: PortalOrder[];
  payouts: ShopOwnerData["payouts"];
  today: number;
  week: number;
  month: number;
  commission: number;
  notify: (message: string, tone?: "success" | "info" | "warning" | "error") => void;
}) {
  const [tab, setTab] = useState<EarningsTab>("daily");
  const [refreshing, setRefreshing] = useState(false);
  const rate = shop.commissionRate || 15;
  const periodStart = tab === "daily" ? startOfToday() : tab === "weekly" ? startOfWeek() : startOfMonth();
  const completed = orders.filter((order) => isCompletedOrder(order.orderStatus) && new Date(order.completedAt || order.updatedAt || order.createdAt).getTime() >= periodStart.getTime());
  const gross = completed.reduce((sum, order) => sum + order.totalAmount, 0);
  const fees = completed.reduce((sum, order) => sum + order.commissionAmount, 0) || Math.round(gross * (rate / 100));
  const net = completed.reduce((sum, order) => sum + order.netAmount, 0) || gross - fees;
  const pendingPayout = payouts.filter((payout) => payout.status === "pending" || payout.status === "processing").reduce((sum, payout) => sum + payout.netAmount, 0);
  const settled = payouts.filter((payout) => payout.status === "completed").reduce((sum, payout) => sum + payout.netAmount, 0);
  const chart = useMemo(() => {
    const now = new Date();
    if (tab === "daily") {
      return Array.from({ length: 7 }).map((_, index) => {
        const date = new Date(now.getTime() - (6 - index) * 86400000);
        return { label: date.toLocaleDateString("en-IN", { weekday: "short" }), value: orders.filter((order) => isCompletedOrder(order.orderStatus) && new Date(order.completedAt || order.updatedAt || order.createdAt).toDateString() === date.toDateString()).reduce((sum, order) => sum + order.netAmount, 0) };
      });
    }
    if (tab === "weekly") {
      return Array.from({ length: 4 }).map((_, index) => {
        const start = new Date(now.getTime() - (3 - index) * 7 * 86400000);
        start.setHours(0,0,0,0);
        const end = new Date(start.getTime() + 7 * 86400000);
        return { label: `W${index + 1}`, value: orders.filter((order) => isCompletedOrder(order.orderStatus) && new Date(order.completedAt || order.updatedAt || order.createdAt).getTime() >= start.getTime() && new Date(order.completedAt || order.updatedAt || order.createdAt).getTime() < end.getTime()).reduce((sum, order) => sum + order.netAmount, 0) };
      });
    }
    return Array.from({ length: 6 }).map((_, index) => {
      const date = new Date(now.getFullYear(), now.getMonth() - (5 - index), 1);
      const end = new Date(date.getFullYear(), date.getMonth() + 1, 1);
      return { label: date.toLocaleDateString("en-IN", { month: "short" }), value: orders.filter((order) => isCompletedOrder(order.orderStatus) && new Date(order.completedAt || order.updatedAt || order.createdAt).getTime() >= date.getTime() && new Date(order.completedAt || order.updatedAt || order.createdAt).getTime() < end.getTime()).reduce((sum, order) => sum + order.netAmount, 0) };
    });
  }, [orders, tab]);
  const max = Math.max(1, ...chart.map((entry) => entry.value));

  const download = () => {
    const rows = [["Order","Date","Gross","Commission","Net"], ...completed.map((order) => [order.orderNumber, formatDate(order.createdAt), order.totalAmount, order.commissionAmount, order.netAmount])];
    const blob = new Blob([rows.map((row) => row.join(",")).join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `healthyhub-${tab}-earnings.csv`;
    link.click();
    URL.revokeObjectURL(url);
    notify("Earnings statement downloaded.", "success");
  };

  const refreshSettlement = () => {
    if (refreshing) return;
    setRefreshing(true);
    window.setTimeout(() => {
      setRefreshing(false);
      notify(
        pendingPayout > 0
          ? `${formatINR(pendingPayout)} is still awaiting settlement.`
          : "No pending settlement right now.",
        pendingPayout > 0 ? "info" : "success"
      );
    }, 600);
  };

  return (
    <div>
      <div className="shopx-sectionhead">
        <div><span className="shopx-eyebrow">Finance</span><h1>Earnings Dashboard</h1><p>Track your sales, commission and settlements.</p></div>
        <div className="shopx-segmented">{(['daily','weekly','monthly'] as EarningsTab[]).map((value) => <button type="button" key={value} className={tab === value ? "is-active" : ""} onClick={() => setTab(value)}>{value[0].toUpperCase() + value.slice(1)}</button>)}</div>
      </div>
      <div className="shopx-earnhero">
        <div><span className="shopx-promo__eyebrow">Net earnings · {tab}</span><h2>{formatINR(net)}</h2><p>{completed.length} completed orders · {formatINR(gross)} gross sales</p><span className="shopx-earnhero__badge">Estimated until settlement</span></div>
        <div className="shopx-earnhero__right"><div><span>Commission ({rate}%)</span><strong>{formatINR(fees)}</strong></div><div><span>Pending payout</span><strong>{formatINR(pendingPayout)}</strong></div><div><span>Lifetime settled</span><strong>{formatINR(settled)}</strong></div></div>
      </div>
      <div className="shopx-kpis shopx-kpis--small">
        <KpiCard icon="earnings" label="Today" value={formatINR(today)} hint="Net earnings" tone="green" />
        <KpiCard icon="analytics" label="This Week" value={formatINR(week)} hint="Net earnings" tone="blue" />
        <KpiCard icon="trend" label="This Month" value={formatINR(month)} hint={`${formatINR(commission)} commission`} tone="violet" />
      </div>
      <div className="shopx-grid shopx-grid--analytics">
        <section className="shopx-card">
          <div className="shopx-card__head"><div><h2>Earnings Trend</h2><p>Net earnings by {tab === "daily" ? "day" : tab === "weekly" ? "week" : "month"}</p></div><button type="button" className="shopx-btn shopx-btn--ghost shopx-btn--sm" onClick={download}><Icon name="download" size={14} /> Statement</button></div>
          <div className="shopx-barchart shopx-barchart--tall">{chart.map((entry, index) => <div key={`${entry.label}-${index}`}><span style={{ height: `${Math.max(4, (entry.value / max) * 100)}%` }} title={formatINR(entry.value)} /><small>{entry.label}</small></div>)}</div>
        </section>
        <section className="shopx-card">
          <div className="shopx-card__head"><div><h2>Settlement Summary</h2><p>How your money is split</p></div></div>
          <div className="shopx-settlement">
            <div><span>Gross sales</span><strong>{formatINR(gross)}</strong></div>
            <div><span>HealthyHub commission</span><strong>-{formatINR(fees)}</strong></div>
            <div className="is-total"><span>Net earnings</span><strong>{formatINR(net)}</strong></div>
          </div>
          <p className="shopx-tablefoot">Payouts are transferred to your registered settlement account after HealthyHub review.</p>
          <button type="button" className="shopx-btn shopx-btn--soft shopx-fullbtn" onClick={refreshSettlement} disabled={refreshing}>{refreshing ? "Checking..." : "Refresh settlement status"}</button>
        </section>
      </div>
      <section className="shopx-card">
        <div className="shopx-card__head"><div><h2>Payout History</h2><p>Completed and pending settlements</p></div></div>
        {payouts.length === 0 ? <EmptyState icon="wallet" title="No payouts yet" text="Your first settlement will appear here after completed orders are processed." compact /> : <div className="shopx-table-wrap"><table className="shopx-table"><thead><tr><th>Period</th><th>Gross</th><th>Commission</th><th>Net</th><th>Status</th><th>Reference</th></tr></thead><tbody>{payouts.map((payout) => <tr key={payout.id}><td>{formatDate(payout.periodStart)} – {formatDate(payout.periodEnd)}</td><td>{formatINR(payout.grossAmount)}</td><td>-{formatINR(payout.commissionAmount)}</td><td><strong>{formatINR(payout.netAmount)}</strong></td><td><span className={`shopx-pill ${payout.status === "completed" ? "shopx-pill--green" : payout.status === "failed" ? "shopx-pill--red" : "shopx-pill--amber"}`}>{payout.status}</span></td><td>{payout.reference || "—"}</td></tr>)}</tbody></table></div>}
      </section>
    </div>
  );
}

function ProfileSettingsScreen({
  shop,
  profile,
  data,
  notify,
}: {
  shop: PortalShop;
  profile: UserProfile;
  data: ShopOwnerData;
  notify: (message: string, tone?: "success" | "info" | "warning" | "error") => void;
}) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const tabParam = searchParams.get("tab") as ProfilePanel | null;
  const [panel, setPanel] = useState<ProfilePanel>(() => {
    return tabParam && ["personal", "business", "bank", "onboarding", "notifications", "security"].includes(tabParam)
      ? tabParam
      : "personal";
  });

  useEffect(() => {
    const tab = searchParams.get("tab") as ProfilePanel | null;
    if (tab && ["personal", "business", "bank", "onboarding", "notifications", "security"].includes(tab)) {
      setPanel(tab);
    }
  }, [searchParams]);
  const [saving, setSaving] = useState(false);
  const [personal, setPersonal] = useState({ fullName: profile.fullName || "", phone: profile.phone || "" });
  const [business, setBusiness] = useState({
    name: shop.name,
    phone: shop.phone,
    locality: shop.locality,
    address: shop.address,
    city: shop.city || "",
    area: shop.area || "",
    pincode: shop.pincode || "",
    latitude: shop.latitude ?? null,
    longitude: shop.longitude ?? null,
    openingHours: shop.openingHours,
    prepTime: String(shop.estimatedPrepTimeMinutes),
    description: shop.description || "",
    minOrder: String(shop.minOrderAmount),
    deliveryRadiusKm: String(shop.deliveryRadiusKm ?? 5),
    deliveryFee: String(shop.deliveryFee ?? 0),
    freeDeliveryThreshold: String(shop.freeDeliveryThreshold ?? 0),
    holidays: shop.holidays.join(", "),
    temporarilyClosed: shop.temporarilyClosed,
    closureNote: shop.closureNote || "",
  });
  const [openDays, setOpenDays] = useState<string[]>(() => WEEK_DAYS.filter((day) => shop.weeklySchedule?.[day]?.isOpen !== false));
  const [notificationPrefs, setNotificationPrefs] = useState<Record<string, boolean>>(() => {
    const defaults = { orders: true, payments: true, offers: false };
    if (shop.notificationPrefs && Object.keys(shop.notificationPrefs).length > 0) {
      return { ...defaults, ...shop.notificationPrefs };
    }
    try {
      return { ...defaults, ...(JSON.parse(window.localStorage.getItem("healthyhub.shop-owner.notifications") || "") as Record<string, boolean>) };
    } catch {
      return defaults;
    }
  });
  const [bank, setBank] = useState({
    accountHolderName: data.payoutAccount?.accountHolderName || shop.ownerName || "",
    bankName: data.payoutAccount?.bankName || "",
    accountNumber: data.payoutAccount?.accountNumber || "",
    ifscCode: data.payoutAccount?.ifscCode || "",
    upiId: data.payoutAccount?.upiId || "",
  });
  useEffect(() => {
    if (!data.payoutAccount) return;
    setBank({
      accountHolderName: data.payoutAccount.accountHolderName || "",
      bankName: data.payoutAccount.bankName || "",
      accountNumber: data.payoutAccount.accountNumber || "",
      ifscCode: data.payoutAccount.ifscCode || "",
      upiId: data.payoutAccount.upiId || "",
    });
  }, [data.payoutAccount]);
  const [uploading, setUploading] = useState<"logo" | "cover" | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const handleAvatar = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      notify("Please choose an image file.", "info");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      notify("Image must be under 5 MB.", "info");
      return;
    }
    setUploadingAvatar(true);
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${shop.id}/avatars/avatar-${Date.now()}.${ext}`;
    const { url, error } = await uploadImage(BUCKETS.SHOP_IMAGES, path, file);
    if (error || !url) {
      setUploadingAvatar(false);
      notify(error?.message || "Image upload failed.", "info");
      return;
    }
    const { error: updateError } = await supabase.from("profiles").update({ avatar_url: url }).eq("id", profile.id);
    setUploadingAvatar(false);
    if (updateError) {
      notify(updateError.message, "info");
      return;
    }
    notify("Profile photo updated.", "success");
  };

  const handleShopImage = async (kind: "logo" | "cover", file: File) => {
    if (!file.type.startsWith("image/")) {
      notify("Please choose an image file.", "info");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      notify("Image must be under 5 MB.", "info");
      return;
    }

    setUploading(kind);
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${shop.id}/${kind}-${Date.now()}.${ext}`;
    const { url, error } = await uploadImage(BUCKETS.SHOP_IMAGES, path, file);
    if (error || !url) {
      setUploading(null);
      notify(error?.message || "Image upload failed.", "info");
      return;
    }

    const payload = kind === "logo"
      ? { logo_url: url, image_url: url, updated_at: new Date().toISOString() }
      : { cover_image_url: url, updated_at: new Date().toISOString() };
    const { error: updateError } = await supabase.from("shops").update(payload).eq("id", shop.id);
    setUploading(null);
    if (updateError) {
      notify(updateError.message, "info");
      return;
    }

    data.setShop((prev) =>
      prev
        ? {
            ...prev,
            ...(kind === "logo" ? { logoUrl: url, imageUrl: url } : { coverImageUrl: url }),
          }
        : prev,
    );
    notify(kind === "logo" ? "Shop logo updated." : "Shop cover photo updated.", "success");
    void data.reload({ silent: true });
  };

  const savePersonal = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: personal.fullName.trim(), phone: personal.phone.trim() })
      .eq("id", profile.id);
    setSaving(false);
    if (error) return notify(error.message, "info");
    notify("Personal information updated.", "success");
  };

  const saveBusiness = async (event: React.FormEvent) => {
    event.preventDefault();
    if (business.latitude == null || business.longitude == null) {
      notify("Pin your kitchen on the map so customers can navigate to it.", "info");
      return;
    }
    setSaving(true);
    const payload = {
      name: business.name.trim(),
      phone: business.phone.trim(),
      locality: business.locality.trim(),
      address: business.address.trim(),
      city: business.city.trim() || null,
      area: business.area.trim() || null,
      pincode: business.pincode.trim() || null,
      latitude: business.latitude,
      longitude: business.longitude,
      opening_hours: business.openingHours.trim(),
      estimated_prep_time_minutes: Math.max(1, Number(business.prepTime) || 25),
      description: business.description.trim() || null,
      min_order_amount: Math.max(0, Number(business.minOrder) || 0),
      delivery_radius_km: Math.max(1, Number(business.deliveryRadiusKm) || 5),
      delivery_fee: Math.max(0, Number(business.deliveryFee) || 0),
      free_delivery_above: Math.max(0, Number(business.freeDeliveryThreshold) || 0),
      holidays: business.holidays.split(",").map((day) => day.trim()).filter(Boolean),
      temporarily_closed: business.temporarilyClosed,
      closure_note: business.closureNote.trim() || null,
      weekly_schedule: Object.fromEntries(WEEK_DAYS.map((day) => [day, { isOpen: openDays.includes(day) }])),
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase.from("shops").update(payload).eq("id", shop.id);
    setSaving(false);
    if (error) return notify(error.message, "info");
    data.setShop((prev) => prev ? {
      ...prev,
      name: payload.name,
      phone: payload.phone,
      locality: payload.locality,
      address: payload.address,
      city: payload.city || undefined,
      area: payload.area || undefined,
      pincode: payload.pincode || undefined,
      latitude: payload.latitude,
      longitude: payload.longitude,
      openingHours: payload.opening_hours,
      estimatedPrepTimeMinutes: payload.estimated_prep_time_minutes,
      description: payload.description || undefined,
      minOrderAmount: payload.min_order_amount,
      deliveryRadiusKm: payload.delivery_radius_km,
      deliveryFee: payload.delivery_fee,
      freeDeliveryThreshold: payload.free_delivery_above,
      holidays: payload.holidays,
      temporarilyClosed: payload.temporarily_closed,
      closureNote: payload.closure_note || undefined,
      weeklySchedule: Object.fromEntries(WEEK_DAYS.map((day) => [day, { isOpen: openDays.includes(day) }])),
    } : prev);
    notify("Business information saved.", "success");
    void data.reload({ silent: true });
  };

  const saveNotifications = async (next: Record<string, boolean>) => {
    setNotificationPrefs(next);
    window.localStorage.setItem("healthyhub.shop-owner.notifications", JSON.stringify(next));
    const { error } = await supabase.from("shops").update({ notification_prefs: next }).eq("id", shop.id);
    if (error) return notify(error.message, "info");
    data.setShop((prev) => (prev ? { ...prev, notificationPrefs: next } : prev));
    notify("Notification preferences saved.", "success");
  };

  const saveBank = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!bank.accountHolderName.trim()) return notify("Enter the account holder name.", "info");
    if (!bank.upiId.trim() && (!bank.bankName.trim() || !bank.accountNumber.trim() || !bank.ifscCode.trim())) {
      return notify("Add a UPI ID or complete bank account details.", "info");
    }
    setSaving(true);
    const { error } = await supabase.from("shop_payout_accounts").upsert({
      shop_id: shop.id,
      account_holder_name: bank.accountHolderName.trim(),
      bank_name: bank.bankName.trim() || null,
      account_number: bank.accountNumber.trim() || null,
      ifsc_code: bank.ifscCode.trim().toUpperCase() || null,
      upi_id: bank.upiId.trim() || null,
      updated_at: new Date().toISOString(),
    }, { onConflict: "shop_id" });
    setSaving(false);
    if (error) return notify(error.message, "info");
    notify("Settlement details saved.", "success");
    void data.reload({ silent: true });
  };

  return (
    <div className="shopx-profile">
      <div className="shopx-profile__hero">
        <span className="shopx-avatar shopx-avatar--xxl">
          {profile.avatarUrl ? <img src={profile.avatarUrl} alt="" /> : initials(profile.fullName || shop.name)}
        </span>
        <div><span className="shopx-eyebrow">Shop Owner Profile</span><h2>{profile.fullName || shop.name}</h2><p>{profile.email} · {shop.name}</p><span className="shopx-pill shopx-pill--green">Verified shop</span></div>
        <div className="shopx-profile__heroactions"><button type="button" className="shopx-btn shopx-btn--ghost" onClick={() => navigate("/shop-owner/onboarding")}><Icon name="edit" size={14} /> Edit shop (Verification docs)</button></div>
      </div>
      <div className="shopx-profile__layout">
        <aside className="shopx-card shopx-profile__menu">
          {PROFILE_ITEMS.map((item) => <button type="button" key={item.id} className={panel === item.id ? "is-active" : ""} onClick={() => { if (item.id === "onboarding") { navigate("/shop-owner/onboarding"); } else { setPanel(item.id); } }}><span><Icon name={item.icon} size={18} /></span><div><strong>{item.label}</strong><small>{item.hint}</small></div><Icon name="chevron" size={14} /></button>)}
        </aside>
        <section className="shopx-card shopx-profile__panel">
          {panel === "personal" && <><div className="shopx-card__head"><div><h2>Personal Information</h2><p>Your shop owner account details.</p></div></div><form className="shopx-form" onSubmit={savePersonal}>
            <div className="shopx-customerbox">
              <span className="shopx-avatar shopx-avatar--lg">
                {profile.avatarUrl ? <img src={profile.avatarUrl} alt="" /> : initials(profile.fullName || shop.name)}
              </span>
              <div><strong>Profile photo</strong><small>Shown in your shop owner account.</small></div>
              <button type="button" className="shopx-btn shopx-btn--ghost shopx-btn--sm" onClick={() => avatarInputRef.current?.click()} disabled={uploadingAvatar}>
                <Icon name="camera" size={14} /> {uploadingAvatar ? "Uploading..." : profile.avatarUrl ? "Change photo" : "Upload photo"}
              </button>
              <input ref={avatarInputRef} type="file" accept="image/*" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) void handleAvatar(file); event.target.value = ""; }} />
            </div>
            <div className="shopx-form__grid"><label>Full name<input value={personal.fullName} onChange={(event) => setPersonal({ ...personal, fullName: event.target.value })} required /></label><label>Phone number<input value={personal.phone} onChange={(event) => setPersonal({ ...personal, phone: event.target.value })} /></label></div><label>Email address<input value={profile.email} disabled /><small>Contact support if you need to change this email.</small></label><button type="submit" className="shopx-btn shopx-btn--primary" disabled={saving}>{saving ? "Saving..." : "Save changes"}</button></form></>}

          {panel === "business" && <><div className="shopx-card__head"><div><h2>Business Information</h2><p>Details shown to HealthyHub customers.</p></div></div><form className="shopx-form" onSubmit={saveBusiness}>
            <div className="shopx-profile__images">
              <div className="shopx-uploader">
                <div className="shopx-uploader__preview">
                  {shop.coverImageUrl ? <img src={shop.coverImageUrl} alt="Shop cover" /> : <span><Icon name="camera" size={20} /> No cover photo</span>}
                </div>
                <div className="shopx-uploader__drop">
                  <strong>Shop cover photo</strong>
                  <p>Shown at the top of your shop page and shop cards. Use a bright photo of your kitchen or signature dishes.</p>
                  <div className="shopx-uploader__actions">
                    <button type="button" className="shopx-btn shopx-btn--soft shopx-btn--sm" onClick={() => coverInputRef.current?.click()} disabled={uploading !== null}>
                      <Icon name="camera" size={13} /> {uploading === "cover" ? "Uploading..." : shop.coverImageUrl ? "Change cover" : "Upload cover"}
                    </button>
                  </div>
                  <input ref={coverInputRef} type="file" accept="image/*" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) void handleShopImage("cover", file); event.target.value = ""; }} />
                </div>
              </div>
              <div className="shopx-uploader">
                <div className="shopx-uploader__preview shopx-uploader__preview--logo">
                  {shop.logoUrl || shop.imageUrl ? <img src={shop.logoUrl || shop.imageUrl} alt="Shop logo" /> : <span><Icon name="store" size={20} /> No logo</span>}
                </div>
                <div className="shopx-uploader__drop">
                  <strong>Shop logo</strong>
                  <p>Use a square logo or kitchen mark. It appears beside your shop name in search and listings.</p>
                  <div className="shopx-uploader__actions">
                    <button type="button" className="shopx-btn shopx-btn--soft shopx-btn--sm" onClick={() => logoInputRef.current?.click()} disabled={uploading !== null}>
                      <Icon name="camera" size={13} /> {uploading === "logo" ? "Uploading..." : shop.logoUrl ? "Change logo" : "Upload logo"}
                    </button>
                  </div>
                  <input ref={logoInputRef} type="file" accept="image/*" hidden onChange={(event) => { const file = event.target.files?.[0]; if (file) void handleShopImage("logo", file); event.target.value = ""; }} />
                </div>
              </div>
            </div>
            <div className="shopx-form__grid">
              <label>Shop name<input value={business.name} onChange={(event) => setBusiness({ ...business, name: event.target.value })} required /></label>
              <label>Shop phone<input value={business.phone} onChange={(event) => setBusiness({ ...business, phone: event.target.value })} /></label>
              <label>Locality<input value={business.locality} onChange={(event) => setBusiness({ ...business, locality: event.target.value })} /></label>
              <label>City<input value={business.city} onChange={(event) => setBusiness({ ...business, city: event.target.value })} /></label>
              <label>Area<input value={business.area} onChange={(event) => setBusiness({ ...business, area: event.target.value })} /></label>
              <label>Pincode<input value={business.pincode} onChange={(event) => setBusiness({ ...business, pincode: event.target.value })} inputMode="numeric" /></label>
              <label>Opening hours<input value={business.openingHours} onChange={(event) => setBusiness({ ...business, openingHours: event.target.value })} placeholder="7:00 AM – 10:00 PM" /></label>
              <label>Prep time (minutes)<input type="number" min="1" value={business.prepTime} onChange={(event) => setBusiness({ ...business, prepTime: event.target.value })} /></label>
            </div>
            <div className="shopx-form__grid">
              <label>Minimum order (₹)<input type="number" min="0" value={business.minOrder} onChange={(event) => setBusiness({ ...business, minOrder: event.target.value })} /></label>
              <label>Delivery radius (km)<input type="number" min="1" max="50" value={business.deliveryRadiusKm} onChange={(event) => setBusiness({ ...business, deliveryRadiusKm: event.target.value })} /></label>
              <label>Delivery fee (₹)<input type="number" min="0" value={business.deliveryFee} onChange={(event) => setBusiness({ ...business, deliveryFee: event.target.value })} /></label>
              <label>Free delivery above (₹)<input type="number" min="0" value={business.freeDeliveryThreshold} onChange={(event) => setBusiness({ ...business, freeDeliveryThreshold: event.target.value })} /></label>
              <label>Holiday dates<input value={business.holidays} onChange={(event) => setBusiness({ ...business, holidays: event.target.value })} placeholder="2026-12-25, 2027-01-01" /><small>Comma separated dates when the shop is closed.</small></label>
            </div>
            <div>
              <span className="shopx-form__label">Weekly working days</span>
              <div className="shopx-chipgroup">
                {WEEK_DAYS.map((day) => (
                  <button
                    key={day}
                    type="button"
                    className={`shopx-chip ${openDays.includes(day) ? "is-active" : ""}`}
                    onClick={() => setOpenDays((prev) => prev.includes(day) ? prev.filter((entry) => entry !== day) : [...prev, day])}
                  >
                    {day}
                  </button>
                ))}
              </div>
            </div>
            <label className="shopx-checkline"><input type="checkbox" checked={business.temporarilyClosed} onChange={(event) => setBusiness({ ...business, temporarilyClosed: event.target.checked })} /> Temporarily closed for orders</label>
            {business.temporarilyClosed && <label>Closure note<input value={business.closureNote} onChange={(event) => setBusiness({ ...business, closureNote: event.target.value })} placeholder="Closed for maintenance today, back tomorrow." /></label>}
            <label>Full address<textarea rows={2} value={business.address} onChange={(event) => setBusiness({ ...business, address: event.target.value })} /></label>
            <div>
              <span className="shopx-form__label">Kitchen location pin *</span>
              <MapLocationPicker
                value={
                  business.latitude != null && business.longitude != null
                    ? { lat: business.latitude, lng: business.longitude }
                    : null
                }
                address={business.address}
                height={260}
                searchLabel="Search your kitchen address"
                helperText="Search for the kitchen address or tap the map to place the pickup pin exactly."
                onChange={(point, resolved) =>
                  setBusiness((prev) => ({
                    ...prev,
                    latitude: point.lat,
                    longitude: point.lng,
                    address: resolved?.formattedAddress || prev.address,
                    locality: resolved?.area || prev.locality,
                    city: resolved?.city || resolved?.district || prev.city,
                    pincode: resolved?.postalCode || prev.pincode,
                  }))
                }
              />
            </div>
            <label>Description<textarea rows={3} value={business.description} onChange={(event) => setBusiness({ ...business, description: event.target.value })} /></label>
            <button type="submit" className="shopx-btn shopx-btn--primary" disabled={saving}>{saving ? "Saving..." : "Save business details"}</button>
          </form></>}

          {panel === "bank" && <><div className="shopx-card__head"><div><h2>Bank Details</h2><p>Private settlement account for HealthyHub payouts.</p></div><span className="shopx-pill shopx-pill--green">Secure</span></div><div className="shopx-bankcard"><span><Icon name="wallet" size={22} /></span><div><strong>Settlement account on file</strong><p>These details are private and only visible to you and HealthyHub Finance.</p></div></div><form className="shopx-form" onSubmit={saveBank}>
            <div className="shopx-form__grid">
              <label>Account holder name<input value={bank.accountHolderName} onChange={(event) => setBank({ ...bank, accountHolderName: event.target.value })} required /></label>
              <label>Bank name<input value={bank.bankName} onChange={(event) => setBank({ ...bank, bankName: event.target.value })} placeholder="HDFC Bank" /></label>
              <label>Account number<input value={bank.accountNumber} onChange={(event) => setBank({ ...bank, accountNumber: event.target.value })} inputMode="numeric" autoComplete="off" /></label>
              <label>IFSC code<input value={bank.ifscCode} onChange={(event) => setBank({ ...bank, ifscCode: event.target.value.toUpperCase() })} placeholder="HDFC0001234" /></label>
              <label>UPI ID<input value={bank.upiId} onChange={(event) => setBank({ ...bank, upiId: event.target.value })} placeholder="shop@upi" /></label>
            </div>
            <small className="shopx-muted">Add either a UPI ID or complete bank details. Changes apply to future payouts.</small>
            <div className="shopx-settlement"><div><span>Commission rate</span><strong>{shop.commissionRate || 15}%</strong></div><div><span>Payout schedule</span><strong>After HealthyHub review</strong></div><div><span>Shop ID</span><strong>{shop.id.slice(0, 8).toUpperCase()}</strong></div></div>
            <button type="submit" className="shopx-btn shopx-btn--primary" disabled={saving}>{saving ? "Saving..." : "Save settlement details"}</button>
          </form></>}

          {panel === "notifications" && <><div className="shopx-card__head"><div><h2>Notification Settings</h2><p>Choose what you want to hear about.</p></div></div><div className="shopx-prefs">{[["orders","New orders"],["payments","Payments and payouts"],["offers","Offers and announcements"]].map(([key,label]) => <label key={key}><div><strong>{label}</strong><small>{key === "orders" ? "Alert me when a customer places an order" : key === "payments" ? "Settlement and payment activity" : "Promotions from HealthyHub"}</small></div><span className="shopx-switch"><input type="checkbox" checked={Boolean(notificationPrefs[key])} onChange={(event) => saveNotifications({ ...notificationPrefs, [key]: event.target.checked })} /><span /></span></label>)}</div></>}

          {panel === "security" && <><div className="shopx-card__head"><div><h2>Workspace</h2><p>Shop owner console access.</p></div></div><div className="shopx-securityrow"><span><Icon name="shield" size={18} /></span><div><strong>Shop workspace</strong><small>This console opens directly to shop owner tools.</small></div><span className="shopx-pill shopx-pill--green">Active</span></div></>}
        </section>
      </div>
    </div>
  );
}

function ReviewsView({ data, shop, notify }: { data: ShopOwnerData; shop: PortalShop; notify: (message: string, tone?: "success" | "info" | "warning" | "error") => void }) {
  const [tab, setTab] = useState<"all" | "unanswered" | "reported">("all");
  const [replyFor, setReplyFor] = useState<PortalReview | null>(null);
  const [replyText, setReplyText] = useState("");
  const [saving, setSaving] = useState(false);

  const reviews = useMemo(
    () => [...data.reviews].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [data.reviews]
  );
  const counts = {
    all: reviews.length,
    unanswered: reviews.filter((review) => !review.ownerReply).length,
    reported: reviews.filter((review) => review.isReported).length,
  };
  const average = reviews.length
    ? Number((reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length).toFixed(1))
    : 0;
  const fiveStar = reviews.filter((review) => review.rating >= 5).length;
  const visible = reviews.filter((review) => {
    if (tab === "unanswered") return !review.ownerReply;
    if (tab === "reported") return review.isReported;
    return true;
  });

  const patchReview = (id: string, patch: Partial<PortalReview>) => {
    data.setReviews((prev) => prev.map((review) => (review.id === id ? { ...review, ...patch } : review)));
  };

  const openReply = (review: PortalReview) => {
    setReplyFor(review);
    setReplyText(review.ownerReply || "");
  };

  const saveReply = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!replyFor) return;
    const text = replyText.trim();
    if (!text) return notify("Write a reply before saving.", "info");
    setSaving(true);
    const now = new Date().toISOString();
    const { error } = await supabase
      .from("reviews")
      .update({ owner_reply: text, replied_at: now, is_addressed: true })
      .eq("id", replyFor.id)
      .eq("shop_id", shop.id);
    setSaving(false);
    if (error) return notify(error.message, "info");
    patchReview(replyFor.id, { ownerReply: text, repliedAt: now, isAddressed: true });
    setReplyFor(null);
    setReplyText("");
    notify("Reply published to the customer.", "success");
  };

  const toggleAddressed = async (review: PortalReview) => {
    const next = !review.isAddressed;
    const { error } = await supabase.from("reviews").update({ is_addressed: next }).eq("id", review.id).eq("shop_id", shop.id);
    if (error) return notify(error.message, "info");
    patchReview(review.id, { isAddressed: next });
  };

  const toggleReported = async (review: PortalReview) => {
    const next = !review.isReported;
    const { error } = await supabase
      .from("reviews")
      .update({ is_reported: next, reported_reason: next ? "Flagged by shop owner for review" : null })
      .eq("id", review.id)
      .eq("shop_id", shop.id);
    if (error) return notify(error.message, "info");
    patchReview(review.id, { isReported: next, reportedReason: next ? "Flagged by shop owner for review" : undefined });
    notify(next ? "Review flagged for HealthyHub review." : "Review flag removed.", "success");
  };

  return (
    <div>
      <div className="shopx-sectionhead">
        <div><span className="shopx-eyebrow">Feedback</span><h1>Reviews</h1><p>Reply to customers and keep your shop rating healthy.</p></div>
      </div>
      <div className="shopx-kpis shopx-kpis--small">
        <KpiCard icon="star" label="Average Rating" value={average > 0 ? `${average.toFixed(1)} / 5` : "No ratings"} hint={`${fiveStar} five-star reviews`} tone="amber" />
        <KpiCard icon="profile" label="Total Reviews" value={String(reviews.length)} hint="All time" tone="green" />
        <KpiCard icon="bell" label="Unanswered" value={String(counts.unanswered)} hint="Awaiting your reply" tone="blue" />
        <KpiCard icon="alert" label="Flagged" value={String(counts.reported)} hint="Sent for review" tone="violet" />
      </div>
      <div className="shopx-tabs">
        {(["all", "unanswered", "reported"] as const).map((value) => (
          <button type="button" key={value} className={tab === value ? "is-active" : ""} onClick={() => setTab(value)}>
            {value === "all" ? "All reviews" : value[0].toUpperCase() + value.slice(1)}
            <span>{counts[value]}</span>
          </button>
        ))}
      </div>
      {visible.length === 0 ? (
        <div className="shopx-card"><EmptyState icon="star" title="No reviews here" text="Customer feedback will appear as soon as orders are reviewed." /></div>
      ) : (
        <div className="shopx-card">
          <div className="shopx-table-wrap">
            <div style={{ display: "grid", gap: "1rem" }}>
              {visible.map((review) => (
                <article key={review.id} className="shopx-review" style={{ border: "1px solid #e2e8f0", borderRadius: 12, padding: "1rem" }}>
                  <div style={{ display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap" }}>
                    <span className="shopx-avatar">{initials(review.customerName)}</span>
                    <div style={{ flex: 1, minWidth: 160 }}>
                      <strong>{review.customerName}</strong>
                      <small style={{ display: "block", color: "#64748b" }}>
                        {formatDate(review.createdAt)} · {review.category.replace(/_/g, " ")}
                        {review.foodItemName ? ` · ${review.foodItemName}` : ""}
                      </small>
                    </div>
                    <span style={{ display: "inline-flex", gap: 2, color: "#f59e0b" }} aria-label={`${review.rating} out of 5`}>
                      {[1, 2, 3, 4, 5].map((value) => <span key={value} style={{ opacity: value <= review.rating ? 1 : 0.25 }}><Icon name="star" size={15} /></span>)}
                    </span>
                    <span className={`shopx-pill ${review.ownerReply ? "shopx-pill--green" : "shopx-pill--amber"}`}>
                      {review.ownerReply ? "Replied" : "Needs reply"}
                    </span>
                    {review.isReported && <span className="shopx-pill shopx-pill--red">Flagged</span>}
                  </div>
                  {review.comment && <p style={{ margin: "0.75rem 0", color: "#334155" }}>{review.comment}</p>}
                  {review.ownerReply && (
                    <div style={{ background: "#f8fafc", borderLeft: "3px solid #16a34a", padding: "0.6rem 0.8rem", borderRadius: 8, margin: "0.5rem 0" }}>
                      <strong style={{ fontSize: "0.85rem" }}>Your reply</strong>
                      <p style={{ margin: "0.25rem 0", color: "#334155" }}>{review.ownerReply}</p>
                      <small style={{ color: "#64748b" }}>{formatDate(review.repliedAt)}</small>
                    </div>
                  )}
                  <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                    <button type="button" className="shopx-btn shopx-btn--soft shopx-btn--sm" onClick={() => openReply(review)}>{review.ownerReply ? "Edit reply" : "Reply"}</button>
                    <button type="button" className="shopx-btn shopx-btn--ghost shopx-btn--sm" onClick={() => void toggleAddressed(review)}>{review.isAddressed ? "Mark unaddressed" : "Mark addressed"}</button>
                    <button type="button" className="shopx-btn shopx-btn--ghost shopx-btn--sm" onClick={() => void toggleReported(review)}>{review.isReported ? "Remove flag" : "Flag review"}</button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      )}
      {replyFor && (
        <div className="shopx-modal-layer">
          <form className="shopx-modal shopx-modal--sm" onSubmit={saveReply}>
            <div className="shopx-modal__head">
              <div><h2>Reply to {replyFor.customerName}</h2><p>Your reply is shown publicly with the review.</p></div>
              <button type="button" className="shopx-icon-btn" onClick={() => setReplyFor(null)} aria-label="Close"><Icon name="close" size={18} /></button>
            </div>
            <label>Your reply<textarea rows={4} required value={replyText} onChange={(event) => setReplyText(event.target.value)} placeholder="Thank you for the feedback..." /></label>
            <div className="shopx-modal__actions">
              <button type="button" className="shopx-btn shopx-btn--ghost" onClick={() => setReplyFor(null)}>Cancel</button>
              <button type="submit" className="shopx-btn shopx-btn--primary" disabled={saving}>{saving ? "Saving..." : "Publish reply"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

function ReportsView({ orders, products, shop, notify }: { orders: PortalOrder[]; products: PortalProduct[]; shop: PortalShop; notify: (message: string, tone?: "success" | "info" | "warning" | "error") => void }) {
  const [range, setRange] = useState<"7d" | "30d" | "all">("30d");
  const now = new Date();
  const filtered = useMemo(() => {
    if (range === "all") return orders;
    const start = new Date(now.getTime() - (range === "7d" ? 6 : 29) * 86400000);
    start.setHours(0, 0, 0, 0);
    return orders.filter((order) => new Date(order.createdAt).getTime() >= start.getTime());
  }, [now, orders, range]);
  const completed = filtered.filter((order) => isCompletedOrder(order.orderStatus));
  const cancelled = filtered.filter((order) => isCancelledOrder(order.orderStatus));
  const gross = completed.reduce((sum, order) => sum + order.totalAmount, 0);
  const net = completed.reduce((sum, order) => sum + order.netAmount, 0);
  const commission = completed.reduce((sum, order) => sum + order.commissionAmount, 0);
  const aov = completed.length ? Math.round(gross / completed.length) : 0;
  const customerMetrics = useMemo(() => getCustomerMetrics(filtered), [filtered]);
  const topItems = useMemo(() => {
    const map = new Map<string, { name: string; quantity: number; revenue: number }>();
    completed.forEach((order) => order.items?.forEach((item) => {
      const entry = map.get(item.productName) || { name: item.productName, quantity: 0, revenue: 0 };
      entry.quantity += item.quantity;
      entry.revenue += item.subtotal;
      map.set(item.productName, entry);
    }));
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [completed]);

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ["Order", "Date", "Customer", "Phone", "Status", "Items", "Gross", "Commission", "Net"],
      ...filtered.map((order) => [
        order.orderNumber,
        formatDate(order.createdAt),
        order.customerName,
        order.customerPhone,
        ORDER_STATUS_LABELS[order.orderStatus],
        order.items?.length || 0,
        order.totalAmount,
        order.commissionAmount,
        order.netAmount,
      ]),
    ];
    downloadCsv(`healthyhub-${shop.slug}-orders-${range}.csv`, rows);
    notify("Order report downloaded.", "success");
  };

  const printReport = () => {
    const rows = topItems.map((item, index) => `<tr><td>${index + 1}</td><td>${escapeHtml(item.name)}</td><td class="right">${item.quantity}</td><td class="right">${formatINR(item.revenue)}</td></tr>`).join("");
    const ok = openPrintWindow(`Sales report ${shop.name}`, `
      <div class="head"><div><h1>${escapeHtml(shop.name)}</h1><p>${escapeHtml(shop.address)}, ${escapeHtml(shop.locality)}</p><p>${escapeHtml(shop.phone)}</p></div><div class="right"><span class="badge">SALES REPORT</span><p>${range === "7d" ? "Last 7 days" : range === "30d" ? "Last 30 days" : "All time"}</p><p>${formatDate(now.toISOString())}</p></div></div>
      <h2>Summary</h2>
      <table><tbody>
        <tr><td>Gross sales</td><td class="right">${formatINR(gross)}</td></tr>
        <tr><td>Platform commission</td><td class="right">-${formatINR(commission)}</td></tr>
        <tr><td>Net earnings</td><td class="right"><strong>${formatINR(net)}</strong></td></tr>
        <tr><td>Completed orders</td><td class="right">${completed.length}</td></tr>
        <tr><td>Cancelled / rejected</td><td class="right">${cancelled.length}</td></tr>
        <tr><td>Average order value</td><td class="right">${formatINR(aov)}</td></tr>
        <tr><td>Unique customers</td><td class="right">${customerMetrics.totalOrderingCustomers} (${customerMetrics.completedCustomers} completed)</td></tr>
      </tbody></table>
      <h2>Product performance</h2>
      <table><thead><tr><th>#</th><th>Product</th><th class="right">Qty sold</th><th class="right">Revenue</th></tr></thead><tbody>${rows || `<tr><td colspan="4" class="muted">No completed sales in this period</td></tr>`}</tbody></table>
      <p class="muted">Generated by HealthyHub Shop Partner.</p>
    `);
    if (!ok) notify("Allow pop-ups to print the report.", "info");
  };

  return (
    <div>
      <div className="shopx-sectionhead">
        <div><span className="shopx-eyebrow">Reports</span><h1>Business Reports</h1><p>Export sales, order and product performance.</p></div>
        <div className="shopx-segmented">
          {(["7d", "30d", "all"] as const).map((value) => (
            <button type="button" key={value} className={range === value ? "is-active" : ""} onClick={() => setRange(value)}>
              {value === "7d" ? "Last 7 days" : value === "30d" ? "Last 30 days" : "All time"}
            </button>
          ))}
        </div>
      </div>
      <div className="shopx-kpis shopx-kpis--small">
        <KpiCard icon="earnings" label="Gross Merchandise Value" value={formatINR(gross)} hint={`${completed.length} completed orders`} tone="green" />
        <KpiCard icon="trend" label="Net Payout Accrual" value={formatINR(net)} hint={`After ${formatINR(commission)} commission`} tone="blue" />
        <KpiCard icon="analytics" label="Average Order Value" value={formatINR(aov)} hint="Per completed pickup" tone="violet" />
        <KpiCard icon="profile" label="Total Ordering Customers" value={String(customerMetrics.totalOrderingCustomers)} hint={`${customerMetrics.completedCustomers} completed order customers`} tone="amber" />
      </div>
      <div className="shopx-grid shopx-grid--analytics">
        <section className="shopx-card">
          <div className="shopx-card__head"><div><h2>Accounting &amp; Tax Summary</h2><p>Financial breakdown for this period</p></div><span className="shopx-countpill">{formatINR(net)} net</span></div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "12px", padding: "8px 0" }}>
            <div style={{ padding: "10px 14px", background: "#f8faf9", borderRadius: "10px", border: "1px solid #e2ebe5" }}>
              <span style={{ fontSize: "11px", color: "#64748b" }}>Gross Revenue (GMV)</span>
              <strong style={{ display: "block", fontSize: "16px", color: "#0f172a", marginTop: "2px" }}>{formatINR(gross)}</strong>
              <small style={{ fontSize: "10px", color: "#94a3b8" }}>From {completed.length} completed orders</small>
            </div>
            <div style={{ padding: "10px 14px", background: "#f8faf9", borderRadius: "10px", border: "1px solid #e2ebe5" }}>
              <span style={{ fontSize: "11px", color: "#64748b" }}>Platform Commission (15%)</span>
              <strong style={{ display: "block", fontSize: "16px", color: "#b91c1c", marginTop: "2px" }}>-{formatINR(commission)}</strong>
              <small style={{ fontSize: "10px", color: "#94a3b8" }}>Platform service fee</small>
            </div>
            <div style={{ padding: "10px 14px", background: "#f8faf9", borderRadius: "10px", border: "1px solid #e2ebe5" }}>
              <span style={{ fontSize: "11px", color: "#64748b" }}>Taxable Sales (Net of 5% GST)</span>
              <strong style={{ display: "block", fontSize: "16px", color: "#0f172a", marginTop: "2px" }}>{formatINR(Math.round(gross * 100 / 105))}</strong>
              <small style={{ fontSize: "10px", color: "#94a3b8" }}>Est. GST component: {formatINR(gross - Math.round(gross * 100 / 105))}</small>
            </div>
            <div style={{ padding: "10px 14px", background: "#ecfdf5", borderRadius: "10px", border: "1px solid #a7f3d0" }}>
              <span style={{ fontSize: "11px", color: "#047857" }}>Net Settlement Due</span>
              <strong style={{ display: "block", fontSize: "16px", color: "#065f46", marginTop: "2px" }}>{formatINR(net)}</strong>
              <small style={{ fontSize: "10px", color: "#059669" }}>Disbursed weekly to linked account</small>
            </div>
          </div>
        </section>
        <section className="shopx-card">
          <div className="shopx-card__head"><div><h2>Export &amp; Print Hub</h2><p>Share this period with your accountant.</p></div></div>
          <div className="shopx-settlement">
            <div><span>Total Orders</span><strong>{filtered.length}</strong></div>
            <div><span>Items Sold</span><strong>{topItems.reduce((sum, item) => sum + item.quantity, 0)}</strong></div>
            <div><span>Period</span><strong>{range === "7d" ? "Last 7 days" : range === "30d" ? "Last 30 days" : "All time"}</strong></div>
          </div>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", marginTop: "1rem" }}>
            <button type="button" className="shopx-btn shopx-btn--primary" onClick={exportCsv}><Icon name="download" size={15} /> Download CSV Statement</button>
            <button type="button" className="shopx-btn shopx-btn--ghost" onClick={printReport}><Icon name="document" size={15} /> Print Accounting Report</button>
          </div>
        </section>
      </div>
      <section className="shopx-card">
        <div className="shopx-card__head"><div><h2>Product Performance</h2><p>By revenue in this period</p></div><span className="shopx-countpill">{products.length} products</span></div>
        {topItems.length === 0 ? (
          <EmptyState icon="menu" title="No sales in this period" text="Completed orders will populate product performance." compact />
        ) : (
          <div className="shopx-table-wrap">
            <table className="shopx-table">
              <thead><tr><th>#</th><th>Product</th><th>Qty sold</th><th>Revenue</th><th>Share</th></tr></thead>
              <tbody>{topItems.map((item, index) => (
                <tr key={item.name}>
                  <td>{index + 1}</td>
                  <td><strong>{item.name}</strong></td>
                  <td>{item.quantity}</td>
                  <td><strong>{formatINR(item.revenue)}</strong></td>
                  <td>{gross > 0 ? `${Math.round((item.revenue / gross) * 100)}%` : "—"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function NotificationsScreen({
  notifications,
  onRead,
  onReadAll,
  onOpenOrder,
}: {
  notifications: PortalNotification[];
  onRead: (item: PortalNotification) => Promise<void>;
  onReadAll: () => Promise<void>;
  onOpenOrder: (orderId: string) => void;
}) {
  const [tab, setTab] = useState<NotificationTab>("all");
  const visible = notifications.filter((item) => {
    if (tab === "all") return true;
    if (tab === "orders") return ["new_order","order_cancelled","order_status"].includes(item.type);
    if (tab === "payments") return item.type === "payment_received";
    return ["system","announcement"].includes(item.type);
  });
  const groups = [
    { label: "Today", items: visible.filter((item) => new Date(item.createdAt).toDateString() === new Date().toDateString()) },
    { label: "Earlier", items: visible.filter((item) => new Date(item.createdAt).toDateString() !== new Date().toDateString()) },
  ].filter((group) => group.items.length > 0);

  return (
    <div>
      <div className="shopx-sectionhead">
        <div><span className="shopx-eyebrow">Inbox</span><h1>Notifications</h1><p>Orders, payments and HealthyHub updates.</p></div>
        <button type="button" className="shopx-btn shopx-btn--ghost" onClick={() => void onReadAll()}><Icon name="check" size={15} /> Mark all as read</button>
      </div>
      <div className="shopx-tabs">{(['all','orders','payments','system'] as NotificationTab[]).map((value) => <button type="button" key={value} className={tab === value ? "is-active" : ""} onClick={() => setTab(value)}>{value === "all" ? "All" : value === "orders" ? "Orders" : value === "payments" ? "Payments" : "System"}<span>{value === "all" ? notifications.length : notifications.filter((item) => value === "orders" ? ["new_order","order_cancelled","delivery_assigned","order_status"].includes(item.type) : value === "payments" ? item.type === "payment_received" : ["system","announcement"].includes(item.type)).length}</span></button>)}</div>
      {visible.length === 0 ? <div className="shopx-card"><EmptyState icon="bell" title="No notifications here" text="You are all caught up. New updates will land here." /></div> : groups.map((group) => <div className="shopx-notgroup" key={group.label}><span>{group.label}</span>{group.items.map((item) => <button type="button" className={`shopx-notification ${item.isRead ? "" : "is-unread"}`} key={item.id} onClick={() => { void onRead(item); if (item.orderId) onOpenOrder(item.orderId); }}><span className="shopx-notification__icon"><Icon name={item.type === "payment_received" ? "wallet" : item.type === "new_order" ? "orders" : item.type === "announcement" ? "megaphone" : "bell"} size={19} /></span><div><strong>{item.title}</strong><p>{item.message || "Open HealthyHub for more details."}</p><small>{timeAgo(item.createdAt)}</small></div>{!item.isRead && <i />}</button>)}</div>)}
    </div>
  );
}
