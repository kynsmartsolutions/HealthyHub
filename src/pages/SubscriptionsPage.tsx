import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import type { ActiveSubscription, SubscriptionPlan } from "../data/subscriptions";
import { formatINR } from "../lib/format";
import { supabase } from "../lib/supabase";
import { useToast } from "../context/ToastContext";

interface LivePlan extends SubscriptionPlan {
  shopId: string;
  shopName: string;
  shopSlug?: string;
  products: string[];
  deliveriesPerDay: number;
}

interface UiSubscription extends ActiveSubscription {
  dbId: string;
}

function addDays(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function nextMonday(): string {
  const date = new Date();
  const day = date.getDay();
  const diff = day === 1 ? 7 : (8 - day) % 7;
  date.setDate(date.getDate() + diff);
  return date.toISOString().slice(0, 10);
}

const SUBSCRIPTION_REFS_KEY = "healthyhub_subscription_refs";

function readSubscriptionRefs(): { phone: string; numbers: string[] } {
  try {
    const raw = localStorage.getItem(SUBSCRIPTION_REFS_KEY);
    if (!raw) return { phone: "", numbers: [] };
    const parsed = JSON.parse(raw) as { phone?: unknown; numbers?: unknown };
    return {
      phone: typeof parsed.phone === "string" ? parsed.phone : "",
      numbers: Array.isArray(parsed.numbers) ? parsed.numbers.filter((value): value is string => typeof value === "string") : [],
    };
  } catch {
    return { phone: "", numbers: [] };
  }
}

function saveSubscriptionRef(phone: string, number: string) {
  const current = readSubscriptionRefs();
  const samePhone = current.phone === phone;
  const numbers = Array.from(new Set([...(samePhone ? current.numbers : []), number]));
  localStorage.setItem(SUBSCRIPTION_REFS_KEY, JSON.stringify({ phone, numbers }));
}

function mapSubscriptionRow(row: Record<string, unknown>): UiSubscription {
  const start = new Date(`${String(row.start_date)}T00:00:00`);
  const end = new Date(`${String(row.end_date)}T00:00:00`);
  const duration = Math.max(1, Math.round((end.getTime() - start.getTime()) / 86400000) + 1);
  const customization = (row.customization as Record<string, unknown>) || {};
  const status = String(row.status);
  const next = row.next_delivery_date as string | null;
  const today = new Date().toISOString().slice(0, 10);
  return {
    dbId: row.id as string,
    id: row.subscription_number as string,
    createdAt: (row.created_at as string) || new Date().toISOString(),
    planId: row.plan_id as string,
    planName: row.plan_name as string,
    durationDays: duration,
    price: Number(row.plan_price ?? 0) * Number(row.quantity ?? 1),
    customerName: row.customer_name as string,
    phone: row.customer_phone as string,
    dietPreference: (customization.dietPreference as ActiveSubscription["dietPreference"]) || "mixed",
    deliveryDays: (customization.deliveryDays as ActiveSubscription["deliveryDays"]) || "all-days",
    startDate: row.start_date as string,
    status: status === "active" ? "active" : status === "paused" ? "paused" : "completed",
    nextDeliveryDate:
      status === "active"
        ? next && next >= today
          ? new Date(`${next}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" })
          : "Kitchen will confirm"
        : "Paused",
    remainingDeliveries: Number(row.remaining_deliveries ?? 0),
  };
}

function planDeliveryCount(plan: SubscriptionPlan) {
  const deliveriesPerDay = /^2\s+deliver/i.test(plan.frequency) ? 2 : 1;
  return plan.durationDays * deliveriesPerDay;
}

function planFoodCategories(plan: SubscriptionPlan) {
  const text = [plan.name, plan.tagline, plan.frequency, ...plan.includedItems, ...plan.benefits]
    .join(" ")
    .toLowerCase();
  const categories: string[] = [];

  if (text.includes("fruit") || text.includes("bowl")) categories.push("Fruit Bowls");
  if (text.includes("salad")) categories.push("Protein Salads");
  if (
    text.includes("meal") ||
    text.includes("rice") ||
    text.includes("paneer") ||
    text.includes("chicken") ||
    text.includes("lentil")
  ) {
    categories.push("Healthy Meals");
  }
  if (text.includes("juice")) categories.push("Cold-Pressed Juices");
  if (text.includes("shot")) categories.push("Wellness Shots");

  return categories.length > 0 ? categories : ["Chef-Curated Healthy Menu"];
}

function planTerms(plan: SubscriptionPlan) {
  return [
    "Fresh preparation daily with no stale or frozen food.",
    "Manual renewal only; no automated recurring card debits.",
    `Pause or cancel anytime with 24 hours notice. Unserved days are pro-rata refunded.`,
    `Choose your daily pickup time after selecting this ${plan.durationDays}-day plan.`,
  ];
}

export function SubscriptionsPage() {
  const { notify } = useToast();
  const [plans, setPlans] = useState<LivePlan[]>([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [activeSubscriptions, setActiveSubscriptions] = useState<UiSubscription[]>([]);
  const [subsLoading, setSubsLoading] = useState(true);
  const [managePhone, setManagePhone] = useState(() => readSubscriptionRefs().phone);
  const [manageNumber, setManageNumber] = useState("");

  const [selectedPlan, setSelectedPlan] = useState<LivePlan | null>(null);
  const [modalPlan, setModalPlan] = useState<LivePlan | null>(null);

  const [dietPreference, setDietPreference] = useState<"veg" | "non-veg" | "mixed" | "high-protein">("mixed");
  const [deliveryDays, setDeliveryDays] = useState<"all-days" | "weekdays-only">("all-days");
  const [startDate, setStartDate] = useState("Tomorrow");

  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [subscribing, setSubscribing] = useState(false);
  const [subscribedSuccess, setSubscribedSuccess] = useState<UiSubscription | null>(null);

  const loadActiveSubscriptions = useCallback(async () => {
    setSubsLoading(true);
    try {
      const refs = readSubscriptionRefs();
      if (refs.phone && refs.numbers.length > 0) {
        const { data, error } = await supabase.rpc("get_customer_subscriptions", {
          p_phone: refs.phone,
          p_subscription_numbers: refs.numbers,
        });
        if (error) throw error;
        setActiveSubscriptions(
          ((data || []) as Record<string, unknown>[])
            .map(mapSubscriptionRow)
            .filter((sub) => sub.status !== "completed"),
        );
        setManagePhone(refs.phone);
        return;
      }
      setActiveSubscriptions([]);
    } catch {
      setActiveSubscriptions([]);
    } finally {
      setSubsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const loadPlans = async () => {
      setPlansLoading(true);
      try {
        const { data, error } = await supabase
          .from("subscription_plans")
          .select("*, shops(name, slug, status)")
          .eq("is_active", true)
          .order("price", { ascending: true });
        if (error) throw error;
        const mapped = (data || [])
          .map((row) => {
            const shop = row.shops as Record<string, unknown> | null;
            if (!shop || shop.status !== "approved") return null;
            const price = Number(row.price ?? 0);
            const discountPercent = Number(row.discount_percent ?? 0);
            const originalPrice = discountPercent > 0 ? Math.round(price / (1 - discountPercent / 100)) : price;
            const productRows = Array.isArray(row.products) ? (row.products as Record<string, unknown>[]) : [];
            const included = productRows
              .map((entry) => String(entry.name || "").trim())
              .filter(Boolean)
              .slice(0, 4);
            const benefits = Array.isArray(row.benefits) ? (row.benefits as string[]) : [];
            const durationDays = Number(row.duration_days ?? 30);
            const deliveriesPerDay = Number(row.deliveries_per_day ?? 1);
            const plan: LivePlan = {
              id: row.id as string,
              shopId: row.shop_id as string,
              shopName: String(shop.name || "HealthyHub Kitchen"),
              shopSlug: (shop.slug as string) || undefined,
              products: included,
              deliveriesPerDay,
              name: row.name as string,
              tagline: (row.description as string) || `Fresh daily meals from ${shop.name || "your HealthyHub kitchen"}.`,
              durationDays,
              durationLabel: `${durationDays} Days (${Math.ceil(durationDays / 7)} week${Math.ceil(durationDays / 7) === 1 ? "" : "s"})`,
              frequency: `${deliveriesPerDay} deliver${deliveriesPerDay === 1 ? "y" : "ies"} daily · ${shop.name || "HealthyHub"}`,
              price,
              originalPrice,
              savings: Math.max(0, originalPrice - price),
              badge: row.max_subscribers ? "Limited seats" : discountPercent > 0 ? `${discountPercent}% off` : undefined,
              includedItems: included.length > 0 ? included : benefits.slice(0, 4),
              benefits: benefits.length > 0 ? benefits : ["Freshly prepared daily", "Pause or cancel anytime", "Priority delivery", "No hidden charges"],
              recommendedFor: `Customers of ${shop.name || "this kitchen"} looking for a recurring healthy meal routine.`,
            };
            return plan;
          })
          .filter((plan): plan is LivePlan => Boolean(plan));
        if (cancelled) return;
        setPlans(mapped);
        setSelectedPlan((prev) => mapped.find((plan) => plan.id === prev?.id) || mapped[1] || mapped[0] || null);
      } catch {
        if (!cancelled) setPlans([]);
      } finally {
        if (!cancelled) setPlansLoading(false);
      }
    };
    void loadPlans();
    void loadActiveSubscriptions();
    return () => {
      cancelled = true;
    };
  }, [loadActiveSubscriptions]);

  const handleTogglePause = async (subId: string) => {
    const sub = activeSubscriptions.find((entry) => entry.id === subId);
    if (!sub) return;
    const nextStatus = sub.status === "active" ? "paused" : "active";
    const { data, error } = await supabase.rpc("set_customer_subscription_status", {
      p_subscription_number: sub.id,
      p_phone: sub.phone,
      p_status: nextStatus,
    });
    if (error || data !== true) {
      notify(error?.message || "Could not update this subscription. Check the phone number used at checkout.", "info");
      return;
    }
    await loadActiveSubscriptions();
    notify(
      nextStatus === "paused"
        ? "Subscription paused. Daily kitchen prep stopped until resumed."
        : "Subscription resumed! Next pickup scheduled for tomorrow.",
    );
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan) {
      notify("Choose a subscription plan first.", "info");
      return;
    }
    if (!customerName.trim() || !phone.trim()) {
      notify("Please fill in your name and contact phone.", "info");
      return;
    }

    if (phone.replace(/\D/g, "").length !== 10) {
      notify("Please enter a valid 10-digit mobile number.", "info");
      return;
    }

    setSubscribing(true);
    const startIso =
      startDate === "Day after Tomorrow" ? addDays(2) : startDate === "Next Monday" ? nextMonday() : addDays(1);
    const { data, error } = await supabase.rpc("subscribe_to_plan", {
      p_plan_id: selectedPlan.id,
      p_customer_name: customerName.trim(),
      p_customer_phone: phone.trim(),
      p_delivery_address: `Pickup at ${selectedPlan.shopName}`,
      p_delivery_slot: "Pickup at kitchen",
      p_start_date: startIso,
      p_quantity: 1,
      p_customization: { dietPreference, deliveryDays },
    });
    setSubscribing(false);
    if (error) {
      notify(error.message, "info");
      return;
    }
    const row = (Array.isArray(data) ? data[0] : data) as { subscription_id?: string; subscription_number?: string } | null;
    const newSub: UiSubscription = {
      dbId: row?.subscription_id || "",
      id: row?.subscription_number || `SUB-${Date.now()}`,
      createdAt: new Date().toISOString(),
      planId: selectedPlan.id,
      planName: `${selectedPlan.name} · ${selectedPlan.shopName}`,
      durationDays: selectedPlan.durationDays,
      price: selectedPlan.price,
      customerName: customerName.trim(),
      phone: phone.trim(),
      dietPreference,
      deliveryDays,
      startDate: startIso,
      status: "active",
      nextDeliveryDate: new Date(`${startIso}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
      remainingDeliveries: selectedPlan.durationDays * selectedPlan.deliveriesPerDay,
    };
    saveSubscriptionRef(phone.trim(), newSub.id);
    setManagePhone(phone.trim());
    setSubscribedSuccess(newSub);
    await loadActiveSubscriptions();
    notify(`Subscription #${newSub.id} activated successfully!`);
  };

  const handleLoadSubscription = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPhone = managePhone.replace(/\D/g, "");
    const number = manageNumber.trim().toUpperCase();
    if (cleanPhone.length !== 10 || !number) {
      notify("Enter the 10-digit mobile number and subscription number used at checkout.", "info");
      return;
    }
    const { data, error } = await supabase.rpc("get_customer_subscriptions", {
      p_phone: cleanPhone,
      p_subscription_numbers: [number],
    });
    if (error) {
      notify(error.message, "info");
      return;
    }
    if (!data || data.length === 0) {
      notify("No subscription found for that mobile number and subscription ID.", "info");
      return;
    }
    saveSubscriptionRef(cleanPhone, number);
    await loadActiveSubscriptions();
    setManageNumber("");
    notify(`Subscription #${number} loaded.`);
  };

  const chooseAndScroll = (plan: LivePlan) => {
    setSelectedPlan(plan);
    setModalPlan(null);
    const customizerElem = document.getElementById("sub-customizer");
    if (customizerElem) {
      customizerElem.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <article className="subs-page">
      {/* Hero */}
      <header className="subs-hero">
        <div className="container">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <ol>
              <li>
                <Link to="/">Home</Link>
              </li>
              <li aria-current="page">Subscriptions</li>
            </ol>
          </nav>

          <span className="eyebrow">Weekly &amp; Monthly Healthy Eating</span>
          <h1>Wholesome Food on Autopilot</h1>
          <p className="page__lead">
            Hand-crafted fruit bowls, crisp protein salads, and clean meals prepared fresh daily for kitchen pickup. Flexible pause, zero hidden auto-debits, and chef-curated nutrition.
          </p>

          <ul className="subs-hero__stats" aria-label="Subscription benefits">
            <li>
              <strong>Up to 25%</strong>
              <span>Savings vs single orders</span>
            </li>
            <li>
              <strong>100% Fresh</strong>
              <span>Ready for kitchen pickup</span>
            </li>
            <li>
              <strong>Flexible</strong>
              <span>Pause or skip days anytime</span>
            </li>
            <li>
              <strong>Zero Hassle</strong>
              <span>Manual renewal only</span>
            </li>
          </ul>
        </div>
      </header>

      <div className="container subs-body">
        {!subsLoading && activeSubscriptions.length === 0 && (
          <section className="subs-manage" aria-label="Load an existing subscription">
            <div>
              <strong>Already subscribed?</strong>
              <span>Load your pickup schedule using the subscription ID and mobile number from checkout.</span>
            </div>
            <form onSubmit={handleLoadSubscription}>
              <input
                value={managePhone}
                onChange={(e) => setManagePhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                placeholder="10-digit mobile"
                inputMode="numeric"
                aria-label="Mobile number used at checkout"
              />
              <input
                value={manageNumber}
                onChange={(e) => setManageNumber(e.target.value)}
                placeholder="SUB-YYMMDD-XXXXXX"
                aria-label="Subscription number"
              />
              <button type="submit" className="btn btn--ghost btn--sm">Load</button>
            </form>
          </section>
        )}

        {/* Active Subscriptions Banner */}
        {!subsLoading && activeSubscriptions.length > 0 && (
          <section className="active-subs-section" aria-labelledby="active-subs-title">
            <div className="active-subs-head">
              <div>
                <span className="eyebrow">Your Active Subscriptions</span>
                <h2 id="active-subs-title">Manage Your Pickup Schedule</h2>
              </div>
              <span className="active-count-badge">
                {activeSubscriptions.filter((s) => s.status === "active").length} Active
              </span>
            </div>

            <div className="active-subs-grid">
              {activeSubscriptions.map((sub) => (
                <div key={sub.id} className={`active-sub-card ${sub.status === "paused" ? "is-paused" : ""}`}>
                  <div className="active-sub-top">
                    <div>
                      <span className="sub-id-tag">#{sub.id}</span>
                      <h3>{sub.planName}</h3>
                    </div>
                    <span className={`sub-status-chip sub-status-chip--${sub.status}`}>
                      {sub.status === "active" ? "● Active Pickup" : "⏸ Paused"}
                    </span>
                  </div>

                  <div className="active-sub-details">
                    <div className="sub-detail-item">
                      <span className="sub-detail-label">Next Pickup</span>
                      <strong>{sub.status === "active" ? sub.nextDeliveryDate : "Paused"}</strong>
                    </div>
                    <div className="sub-detail-item">
                      <span className="sub-detail-label">Preference</span>
                      <strong style={{ textTransform: "capitalize" }}>{sub.dietPreference}</strong>
                    </div>
                    <div className="sub-detail-item">
                      <span className="sub-detail-label">Pickup at</span>
                      <span className="sub-address-snippet">HealthyHub kitchen</span>
                    </div>
                  </div>

                  <div className="active-sub-foot">
                    <button
                      type="button"
                      className={`btn btn--sm ${sub.status === "active" ? "btn--ghost" : "btn--primary"}`}
                      onClick={() => handleTogglePause(sub.id)}
                    >
                      {sub.status === "active" ? "Pause Pickups" : "Resume Pickups"}
                    </button>
                    <Link to="/contact" className="link-arrow" style={{ fontSize: "0.85rem" }}>
                      Need help?
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Subscription Plans Selection */}
        <section className="subs-plans-section" aria-labelledby="plans-heading">
          <div className="subs-section-header">
            <span className="eyebrow">Step 1: Choose Your Plan</span>
            <h2 id="plans-heading">Simple, Transparent Pricing</h2>
            <p>Every plan includes fresh daily preparation, insulated packaging, and free kitchen pickup.</p>
          </div>

          {plansLoading ? (
            <div className="subs-empty-state">
              <h3>Loading Live Subscription Plans…</h3>
              <p>Fetching current plans and menus from HealthyHub kitchens.</p>
            </div>
          ) : plans.length > 0 ? (
            <div className="subs-plans-grid">
              {plans.map((plan) => {
                const isSelected = selectedPlan?.id === plan.id;
                return (
                  <div
                    key={plan.id}
                    className={`sub-plan-card card-clickable ${isSelected ? "is-selected" : ""}`}
                    onClick={() => {
                      setSelectedPlan(plan);
                      setModalPlan(plan);
                    }}
                    style={{ cursor: "pointer" }}
                  >
                    {plan.badge && <span className="sub-plan-badge">{plan.badge}</span>}

                    <div className="sub-plan-header">
                      <span className="sub-plan-duration">{plan.durationLabel}</span>
                      <h3 className="sub-plan-name">{plan.name}</h3>
                      <p className="sub-plan-tagline">{plan.tagline}</p>
                    </div>

                    <div className="sub-plan-pricing">
                      <div className="sub-price-row">
                        <span className="sub-price-currency">₹</span>
                        <strong className="sub-price-val">{plan.price}</strong>
                        <span className="sub-price-period">/ plan</span>
                      </div>
                      <div className="sub-savings-row">
                        <span className="sub-original-price">{formatINR(plan.originalPrice)}</span>
                        <span className="sub-save-tag">Save {formatINR(plan.savings)}</span>
                      </div>
                      <span className="sub-frequency-note">{plan.frequency}</span>
                    </div>

                    <div className="sub-plan-divider" />

                    <div className="sub-plan-includes">
                      <h4>What's Included:</h4>
                      <ul>
                        {plan.includedItems.map((item, idx) => (
                          <li key={idx}>
                            <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
                              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                            </svg>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="sub-plan-action">
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm btn--block"
                        onClick={(e) => {
                          e.stopPropagation();
                          setModalPlan(plan);
                        }}
                      >
                        View Plan Details
                      </button>
                      <button
                        type="button"
                        className={`btn btn--block ${isSelected ? "btn--primary" : "btn--outline"}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          chooseAndScroll(plan);
                        }}
                      >
                        {isSelected ? "Selected Plan ✓" : "Select & Customize"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="subs-empty-state">
              <h3>No Subscription Plans Available Right Now</h3>
              <p>We are updating our weekly seasonal menus. Check back shortly or browse our fresh à la carte dishes.</p>
              <Link to="/menu" className="btn btn--primary">
                Browse Fresh Menu
              </Link>
            </div>
          )}
        </section>

        {/* Step 2: Customizer & Checkout */}
        {selectedPlan && (
          <section id="sub-customizer" className="sub-customizer-section" aria-labelledby="customizer-heading">
            <div className="sub-section-header">
              <span className="eyebrow">Step 2: Customize Your Plan</span>
              <h2 id="customizer-heading">Tailor Pickups to Your Lifestyle</h2>
              <p>
                Selected Plan: <strong>{selectedPlan.name}</strong> ({formatINR(selectedPlan.price)} for {selectedPlan.durationDays} days)
              </p>
            </div>

            {subscribedSuccess ? (
              <div className="sub-success-card">
                <div className="order-conf-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="10" />
                    <path d="m8.5 12.5 2.5 2.5 5-5" />
                  </svg>
                </div>
                <span className="eyebrow">Subscription Activated</span>
                <h2>Welcome to Clean Eating, {subscribedSuccess.customerName}!</h2>
                <p className="order-id-pill">
                  Subscription ID: <strong>#{subscribedSuccess.id}</strong>
                </p>
                <p className="order-conf-lead">
                  Your first fresh pickup is scheduled for <strong>{subscribedSuccess.nextDeliveryDate}</strong> at the kitchen.
                </p>
                <div className="sub-success-actions">
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => setSubscribedSuccess(null)}
                  >
                    Manage My Subscriptions
                  </button>
                  <Link to="/menu" className="btn btn--ghost">
                    Browse Menu
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="sub-customizer-grid">
                {/* Left Column: Preferences */}
                <div className="sub-prefs-col">
                  <div className="sub-card">
                    <h3>1. Dietary Preference</h3>
                    <div className="sub-diet-grid">
                      {[
                        { id: "veg", title: "Vegetarian", desc: "Fresh fruits, paneer, chickpeas, seeds" },
                        { id: "non-veg", title: "Non-Vegetarian", desc: "Char-grilled chicken, farm eggs, greens" },
                        { id: "mixed", title: "Balanced Mix", desc: "Chef's rotational variety of both" },
                        { id: "high-protein", title: "High-Protein", desc: "30g+ protein focus per meal" },
                      ].map((opt) => (
                        <label
                          key={opt.id}
                          className={`sub-pref-card ${dietPreference === opt.id ? "is-selected" : ""}`}
                        >
                          <input
                            type="radio"
                            name="dietPreference"
                            value={opt.id}
                            checked={dietPreference === opt.id}
                            onChange={() => setDietPreference(opt.id as typeof dietPreference)}
                          />
                          <div className="sub-pref-content">
                            <strong>{opt.title}</strong>
                            <small>{opt.desc}</small>
                          </div>
                        </label>
                      ))}
                    </div>

                    <h3 style={{ marginTop: "1.5rem" }}>2. Schedule &amp; Days</h3>
                    <div className="sub-days-row">
                      <label className={`sub-slot-pill ${deliveryDays === "all-days" ? "is-selected" : ""}`}>
                        <input
                          type="radio"
                          name="deliveryDays"
                          value="all-days"
                          checked={deliveryDays === "all-days"}
                          onChange={() => setDeliveryDays("all-days")}
                        />
                        <span>All 7 Days (Mon – Sun)</span>
                      </label>
                      <label className={`sub-slot-pill ${deliveryDays === "weekdays-only" ? "is-selected" : ""}`}>
                        <input
                          type="radio"
                          name="deliveryDays"
                          value="weekdays-only"
                          checked={deliveryDays === "weekdays-only"}
                          onChange={() => setDeliveryDays("weekdays-only")}
                        />
                        <span>Weekdays Only (Mon – Fri)</span>
                      </label>
                    </div>
                  </div>

                  {/* Transparent Terms Notice */}
                  <div className="sub-terms-card">
                    <h4>
                      <svg viewBox="0 0 20 20" width="16" height="16" fill="currentColor" aria-hidden="true">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd" />
                      </svg>
                      Clear &amp; Honest Subscription Terms
                    </h4>
                    <ul className="sub-terms-list">
                      <li>
                        <strong>Frequency:</strong> Meals are prepared fresh each morning and ready for pickup on your chosen days. No stale or frozen food.
                      </li>
                      <li>
                        <strong>Renewal:</strong> Manual renewal required. We do NOT perform automated recurring card debits.
                      </li>
                      <li>
                        <strong>Pause &amp; Cancellation:</strong> Pause or cancel anytime with 24 hours notice. Remaining unserved days are pro-rata refunded.
                      </li>
                    </ul>
                  </div>
                </div>

                {/* Right Column: Contact & Confirmation */}
                <div className="sub-address-col">
                  <div className="sub-card">
                    <h3>3. Pickup Contact</h3>
                    <div className="sub-form-fields">
                      <div className="checkout-field">
                        <label htmlFor="sub-name">Your Full Name *</label>
                        <input
                          id="sub-name"
                          type="text"
                          placeholder="e.g. Rahul Sharma"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          required
                        />
                      </div>

                      <div className="checkout-field">
                        <label htmlFor="sub-phone">Mobile Number (10 Digits) *</label>
                        <input
                          id="sub-phone"
                          type="tel"
                          placeholder="e.g. 9876543210"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          required
                        />
                      </div>

                      <div className="checkout-field" style={{ marginTop: "0.5rem" }}>
                        <label htmlFor="sub-start-date">First Pickup Date</label>
                        <select
                          id="sub-start-date"
                          value={startDate}
                          onChange={(e) => setStartDate(e.target.value)}
                        >
                          <option value="Tomorrow">Tomorrow (First Fresh Pickup)</option>
                          <option value="Day after Tomorrow">Day after Tomorrow</option>
                          <option value="Next Monday">Next Monday (Clean Week Start)</option>
                        </select>
                      </div>

                      {/* Price Breakdown */}
                      <div className="sub-pricing-summary">
                        <div className="sub-summary-row">
                          <span>{selectedPlan.name} ({selectedPlan.durationDays} Days)</span>
                          <strong>{formatINR(selectedPlan.price)}</strong>
                        </div>
                        <div className="sub-summary-row sub-summary-row--total">
                          <span>Total Plan Price</span>
                          <strong>{formatINR(selectedPlan.price)}</strong>
                        </div>
                      </div>

                      <div className="sub-demo-notice">
                        <small>
                          ✓ Live plan by {selectedPlan.shopName}. Subscriptions start on your selected date; the kitchen confirms every pickup and you can pause anytime.
                        </small>
                        <small>
                          Keep subscription ID and mobile number {phone || "you enter"} to pause or resume pickups later.
                        </small>
                      </div>

                      <button
                        type="submit"
                        disabled={subscribing}
                        className="btn btn--primary btn--block"
                        style={{ marginTop: "1rem" }}
                      >
                        {subscribing ? "Activating Subscription…" : `Activate Plan · ${formatINR(selectedPlan.price)}`}
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            )}
          </section>
        )}
      </div>

      {/* Plan Details Modal (Requirement 6) */}
      {modalPlan && (
        <div className="modal-backdrop" onClick={() => setModalPlan(null)}>
          <div
            className="modal-panel sub-modal-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="plan-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div>
                <span className="eyebrow">{modalPlan.durationLabel}</span>
                <h3 id="plan-modal-title">{modalPlan.name}</h3>
                <p className="plan-modal-price">
                  <span className="price-tag">₹{modalPlan.price}</span>
                  <span className="original-strike">{formatINR(modalPlan.originalPrice)}</span>
                  <span className="save-chip">Save {formatINR(modalPlan.savings)}</span>
                </p>
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={() => setModalPlan(null)}
                aria-label="Close plan details"
              >
                ✕
              </button>
            </div>

            <div className="modal-body plan-modal-body">
              <p className="plan-modal-tagline">{modalPlan.tagline}</p>

              <div className="plan-modal-facts">
                <div className="plan-modal-fact">
                  <span>Plan duration</span>
                  <strong>{modalPlan.durationLabel}</strong>
                </div>
                <div className="plan-modal-fact">
                  <span>Total pickups</span>
                  <strong>{planDeliveryCount(modalPlan)}</strong>
                </div>
                <div className="plan-modal-fact">
                  <span>Plan price</span>
                  <strong>{formatINR(modalPlan.price)}</strong>
                </div>
                <div className="plan-modal-fact plan-modal-fact--wide">
                  <span>Pickup cadence</span>
                  <strong>{modalPlan.frequency}</strong>
                </div>
              </div>

              <div className="plan-modal-section">
                <h4>Included Food Categories:</h4>
                <div className="plan-modal-chips">
                  {planFoodCategories(modalPlan).map((category) => (
                    <span key={category} className="plan-modal-chip">
                      {category}
                    </span>
                  ))}
                </div>
              </div>

              <div className="plan-modal-section">
                <h4>What's Included:</h4>
                <ul className="plan-modal-list">
                  {modalPlan.includedItems.map((item, idx) => (
                    <li key={idx}>✓ {item}</li>
                  ))}
                </ul>
              </div>

              <div className="plan-modal-section">
                <h4>Plan Benefits:</h4>
                <ul className="plan-modal-list">
                  {modalPlan.benefits.map((b, idx) => (
                    <li key={idx}>★ {b}</li>
                  ))}
                </ul>
              </div>

              <div className="plan-modal-section">
                <h4>Pickup Schedule &amp; Flexibility:</h4>
                <p className="plan-modal-note">{modalPlan.frequency}</p>
                <p className="plan-modal-note">Best suited for: {modalPlan.recommendedFor}</p>
              </div>

              <div className="plan-modal-section">
                <h4>Subscription Terms:</h4>
                <ul className="plan-modal-terms">
                  {planTerms(modalPlan).map((term) => (
                    <li key={term}>{term}</li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => chooseAndScroll(modalPlan)}
              >
                Subscribe to {modalPlan.name} (₹{modalPlan.price})
              </button>
              <button
                type="button"
                className="btn btn--ghost"
                onClick={() => setModalPlan(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
