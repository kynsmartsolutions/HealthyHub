import { useEffect, useMemo, useState } from "react";
import { formatINR } from "../../../lib/format";
import { downloadCsv, slugify } from "../../../lib/shopowner";
import { shopSupabase as supabase } from "../../../lib/supabase";
import type { ShopOwnerData } from "../../../hooks/useShopOwnerData";
import type {
  PortalCustomerSubscription,
  PortalShop,
  PortalShopOffer,
  PortalSubscriptionDelivery,
  SubscriptionDeliveryStatus,
  PortalSubscriptionPayment,
  PortalSubscriptionPlan,
} from "../../../types/portal";
import { Icon } from "./ui";

type Notify = (message: string, tone?: "success" | "info" | "warning" | "error") => void;
type Tab = "overview" | "plans" | "subscribers" | "deliveries" | "payments";

const TABS: { id: Tab; label: string }[] = [
  { id: "overview", label: "Overview" },
  { id: "plans", label: "Plans" },
  { id: "subscribers", label: "Subscribers" },
  { id: "deliveries", label: "Pickups" },
  { id: "payments", label: "Payments" },
];

const SUB_STATUS_TONE: Record<string, string> = {
  active: "green",
  paused: "amber",
  cancelled: "red",
  expired: "grey",
  pending: "blue",
};

const DELIVERY_STATUS_LABEL: Record<SubscriptionDeliveryStatus, string> = {
  scheduled: "Scheduled",
  preparing: "Preparing",
  ready_for_pickup: "Ready for pickup",
  completed: "Completed",
  skipped: "Skipped",
  cancelled: "Cancelled",
};

const DELIVERY_TONE: Record<string, string> = {
  scheduled: "grey",
  preparing: "violet",
  ready_for_pickup: "teal",
  completed: "green",
  skipped: "amber",
  cancelled: "red",
};

function todayIso(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset();
  return new Date(now.getTime() - offset * 60000).toISOString().slice(0, 10);
}

