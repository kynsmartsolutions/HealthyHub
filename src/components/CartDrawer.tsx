import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useScrollLock, useToast } from "../context/ToastContext";
import { formatINR } from "../lib/format";
import { SmartImage } from "./SmartImage";

export function CartDrawer() {
  const {
    lines,
    isOpen,
    close,
    count,
    subtotalLabel,
    taxesLabel,
    discount,
    discountLabel,
    promoCode,
    applyPromo,
    removePromo,
    totalLabel,
    increment,
    decrement,
    remove,
  } = useCart();

  const navigate = useNavigate();
  const { notify } = useToast();
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const [promoInput, setPromoInput] = useState("");

  useScrollLock(isOpen);

  useEffect(() => {
    if (!isOpen) return;
    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "Tab" && panelRef.current) {
        const focusable = panelRef.current.querySelectorAll<HTMLElement>(
          'button, a[href], input, [tabindex]:not([tabindex="-1"])',
        );
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [isOpen, close]);

  const handleApplyPromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoInput.trim()) return;
    const res = await applyPromo(promoInput);
    notify(res.message);
    if (res.success) setPromoInput("");
  };

  const handleProceedToCheckout = () => {
    close();
    navigate("/checkout");
  };

  return (
    <div className={`drawer-root ${isOpen ? "is-open" : ""}`} aria-hidden={!isOpen}>
      <button
        type="button"
        className="drawer-backdrop"
        onClick={close}
        tabIndex={-1}
        aria-label="Close cart"
      />

      <div
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Your cart"
        ref={panelRef}
      >
        <header className="drawer__head">
          <div>
            <span className="eyebrow">Your cart</span>
            <h2>
              {count} item{count === 1 ? "" : "s"}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="icon-btn"
            onClick={close}
            aria-label="Close cart"
          >
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true">
              <path d="m6.5 6.5 11 11m0-11-11 11" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        {lines.length === 0 ? (
          <div className="drawer__empty">
            <span className="drawer__empty-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" width="34" height="34" fill="none">
                <path
                  d="M4.5 6.5h16l-1.5 11.2a2 2 0 0 1-2 1.8H8a2 2 0 0 1-2-1.8L4.5 6.5Z"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinejoin="round"
                />
                <path d="M9 9V6.6a3 3 0 0 1 6 0V9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </span>
            <h3>Your cart is empty</h3>
            <p>Add fresh fruit bowls, crisp salads, or healthy meals to build your wholesome order.</p>
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => {
                close();
                navigate("/menu");
              }}
            >
              Browse fresh menu
            </button>
          </div>
        ) : (
          <>
            <ul className="drawer__list">
              {lines.map((line) => (
                <li key={line.id} className="cart-line">
                  <div className="cart-line__media">
                    <SmartImage src={line.image} alt={line.alt} className="cart-line__img" />
                  </div>
                  <div className="cart-line__body">
                    <div className="cart-line__top">
                      <h3>{line.name}</h3>
                      <button
                        type="button"
                        className="cart-line__remove"
                        onClick={() => remove(line.id)}
                        aria-label={`Remove ${line.name} from cart`}
                      >
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true">
                          <path
                            d="M5 7h14M10 7V5.4A1.4 1.4 0 0 1 11.4 4h1.2A1.4 1.4 0 0 1 14 5.4V7m-8 0 .9 11.2A2 2 0 0 0 8.9 20h6.2a2 2 0 0 0 2-1.8L18 7"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </button>
                    </div>

                    <p className="cart-line__price">{formatINR(line.price)} each</p>

                    {/* Feature 4 Custom Fruit Bowl details preservation */}
                    {line.customBowl && (
                      <div className="cart-line__custom">
                        <span className="cart-line__custom-meta">
                          {line.customBowl.style} · {line.customBowl.foodType} · {line.customBowl.size} · {line.customBowl.totalGrams} g
                          {line.customBowl.calories ? ` · ${line.customBowl.calories} kcal` : ""}
                          {line.customBowl.protein ? ` (${line.customBowl.protein}g protein)` : ""}
                        </span>
                        <span className="cart-line__custom-items">
                          {line.customBowl.ingredients
                            .map((ingredient) => `${ingredient.name} × ${ingredient.portions}`)
                            .join(", ")}
                        </span>
                        {line.customBowl.toppings.length > 0 && (
                          <span className="cart-line__custom-toppings">
                            Toppings: {line.customBowl.toppings
                              .map((topping) => `${topping.name} × ${topping.portions}`)
                              .join(", ")}
                          </span>
                        )}
                      </div>
                    )}

                    {/* Feature 6 Meal Add-ons details */}
                    {line.addons && line.addons.length > 0 && (
                      <div className="cart-line__addons">
                        <small>
                          Add-ons: {line.addons.map((a) => `${a.name} (+${formatINR(a.price)})`).join(", ")}
                        </small>
                      </div>
                    )}

                    <div className="cart-line__bottom">
                      <div className="qty" role="group" aria-label={`Quantity of ${line.name}`}>
                        <button
                          type="button"
                          onClick={() => decrement(line.id)}
                          aria-label={`Decrease quantity of ${line.name}`}
                        >
                          −
                        </button>
                        <span aria-live="polite">{line.qty}</span>
                        <button
                          type="button"
                          onClick={() => increment(line.id)}
                          aria-label={`Increase quantity of ${line.name}`}
                        >
                          +
                        </button>
                      </div>
                      <strong className="cart-line__total">
                        {formatINR(line.price * line.qty)}
                      </strong>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <footer className="drawer__foot">
              {/* Promo code area */}
              <div className="drawer__promo">
                {promoCode ? (
                  <div className="drawer__promo-applied">
                    <span className="promo-badge">
                      Code <strong>{promoCode}</strong> applied (−{discountLabel})
                    </span>
                    <button
                      type="button"
                      onClick={removePromo}
                      className="btn-text-danger"
                      aria-label="Remove promo code"
                    >
                      Remove
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleApplyPromo} className="drawer__promo-form">
                    <input
                      type="text"
                      placeholder="Enter promo code"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      aria-label="Enter promotional discount code"
                    />
                    <button type="submit" className="btn btn--outline btn--sm">
                      Apply
                    </button>
                  </form>
                )}
              </div>

              {/* Order financial breakdown */}
              <div className="drawer__breakdown">
                <div className="drawer__row">
                  <span>Subtotal</span>
                  <strong>{subtotalLabel}</strong>
                </div>
                {discount > 0 && (
                  <div className="drawer__row drawer__row--discount">
                    <span>Discount</span>
                    <strong>−{discountLabel}</strong>
                  </div>
                )}
                <div className="drawer__row">
                  <span>GST &amp; Packaging</span>
                  <span>{taxesLabel}</span>
                </div>
                <div className="drawer__row drawer__row--total">
                  <span>Estimated Total</span>
                  <strong>{totalLabel}</strong>
                </div>
              </div>

              {/* Feature 10 & 11: Checkout button */}
              <button
                type="button"
                className="btn btn--primary btn--block drawer__checkout-btn"
                onClick={handleProceedToCheckout}
              >
                Proceed to Checkout · {totalLabel}
              </button>

              <Link to="/menu" className="link-arrow drawer__continue" onClick={close}>
                Continue browsing the menu
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" aria-hidden="true">
                  <path d="M5 12h13m-5-6 6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </Link>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
