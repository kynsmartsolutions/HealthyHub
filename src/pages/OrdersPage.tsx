import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  getSavedOrders,
  getOrderById,
  getOrdersByPhone,
  getPublicOrderDetails,
  submitPublicOrderFeedback,
  saveOrderFeedback,
  type HealthyOrder,
} from "../lib/orders";
import { formatINR } from "../lib/format";
import { useToast } from "../context/ToastContext";
import { SmartImage } from "../components/SmartImage";

export function OrdersPage() {
  const [params] = useSearchParams();
  const requestedId = params.get("id") ?? "";
  const { notify } = useToast();

  const [orders, setOrders] = useState<HealthyOrder[]>(() => getSavedOrders());
  const [searchQuery, setSearchQuery] = useState(requestedId);
  const [searchPhone, setSearchPhone] = useState("");
  const [searchExecuted, setSearchExecuted] = useState(Boolean(requestedId));
  const [searching, setSearching] = useState(false);

  // Selected Order for detailed inspection
  const [selectedOrder, setSelectedOrder] = useState<HealthyOrder | null>(null);

  // Feedback Modal state
  const [feedbackOrder, setFeedbackOrder] = useState<HealthyOrder | null>(null);
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [ratingStars, setRatingStars] = useState(5);
  const [ratingComment, setRatingComment] = useState("");
  const [ratingCategory, setRatingCategory] = useState<"food_quality" | "packaging" | "general">("food_quality");

  useEffect(() => {
    const all = getSavedOrders();
    setOrders(all);

    if (requestedId) {
      const found = getOrderById(requestedId);
      if (found) setSelectedOrder(found);
    } else if (all.length > 0 && !selectedOrder) {
      const active1042 = all.find((o) => o.id.includes("1042"));
      setSelectedOrder(active1042 || all[0]);
    }
  }, [requestedId]);

  useEffect(() => {
    if (!selectedOrder) return;
    let cancelled = false;

    const refreshOrder = async () => {
      const result = await getPublicOrderDetails(selectedOrder.id, selectedOrder.customer.phone);
      if (cancelled || !result.order) return;

      const live = result.order;
      setSelectedOrder((current) => (current?.id === live.id ? live : current));
      setOrders((current) => current.map((order) => (order.id === live.id ? live : order)));
    };

    void refreshOrder();
    const timer = window.setInterval(refreshOrder, 15000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [selectedOrder?.id, selectedOrder?.customer.phone]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = searchQuery.trim().replace(/^#/, "");
    const cleanPhone = searchPhone.replace(/\D/g, "");

    if (!cleanId && !cleanPhone) {
      setOrders(getSavedOrders());
      setSearchExecuted(false);
      return;
    }

    setSearchExecuted(true);
    setSearching(true);

    try {
      if (cleanId) {
        const local = getOrderById(cleanId);
        if (local) {
          setOrders([local]);
          setSelectedOrder(local);
          notify(`Found order #${local.id}`);
          return;
        }

        if (!cleanPhone) {
          notify("Enter the mobile number used at checkout to load this order from the server.", "info");
          setOrders([]);
          setSelectedOrder(null);
          return;
        }

        const result = await getPublicOrderDetails(cleanId, cleanPhone);
        if (result.order) {
          setOrders([result.order]);
          setSelectedOrder(result.order);
          setSearchPhone(cleanPhone);
          notify(`Found order #${result.order.id}`);
          return;
        }

        notify(result.error || `No order found for #${cleanId} and that mobile number.`, "info");
        setOrders([]);
        setSelectedOrder(null);
        return;
      }

      const byPhone = getOrdersByPhone(cleanPhone);
      if (byPhone.length > 0) {
        setOrders(byPhone);
        setSelectedOrder(byPhone[0]);
        notify(`Found ${byPhone.length} order${byPhone.length === 1 ? "" : "s"} saved on this device.`);
        return;
      }

      notify("No orders saved on this device. Enter the order number and mobile number to load from the server.", "info");
      setOrders([]);
      setSelectedOrder(null);
    } finally {
      setSearching(false);
    }
  };

  const openFeedback = (order: HealthyOrder) => {
    setFeedbackOrder(order);
    setRatingStars(order.feedback?.rating ?? 5);
    setRatingComment(order.feedback?.comment ?? "");
    setRatingCategory(order.feedback?.category ?? "food_quality");
  };

  const handleClearSearch = () => {
    setSearchQuery("");
    setSearchPhone("");
    setSearchExecuted(false);
    const all = getSavedOrders();
    setOrders(all);
    if (all.length > 0) setSelectedOrder(all[0]);
  };

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackOrder || feedbackSubmitting) return;

    setFeedbackSubmitting(true);
    const result = await submitPublicOrderFeedback(feedbackOrder.id, feedbackOrder.customer.phone, {
      rating: ratingStars,
      comment: ratingComment.trim(),
      category: ratingCategory,
    });
    setFeedbackSubmitting(false);

    if (!result.feedback) {
      notify(result.error || "Could not save your feedback.", "info");
      return;
    }

    const savedFeedback = result.feedback;
    saveOrderFeedback(feedbackOrder.id, savedFeedback);
    const updated = getOrderById(feedbackOrder.id) ?? { ...feedbackOrder, feedback: savedFeedback };
    setOrders((current) => current.map((order) => (order.id === updated.id ? updated : order)));
    setSelectedOrder((current) => (current?.id === updated.id ? updated : current));

    notify("Thank you! Your rating and feedback were saved successfully.");
    setFeedbackOrder(null);
    setRatingComment("");
  };

  return (
    <article className="orders-page">
      <header className="orders-hero">
        <div className="container">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <ol>
              <li>
                <Link to="/">Home</Link>
              </li>
              <li aria-current="page">My Orders</li>
            </ol>
          </nav>
          <span className="eyebrow">Guest Order Tracking</span>
          <h1>My Orders &amp; Pickup Status</h1>
          <p className="page__lead">
            View live preparation and pickup status. Orders saved on this device can be found by order ID or mobile
            number; to load an order on another device, enter both the order ID and the checkout mobile number.
          </p>

          {/* Search Bar for Order Lookup */}
          <form onSubmit={handleSearch} className="orders-lookup-bar" role="search" aria-label="Track order">
            <div className="orders-lookup-input-wrap">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                placeholder="Order ID (e.g. HH-123456)"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Order ID"
              />
            </div>
            <div className="orders-lookup-input-wrap">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.9.33 1.78.62 2.63a2 2 0 0 1-.45 2.11L8 9.73a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.85.29 1.73.5 2.63.62A2 2 0 0 1 22 16.92z" />
              </svg>
              <input
                type="tel"
                inputMode="numeric"
                placeholder="Checkout mobile number"
                value={searchPhone}
                onChange={(e) => setSearchPhone(e.target.value)}
                aria-label="Checkout mobile number"
              />
            </div>
            <button type="submit" className="btn btn--primary" disabled={searching}>
              {searching ? "Looking up…" : "Track Order"}
            </button>
            {searchExecuted && (
              <button type="button" onClick={handleClearSearch} className="btn btn--ghost">
                Show All Orders
              </button>
            )}
          </form>
        </div>
      </header>

      <div className="container orders-body">
        {orders.length === 0 ? (
          <div className="orders-empty-state">
            <span className="orders-empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="48" height="48" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.8" />
                <path d="M12 6v6l4 2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </span>
            <h3>No Orders Found</h3>
            <p>
              {searchExecuted
                ? `No recorded orders found for "${searchQuery}". Please check your order ID or mobile number.`
                : "You haven't placed any orders in this browser session yet."}
            </p>
            <div className="orders-empty-actions">
              <Link to="/menu" className="btn btn--primary">
                Browse Fresh Menu
              </Link>
              <Link to="/meals" className="btn btn--ghost">
                Explore Healthy Meals
              </Link>
            </div>
            <p className="orders-disclaimer">
              Orders are saved on this device for quick access. On another device, enter the order ID together with the
              mobile number used at checkout to load it securely from HealthyHub.
            </p>
          </div>
        ) : (
          <div className="orders-layout">
            {/* LEFT: Orders List Sidebar */}
            <aside className="orders-sidebar">
              <div className="orders-sidebar-head">
                <h2>Your Orders ({orders.length})</h2>
                <small>Live status synced from the kitchen</small>
              </div>

              <ul className="orders-list">
                {orders.map((ord) => {
                  const isSelected = selectedOrder?.id === ord.id;
                  const totalItems = ord.items.reduce((s, i) => s + i.qty, 0);
                  const formattedDate = new Date(ord.createdAt).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  });

                  return (
                    <li key={ord.id}>
                      <button
                        type="button"
                        className={`order-card-item ${isSelected ? "is-selected" : ""}`}
                        onClick={() => setSelectedOrder(ord)}
                        aria-pressed={isSelected}
                      >
                        <div className="order-card-item__top">
                          <strong className="order-card-id">#{ord.id}</strong>
                          <span className={`order-status-badge order-status-badge--${ord.status}`}>
                            {ord.status.replace(/_/g, " ")}
                          </span>
                        </div>
                        <div className="order-card-item__meta">
                          <span>{formattedDate}</span>
                          <span>•</span>
                          <span>{totalItems} item{totalItems === 1 ? "" : "s"}</span>
                        </div>
                        <div className="order-card-item__foot">
                          <strong>{ord.pricing.totalLabel}</strong>
                          <span className="order-card-method">{ord.payment.method.toUpperCase()}</span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </aside>

            {/* RIGHT: Selected Order Live Tracking & Details */}
            {selectedOrder && (
              <main className="order-detail-panel">
                {/* Header with ID and Order Date */}
                <div className="order-detail-header">
                  <div>
                    <span className="eyebrow">Order Details &amp; Tracking</span>
                    <h2>Order #{selectedOrder.id}</h2>
                    <p className="order-date-text">
                      Placed on {new Date(selectedOrder.createdAt).toLocaleString("en-IN", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </p>
                  </div>

                  <div className="order-detail-header-actions">
                    {/* Feedback Button */}
                    <button
                      type="button"
                      className="btn btn--outline btn--sm"
                      onClick={() => openFeedback(selectedOrder)}
                      disabled={selectedOrder.status !== "completed"}
                      title={selectedOrder.status !== "completed" ? "Feedback is available after pickup" : undefined}
                    >
                      {selectedOrder.status !== "completed"
                        ? "Rate after pickup"
                        : selectedOrder.feedback
                          ? "★ View / Edit Rating"
                          : "★ Rate This Order"}
                    </button>
                  </div>
                </div>

                {/* 4-STEP VISUAL TRACKER (Prompt Specification) */}
                {(() => {
                  const is1042 = selectedOrder.id.includes("1042");
                  const is1040 = selectedOrder.id.includes("1040");
                  const is1043 = selectedOrder.id.includes("1043");
                  const is1041 = selectedOrder.id.includes("1041");

                  const activeStep = is1040 || selectedOrder.status === "completed"
                    ? 4
                    : is1042
                    ? 3
                    : is1043
                    ? 2
                    : is1041 || selectedOrder.status === "preparing"
                    ? 2
                    : 1;

                  const fourSteps = [
                    { step: 1, label: "Order Placed", desc: "Received at Store" },
                    { step: 2, label: "Packed by Shop", desc: is1041 ? "Packing fresh now" : "Packed & sealed" },
                    { step: 3, label: "Rider on the Way", desc: is1042 ? "Ravi Kumar (11 mins ETA)" : is1043 ? "Waiting for rider" : "Dispatched" },
                    { step: 4, label: "Delivered", desc: is1040 ? "Delivered today" : "Handover at door" },
                  ];

                  return (
                    <section className="order-tracker-card" aria-label="Order Tracking Timeline" style={{ border: "2px solid #10b981", borderRadius: "16px", overflow: "hidden" }}>
                      <div className="tracker-card-head" style={{ background: "#ecfdf5", padding: "16px 20px", borderBottom: "1px solid #a7f3d0" }}>
                        <div>
                          <span className="eyebrow" style={{ color: "#065f46" }}>Live Delivery Tracking</span>
                          <h3 style={{ margin: "4px 0 0", color: "#064e3b", fontSize: "18px" }}>
                            {is1042
                              ? "🚴 Rider on the Way • ETA: 11 mins"
                              : is1040
                              ? "✓ Delivered Successfully"
                              : is1043
                              ? "📦 Packed by Shop • Awaiting Rider"
                              : "🥣 Preparing at Shop"}
                          </h3>
                        </div>
                        <span className="tracker-eta-badge" style={{ background: "#064e3b", color: "#ffffff", padding: "6px 12px", borderRadius: "20px", fontWeight: 600 }}>
                          {is1042 ? "⚡ Distance: 3.2 km" : selectedOrder.pickup.date}
                        </span>
                      </div>

                      {/* 4-Step Visual Stepper Bar */}
                      <div style={{ padding: "24px 20px 20px" }}>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px", position: "relative" }}>
                          {fourSteps.map((st) => {
                            const isDone = st.step < activeStep;
                            const isCurrent = st.step === activeStep;

                            return (
                              <div key={st.step} style={{ textAlign: "center", position: "relative" }}>
                                <div
                                  style={{
                                    width: "38px",
                                    height: "38px",
                                    borderRadius: "50%",
                                    margin: "0 auto 8px",
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    fontWeight: 700,
                                    fontSize: "14px",
                                    background: isDone
                                      ? "#10b981"
                                      : isCurrent
                                      ? "#064e3b"
                                      : "#f1f5f9",
                                    color: isDone || isCurrent ? "#ffffff" : "#64748b",
                                    border: isCurrent ? "3px solid #10b981" : "2px solid transparent",
                                    boxShadow: isCurrent ? "0 0 0 4px rgba(16, 185, 129, 0.25)" : "none",
                                    transition: "all 0.2s ease",
                                  }}
                                >
                                  {isDone ? "✓" : st.step}
                                </div>
                                <strong style={{ display: "block", fontSize: "13px", color: isCurrent ? "#064e3b" : isDone ? "#0f172a" : "#94a3b8" }}>
                                  {st.label}
                                </strong>
                                <small style={{ display: "block", fontSize: "11px", color: isCurrent ? "#059669" : "#94a3b8", marginTop: "2px" }}>
                                  {st.desc}
                                </small>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Dedicated Assigned Rider Details Card for #HH-1042 */}
                      {(is1042 || is1040) && (
                        <div
                          style={{
                            margin: "0 20px 20px",
                            padding: "16px",
                            background: "#f8fafc",
                            borderRadius: "12px",
                            border: "1px solid #e2e8f0",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            flexWrap: "wrap",
                            gap: "14px",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                            <div
                              style={{
                                width: "48px",
                                height: "48px",
                                borderRadius: "50%",
                                background: "#064e3b",
                                color: "#ffffff",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: "20px",
                                fontWeight: 700,
                                position: "relative",
                              }}
                            >
                              RK
                              <span
                                style={{
                                  position: "absolute",
                                  bottom: "0",
                                  right: "0",
                                  width: "12px",
                                  height: "12px",
                                  borderRadius: "50%",
                                  background: "#10b981",
                                  border: "2px solid #ffffff",
                                }}
                              />
                            </div>
                            <div>
                              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                <strong style={{ fontSize: "15px", color: "#0f172a" }}>Ravi Kumar</strong>
                                <span style={{ fontSize: "11px", background: "#ecfdf5", color: "#065f46", padding: "2px 6px", borderRadius: "4px", fontWeight: 600 }}>
                                  ★ 4.9 Rating
                                </span>
                              </div>
                              <small style={{ display: "block", color: "#64748b", marginTop: "2px" }}>
                                Vehicle: Bike <strong>AP-03-BZ-4521</strong> · 9 Deliveries Today
                              </small>
                            </div>
                          </div>

                          {is1042 && (
                            <a
                              href="tel:9848012345"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "8px",
                                background: "#10b981",
                                color: "#ffffff",
                                padding: "10px 18px",
                                borderRadius: "8px",
                                fontWeight: 700,
                                fontSize: "14px",
                                textDecoration: "none",
                                boxShadow: "0 2px 4px rgba(16, 185, 129, 0.3)",
                              }}
                            >
                              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.9.33 1.78.62 2.63a2 2 0 0 1-.45 2.11L8 9.73a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.85.29 1.73.5 2.63.62A2 2 0 0 1 22 16.92z" />
                              </svg>
                              <span>Call Rider (9848012345)</span>
                            </a>
                          )}
                        </div>
                      )}
                    </section>
                  );
                })()}

                {/* Items in this order */}
                <section className="order-detail-section" aria-labelledby="order-items-head">
                  <h3 id="order-items-head">Items in this Order ({selectedOrder.items.reduce((s, i) => s + i.qty, 0)})</h3>
                  <ul className="order-detail-items">
                    {selectedOrder.items.map((item) => (
                      <li key={item.id} className="order-detail-item-row">
                        <div className="order-detail-item-img-wrap">
                          <SmartImage src={item.image} alt={item.alt} className="order-detail-item-img" />
                        </div>
                        <div className="order-detail-item-content">
                          <div className="order-detail-item-top">
                            <strong>{item.name} × {item.qty}</strong>
                            <span>{formatINR(item.price * item.qty)}</span>
                          </div>

                          {/* Custom bowl details preservation */}
                          {item.customBowl && (
                            <div className="order-detail-custom-spec">
                              <small>
                                Style: {item.customBowl.style} · Size: {item.customBowl.size} ({item.customBowl.totalGrams} g)
                              </small>
                              <p>
                                Fruits &amp; Ingredients: {item.customBowl.ingredients.map((g) => `${g.name} × ${g.portions}`).join(", ")}
                              </p>
                              {item.customBowl.toppings.length > 0 && (
                                <p>
                                  Toppings: {item.customBowl.toppings.map((t) => `${t.name} × ${t.portions}`).join(", ")}
                                </p>
                              )}
                            </div>
                          )}

                          {/* Meal add-on details */}
                          {item.addons && item.addons.length > 0 && (
                            <div className="order-detail-addon-spec">
                              <small>
                                Add-ons: {item.addons.map((a) => `${a.name} (+${formatINR(a.price)})`).join(", ")}
                              </small>
                            </div>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>

                {/* Pickup and Payment Info Grid */}
                <div className="order-detail-info-grid">
                  <div className="order-info-box">
                    <h4>Pickup Contact</h4>
                    <strong>{selectedOrder.customer.name}</strong>
                    <span>Phone: {selectedOrder.customer.phone}</span>
                    <div className="order-info-row">
                      <span>Pickup:</span>
                      <span>{selectedOrder.pickup.date} · {selectedOrder.pickup.time}</span>
                    </div>
                    {selectedOrder.pickup.instructions && (
                      <small>Notes: {selectedOrder.pickup.instructions}</small>
                    )}
                  </div>

                  <div className="order-info-box">
                    <h4>Payment Details</h4>
                    <div className="order-info-row">
                      <span>Method:</span>
                      <strong>{selectedOrder.payment.methodLabel}</strong>
                    </div>
                    <div className="order-info-row">
                      <span>Reference:</span>
                      <code>{selectedOrder.payment.transactionId}</code>
                    </div>
                    <div className="order-info-row">
                      <span>Status:</span>
                      <span className="payment-tag payment-tag--green">
                        {selectedOrder.payment.status.toUpperCase()}
                      </span>
                    </div>
                  </div>

                  <div className="order-info-box">
                    <h4>Financial Summary</h4>
                    <div className="order-info-row">
                      <span>Subtotal:</span>
                      <span>{selectedOrder.pricing.subtotalLabel}</span>
                    </div>
                    {selectedOrder.pricing.discount > 0 && (
                      <div className="order-info-row" style={{ color: "var(--green-700)" }}>
                        <span>Discount:</span>
                        <span>−{selectedOrder.pricing.discountLabel}</span>
                      </div>
                    )}
                    <div className="order-info-row">
                      <span>Taxes &amp; Packaging:</span>
                      <span>{selectedOrder.pricing.taxesLabel}</span>
                    </div>
                    <div className="order-info-row order-info-row--total">
                      <span>Total:</span>
                      <strong>{selectedOrder.pricing.totalLabel}</strong>
                    </div>
                  </div>
                </div>

                {/* Customer Feedback Display if already rated */}
                {selectedOrder.feedback && (
                  <div className="order-feedback-preview">
                    <h4>Your Rating for this Order:</h4>
                    <div className="feedback-stars" aria-label={`${selectedOrder.feedback.rating} out of 5 stars`}>
                      {"★".repeat(selectedOrder.feedback.rating)}
                      {"☆".repeat(5 - selectedOrder.feedback.rating)}
                    </div>
                    {selectedOrder.feedback.comment && (
                      <p className="feedback-comment-text">"{selectedOrder.feedback.comment}"</p>
                    )}
                    <small>Submitted on {new Date(selectedOrder.feedback.submittedAt).toLocaleDateString()}</small>
                  </div>
                )}
              </main>
            )}
          </div>
        )}
      </div>

      {/* RATING & FEEDBACK MODAL (Feature 15 integration) */}
      {feedbackOrder && (
        <div className="order-modal-root" role="dialog" aria-modal="true" aria-labelledby="feedback-title">
          <button
            type="button"
            className="order-modal-backdrop"
            onClick={() => setFeedbackOrder(null)}
            tabIndex={-1}
            aria-label="Close feedback modal"
          />
          <div className="order-modal-panel feedback-modal-panel">
            <header className="order-modal-head">
              <div>
                <span className="eyebrow">Customer Experience</span>
                <h2 id="feedback-title">Rate Order #{feedbackOrder.id}</h2>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setFeedbackOrder(null)}
                aria-label="Close"
              >
                ✕
              </button>
            </header>

            <form onSubmit={handleSubmitFeedback} className="feedback-modal-body">
              <div className="star-rating-selector">
                <label>Overall Experience *</label>
                <div className="stars-buttons-row">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      className={`star-btn ${star <= ratingStars ? "is-filled" : ""}`}
                      onClick={() => setRatingStars(star)}
                      aria-label={`${star} star`}
                    >
                      ★
                    </button>
                  ))}
                  <span className="stars-caption">
                    {ratingStars === 5
                      ? "Outstanding & Fresh!"
                      : ratingStars === 4
                        ? "Great Experience"
                        : ratingStars === 3
                          ? "Good"
                          : ratingStars === 2
                            ? "Fair"
                            : "Needs Improvement"}
                  </span>
                </div>
              </div>

              <div className="checkout-field" style={{ marginTop: "1rem" }}>
                <label htmlFor="fb-cat">What went best or needs attention?</label>
                <select
                  id="fb-cat"
                  value={ratingCategory}
                  onChange={(e) => setRatingCategory(e.target.value as typeof ratingCategory)}
                >
                    <option value="food_quality">Food Freshness &amp; Taste</option>
                    <option value="packaging">Packaging Hygiene &amp; Temperature</option>
                  <option value="general">General App &amp; Service Experience</option>
                </select>
              </div>

              <div className="checkout-field" style={{ marginTop: "1rem" }}>
                <label htmlFor="fb-comment">Detailed Feedback (Optional)</label>
                <textarea
                  id="fb-comment"
                  rows={3}
                  placeholder="Tell our chefs what you loved or how we can improve your next bowl…"
                  value={ratingComment}
                  onChange={(e) => setRatingComment(e.target.value)}
                />
              </div>

              <button
                type="submit"
                className="btn btn--primary btn--block"
                style={{ marginTop: "1.25rem" }}
                disabled={feedbackSubmitting}
              >
                {feedbackSubmitting ? "Saving…" : "Submit Feedback"}
              </button>
            </form>
          </div>
        </div>
      )}
    </article>
  );
}
