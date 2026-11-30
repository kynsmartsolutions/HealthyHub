import { useEffect } from "react";
import { useNavigate } from "react-router-dom";

export function ShopSplashPage() {
  const navigate = useNavigate();

  useEffect(() => {
    const timer = window.setTimeout(() => navigate("/shop-owner/dashboard", { replace: true }), 2100);
    return () => window.clearTimeout(timer);
  }, [navigate]);

  return (
    <div className="shopx-splash">
      <div className="shopx-splash__glow shopx-splash__glow--one" />
      <div className="shopx-splash__glow shopx-splash__glow--two" />
      <header className="shopx-splash__brand">
        <span className="shopx-logo">H</span>
        <div>
          <strong>HealthyHub</strong>
          <small>Shop Partner</small>
        </div>
      </header>

      <main className="shopx-splash__body">
        <div className="shopx-splash__image">
          <img src="/images/hero-fruit-bowl.jpg" alt="Fresh healthy fruit bowl" />
          <span className="shopx-splash__leaf shopx-splash__leaf--one">●</span>
          <span className="shopx-splash__leaf shopx-splash__leaf--two">●</span>
        </div>
        <span className="shopx-splash__eyebrow">Fresh food · Better choices</span>
        <h1>Welcome to HealthyHub</h1>
        <p>Manage your shop, fulfil orders and grow your healthy food business.</p>
        <div className="shopx-splash__chips">
          <span>Live orders</span>
          <span>Delivery tracking</span>
          <span>Daily earnings</span>
        </div>
        <button
          type="button"
          className="shopx-btn shopx-btn--primary shopx-btn--lg"
          onClick={() => navigate("/shop-owner/dashboard", { replace: true })}
        >
          Enter Shop Dashboard
        </button>
      </main>

      <footer className="shopx-splash__foot">Healthy food · Healthy business</footer>
    </div>
  );
}