function formatDate(value?: string): string {
  if (!value) return "—";
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function planDeliveries(plan: PortalSubscriptionPlan): number {
  return plan.totalDeliveries || plan.durationDays * plan.deliveriesPerDay;
}

function subscriberCount(planId: string, subs: PortalCustomerSubscription[]): number {
  return subs.filter((sub) => sub.planId === planId && (sub.status === "active" || sub.status === "paused")).length;
}

function Stat({ icon, label, value, hint, tone }: { icon: Parameters<typeof Icon>[0]["name"]; label: string; value: string; hint: string; tone: string }) {
  return (
    <article className={`shopx-kpi shopx-kpi--${tone}`}>
      <span className="shopx-kpi__icon"><Icon name={icon} size={21} /></span>
      <div><span>{label}</span><strong>{value}</strong><small>{hint}</small></div>
    </article>
  );
}

function Empty({ icon, title, text }: { icon: Parameters<typeof Icon>[0]["name"]; title: string; text: string }) {
  return (
    <div className="shopx-empty">
      <span><Icon name={icon} size={24} /></span>
      <div><strong>{title}</strong><p>{text}</p></div>
    </div>
  );
}

interface PlanForm {
  name: string;
  description: string;
  price: string;
  billingCycle: PortalSubscriptionPlan["billingCycle"];
  durationDays: string;
  deliveriesPerDay: string;
  dailyQuantity: string;
  benefits: string;
  discountPercent: string;
  maxSubscribers: string;
  isActive: boolean;
  productIds: string[];
}

const EMPTY_PLAN: PlanForm = {
  name: "",
  description: "",
  price: "",
  billingCycle: "monthly",
  durationDays: "30",
  deliveriesPerDay: "1",
  dailyQuantity: "1",
  benefits: "",
  discountPercent: "0",
  maxSubscribers: "",
  isActive: true,
  productIds: [],
};

function planToForm(plan: PortalSubscriptionPlan): PlanForm {
  return {
    name: plan.name,
    description: plan.description || "",
    price: String(plan.price),
    billingCycle: plan.billingCycle,
    durationDays: String(plan.durationDays),
    deliveriesPerDay: String(plan.deliveriesPerDay),
    dailyQuantity: String(plan.dailyQuantity),
    benefits: plan.benefits.join(", "),
    discountPercent: String(plan.discountPercent),
    maxSubscribers: plan.maxSubscribers != null ? String(plan.maxSubscribers) : "",
    isActive: plan.isActive,
    productIds: plan.products.map((item) => item.productId || "").filter(Boolean),
  };
}

export function SubscriptionsView({
  data,
  shop,
  notify,
  initialTab,
  initialSubFilter,
}: {
  data: ShopOwnerData;
  shop: PortalShop;
  notify: Notify;
  initialTab?: string;
  initialSubFilter?: string;
}) {
  const resolveTab = (value?: string): Tab => {
    if (value === "plans" || value === "subscribers" || value === "deliveries" || value === "pickups" || value === "payments") {
      return value === "pickups" ? "deliveries" : value;
    }
    return "overview";
  };
  const [tab, setTab] = useState<Tab>(() => resolveTab(initialTab));
  const today = todayIso();
  const plans = data.subscriptionPlans;
  const subs = data.subscriptions;
  const deliveries = data.subscriptionDeliveries;
  const payments = data.subscriptionPayments;

  const activeSubs = subs.filter((sub) => sub.status === "active");
  const pausedSubs = subs.filter((sub) => sub.status === "paused");
  const todayDeliveries = deliveries.filter((entry) => entry.scheduledDate === today && !["cancelled", "skipped"].includes(entry.status));
  const upcomingDeliveries = deliveries.filter((entry) => entry.scheduledDate > today && entry.status === "scheduled");
  const pendingPayments = payments.filter((payment) => payment.status === "pending");
  const paidThisMonth = payments.filter((payment) => {
    if (payment.status !== "paid") return false;
    const when = payment.paidAt || payment.createdAt;
    const date = new Date(when);
    const now = new Date();
    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
  });
  const collected = paidThisMonth.reduce((sum, payment) => sum + payment.amount, 0);
  const pendingAmount = pendingPayments.reduce((sum, payment) => sum + payment.amount, 0);
  const expiring = activeSubs.filter((sub) => {
    const days = Math.ceil((new Date(`${sub.endDate}T00:00:00`).getTime() - Date.now()) / 86400000);
    return days >= 0 && days <= 7;
  });

  const [planForm, setPlanForm] = useState<PlanForm>(EMPTY_PLAN);
  const [editingPlan, setEditingPlan] = useState<PortalSubscriptionPlan | null>(null);
  const [planModal, setPlanModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [subQuery, setSubQuery] = useState("");
  const [subStatus, setSubStatus] = useState<"all" | "ended" | PortalCustomerSubscription["status"]>(() => {
    const value = initialSubFilter;
    if (value === "active" || value === "paused" || value === "cancelled" || value === "expired" || value === "pending" || value === "ended") return value;
    return "all";
  });
  const [detailId, setDetailId] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<PortalCustomerSubscription | null>(null);
  const [cancelReason, setCancelReason] = useState("");

  const [deliveryDate, setDeliveryDate] = useState(today);
  const [deliveryStatus, setDeliveryStatus] = useState<"all" | "open" | SubscriptionDeliveryStatus>("open");
  const [busyDelivery, setBusyDelivery] = useState<string | null>(null);
  const [paymentFilter, setPaymentFilter] = useState<"all" | PortalSubscriptionPayment["status"]>("all");

  useEffect(() => {
    setTab(resolveTab(initialTab));
  }, [initialTab]);

  useEffect(() => {
    const value = initialSubFilter;
    if (value === "active" || value === "paused" || value === "cancelled" || value === "expired" || value === "pending" || value === "ended") {
      setSubStatus(value);
    } else {
      setSubStatus("all");
    }
  }, [initialSubFilter]);

  const detail = subs.find((sub) => sub.id === detailId) || null;
  const detailPayments = detail ? payments.filter((payment) => payment.subscriptionId === detail.id) : [];
  const detailDeliveries = detail ? deliveries.filter((entry) => entry.subscriptionId === detail.id) : [];

  const filteredSubs = useMemo(() => {
    const query = subQuery.trim().toLowerCase();
    return subs.filter((sub) => {
      if (subStatus === "ended") {
        if (!["cancelled", "expired"].includes(sub.status)) return false;
      } else if (subStatus !== "all" && sub.status !== subStatus) {
        return false;
      }
      if (!query) return true;
      return (
        sub.customerName.toLowerCase().includes(query) ||
        sub.customerPhone.includes(query) ||
        sub.subscriptionNumber.toLowerCase().includes(query) ||
        sub.planName.toLowerCase().includes(query)
      );
    });
  }, [subs, subQuery, subStatus]);

  const visibleDeliveries = useMemo(() => {
    const upcoming = initialSubFilter === "upcoming" && tab === "deliveries";
    return deliveries
      .filter((entry) => (upcoming ? entry.scheduledDate >= today : entry.scheduledDate === deliveryDate))
      .filter((entry) => {
        if (upcoming) return entry.status === "scheduled";
        if (deliveryStatus === "all") return true;
        if (deliveryStatus === "open") return !["completed", "cancelled", "skipped"].includes(entry.status);
        return entry.status === deliveryStatus;
      })
      .sort((a, b) =>
        upcoming
          ? a.scheduledDate.localeCompare(b.scheduledDate) || a.deliverySequence - b.deliverySequence
          : a.deliverySequence - b.deliverySequence
      );
  }, [deliveries, deliveryDate, deliveryStatus, initialSubFilter, tab, today]);

  const visiblePayments = useMemo(() => {
    return paymentFilter === "all" ? payments : payments.filter((payment) => payment.status === paymentFilter);
  }, [payments, paymentFilter]);

  const topPlans = useMemo(() => {
    return [...plans].sort((a, b) => subscriberCount(b.id, subs) - subscriberCount(a.id, subs)).slice(0, 4);
  }, [plans, subs]);

  const openNewPlan = () => {
    setEditingPlan(null);
    setPlanForm(EMPTY_PLAN);
    setPlanModal(true);
  };

  const openEditPlan = (plan: PortalSubscriptionPlan) => {
    setEditingPlan(plan);
    setPlanForm(planToForm(plan));
    setPlanModal(true);
  };

  const savePlan = async (event: React.FormEvent) => {
    event.preventDefault();
    const price = Number(planForm.price);
    const durationDays = Math.round(Number(planForm.durationDays));
    const deliveriesPerDay = Math.round(Number(planForm.deliveriesPerDay));
    const dailyQuantity = Math.round(Number(planForm.dailyQuantity));
    const discountPercent = Number(planForm.discountPercent || 0);
    const maxSubscribers = planForm.maxSubscribers.trim() ? Math.round(Number(planForm.maxSubscribers)) : null;
    if (!planForm.name.trim()) return notify("Plan name is required.", "info");
    if (!Number.isFinite(price) || price < 0) return notify("Enter a valid plan price.", "info");
    if (!Number.isFinite(durationDays) || durationDays < 1 || durationDays > 365) return notify("Duration must be between 1 and 365 days.", "info");
    if (!Number.isFinite(deliveriesPerDay) || deliveriesPerDay < 1 || deliveriesPerDay > 6) return notify("Pickups per day must be between 1 and 6.", "info");
    if (!Number.isFinite(dailyQuantity) || dailyQuantity < 1 || dailyQuantity > 100) return notify("Daily quantity must be between 1 and 100.", "info");
    if (discountPercent < 0 || discountPercent > 100) return notify("Discount must be between 0 and 100%.", "info");
    if (maxSubscribers != null && (!Number.isFinite(maxSubscribers) || maxSubscribers < 1)) return notify("Subscriber limit must be at least 1.", "info");

    const selectedProducts = data.products.filter((product) => planForm.productIds.includes(product.id));
    const payload = {
      shop_id: shop.id,
      name: planForm.name.trim(),
      description: planForm.description.trim() || null,
      price,
      billing_cycle: planForm.billingCycle,
      duration_days: durationDays,
      deliveries_per_day: deliveriesPerDay,
      daily_quantity: dailyQuantity,
      total_deliveries: durationDays * deliveriesPerDay,
      products: selectedProducts.map((product) => ({
        product_id: product.id,
        name: product.name,
        category: product.category,
        quantity: dailyQuantity,
      })),
      meals: selectedProducts.map((product) => ({
        product_id: product.id,
        name: product.name,
        category: product.category,
      })),
      benefits: planForm.benefits.split(",").map((benefit) => benefit.trim()).filter(Boolean),
      customization_options: [],
      discount_percent: discountPercent,
      max_subscribers: maxSubscribers,
      is_active: planForm.isActive,
      updated_at: new Date().toISOString(),
    };

    setSaving(true);
    const result = editingPlan
      ? await supabase.from("subscription_plans").update(payload).eq("id", editingPlan.id).eq("shop_id", shop.id)
      : await supabase.from("subscription_plans").insert(payload);
    setSaving(false);
    if (result.error) return notify(result.error.message, "info");
    setPlanModal(false);
    notify(editingPlan ? "Subscription plan updated." : "Subscription plan created.", "success");
    void data.reload({ silent: true });
  };

  const togglePlan = async (plan: PortalSubscriptionPlan) => {
    const { error } = await supabase
      .from("subscription_plans")
      .update({ is_active: !plan.isActive, updated_at: new Date().toISOString() })
      .eq("id", plan.id)
      .eq("shop_id", shop.id);
    if (error) return notify(error.message, "info");
    notify(plan.isActive ? "Plan hidden from customers." : "Plan is now live.", "success");
    void data.reload({ silent: true });
  };

  const deletePlan = async (plan: PortalSubscriptionPlan) => {
    if (subscriberCount(plan.id, subs) > 0) {
      notify("This plan has subscribers. Deactivate it instead of deleting.", "warning");
      return;
    }
    if (!window.confirm(`Delete "${plan.name}"? This cannot be undone.`)) return;
    const { error } = await supabase.from("subscription_plans").delete().eq("id", plan.id).eq("shop_id", shop.id);
    if (error) return notify(error.message, "info");
    notify("Plan deleted.", "success");
    void data.reload({ silent: true });
  };

  const updateSubscription = async (sub: PortalCustomerSubscription, patch: Record<string, unknown>, message: string) => {
    const { error } = await supabase
      .from("customer_subscriptions")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", sub.id)
      .eq("shop_id", shop.id);
    if (error) return notify(error.message, "info");
    notify(message, "success");
    void data.reload({ silent: true });
  };

  const pauseSub = (sub: PortalCustomerSubscription) =>
    updateSubscription(sub, { status: "paused", paused_at: new Date().toISOString() }, `${sub.customerName}'s subscription paused.`);

  const resumeSub = (sub: PortalCustomerSubscription) =>
    updateSubscription(
      sub,
      {
        status: "active",
        paused_at: null,
        next_delivery_date: sub.nextDeliveryDate && sub.nextDeliveryDate >= today ? sub.nextDeliveryDate : today,
      },
      `${sub.customerName}'s subscription resumed.`
    );

  const renewSub = async (sub: PortalCustomerSubscription) => {
    setSaving(true);
    const { error } = await supabase.rpc("renew_customer_subscription", { p_subscription_id: sub.id });
    setSaving(false);
    if (error) return notify(error.message, "info");
    notify(`${sub.customerName}'s plan renewed.`, "success");
    void data.reload({ silent: true });
  };

  const submitCancel = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!cancelling) return;
    if (!cancelReason.trim()) return notify("Add a cancellation reason.", "info");
    setSaving(true);
    const now = new Date().toISOString();
    const { error } = await supabase
      .from("customer_subscriptions")
      .update({
        status: "cancelled",
        cancelled_at: now,
        cancellation_reason: cancelReason.trim(),
        updated_at: now,
      })
      .eq("id", cancelling.id)
      .eq("shop_id", shop.id);
    if (!error) {
      await supabase
        .from("subscription_deliveries")
        .update({ status: "cancelled", updated_at: now })
        .eq("subscription_id", cancelling.id)
        .in("status", ["scheduled", "preparing", "ready_for_pickup"]);
    }
    setSaving(false);
    if (error) return notify(error.message, "info");
    setCancelling(null);
    setCancelReason("");
    notify("Subscription cancelled.", "success");
    void data.reload({ silent: true });
  };

  const markPaymentPaid = async (payment: PortalSubscriptionPayment) => {
    const now = new Date().toISOString();
    const { error } = await supabase
      .from("subscription_payments")
      .update({ status: "paid", paid_at: now, payment_method: "manual", updated_at: now })
      .eq("id", payment.id)
      .eq("shop_id", shop.id);
    if (error) return notify(error.message, "info");
    const sub = subs.find((entry) => entry.id === payment.subscriptionId);
    if (sub) {
      const otherPending = payments.some(
        (entry) => entry.subscriptionId === sub.id && entry.id !== payment.id && entry.status === "pending"
      );
      if (!otherPending) {
        await supabase
          .from("customer_subscriptions")
          .update({ payment_status: "paid", updated_at: now })
          .eq("id", sub.id)
          .eq("shop_id", shop.id);
      }
    }
    notify("Payment marked as received.", "success");
    void data.reload({ silent: true });
  };

  const nextDeliveryFor = (subId: string, afterDate: string): string | undefined => {
    return deliveries
      .filter((entry) => entry.subscriptionId === subId && entry.scheduledDate > afterDate && entry.status === "scheduled")
      .sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))[0]?.scheduledDate;
  };

  const advanceDelivery = async (delivery: PortalSubscriptionDelivery, status: SubscriptionDeliveryStatus) => {
    const now = new Date().toISOString();
    const patch: Record<string, unknown> = { status, updated_at: now };
    if (status === "preparing") patch.prepared_at = now;
    if (status === "ready_for_pickup") patch.ready_at = now;
    if (status === "completed") patch.completed_at = now;
    setBusyDelivery(delivery.id);
    const { error } = await supabase
      .from("subscription_deliveries")
      .update(patch)
      .eq("id", delivery.id)
      .eq("shop_id", shop.id);
    if (status === "completed" && !error) {
      const sub = subs.find((entry) => entry.id === delivery.subscriptionId);
      if (sub) {
        const remaining = Math.max(0, sub.remainingDeliveries - 1);
        const next = nextDeliveryFor(sub.id, delivery.scheduledDate);
        await supabase
          .from("customer_subscriptions")
          .update({
            remaining_deliveries: remaining,
            next_delivery_date: next || null,
            status: remaining <= 0 ? "expired" : sub.status,
            updated_at: now,
          })
          .eq("id", sub.id)
          .eq("shop_id", shop.id);
      }
    }
    setBusyDelivery(null);
    if (error) return notify(error.message, "info");
    notify(`Pickup marked ${DELIVERY_STATUS_LABEL[status].toLowerCase()}.`, "success");
    void data.reload({ silent: true });
  };

  const exportPayments = () => {
    downloadCsv("healthyhub-subscription-payments.csv", [
      ["Subscription", "Customer", "Phone", "Amount", "Status", "Method", "Paid at", "Created at"],
      ...visiblePayments.map((payment) => {
        const sub = subs.find((entry) => entry.id === payment.subscriptionId);
        return [
          sub?.subscriptionNumber || payment.subscriptionId,
          sub?.customerName || "",
          sub?.customerPhone || "",
          payment.amount,
          payment.status,
          payment.paymentMethod,
          payment.paidAt ? new Date(payment.paidAt).toLocaleString("en-IN") : "",
          new Date(payment.createdAt).toLocaleString("en-IN"),
        ];
      }),
    ]);
  };

  return (
    <div>
      <div className="shopx-sectionhead">
        <div>
          <span className="shopx-eyebrow">Recurring revenue</span>
          <h1>Meal Subscriptions</h1>
          <p>Create plans, manage subscribers and run every recurring pickup.</p>
        </div>
        <button type="button" className="shopx-btn shopx-btn--primary" onClick={openNewPlan}>
          <Icon name="plus" size={15} /> New plan
        </button>
      </div>

      <div className="shopx-tabs" style={{ marginBottom: "1rem" }}>
        {TABS.map((entry) => (
          <button type="button" key={entry.id} className={tab === entry.id ? "is-active" : ""} onClick={() => setTab(entry.id)}>
            {entry.label}
            {entry.id === "subscribers" && <span>{activeSubs.length}</span>}
            {entry.id === "deliveries" && <span>{todayDeliveries.length}</span>}
            {entry.id === "payments" && <span>{pendingPayments.length}</span>}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <>
          <section className="shopx-kpis shopx-kpis--small">
            <Stat icon="profile" label="Active Subscribers" value={String(activeSubs.length)} hint={`${pausedSubs.length} paused`} tone="green" />
            <Stat icon="clock" label="Today's Pickups" value={String(todayDeliveries.length)} hint={`${upcomingDeliveries.length} upcoming`} tone="blue" />
            <Stat icon="earnings" label="Collected This Month" value={formatINR(collected)} hint={`${formatINR(pendingAmount)} pending`} tone="violet" />
            <Stat icon="alert" label="Renewals Due" value={String(expiring.length)} hint="Ending within 7 days" tone="amber" />
          </section>

          <div className="shopx-grid shopx-grid--dashboard">
            <section className="shopx-card">
              <div className="shopx-card__head">
                <div><h2>Today's Subscription Pickups</h2><p>{formatDate(today)}</p></div>
                <button type="button" className="shopx-linkbtn" onClick={() => setTab("deliveries")}>Manage <Icon name="chevron" size={13} /></button>
              </div>
              {todayDeliveries.length === 0 ? (
                <Empty icon="clock" title="No pickups today" text="Scheduled subscription meals will appear here each morning." />
              ) : (
                <div className="shopx-table-wrap">
                  <table className="shopx-table">
                    <thead><tr><th>Customer</th><th>Items</th><th>Status</th></tr></thead>
                    <tbody>
                      {todayDeliveries.slice(0, 8).map((delivery) => {
                        const sub = subs.find((entry) => entry.id === delivery.subscriptionId);
                        return (
                          <tr key={delivery.id}>
                            <td><strong>{sub?.customerName || "Subscriber"}</strong><small>#{sub?.subscriptionNumber || "—"}</small></td>
                            <td><small>{delivery.items.map((item) => item.name).join(", ") || sub?.planName || "Meal"}</small></td>
                            <td><span className={`shopx-pill shopx-pill--${DELIVERY_TONE[delivery.status]}`}>{DELIVERY_STATUS_LABEL[delivery.status]}</span></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <aside className="shopx-sidecol">
              <section className="shopx-card">
                <div className="shopx-card__head"><div><h2>Plan Performance</h2><p>By active subscribers</p></div></div>
                {topPlans.length === 0 ? (
                  <Empty icon="document" title="No plans yet" text="Create your first subscription plan to start selling recurring meals." />
                ) : (
                  <div className="shopx-topitems">
                    {topPlans.map((plan, index) => (
                      <div key={plan.id} className="shopx-topitem">
                        <span className="shopx-topitem__rank">{index + 1}</span>
                        <span className="shopx-topitem__fallback"><Icon name="document" size={16} /></span>
                        <div><strong>{plan.name}</strong><small>{formatINR(plan.price)} · {plan.durationDays} days</small></div>
                        <b>{subscriberCount(plan.id, subs)}</b>
                      </div>
                    ))}
                  </div>
                )}
              </section>
              <section className="shopx-card">
                <div className="shopx-card__head"><div><h2>Recent Subscribers</h2></div><button type="button" className="shopx-linkbtn" onClick={() => setTab("subscribers")}>View all</button></div>
                {subs.length === 0 ? (
                  <Empty icon="profile" title="No subscribers yet" text="New subscriptions will appear here in real time." />
                ) : (
                  <div className="shopx-ridersmini">
                    {subs.slice(0, 4).map((sub) => (
                      <div key={sub.id}>
                        <span className="shopx-avatar">{sub.customerName.slice(0, 2).toUpperCase()}</span>
                        <div><strong>{sub.customerName}</strong><small>{sub.planName} · {sub.remainingDeliveries} left</small></div>
                        <span className={`shopx-pill shopx-pill--${SUB_STATUS_TONE[sub.status]}`}>{sub.status}</span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </aside>
          </div>
        </>
      )}

      {tab === "plans" && (
        <div className="shopx-card">
          <div className="shopx-card__head">
            <div><h2>Your Plans</h2><p>Active plans are visible on the HealthyHub customer site.</p></div>
          </div>
          {plans.length === 0 ? (
            <Empty icon="document" title="Create your first plan" text="Bundle meals into weekly, fortnightly or monthly plans with fixed pricing." />
          ) : (
            <div className="shopx-table-wrap">
              <table className="shopx-table">
                <thead><tr><th>Plan</th><th>Price</th><th>Schedule</th><th>Pickups</th><th>Subscribers</th><th>Status</th><th /></tr></thead>
                <tbody>
                  {plans.map((plan) => {
                    const count = subscriberCount(plan.id, subs);
                    return (
                      <tr key={plan.id}>
                        <td><strong>{plan.name}</strong><small>{plan.description || plan.billingCycle}</small></td>
                        <td><strong>{formatINR(plan.price)}</strong><small>{plan.discountPercent > 0 ? `${plan.discountPercent}% off` : plan.billingCycle}</small></td>
                        <td>{plan.durationDays} days<small>{plan.deliveriesPerDay}/day</small></td>
                        <td>{planDeliveries(plan)}<small>{plan.dailyQuantity} item{plan.dailyQuantity === 1 ? "" : "s"} per pickup</small></td>
                        <td>{count}{plan.maxSubscribers ? <small>of {plan.maxSubscribers}</small> : null}</td>
                        <td><span className={`shopx-pill shopx-pill--${plan.isActive ? "green" : "grey"}`}>{plan.isActive ? "Live" : "Hidden"}</span></td>
                        <td>
                          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                            <button type="button" className="shopx-minibtn" onClick={() => openEditPlan(plan)}>Edit</button>
                            <button type="button" className="shopx-minibtn" onClick={() => void togglePlan(plan)}>{plan.isActive ? "Hide" : "Publish"}</button>
                            <button type="button" className="shopx-minibtn" onClick={() => void deletePlan(plan)}>Delete</button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "subscribers" && (
        <>
          <div className="shopx-card">
            <div className="shopx-toolbar" style={{ display: "flex", gap: 10, flexWrap: "wrap", padding: "0 0 12px" }}>
              <input value={subQuery} onChange={(event) => setSubQuery(event.target.value)} placeholder="Search name, phone or subscription" style={{ flex: "1 1 240px" }} />
              <select value={subStatus} onChange={(event) => setSubStatus(event.target.value as typeof subStatus)}>
                <option value="all">All statuses</option>
                <option value="active">Active</option>
                <option value="paused">Paused</option>
                <option value="expired">Expired</option>
                <option value="cancelled">Cancelled</option>
                <option value="ended">History (ended)</option>
                <option value="pending">Pending</option>
              </select>
            </div>
            {filteredSubs.length === 0 ? (
              <Empty icon="profile" title="No subscribers found" text="Subscribers appear as soon as customers purchase a plan." />
            ) : (
              <div className="shopx-table-wrap">
                <table className="shopx-table">
                  <thead><tr><th>Subscriber</th><th>Plan</th><th>Period</th><th>Pickups left</th><th>Payment</th><th>Status</th><th /></tr></thead>
                  <tbody>
                    {filteredSubs.map((sub) => (
                      <tr key={sub.id}>
                        <td><strong>{sub.customerName}</strong><small>{sub.customerPhone}</small></td>
                        <td><strong>{sub.planName}</strong><small>#{sub.subscriptionNumber}</small></td>
                        <td>{formatDate(sub.startDate)}<small>to {formatDate(sub.endDate)}</small></td>
                        <td>{sub.remainingDeliveries}<small>Next {formatDate(sub.nextDeliveryDate)}</small></td>
                        <td><span className={`shopx-pill shopx-pill--${sub.paymentStatus === "paid" ? "green" : sub.paymentStatus === "pending" ? "amber" : "red"}`}>{sub.paymentStatus}</span></td>
                        <td><span className={`shopx-pill shopx-pill--${SUB_STATUS_TONE[sub.status]}`}>{sub.status}</span></td>
                        <td><button type="button" className="shopx-minibtn" onClick={() => setDetailId(sub.id)}>Manage</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {tab === "deliveries" && (
        <div className="shopx-card">
          <div className="shopx-card__head">
            <div><h2>Pickup Schedule</h2><p>Prepare and complete each recurring meal.</p></div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <input type="date" value={deliveryDate} onChange={(event) => setDeliveryDate(event.target.value)} />
              <select value={deliveryStatus} onChange={(event) => setDeliveryStatus(event.target.value as typeof deliveryStatus)}>
                <option value="open">Open</option>
                <option value="all">All statuses</option>
                <option value="scheduled">Scheduled</option>
                <option value="preparing">Preparing</option>
                <option value="ready_for_pickup">Ready</option>
                <option value="completed">Completed</option>
                <option value="skipped">Skipped</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>
          {visibleDeliveries.length === 0 ? (
            <Empty icon="clock" title="No pickups for this date" text="Choose another date or create a plan to generate a schedule." />
          ) : (
            <div className="shopx-table-wrap">
              <table className="shopx-table">
                <thead><tr><th>Customer</th><th>Items</th><th>Status</th><th>Actions</th></tr></thead>
                <tbody>
                  {visibleDeliveries.map((delivery) => {
                    const sub = subs.find((entry) => entry.id === delivery.subscriptionId);
                    const busy = busyDelivery === delivery.id;
                    return (
                      <tr key={delivery.id}>
                        <td><strong>{sub?.customerName || "Subscriber"}</strong><small>#{delivery.deliverySequence}</small></td>
                        <td><small>{delivery.items.map((item) => item.name).join(", ") || sub?.planName || "Meal"}</small></td>
                        <td><span className={`shopx-pill shopx-pill--${DELIVERY_TONE[delivery.status]}`}>{DELIVERY_STATUS_LABEL[delivery.status]}</span></td>
                        <td>
                          <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                            {delivery.status === "scheduled" && <button type="button" className="shopx-minibtn" disabled={busy} onClick={() => void advanceDelivery(delivery, "preparing")}>Prepare</button>}
                            {delivery.status === "preparing" && <button type="button" className="shopx-minibtn" disabled={busy} onClick={() => void advanceDelivery(delivery, "ready_for_pickup")}>Ready</button>}
                            {delivery.status === "ready_for_pickup" && (
                              <button type="button" className="shopx-minibtn" disabled={busy} onClick={() => void advanceDelivery(delivery, "completed")}>Completed</button>
                            )}
                            {!["completed", "cancelled", "skipped"].includes(delivery.status) && (
                              <button type="button" className="shopx-minibtn" disabled={busy} onClick={() => void advanceDelivery(delivery, "skipped")}>Skip</button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {tab === "payments" && (
        <div className="shopx-card">
          <div className="shopx-card__head">
            <div><h2>Subscription Payments</h2><p>Track plan payments collected by your shop.</p></div>
            <div style={{ display: "flex", gap: 8 }}>
              <select value={paymentFilter} onChange={(event) => setPaymentFilter(event.target.value as typeof paymentFilter)}>
                <option value="all">All</option>
                <option value="pending">Pending</option>
                <option value="paid">Paid</option>
                <option value="failed">Failed</option>
                <option value="refunded">Refunded</option>
              </select>
              <button type="button" className="shopx-btn shopx-btn--ghost shopx-btn--sm" onClick={exportPayments}>
                <Icon name="download" size={14} /> Export
              </button>
            </div>
          </div>
          {visiblePayments.length === 0 ? (
            <Empty icon="wallet" title="No payments in this view" text="Subscription payments will appear here once customers subscribe." />
          ) : (
            <div className="shopx-table-wrap">
              <table className="shopx-table">
                <thead><tr><th>Customer</th><th>Subscription</th><th>Amount</th><th>Method</th><th>Created</th><th>Status</th><th /></tr></thead>
                <tbody>
                  {visiblePayments.map((payment) => {
                    const sub = subs.find((entry) => entry.id === payment.subscriptionId);
                    return (
                      <tr key={payment.id}>
                        <td><strong>{sub?.customerName || "Subscriber"}</strong><small>{sub?.customerPhone}</small></td>
                        <td>#{sub?.subscriptionNumber || "—"}<small>{sub?.planName}</small></td>
                        <td><strong>{formatINR(payment.amount)}</strong></td>
                        <td>{payment.paymentMethod}</td>
                        <td>{new Date(payment.createdAt).toLocaleDateString("en-IN")}<small>{payment.paidAt ? `Paid ${new Date(payment.paidAt).toLocaleDateString("en-IN")}` : "Not paid"}</small></td>
                        <td><span className={`shopx-pill shopx-pill--${payment.status === "paid" ? "green" : payment.status === "pending" ? "amber" : "red"}`}>{payment.status}</span></td>
                        <td>{payment.status !== "paid" && <button type="button" className="shopx-minibtn" onClick={() => void markPaymentPaid(payment)}>Mark paid</button>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {planModal && (
        <div className="shopx-modal-layer">
          <form className="shopx-modal" onSubmit={savePlan}>
            <div className="shopx-modal__head">
              <div><h2>{editingPlan ? "Edit subscription plan" : "New subscription plan"}</h2><p>Customers see this plan on the HealthyHub subscriptions page.</p></div>
              <button type="button" className="shopx-icon-btn" onClick={() => setPlanModal(false)}><Icon name="close" size={18} /></button>
            </div>
            <div className="shopx-form__grid">
              <label>Plan name<input value={planForm.name} onChange={(event) => setPlanForm({ ...planForm, name: event.target.value })} required placeholder="14-Day Healthy Habit" /></label>
              <label>Price (₹)<input type="number" min="0" value={planForm.price} onChange={(event) => setPlanForm({ ...planForm, price: event.target.value })} required /></label>
              <label>Billing cycle
                <select value={planForm.billingCycle} onChange={(event) => setPlanForm({ ...planForm, billingCycle: event.target.value as PlanForm["billingCycle"] })}>
                  <option value="daily">Daily</option>
                  <option value="weekly">Weekly</option>
                  <option value="monthly">Monthly</option>
                  <option value="custom">Custom</option>
                </select>
              </label>
              <label>Duration (days)<input type="number" min="1" max="365" value={planForm.durationDays} onChange={(event) => setPlanForm({ ...planForm, durationDays: event.target.value })} required /></label>
              <label>Pickups per day<input type="number" min="1" max="6" value={planForm.deliveriesPerDay} onChange={(event) => setPlanForm({ ...planForm, deliveriesPerDay: event.target.value })} required /></label>
              <label>Quantity per pickup<input type="number" min="1" max="100" value={planForm.dailyQuantity} onChange={(event) => setPlanForm({ ...planForm, dailyQuantity: event.target.value })} required /></label>
              <label>Discount %<input type="number" min="0" max="100" value={planForm.discountPercent} onChange={(event) => setPlanForm({ ...planForm, discountPercent: event.target.value })} /></label>
              <label>Subscriber limit<input type="number" min="1" value={planForm.maxSubscribers} onChange={(event) => setPlanForm({ ...planForm, maxSubscribers: event.target.value })} placeholder="Unlimited" /><small>Leave blank for unlimited.</small></label>
            </div>
            <label>Description<textarea rows={2} value={planForm.description} onChange={(event) => setPlanForm({ ...planForm, description: event.target.value })} placeholder="Two weeks of consistent clean fuel." /></label>
            <label>Benefits<input value={planForm.benefits} onChange={(event) => setPlanForm({ ...planForm, benefits: event.target.value })} placeholder="Pause anytime, Macros included" /><small>Comma separated benefits.</small></label>
            <div>
              <span className="shopx-form__label">Meals included in this plan</span>
              {data.products.filter((product) => !product.isDeleted).length === 0 ? (
                <p className="shopx-muted">Add menu products first, then include them here.</p>
              ) : (
                <div className="shopx-chipgroup" style={{ maxHeight: 180, overflowY: "auto" }}>
                  {data.products.filter((product) => !product.isDeleted).map((product) => (
                    <button
                      type="button"
                      key={product.id}
                      className={`shopx-chip ${planForm.productIds.includes(product.id) ? "is-active" : ""}`}
                      onClick={() =>
                        setPlanForm((prev) => ({
                          ...prev,
                          productIds: prev.productIds.includes(product.id)
                            ? prev.productIds.filter((id) => id !== product.id)
                            : [...prev.productIds, product.id],
                        }))
                      }
                    >
                      {product.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <label className="shopx-checkline"><input type="checkbox" checked={planForm.isActive} onChange={(event) => setPlanForm({ ...planForm, isActive: event.target.checked })} /> Publish this plan to customers</label>
            <div className="shopx-modal__actions">
              <button type="button" className="shopx-btn shopx-btn--ghost" onClick={() => setPlanModal(false)}>Cancel</button>
              <button type="submit" className="shopx-btn shopx-btn--primary" disabled={saving}>{saving ? "Saving..." : editingPlan ? "Save plan" : "Create plan"}</button>
            </div>
          </form>
        </div>
      )}

      {detail && (
        <div className="shopx-modal-layer">
          <div className="shopx-modal">
            <div className="shopx-modal__head">
              <div><h2>{detail.customerName}</h2><p>#{detail.subscriptionNumber} · {detail.planName}</p></div>
              <button type="button" className="shopx-icon-btn" onClick={() => setDetailId(null)}><Icon name="close" size={18} /></button>
            </div>
            <div className="shopx-kpis shopx-kpis--small">
              <Stat icon="profile" label="Status" value={detail.status} hint={`${detail.remainingDeliveries} pickups left`} tone={detail.status === "active" ? "green" : "amber"} />
              <Stat icon="wallet" label="Plan value" value={formatINR(detail.planPrice * detail.quantity)} hint={detail.paymentStatus} tone="violet" />
            </div>
            <div className="shopx-settlement">
              <div><span>Phone</span><strong>{detail.customerPhone}</strong></div>
              <div><span>Period</span><strong>{formatDate(detail.startDate)} → {formatDate(detail.endDate)}</strong></div>
              <div><span>Next pickup</span><strong>{formatDate(detail.nextDeliveryDate)}</strong></div>
            </div>
            <div className="shopx-card__head" style={{ marginTop: 12 }}><div><h3>Preferences</h3></div></div>
            <p className="shopx-muted">
              {Object.entries(detail.customization).length === 0
                ? "No custom preferences recorded."
                : Object.entries(detail.customization).map(([key, value]) => `${key}: ${String(value)}`).join(" · ")}
            </p>
            <div className="shopx-card__head" style={{ marginTop: 12 }}><div><h3>Recent pickups</h3></div></div>
            {detailDeliveries.length === 0 ? (
              <p className="shopx-muted">No pickups generated yet.</p>
            ) : (
              <div className="shopx-stocklist">
                {detailDeliveries.slice(0, 5).map((entry) => (
                  <div key={entry.id}><div><strong>{formatDate(entry.scheduledDate)}</strong></div><span>{DELIVERY_STATUS_LABEL[entry.status]}</span></div>
                ))}
              </div>
            )}
            <div className="shopx-card__head" style={{ marginTop: 12 }}><div><h3>Payments</h3></div><span className="shopx-pill shopx-pill--grey">{detailPayments.length}</span></div>
            {detailPayments.length === 0 ? (
              <p className="shopx-muted">No payment rows yet.</p>
            ) : (
              <div className="shopx-stocklist">
                {detailPayments.map((payment) => (
                  <div key={payment.id}><div><strong>{formatINR(payment.amount)}</strong><small>{new Date(payment.createdAt).toLocaleDateString("en-IN")} · {payment.paymentMethod}</small></div><span>{payment.status}</span></div>
                ))}
              </div>
            )}
            <div className="shopx-modal__actions">
              {detail.status === "active" && <button type="button" className="shopx-btn shopx-btn--ghost" onClick={() => void pauseSub(detail)}>Pause</button>}
              {detail.status === "paused" && <button type="button" className="shopx-btn shopx-btn--primary" onClick={() => void resumeSub(detail)}>Resume</button>}
              <button type="button" className="shopx-btn shopx-btn--soft" disabled={saving} onClick={() => void renewSub(detail)}>Renew plan</button>
              {detail.status !== "cancelled" && <button type="button" className="shopx-btn shopx-btn--danger-soft" onClick={() => { setCancelling(detail); setCancelReason(""); }}>Cancel</button>}
              <button type="button" className="shopx-btn shopx-btn--ghost" onClick={() => setDetailId(null)}>Close</button>
            </div>
          </div>
        </div>
      )}

      {cancelling && (
        <div className="shopx-modal-layer">
          <form className="shopx-modal shopx-modal--sm" onSubmit={submitCancel}>
            <div className="shopx-modal__head">
              <div><h2>Cancel subscription?</h2><p>{cancelling.customerName}'s future pickups will be cancelled.</p></div>
              <button type="button" className="shopx-icon-btn" onClick={() => setCancelling(null)}><Icon name="close" size={18} /></button>
            </div>
            <label>Cancellation reason<textarea rows={3} value={cancelReason} onChange={(event) => setCancelReason(event.target.value)} required /></label>
            <div className="shopx-modal__actions">
              <button type="button" className="shopx-btn shopx-btn--ghost" onClick={() => setCancelling(null)}>Keep subscription</button>
              <button type="submit" className="shopx-btn shopx-btn--danger" disabled={saving}>{saving ? "Cancelling..." : "Cancel subscription"}</button>
            </div>
          </form>
        </div>
      )}

      <p className="shopx-tablefoot">{plans.length} plan{plans.length === 1 ? "" : "s"} · {activeSubs.length} active subscriber{activeSubs.length === 1 ? "" : "s"} · {todayDeliveries.length} pickup{todayDeliveries.length === 1 ? "" : "s"} today.</p>
    </div>
  );
}

export function ShopCouponsView({ data, shop, notify }: { data: ShopOwnerData; shop: PortalShop; notify: Notify }) {
  const [editing, setEditing] = useState<PortalShopOffer | null>(null);
  const [modal, setModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    code: "",
    discountType: "percentage" as PortalShopOffer["discountType"],
    discountValue: "10",
    minOrderAmount: "0",
    appliesTo: "all" as PortalShopOffer["appliesTo"],
    startsAt: "",
    endsAt: "",
    usageLimit: "",
    isActive: true,
  });

  const openNew = () => {
    setEditing(null);
    setForm({ title: "", description: "", code: "", discountType: "percentage", discountValue: "10", minOrderAmount: "0", appliesTo: "all", startsAt: "", endsAt: "", usageLimit: "", isActive: true });
    setModal(true);
  };

  const openEdit = (offer: PortalShopOffer) => {
    setEditing(offer);
    setForm({
      title: offer.title,
      description: offer.description || "",
      code: offer.code || "",
      discountType: offer.discountType,
      discountValue: String(offer.discountValue),
      minOrderAmount: String(offer.minOrderAmount),
      appliesTo: offer.appliesTo,
      startsAt: offer.startsAt ? offer.startsAt.slice(0, 16) : "",
      endsAt: offer.endsAt ? offer.endsAt.slice(0, 16) : "",
      usageLimit: offer.usageLimit != null ? String(offer.usageLimit) : "",
      isActive: offer.isActive,
    });
    setModal(true);
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const discountValue = Number(form.discountValue);
    if (!form.title.trim()) return notify("Offer title is required.", "info");
    if (!Number.isFinite(discountValue) || discountValue <= 0) return notify("Discount value must be greater than zero.", "info");
    if (form.discountType === "percentage" && discountValue > 100) return notify("Percentage discount cannot exceed 100%.", "info");
    if (form.startsAt && form.endsAt && new Date(form.endsAt) <= new Date(form.startsAt)) return notify("Offer end must be after the start.", "info");
    const payload = {
      shop_id: shop.id,
      title: form.title.trim(),
      description: form.description.trim() || null,
      code: form.code.trim() ? slugify(form.code).toUpperCase() : null,
      discount_type: form.discountType,
      discount_value: discountValue,
      min_order_amount: Math.max(0, Number(form.minOrderAmount) || 0),
      applies_to: form.appliesTo,
      product_ids: [],
      starts_at: form.startsAt ? new Date(form.startsAt).toISOString() : null,
      ends_at: form.endsAt ? new Date(form.endsAt).toISOString() : null,
      usage_limit: form.usageLimit.trim() ? Math.max(1, Number(form.usageLimit)) : null,
      is_active: form.isActive,
      updated_at: new Date().toISOString(),
    };
    setSaving(true);
    const result = editing
      ? await supabase.from("shop_offers").update(payload).eq("id", editing.id).eq("shop_id", shop.id)
      : await supabase.from("shop_offers").insert(payload);
    setSaving(false);
    if (result.error) return notify(result.error.message, "info");
    setModal(false);
    notify(editing ? "Offer updated." : "Offer created.", "success");
    void data.reload({ silent: true });
  };

  const toggle = async (offer: PortalShopOffer) => {
    const { error } = await supabase
      .from("shop_offers")
      .update({ is_active: !offer.isActive, updated_at: new Date().toISOString() })
      .eq("id", offer.id)
      .eq("shop_id", shop.id);
    if (error) return notify(error.message, "info");
    notify(offer.isActive ? "Offer deactivated." : "Offer activated.", "success");
    void data.reload({ silent: true });
  };

  const remove = async (offer: PortalShopOffer) => {
    if (!window.confirm(`Delete the offer "${offer.title}"?`)) return;
    const { error } = await supabase.from("shop_offers").delete().eq("id", offer.id).eq("shop_id", shop.id);
    if (error) return notify(error.message, "info");
    notify("Offer deleted.", "success");
    void data.reload({ silent: true });
  };

  return (
    <div className="shopx-card" style={{ marginTop: "1rem" }}>
      <div className="shopx-card__head">
        <div><h2>Coupon Codes</h2><p>Shop-wide offers for orders and subscriptions.</p></div>
        <button type="button" className="shopx-btn shopx-btn--primary shopx-btn--sm" onClick={openNew}><Icon name="plus" size={14} /> New coupon</button>
      </div>
      {data.offers.length === 0 ? (
        <Empty icon="megaphone" title="No coupon codes yet" text="Create a code like HEALTHY10 to give customers a shop-wide discount." />
      ) : (
        <div className="shopx-table-wrap">
          <table className="shopx-table">
            <thead><tr><th>Offer</th><th>Code</th><th>Discount</th><th>Min order</th><th>Window</th><th>Used</th><th>Status</th><th /></tr></thead>
            <tbody>
              {data.offers.map((offer) => {
                const notStarted = offer.startsAt ? new Date(offer.startsAt).getTime() > Date.now() : false;
                const expired = offer.endsAt ? new Date(offer.endsAt).getTime() < Date.now() : false;
                const state = !offer.isActive ? "Hidden" : expired ? "Expired" : notStarted ? "Scheduled" : "Live";
                return (
                  <tr key={offer.id}>
                    <td><strong>{offer.title}</strong><small>{offer.description || offer.appliesTo}</small></td>
                    <td>{offer.code || "—"}</td>
                    <td>{offer.discountType === "percentage" ? `${offer.discountValue}%` : formatINR(offer.discountValue)}</td>
                    <td>{formatINR(offer.minOrderAmount)}</td>
                    <td><small>{offer.startsAt ? formatDate(offer.startsAt.slice(0, 10)) : "Now"} → {offer.endsAt ? formatDate(offer.endsAt.slice(0, 10)) : "No end"}</small></td>
                    <td>{offer.usedCount}{offer.usageLimit ? ` / ${offer.usageLimit}` : ""}</td>
                    <td><span className={`shopx-pill shopx-pill--${state === "Live" ? "green" : state === "Scheduled" ? "blue" : "grey"}`}>{state}</span></td>
                    <td>
                      <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                        <button type="button" className="shopx-minibtn" onClick={() => openEdit(offer)}>Edit</button>
                        <button type="button" className="shopx-minibtn" onClick={() => void toggle(offer)}>{offer.isActive ? "Hide" : "Activate"}</button>
                        <button type="button" className="shopx-minibtn" onClick={() => void remove(offer)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {modal && (
        <div className="shopx-modal-layer">
          <form className="shopx-modal shopx-modal--sm" onSubmit={save}>
            <div className="shopx-modal__head">
              <div><h2>{editing ? "Edit coupon" : "New coupon"}</h2><p>Shop-wide offers apply at checkout.</p></div>
              <button type="button" className="shopx-icon-btn" onClick={() => setModal(false)}><Icon name="close" size={18} /></button>
            </div>
            <label>Title<input value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} required placeholder="Weekend wellness deal" /></label>
            <label>Description<input value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="10% off all bowls" /></label>
            <div className="shopx-form__grid">
              <label>Coupon code<input value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })} placeholder="HEALTHY10" /></label>
              <label>Applies to
                <select value={form.appliesTo} onChange={(event) => setForm({ ...form, appliesTo: event.target.value as PortalShopOffer["appliesTo"] })}>
                  <option value="all">All orders</option>
                  <option value="products">Products</option>
                  <option value="subscription">Subscriptions</option>
                  <option value="first_order">First order</option>
                </select>
              </label>
              <label>Discount type
                <select value={form.discountType} onChange={(event) => setForm({ ...form, discountType: event.target.value as PortalShopOffer["discountType"] })}>
                  <option value="percentage">Percentage</option>
                  <option value="fixed">Fixed amount</option>
                </select>
              </label>
              <label>Discount value<input type="number" min="0" step="0.01" value={form.discountValue} onChange={(event) => setForm({ ...form, discountValue: event.target.value })} required /></label>
              <label>Min order (₹)<input type="number" min="0" value={form.minOrderAmount} onChange={(event) => setForm({ ...form, minOrderAmount: event.target.value })} /></label>
              <label>Usage limit<input type="number" min="1" value={form.usageLimit} onChange={(event) => setForm({ ...form, usageLimit: event.target.value })} placeholder="Unlimited" /></label>
              <label>Starts at<input type="datetime-local" value={form.startsAt} onChange={(event) => setForm({ ...form, startsAt: event.target.value })} /></label>
              <label>Ends at<input type="datetime-local" value={form.endsAt} onChange={(event) => setForm({ ...form, endsAt: event.target.value })} /></label>
            </div>
            <label className="shopx-checkline"><input type="checkbox" checked={form.isActive} onChange={(event) => setForm({ ...form, isActive: event.target.checked })} /> Active</label>
            <div className="shopx-modal__actions">
              <button type="button" className="shopx-btn shopx-btn--ghost" onClick={() => setModal(false)}>Cancel</button>
              <button type="submit" className="shopx-btn shopx-btn--primary" disabled={saving}>{saving ? "Saving..." : editing ? "Save coupon" : "Create coupon"}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export function CategoriesView({ data, shop, notify }: { data: ShopOwnerData; shop: PortalShop; notify: Notify }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  const addCategory = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return notify("Category name is required.", "info");
    const slug = slugify(name);
    if (!slug) return notify("Enter a category name with letters or numbers.", "info");
    setSaving(true);
    const { error } = await supabase.from("product_categories").insert({
      shop_id: shop.id,
      name: name.trim(),
      slug,
      description: description.trim() || null,
      sort_order: data.categories.length,
      is_active: true,
    });
    setSaving(false);
    if (error) return notify(error.message, "info");
    setName("");
    setDescription("");
    notify("Category added.", "success");
    void data.reload({ silent: true });
  };

  const toggle = async (categoryId: string, isActive: boolean) => {
    const { error } = await supabase
      .from("product_categories")
      .update({ is_active: !isActive, updated_at: new Date().toISOString() })
      .eq("id", categoryId)
      .eq("shop_id", shop.id);
    if (error) return notify(error.message, "info");
    void data.reload({ silent: true });
  };

  const remove = async (categoryId: string, categoryName: string) => {
    if (!window.confirm(`Delete the category "${categoryName}"?`)) return;
    const { error } = await supabase.from("product_categories").delete().eq("id", categoryId).eq("shop_id", shop.id);
    if (error) return notify(error.message, "info");
    notify("Category deleted.", "success");
    void data.reload({ silent: true });
  };

  return (
    <div className="shopx-card" style={{ marginTop: "1rem" }}>
      <div className="shopx-card__head">
        <div><h2>Menu Categories</h2><p>Group your products for a cleaner storefront.</p></div>
        <span className="shopx-countpill">{data.categories.length} categories</span>
      </div>
      <form onSubmit={addCategory} style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr)) auto", gap: "16px", alignItems: "flex-end", marginBottom: "1.5rem" }}>
        <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "0.85rem", fontWeight: 600, color: "#334155" }}>
          <span>Category name *</span>
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Protein Bowls"
            style={{ width: "100%", padding: "10px 14px", borderRadius: "10px", border: "1px solid #cbd5e1", fontSize: "0.9rem" }}
            required
          />
        </label>
        <label style={{ display: "flex", flexDirection: "column", gap: "6px", fontSize: "0.85rem", fontWeight: 600, color: "#334155" }}>
          <span>Description</span>
          <input
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="High-protein bowls and salads"
            style={{ width: "100%", padding: "10px 14px", borderRadius: "10px", border: "1px solid #cbd5e1", fontSize: "0.9rem" }}
          />
        </label>
        <div>
          <button type="submit" className="shopx-btn shopx-btn--primary" style={{ height: "42px", padding: "0 22px" }} disabled={saving}>
            {saving ? "Adding..." : "Add Category"}
          </button>
        </div>
      </form>
      {data.categories.length === 0 ? (
        <Empty icon="menu" title="No categories yet" text="Add categories to organise your menu for customers." />
      ) : (
        <div className="shopx-table-wrap">
          <table className="shopx-table">
            <thead><tr><th>Category</th><th>Slug</th><th>Order</th><th>Products</th><th>Status</th><th /></tr></thead>
            <tbody>
              {data.categories.map((category) => (
                <tr key={category.id}>
                  <td><strong>{category.name}</strong><small>{category.description || "—"}</small></td>
                  <td>{category.slug}</td>
                  <td>{category.sortOrder}</td>
                  <td>{data.products.filter((product) => product.category === category.name && !product.isDeleted).length}</td>
                  <td><span className={`shopx-pill shopx-pill--${category.isActive ? "green" : "grey"}`}>{category.isActive ? "Active" : "Hidden"}</span></td>
                  <td>
                    <div style={{ display: "flex", gap: 5 }}>
                      <button type="button" className="shopx-minibtn" onClick={() => void toggle(category.id, category.isActive)}>{category.isActive ? "Hide" : "Show"}</button>
                      <button type="button" className="shopx-minibtn" onClick={() => void remove(category.id, category.name)}>Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
