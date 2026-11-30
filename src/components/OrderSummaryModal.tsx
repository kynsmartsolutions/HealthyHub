import { useState } from "react";
import { useCart } from "../context/CartContext";
import { formatINR } from "../lib/format";
import { useScrollLock, useToast } from "../context/ToastContext";
import { SmartImage } from "./SmartImage";

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

export function OrderSummaryModal({ isOpen, onClose }: Props) {
  const {
    lines,
    count,
    subtotalLabel,
    taxesLabel,
    discount,
    discountLabel,
    promoCode,
    totalLabel,
    clear,
  } = useCart();

  const { notify } = useToast();
  useScrollLock(isOpen);

  // Checkout form fields
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [pickupTime, setPickupTime] = useState("asap");
  const [paymentMethod, setPaymentMethod] = useState("upi");
  const [orderConfirmed, setOrderConfirmed] = useState(false);
  const [orderId, setOrderId] = useState("");

  if (!isOpen) return null;

  const handlePlaceOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !phone.trim()) {
      notify("Please fill in your name and contact phone.");
      return;
    }

    const generatedId = `HH-${Math.floor(100000 + Math.random() * 900000)}`;
    setOrderId(generatedId);
    setOrderConfirmed(true);
    notify(`Order ${generatedId} placed successfully!`);
    clear(); // Clear the cart state and localStorage
  };

  const handleClose = () => {
    setOrderConfirmed(false);
    onClose();
  };

  return (
    <div className="order-modal-root" role="dialog" aria-modal="true" aria-labelledby="order-summary-title">
      <button
        type="button"
        className="order-modal-backdrop"
        onClick={handleClose}
        tabIndex={-1}
        aria-label="Close checkout"
      />

      <div className="order-modal-panel">
        {orderConfirmed ? (
          <div className="order-success-view">
            <div className="order-success-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <path d="m8.5 12.5 2.5 2.5 5-5" />
              </svg>
            </div>
            <span className="eyebrow">Order Confirmed</span>
            <h2>Thank You, {customerName}!</h2>
            <p className="order-id-pill">
              Order ID: <strong>#{orderId}</strong>
            </p>
            <p className="order-success-lead">
              Your wholesome meal is being freshly assembled in our hygienic kitchen and will be ready for pickup in <strong>30–40 minutes</strong>.
            </p>
            <div className="order-address-box">
              <strong>{customerName}</strong>
              <span>{phone}</span>
              <small>Pickup: {pickupTime.toUpperCase()} · Payment Method: {paymentMethod.toUpperCase()} · Status: Prepared to order</small>
            </div>

            <button
              type="button"
              className="btn btn--primary btn--block"
              onClick={handleClose}
            >
              Back to Menu
            </button>
          </div>
        ) : (
          <>
            <header className="order-modal-head">
              <div>
                <span className="eyebrow">Checkout &amp; Confirmation</span>
                <h2 id="order-summary-title">Order Summary ({count} item{count === 1 ? "" : "s"})</h2>
              </div>
              <button
                type="button"
                className="icon-btn"
                onClick={handleClose}
                aria-label="Close order summary"
              >
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
                  <path d="m6.5 6.5 11 11m0-11-11 11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </header>

            <form onSubmit={handlePlaceOrder} className="order-modal-body">
              <div className="order-modal-grid">
                {/* LEFT: Items Review */}
                <div className="order-items-col">
                  <h3>Items in your order</h3>
                  <ul className="order-items-list">
                    {lines.map((line) => (
                      <li key={line.id} className="order-item-row">
                        <div className="order-item-media">
                          <SmartImage src={line.image} alt={line.alt} className="order-item-img" />
                        </div>
                        <div className="order-item-info">
                          <div className="order-item-title-row">
                            <strong>{line.name} × {line.qty}</strong>
                            <span>{formatINR(line.price * line.qty)}</span>
                          </div>

                          {/* Custom Bowl details (Feature 4 preservation) */}
                          {line.customBowl && (
                            <div className="order-item-custom">
                              <small>
                                {line.customBowl.style} · {line.customBowl.size} ({line.customBowl.totalGrams} g)
                                {line.customBowl.calories ? ` · ${line.customBowl.calories} kcal` : ""}
                                {line.customBowl.protein ? ` (${line.customBowl.protein}g protein)` : ""}
                              </small>
                              <p>
                                {line.customBowl.ingredients
                                   .map((ing) => `${ing.name} × ${ing.portions}`)
                                   .join(", ")}
                              </p>
                              {line.customBowl.toppings.length > 0 && (
                                <p>
                                  Toppings: {line.customBowl.toppings
                                    .map((top) => `${top.name} × ${top.portions}`)
                                    .join(", ")}
                                </p>
                              )}
                            </div>
                          )}

                          {/* Meal add-ons details (Feature 6) */}
                          {line.addons && line.addons.length > 0 && (
                            <div className="order-item-addons">
                              <small>
                                Add-ons: {line.addons.map((a) => `${a.name} (+${formatINR(a.price)})`).join(", ")}
                              </small>
                            </div>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>

                  {/* Financial Breakdown */}
                  <div className="order-totals-card">
                    <div className="order-total-row">
                      <span>Item Subtotal</span>
                      <strong>{subtotalLabel}</strong>
                    </div>
                    {discount > 0 && (
                      <div className="order-total-row discount-row">
                        <span>Discount ({promoCode})</span>
                        <strong>−{discountLabel}</strong>
                      </div>
                    )}
                    <div className="order-total-row">
                      <span>Taxes &amp; Packaging (5% GST)</span>
                      <strong>{taxesLabel}</strong>
                    </div>
                    <div className="order-total-row order-total-row--final">
                      <span>Total Amount</span>
                      <strong>{totalLabel}</strong>
                    </div>
                  </div>
                </div>

                {/* RIGHT: Pickup & Payment Details Form */}
                <div className="order-form-col">
                  <h3>Pickup Details</h3>
                  <div className="order-field">
                    <label htmlFor="ord-name">Full Name *</label>
                    <input
                      id="ord-name"
                      type="text"
                      placeholder="e.g. Rahul Sharma"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="order-field">
                    <label htmlFor="ord-phone">Phone Number (10 digits) *</label>
                    <input
                      id="ord-phone"
                      type="tel"
                      placeholder="e.g. 9876543210"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      required
                    />
                  </div>

                  <div className="order-field">
                    <label htmlFor="ord-slot">Pickup Time</label>
                    <select id="ord-slot" value={pickupTime} onChange={(e) => setPickupTime(e.target.value)}>
                      <option value="asap">As Soon As Possible (30–40 min)</option>
                      <option value="lunch">Lunch Pickup (12:30 PM – 1:30 PM)</option>
                      <option value="evening">Evening Pickup (4:30 PM – 5:30 PM)</option>
                      <option value="dinner">Dinner Pickup (7:30 PM – 8:30 PM)</option>
                    </select>
                  </div>

                  <h3>Payment Method</h3>
                  <div className="order-payments-grid">
                    {[
                      { id: "upi", name: "UPI (GPay / PhonePe / Paytm)" },
                      { id: "card", name: "Credit / Debit Card" },
                      { id: "netbanking", name: "Net Banking" },
                      { id: "cod", name: "Cash on Pickup" },
                    ].map((pm) => (
                      <label key={pm.id} className={`order-pm-option ${paymentMethod === pm.id ? "is-selected" : ""}`}>
                        <input
                          type="radio"
                          name="paymentMethod"
                          value={pm.id}
                          checked={paymentMethod === pm.id}
                          onChange={() => setPaymentMethod(pm.id)}
                        />
                        <span>{pm.name}</span>
                      </label>
                    ))}
                  </div>

                  <button
                    type="submit"
                    className="btn btn--primary btn--block order-submit-btn"
                  >
                    Place Order · {totalLabel}
                  </button>
                  <p className="order-note">
                    100% fresh preparation guarantee. Collect your order from the kitchen counter.
                  </p>
                </div>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}

