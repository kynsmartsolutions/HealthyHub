import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useToast } from "../context/ToastContext";
import { formatINR } from "../lib/format";
import { SmartImage } from "../components/SmartImage";
import { saveOrder, type HealthyOrder } from "../lib/orders";
import { loadApprovedShops, type CustomerShop } from "../lib/customerShops";

const PICKUP_SLOTS = [
  { id: "asap", label: "As soon as possible", helper: "Ready in about 30–45 minutes" },
  { id: "morning", label: "Morning", helper: "9:00 AM – 11:00 AM" },
  { id: "brunch", label: "Brunch & Lunch", helper: "11:00 AM – 2:00 PM" },
  { id: "afternoon", label: "Afternoon", helper: "2:00 PM – 6:00 PM" },
  { id: "dinner", label: "Dinner", helper: "6:00 PM – 9:00 PM" },
];

function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDateLabel(value: string): string {
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
}

export function CheckoutPage() {
  const {
    lines,
    count,
    subtotal,
    subtotalLabel,
    taxes,
    taxesLabel,
    discount,
    discountLabel,
    promoCode,
    applyPromo,
    removePromo,
    total,
    totalLabel,
    clear,
  } = useCart();

  const navigate = useNavigate();
  const { notify } = useToast();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [pickupDate, setPickupDate] = useState(() => toDateKey(new Date()));
  const [pickupSlot, setPickupSlot] = useState("asap");
  const [instructions, setInstructions] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"cod" | "upi" | "card" | "netbanking">("cod");
  const [upiId, setUpiId] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [promoInput, setPromoInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [approvedShops, setApprovedShops] = useState<CustomerShop[]>([]);

  useEffect(() => {
    let alive = true;
    loadApprovedShops().then((shops) => {
      if (alive) setApprovedShops(shops);
    });
    return () => {
      alive = false;
    };
  }, []);

  const checkoutShop = useMemo(() => {
    const line = lines.find((entry) => entry.shopId);
    return approvedShops.find((entry) => entry.id === line?.shopId) ?? null;
  }, [lines, approvedShops]);

  const selectedSlot = PICKUP_SLOTS.find((slot) => slot.id === pickupSlot) ?? PICKUP_SLOTS[0];

  const handleApplyPromo = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!promoInput.trim()) return;
    const res = await applyPromo(promoInput.trim());
    notify(res.message, res.success ? "success" : "warning");
    if (res.success) setPromoInput("");
  };

  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    if (!name.trim()) errors.name = "Please enter your full name.";
    else if (name.trim().length < 2) errors.name = "Name must be at least 2 characters.";

    const cleanPhone = phone.replace(/\D/g, "");
    if (!cleanPhone) errors.phone = "Mobile number is required.";
    else if (cleanPhone.length !== 10) errors.phone = "Please enter a valid 10-digit mobile number.";

    if (!pickupDate) errors.pickupDate = "Choose a pickup date.";
    else if (pickupDate < toDateKey(new Date())) errors.pickupDate = "Pickup date cannot be in the past.";

    if (paymentMethod === "upi" && upiId.trim() && !upiId.includes("@")) {
      errors.upi = "Please enter a valid UPI ID (e.g. name@okhdfcbank).";
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handlePlaceOrder = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!validateForm()) {
      notify("Please correct the errors in the checkout form.", "info");
      return;
    }

    if (lines.length === 0) {
      notify("Your cart is empty. Add items before checking out.", "info");
      return;
    }

    const shopIds = Array.from(new Set(lines.map((line) => line.shopId).filter(Boolean)));
    if (shopIds.length > 1) {
      notify("Please order from one kitchen at a time. Clear your cart and try again.", "info");
      return;
    }

    setSubmitting(true);

    const generatedOrderId = `HH-${Math.floor(100000 + Math.random() * 900000)}`;

    const methodLabels: Record<typeof paymentMethod, string> = {
      cod: "Cash on Pickup",
      upi: `UPI (${upiId.trim() || "Verified Instant UPI"})`,
      card: `Credit/Debit Card (${cardNumber.slice(-4) ? `•••• ${cardNumber.slice(-4)}` : "Verified Card"})`,
      netbanking: "Net Banking",
    };

    const newOrder: HealthyOrder = {
      id: generatedOrderId,
      createdAt: new Date().toISOString(),
      status: "placed",
      customer: {
        name: name.trim(),
        phone: phone.trim(),
      },
      pickup: {
        date: formatDateLabel(pickupDate),
        time: selectedSlot.label,
        instructions: instructions.trim() || undefined,
        estimatedPickup: selectedSlot.helper,
      },
      payment: {
        method: paymentMethod,
        methodLabel: methodLabels[paymentMethod],
        status: paymentMethod === "cod" ? "pending_cod" : "completed",
        transactionId: `TXN-${Math.floor(10000000 + Math.random() * 90000000)}`,
        isDemoSimulation: false,
      },
      pricing: {
        subtotal,
        subtotalLabel,
        taxes,
        taxesLabel,
        discount,
        discountLabel,
        promoCode: promoCode || undefined,
        total,
        totalLabel,
      },
      items: [...lines],
    };

    const saved = await saveOrder(newOrder);
    clear();

    if (saved.error) {
      notify(`Order #${generatedOrderId} saved, but the kitchen could not be notified: ${saved.error}`, "info");
    } else {
      notify(`Order #${generatedOrderId} placed successfully!`);
    }
    setSubmitting(false);
    navigate(`/order-confirmation/${generatedOrderId}`);
  };

  if (lines.length === 0) {
    return (
      <article className="checkout-page">
        <div className="container checkout-empty">
          <div className="checkout-empty__card">
            <span className="checkout-empty__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="48" height="48" fill="none">
                <path
                  d="M4.5 6.5h16l-1.5 11.2a2 2 0 0 1-2 1.8H8a2 2 0 0 1-2-1.8L4.5 6.5Z"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
                <path d="M9 9V6.6a3 3 0 0 1 6 0V9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </span>
            <span className="eyebrow">Checkout Empty</span>
            <h1>Your Cart is Currently Empty</h1>
            <p>Add freshly prepped fruit bowls, crisp salads, or balanced healthy meals to begin checkout.</p>
            <div className="checkout-empty__actions">
              <Link to="/menu" className="btn btn--primary">
                Browse Fresh Menu
              </Link>
              <Link to="/" className="btn btn--ghost">
                Back Home
              </Link>
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="checkout-page">
      <header className="checkout-hero">
        <div className="container">
          <nav className="breadcrumb" aria-label="Breadcrumb">
            <ol>
              <li>
                <Link to="/">Home</Link>
              </li>
              <li>
                <Link to="/menu">Menu</Link>
              </li>
              <li aria-current="page">Checkout</li>
            </ol>
          </nav>
          <span className="eyebrow">Quick &amp; Secure Checkout</span>
          <h1>Pickup Details &amp; Order Confirmation</h1>
          <p className="page__lead">
            Review your wholesome meal, choose a pickup time, and complete your order.
          </p>
        </div>
      </header>

      <div className="container checkout-body">
        <form onSubmit={handlePlaceOrder} className="checkout-layout" noValidate>
          <div className="checkout-main">
            <section className="checkout-card" aria-labelledby="step-contact-title">
              <div className="checkout-card__head">
                <span className="checkout-step-badge">1</span>
                <div>
                  <h2 id="step-contact-title">Contact Details</h2>
                  <p>We will use these details to prepare and hand over your order.</p>
                </div>
              </div>

              <div className="checkout-form-grid">
                <div className="checkout-field">
                  <label htmlFor="chk-name">Full Name *</label>
                  <input
                    id="chk-name"
                    type="text"
                    placeholder="e.g. Priya Sharma"
                    value={name}
                    onChange={(event) => {
                      setName(event.target.value);
                      if (formErrors.name) setFormErrors({ ...formErrors, name: "" });
                    }}
                    className={formErrors.name ? "has-error" : ""}
                    required
                  />
                  {formErrors.name && <span className="field-error-msg">{formErrors.name}</span>}
                </div>

                <div className="checkout-field">
                  <label htmlFor="chk-phone">Mobile Number (10 Digits) *</label>
                  <input
                    id="chk-phone"
                    type="tel"
                    placeholder="e.g. 9876543210"
                    value={phone}
                    onChange={(event) => {
                      setPhone(event.target.value);
                      if (formErrors.phone) setFormErrors({ ...formErrors, phone: "" });
                    }}
                    className={formErrors.phone ? "has-error" : ""}
                    required
                  />
                  {formErrors.phone && <span className="field-error-msg">{formErrors.phone}</span>}
                </div>
              </div>
            </section>

            <section className="checkout-card" aria-labelledby="step-pickup-title">
              <div className="checkout-card__head">
                <span className="checkout-step-badge">2</span>
                <div>
                  <h2 id="step-pickup-title">Pickup Date &amp; Time</h2>
                  <p>
                    {checkoutShop
                      ? `Collect from ${checkoutShop.name}.`
                      : "Collect your order from the kitchen counter."}
                  </p>
                </div>
              </div>

              <div className="checkout-form-grid">
                <div className="checkout-field">
                  <label htmlFor="chk-pickup-date">Pickup Date *</label>
                  <input
                    id="chk-pickup-date"
                    type="date"
                    min={toDateKey(new Date())}
                    value={pickupDate}
                    onChange={(event) => {
                      setPickupDate(event.target.value);
                      if (formErrors.pickupDate) setFormErrors({ ...formErrors, pickupDate: "" });
                    }}
                    className={formErrors.pickupDate ? "has-error" : ""}
                    required
                  />
                  {formErrors.pickupDate && (
                    <span className="field-error-msg">{formErrors.pickupDate}</span>
                  )}
                </div>
              </div>

              <div className="slot-selection-wrap">
                <label className="checkout-sublabel">Pickup Time</label>
                <div className="slot-options-grid" role="radiogroup" aria-label="Pickup Time">
                  {PICKUP_SLOTS.map((slot) => (
                    <label
                      key={slot.id}
                      className={`slot-option-card ${pickupSlot === slot.id ? "is-selected" : ""}`}
                    >
                      <input
                        type="radio"
                        name="pickupSlot"
                        checked={pickupSlot === slot.id}
                        onChange={() => setPickupSlot(slot.id)}
                      />
                      <div className="slot-option-content">
                        <strong>{slot.label}</strong>
                        <small>{slot.helper}</small>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="checkout-field checkout-field--full">
                <label htmlFor="chk-instructions">Pickup Notes (Optional)</label>
                <textarea
                  id="chk-instructions"
                  rows={2}
                  placeholder="e.g. Call when ready, cutlery not required"
                  value={instructions}
                  onChange={(event) => setInstructions(event.target.value)}
                />
              </div>
            </section>

            <section className="checkout-card" aria-labelledby="step-payment-title">
              <div className="checkout-card__head">
                <span className="checkout-step-badge">3</span>
                <div>
                  <h2 id="step-payment-title">Payment Method</h2>
                  <p>Pay online or at the counter when you collect your order.</p>
                </div>
              </div>

              <div className="payment-options-grid">
                {[
                  { id: "cod", label: "Cash on Pickup" },
                  { id: "upi", label: "UPI" },
                  { id: "card", label: "Credit / Debit Card" },
                  { id: "netbanking", label: "Net Banking" },
                ].map((method) => (
                  <label
                    key={method.id}
                    className={`payment-option ${paymentMethod === method.id ? "is-selected" : ""}`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      value={method.id}
                      checked={paymentMethod === method.id}
                      onChange={() =>
                        setPaymentMethod(method.id as "cod" | "upi" | "card" | "netbanking")
                      }
                    />
                    <span>{method.label}</span>
                  </label>
                ))}
              </div>

              {paymentMethod === "upi" && (
                <div className="checkout-field checkout-field--full">
                  <label htmlFor="chk-upi">UPI ID</label>
                  <input
                    id="chk-upi"
                    type="text"
                    placeholder="name@okhdfcbank"
                    value={upiId}
                    onChange={(event) => {
                      setUpiId(event.target.value);
                      if (formErrors.upi) setFormErrors({ ...formErrors, upi: "" });
                    }}
                    className={formErrors.upi ? "has-error" : ""}
                  />
                  {formErrors.upi && <span className="field-error-msg">{formErrors.upi}</span>}
                </div>
              )}

              {paymentMethod === "card" && (
                <div className="checkout-form-grid">
                  <div className="checkout-field checkout-field--full">
                    <label htmlFor="chk-card">Card Number</label>
                    <input
                      id="chk-card"
                      type="text"
                      inputMode="numeric"
                      placeholder="4111 1111 1111 1111"
                      value={cardNumber}
                      onChange={(event) => setCardNumber(event.target.value)}
                    />
                  </div>
                  <div className="checkout-field">
                    <label htmlFor="chk-expiry">Expiry</label>
                    <input
                      id="chk-expiry"
                      type="text"
                      placeholder="MM/YY"
                      value={cardExpiry}
                      onChange={(event) => setCardExpiry(event.target.value)}
                    />
                  </div>
                  <div className="checkout-field">
                    <label htmlFor="chk-cvv">CVV</label>
                    <input
                      id="chk-cvv"
                      type="password"
                      inputMode="numeric"
                      placeholder="123"
                      value={cardCvv}
                      onChange={(event) => setCardCvv(event.target.value)}
                    />
                  </div>
                </div>
              )}
            </section>
          </div>

          <aside className="checkout-sidebar">
            <div className="checkout-summary-card">
              <h2>Order Summary ({count})</h2>
              <ul className="checkout-summary-list">
                {lines.map((line) => (
                  <li key={line.id} className="checkout-summary-item">
                    <SmartImage src={line.image} alt={line.alt} className="checkout-summary-img" />
                    <div>
                      <strong>
                        {line.name} × {line.qty}
                      </strong>
                      <span>{formatINR(line.price * line.qty)}</span>
                    </div>
                  </li>
                ))}
              </ul>

              {promoCode ? (
                <div className="checkout-promo-applied">
                  <span>Promo {promoCode} applied</span>
                  <button type="button" className="btn btn--ghost btn--sm" onClick={removePromo}>
                    Remove
                  </button>
                </div>
              ) : (
                <form className="checkout-promo" onSubmit={handleApplyPromo}>
                  <input
                    type="text"
                    placeholder="Promo code"
                    value={promoInput}
                    onChange={(event) => setPromoInput(event.target.value)}
                  />
                  <button type="submit" className="btn btn--ghost btn--sm">
                    Apply
                  </button>
                </form>
              )}

              <dl className="checkout-totals">
                <div>
                  <dt>Subtotal</dt>
                  <dd>{subtotalLabel}</dd>
                </div>
                {discount > 0 && (
                  <div>
                    <dt>Discount</dt>
                    <dd>−{discountLabel}</dd>
                  </div>
                )}
                <div>
                  <dt>GST &amp; Packaging</dt>
                  <dd>{taxesLabel}</dd>
                </div>
                <div className="checkout-totals__final">
                  <dt>Total</dt>
                  <dd>{totalLabel}</dd>
                </div>
              </dl>

              <button type="submit" className="btn btn--primary btn--block" disabled={submitting}>
                {submitting ? "Placing order…" : `Place Order · ${totalLabel}`}
              </button>
              <p className="checkout-note">Pay at pickup or use the selected online method.</p>
            </div>
          </aside>
        </form>
      </div>
    </article>
  );
}
