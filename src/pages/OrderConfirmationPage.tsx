import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { getOrderById, getPublicOrderDetails, type HealthyOrder } from "../lib/orders";
import { formatINR } from "../lib/format";
import { SmartImage } from "../components/SmartImage";

export function OrderConfirmationPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const navigate = useNavigate();
  const [order, setOrder] = useState<HealthyOrder | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!orderId) {
      navigate("/orders");
      return;
    }
    const found = getOrderById(orderId);
    setOrder(found);
    setLoading(false);
  }, [orderId, navigate]);

  useEffect(() => {
    if (!order) return;
    let cancelled = false;

    const syncOrder = async () => {
      const result = await getPublicOrderDetails(order.id, order.customer.phone);
      if (cancelled || !result.order) return;
      const live = result.order;
      setOrder((current) => (current?.id === live.id ? live : current));
    };

    void syncOrder();
    const timer = window.setInterval(syncOrder, 15000);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [order?.id, order?.customer.phone]);

  if (loading) {
    return (
      <div className="container" style={{ padding: "4rem 1rem", textAlign: "center" }}>
        <p>Loading your order details…</p>
      </div>
    );
  }

  if (!order) {
    return (
      <article className="order-conf-page">
        <div className="container order-conf-missing">
          <div className="order-conf-missing__card">
            <span className="eyebrow">Order Not Found</span>
            <h1>We Couldn't Find Order #{orderId}</h1>
            <p>This order was not saved on this device. Use your order number and the mobile number from checkout to recover it securely.</p>
            <div className="order-conf-missing__actions">
              <Link to="/orders" className="btn btn--primary">
                Track With Order ID &amp; Phone
              </Link>
              <Link to="/menu" className="btn btn--ghost">
                Back to Menu
              </Link>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="order-conf-page">
      <div className="container">
        <div className="order-conf-wrapper">
          {/* Success Banner */}
          <header className="order-conf-banner">
            <div className="order-conf-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <path d="m8.5 12.5 2.5 2.5 5-5" />
              </svg>
            </div>
            <span className="eyebrow">Order Confirmed &amp; Queued</span>
            <h1>Thank You, {order.customer.name}!</h1>
            <div className="order-conf-badge-row">
              <span className="order-id-pill">
                Order ID: <strong>#{order.id}</strong>
              </span>
              <span className="order-status-pill">
                Status: <strong>{order.status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}</strong>
              </span>
            </div>
            <p className="order-conf-lead">
              Our kitchen team has received your order and will wash, cut, and assemble your fresh ingredients for pickup on <strong>{order.pickup.date}</strong> during <strong>{order.pickup.time}</strong>.
            </p>
          </header>

          <div className="order-conf-grid">
            {/* LEFT: Items List */}
            <div className="order-conf-items-card">
              <div className="order-conf-card-head">
                <h3>Ordered Items ({order.items.reduce((s, i) => s + i.qty, 0)})</h3>
              </div>

              <ul className="order-conf-items-list">
                {order.items.map((item) => (
                  <li key={item.id} className="order-conf-item-row">
                    <div className="order-conf-item-media">
                      <SmartImage src={item.image} alt={item.alt} className="order-conf-item-img" />
                    </div>
                    <div className="order-conf-item-info">
                      <div className="order-conf-item-title-row">
                        <strong>{item.name} × {item.qty}</strong>
                        <span>{formatINR(item.price * item.qty)}</span>
                      </div>

                      {/* Custom bowl specification */}
                      {item.customBowl && (
                        <div className="order-conf-custom-spec">
                          <small>
                            {item.customBowl.style} · {item.customBowl.size} ({item.customBowl.totalGrams} g)
                          </small>
                          <p>
                            {item.customBowl.ingredients
                              .map((ing) => `${ing.name} × ${ing.portions}`)
                              .join(", ")}
                          </p>
                          {item.customBowl.toppings.length > 0 && (
                            <p>
                              Toppings: {item.customBowl.toppings
                                .map((t) => `${t.name} × ${t.portions}`)
                                .join(", ")}
                            </p>
                          )}
                        </div>
                      )}

                      {/* Meal add-on details */}
                      {item.addons && item.addons.length > 0 && (
                        <div className="order-conf-addon-spec">
                          <small>
                            Add-ons: {item.addons.map((a) => `${a.name} (+${formatINR(a.price)})`).join(", ")}
                          </small>
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>

              {/* Pricing breakdown */}
              <div className="order-conf-totals">
                <div className="order-conf-row">
                  <span>Subtotal</span>
                  <strong>{order.pricing.subtotalLabel}</strong>
                </div>
                {order.pricing.discount > 0 && (
                  <div className="order-conf-row order-conf-row--discount">
                    <span>Discount ({order.pricing.promoCode})</span>
                    <strong>−{order.pricing.discountLabel}</strong>
                  </div>
                )}
                <div className="order-conf-row">
                  <span>GST &amp; Food Packaging</span>
                  <span>{order.pricing.taxesLabel}</span>
                </div>
                <div className="order-conf-row order-conf-row--total">
                  <span>Total Amount</span>
                  <strong>{order.pricing.totalLabel}</strong>
                </div>
              </div>
            </div>

            {/* RIGHT: Pickup & Payment Summary */}
            <div className="order-conf-sidebar">
              <div className="order-conf-info-card">
                <h3>Pickup Contact</h3>
                <div className="order-conf-address-block">
                  <strong>{order.customer.name}</strong>
                  <span>Phone: {order.customer.phone}</span>
                </div>

                <h3 style={{ marginTop: "1.5rem" }}>Pickup Schedule</h3>
                <div className="order-conf-schedule-block">
                  <div className="schedule-item">
                    <span className="schedule-label">Date</span>
                    <strong>{order.pickup.date}</strong>
                  </div>
                  <div className="schedule-item">
                    <span className="schedule-label">Time Slot</span>
                    <strong>{order.pickup.time}</strong>
                  </div>
                  {order.pickup.instructions && (
                    <div className="schedule-item">
                      <span className="schedule-label">Instructions</span>
                      <p>{order.pickup.instructions}</p>
                    </div>
                  )}
                </div>

                <h3 style={{ marginTop: "1.5rem" }}>Payment Information</h3>
                <div className="order-conf-payment-block">
                  <div className="schedule-item">
                    <span className="schedule-label">Payment Method</span>
                    <strong>{order.payment.methodLabel}</strong>
                  </div>
                  <div className="schedule-item">
                    <span className="schedule-label">Transaction Reference</span>
                    <code>{order.payment.transactionId}</code>
                  </div>
                </div>
              </div>

              {/* CTAs */}
              <div className="order-conf-actions">
                <Link to={`/orders?id=${order.id}`} className="btn btn--primary btn--block">
                  Track Pickup Progress →
                </Link>
                <Link to="/menu" className="btn btn--ghost btn--block">
                  Continue Browsing Menu
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

